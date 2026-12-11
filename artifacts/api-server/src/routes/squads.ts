import { Router, type IRouter } from "express";
import { eq, asc } from "drizzle-orm";
import crypto from "node:crypto";
import { db, squadsTable, squadMembersTable } from "@workspace/db";
import {
  CreateSquadBody,
  CreateSquadResponse,
  GetSquadParams,
  GetSquadResponse,
  JoinSquadParams,
  JoinSquadBody,
  JoinSquadResponse,
  CheckInSquadMemberParams,
  CheckInSquadMemberBody,
  CheckInSquadMemberResponse,
  CoverFriendRukuParams,
  CoverFriendRukuBody,
  CoverFriendRukuResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const TOTAL_QURAN_RUKUS = 556;
const MAX_SQUAD_MEMBERS = 30;
const SQUAD_CODE_REGEX = /^[A-Z0-9]{6,10}$/;

function sanitizePlainText(raw: string, maxLength: number): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function normalizeSquadCode(raw: string | string[] | undefined): string | null {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toUpperCase() ?? "";
  return SQUAD_CODE_REGEX.test(value) ? value : null;
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function generateShareCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

function formatCurrentTime(): string {
  return new Date()
    .toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
    .toLowerCase();
}

async function buildSquadDetail(squadId: number) {
  const [squad] = await db
    .select()
    .from(squadsTable)
    .where(eq(squadsTable.id, squadId));

  if (!squad) return null;

  const members = await db
    .select()
    .from(squadMembersTable)
    .where(eq(squadMembersTable.squadId, squad.id))
    .orderBy(asc(squadMembersTable.id));

  const khatamPercent = Math.min(
    100,
    Math.round((squad.completedRukus / TOTAL_QURAN_RUKUS) * 1000) / 10,
  );

  return {
    id: squad.id,
    code: squad.code,
    name: squad.name,
    streakDays: squad.streakDays,
    completedRukus: squad.completedRukus,
    totalRukus: TOTAL_QURAN_RUKUS,
    khatamPercent,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      initials: m.initials,
      status: m.status as "done" | "pending" | "paused" | "covered",
      coveredBy: m.coveredBy,
      completedTodayAt: m.completedTodayAt,
      rukusReadToday: m.rukusReadToday,
      isHost: m.isHost,
    })),
  };
}

router.post("/squads", async (req, res): Promise<void> => {
  const parsed = CreateSquadBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please provide a valid circle name (2–32 chars) and display name (1–24 chars)." });
    return;
  }

  const squadName = sanitizePlainText(parsed.data.squadName, 32);
  const memberName = sanitizePlainText(parsed.data.memberName, 24);
  if (squadName.length < 2 || memberName.length < 1) {
    res.status(400).json({ error: "Circle name and display name cannot be empty." });
    return;
  }

  const code = generateShareCode();

  const [squad] = await db
    .insert(squadsTable)
    .values({
      code,
      name: squadName,
      streakDays: 1,
      completedRukus: 0,
    })
    .returning();

  await db.insert(squadMembersTable).values({
    squadId: squad.id,
    name: memberName,
    initials: makeInitials(memberName),
    status: "pending",
    coveredBy: null,
    completedTodayAt: null,
    rukusReadToday: 0,
    isHost: true,
  });

  const detail = await buildSquadDetail(squad.id);
  res.status(201).json(CreateSquadResponse.parse(detail));
});

router.get("/squads/:code", async (req, res): Promise<void> => {
  const normalizedCode = normalizeSquadCode(req.params.code);
  if (!normalizedCode) {
    res.status(400).json({ error: "Squad code must be 6–10 uppercase letters or numbers." });
    return;
  }
  const params = GetSquadParams.safeParse({ code: normalizedCode });
  if (!params.success) {
    res.status(400).json({ error: "Squad code must be 6–10 uppercase letters or numbers." });
    return;
  }

  const [squad] = await db
    .select()
    .from(squadsTable)
    .where(eq(squadsTable.code, params.data.code));

  if (!squad) {
    res.status(404).json({ error: "No squad found with that code." });
    return;
  }

  const detail = await buildSquadDetail(squad.id);
  res.json(GetSquadResponse.parse(detail));
});

router.post("/squads/:code/join", async (req, res): Promise<void> => {
  const normalizedCode = normalizeSquadCode(req.params.code);
  if (!normalizedCode) {
    res.status(400).json({ error: "Squad code must be 6–10 uppercase letters or numbers." });
    return;
  }
  const params = JoinSquadParams.safeParse({ code: normalizedCode });
  const parsed = JoinSquadBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Please provide a valid display name (1–24 chars)." });
    return;
  }

  const memberName = sanitizePlainText(parsed.data.memberName, 24);
  if (memberName.length < 1) {
    res.status(400).json({ error: "Display name cannot be empty." });
    return;
  }

  const [squad] = await db
    .select()
    .from(squadsTable)
    .where(eq(squadsTable.code, params.data.code));

  if (!squad) {
    res.status(404).json({ error: "No squad found with that code." });
    return;
  }

  const existingMembers = await db
    .select()
    .from(squadMembersTable)
    .where(eq(squadMembersTable.squadId, squad.id));

  const alreadyIn = existingMembers.find(
    (m) => m.name.toLowerCase() === memberName.toLowerCase(),
  );

  if (!alreadyIn) {
    if (existingMembers.length >= MAX_SQUAD_MEMBERS) {
      res.status(400).json({ error: "This Khatam Circle has reached the 30-member limit." });
      return;
    }

    await db.insert(squadMembersTable).values({
      squadId: squad.id,
      name: memberName,
      initials: makeInitials(memberName),
      status: "pending",
      coveredBy: null,
      completedTodayAt: null,
      rukusReadToday: 0,
      isHost: false,
    });
  }

  const detail = await buildSquadDetail(squad.id);
  res.json(JoinSquadResponse.parse(detail));
});

router.post("/squads/:code/checkin", async (req, res): Promise<void> => {
  const normalizedCode = normalizeSquadCode(req.params.code);
  if (!normalizedCode) {
    res.status(400).json({ error: "Squad code must be 6–10 uppercase letters or numbers." });
    return;
  }
  const params = CheckInSquadMemberParams.safeParse({ code: normalizedCode });
  const parsed = CheckInSquadMemberBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid check-in request." });
    return;
  }

  const [squad] = await db
    .select()
    .from(squadsTable)
    .where(eq(squadsTable.code, params.data.code));

  if (!squad) {
    res.status(404).json({ error: "No squad found with that code." });
    return;
  }

  const [member] = await db
    .select()
    .from(squadMembersTable)
    .where(eq(squadMembersTable.id, parsed.data.memberId));

  if (!member || member.squadId !== squad.id) {
    res.status(404).json({ error: "Member not found in this squad." });
    return;
  }

  const rukusDelta =
    parsed.data.status === "done" && member.status !== "done"
      ? (parsed.data.rukusDelta ?? 2)
      : 0;

  await db
    .update(squadMembersTable)
    .set({
      status: parsed.data.status,
      completedTodayAt:
        parsed.data.status === "done" ? formatCurrentTime() : null,
      rukusReadToday:
        parsed.data.status === "done"
          ? Math.max(member.rukusReadToday, rukusDelta || 1)
          : member.rukusReadToday,
    })
    .where(eq(squadMembersTable.id, member.id));

  if (rukusDelta > 0) {
    await db
      .update(squadsTable)
      .set({
        completedRukus: Math.min(
          TOTAL_QURAN_RUKUS,
          squad.completedRukus + rukusDelta,
        ),
      })
      .where(eq(squadsTable.id, squad.id));
  }

  const detail = await buildSquadDetail(squad.id);
  res.json(CheckInSquadMemberResponse.parse(detail));
});

router.post("/squads/:code/cover", async (req, res): Promise<void> => {
  const normalizedCode = normalizeSquadCode(req.params.code);
  if (!normalizedCode) {
    res.status(400).json({ error: "Squad code must be 6–10 uppercase letters or numbers." });
    return;
  }
  const params = CoverFriendRukuParams.safeParse({ code: normalizedCode });
  const parsed = CoverFriendRukuBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid cover request." });
    return;
  }

  const coveredByName = sanitizePlainText(parsed.data.coveredByName, 24);
  if (coveredByName.length < 1) {
    res.status(400).json({ error: "Display name cannot be empty." });
    return;
  }

  const [squad] = await db
    .select()
    .from(squadsTable)
    .where(eq(squadsTable.code, params.data.code));

  if (!squad) {
    res.status(404).json({ error: "No squad found with that code." });
    return;
  }

  const [target] = await db
    .select()
    .from(squadMembersTable)
    .where(eq(squadMembersTable.id, parsed.data.targetMemberId));

  if (!target || target.squadId !== squad.id) {
    res.status(404).json({ error: "Teammate not found in this squad." });
    return;
  }

  if (target.status !== "done" && target.status !== "covered") {
    await db
      .update(squadMembersTable)
      .set({
        status: "covered",
        coveredBy: coveredByName,
        completedTodayAt: formatCurrentTime(),
      })
      .where(eq(squadMembersTable.id, target.id));

    await db
      .update(squadsTable)
      .set({
        completedRukus: Math.min(TOTAL_QURAN_RUKUS, squad.completedRukus + 1),
      })
      .where(eq(squadsTable.id, squad.id));
  }

  const detail = await buildSquadDetail(squad.id);
  res.json(CoverFriendRukuResponse.parse(detail));
});

export default router;
