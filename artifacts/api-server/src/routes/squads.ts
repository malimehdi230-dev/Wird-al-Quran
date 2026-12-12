import { Router, type IRouter } from "express";
import { and, asc, eq, isNull } from "drizzle-orm";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import {
  circlePortionsTable,
  db,
  squadMembersTable,
  squadsTable,
  type SquadRow,
} from "@workspace/db";
import {
  CreateSquadBody,
  GetSquadResponse,
  JoinSquadBody,
  CheckInSquadMemberBody,
  CoverFriendRukuBody,
  UpdateCirclePortionBody,
  SyncCircleProgressBody,
  ManageCircleBody,
} from "@workspace/api-zod";
import { getQuranJuzs } from "../lib/quranFoundation";

const router: IRouter = Router();
const TOTAL_QURAN_RUKUS = 556;
const MAX_MEMBERS = 100;
const UNIT_LIMITS = { ruku: 20, page: 50, para: 30, surah: 114, ayah: 200 };

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
let juzVerseCounts: Promise<Map<number, number>> | undefined;

function getJuzVerseCounts() {
  juzVerseCounts ??= getQuranJuzs()
    .then(
      ({ juzs }) =>
        new Map(
          juzs.map(({ juzNumber, versesCount }) => [juzNumber, versesCount]),
        ),
    )
    .catch((error) => {
      juzVerseCounts = undefined;
      throw error;
    });
  return juzVerseCounts;
}

class CircleRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function cleanName(value: string, maxLength: number) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function initials(name: string) {
  const parts = name.split(" ");
  return (
    parts.length === 1 ? name.slice(0, 2) : parts[0][0] + parts.at(-1)![0]
  ).toUpperCase();
}

function generateCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(
    { length: 6 },
    () => alphabet[randomInt(alphabet.length)],
  ).join("");
}

function getDay(offset = 0) {
  return new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
}

const circleMembers = (connection: Transaction | typeof db, id: number) =>
  connection
    .select()
    .from(squadMembersTable)
    .where(
      and(
        eq(squadMembersTable.squadId, id),
        isNull(squadMembersTable.departure),
      ),
    )
    .orderBy(asc(squadMembersTable.id));

function readerKeyHash(readerKey: string) {
  return createHash("sha256").update(readerKey).digest("hex");
}

function verifyCircleReader(
  member: { readerKeyHash: string | null },
  readerKey?: string,
) {
  const saved = member.readerKeyHash;
  if (
    saved &&
    (!readerKey ||
      !timingSafeEqual(
        Buffer.from(saved, "hex"),
        Buffer.from(readerKeyHash(readerKey), "hex"),
      ))
  ) {
    throw new CircleRequestError(
      403,
      "Join this Circle on this device before updating reading.",
    );
  }
}

function codeFor(value: string | string[]) {
  const code = (Array.isArray(value) ? value[0] : value)?.trim().toUpperCase();
  if (!code || !/^[A-Z0-9]{6,10}$/.test(code))
    throw new CircleRequestError(400, "Enter a valid circle code.");
  return code;
}

async function findCircle(
  connection: Transaction | typeof db,
  code: string,
  lock = false,
) {
  const query = connection
    .select()
    .from(squadsTable)
    .where(eq(squadsTable.code, code));
  const [circle] = await (lock ? query.for("update") : query);
  if (!circle) throw new CircleRequestError(404, "Circle not found.");
  return circle;
}

async function detail(circle: SquadRow, viewerMemberId?: number) {
  const rows = await circleMembers(db, circle.id);
  const portions =
    circle.goalMode === "khatam"
      ? await db
          .select()
          .from(circlePortionsTable)
          .where(eq(circlePortionsTable.squadId, circle.id))
          .orderBy(asc(circlePortionsTable.juzNumber))
      : [];
  const today = getDay();
  const members = rows.map((member) => {
    const current = circle.goalMode === "legacy" || member.checkInDay === today;
    return {
      id: member.id,
      name: member.name,
      initials: member.initials,
      status: current ? member.status : "pending",
      coveredBy: current ? member.coveredBy : null,
      completedTodayAt: current ? member.completedTodayAt : null,
      rukusReadToday: current ? member.rukusReadToday : 0,
      unitsReadToday: current ? member.unitsReadToday : 0,
      isHost: member.isHost,
      deviceLinked: member.readerKeyHash !== null,
    };
  });
  const completedUnits = {
    legacy: circle.completedRukus,
    khatam: portions.filter((portion) => portion.completedById !== null).length,
    shared: members.reduce(
      (total, member) =>
        total + Math.min(circle.goalTarget, member.unitsReadToday),
      0,
    ),
  }[circle.goalMode];
  const targetUnits = {
    legacy: TOTAL_QURAN_RUKUS,
    khatam: 30,
    shared: circle.goalTarget * members.length,
  }[circle.goalMode];
  const streakDays =
    circle.goalMode === "legacy" ||
    circle.lastCompletedDay === today ||
    circle.lastCompletedDay === getDay(-1)
      ? circle.streakDays
      : 0;
  return GetSquadResponse.parse({
    id: circle.id,
    code: circle.code,
    name: circle.name,
    goalMode: circle.goalMode,
    goal: { unit: circle.goalUnit, target: circle.goalTarget },
    portions,
    streakDays,
    completedRukus: circle.completedRukus,
    totalRukus: TOTAL_QURAN_RUKUS,
    completedUnits,
    targetUnits,
    progressDay: today,
    viewerMemberId,
    khatamPercent: targetUnits
      ? Math.min(100, Math.round((completedUnits / targetUnits) * 1000) / 10)
      : 0,
    members,
  });
}

function respondToError(error: unknown, res: import("express").Response) {
  if (!(error instanceof CircleRequestError)) throw error;
  res.status(error.status).json({ error: error.message });
}

router.post("/squads", async (req, res) => {
  const input = CreateSquadBody.safeParse(req.body);
  if (!input.success) {
    res
      .status(400)
      .json({ error: "Enter a valid circle name, display name, and goal." });
    return;
  }
  const name = cleanName(input.data.squadName, 32);
  const memberName = cleanName(input.data.memberName, 24);
  const mode = input.data.goalMode ?? "legacy";
  const goal =
    mode === "khatam"
      ? { unit: "para" as const, target: 30 }
      : mode === "shared"
        ? input.data.goal
        : undefined;
  if (
    name.length < 2 ||
    !memberName ||
    (mode === "shared" && (!goal || goal.target > UNIT_LIMITS[goal.unit]))
  ) {
    res
      .status(400)
      .json({ error: "Enter a valid circle name, display name, and goal." });
    return;
  }
  const { circle, memberId } = await db.transaction(async (tx) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const [created] = await tx
        .insert(squadsTable)
        .values({
          code: generateCode(),
          name,
          goalMode: mode,
          goalUnit: goal?.unit,
          goalTarget: goal?.target,
          streakDays: 0,
        })
        .onConflictDoNothing({ target: squadsTable.code })
        .returning();
      if (!created) continue;
      const [member] = await tx
        .insert(squadMembersTable)
        .values({
          squadId: created.id,
          name: memberName,
          initials: initials(memberName),
          isHost: true,
          readerKeyHash: input.data.readerKey
            ? readerKeyHash(input.data.readerKey)
            : null,
        })
        .returning({ id: squadMembersTable.id });
      return { circle: created, memberId: member.id };
    }
    throw new Error("Could not allocate a unique circle code.");
  });
  res.status(201).json(await detail(circle, memberId));
});

router.get("/squads/:code", async (req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    res.json(await detail(await findCircle(db, codeFor(req.params.code))));
  } catch (error) {
    respondToError(error, res);
  }
});

router.post("/squads/:code/join", async (req, res) => {
  const input = JoinSquadBody.safeParse(req.body);
  const name = input.success ? cleanName(input.data.memberName, 24) : "";
  if (!name) {
    res.status(400).json({ error: "Enter a display name to join." });
    return;
  }
  try {
    const code = codeFor(req.params.code);
    const key =
      input.success && input.data.readerKey
        ? readerKeyHash(input.data.readerKey)
        : null;
    const { circle, memberId } = await db.transaction(async (tx) => {
      const group = await findCircle(tx, code, true);
      const members = await circleMembers(tx, group.id);
      const sameDevice =
        key && members.find((member) => member.readerKeyHash === key);
      if (sameDevice) return { circle: group, memberId: sameDevice.id };
      if (key) {
        const [removed] = await tx
          .select({ id: squadMembersTable.id })
          .from(squadMembersTable)
          .where(
            and(
              eq(squadMembersTable.squadId, group.id),
              eq(squadMembersTable.readerKeyHash, key),
              eq(squadMembersTable.departure, "removed"),
            ),
          )
          .limit(1);
        if (removed)
          throw new CircleRequestError(
            403,
            "The host removed this membership.",
          );
      }
      const sameName = members.filter(
        (member) => member.name.toLowerCase() === name.toLowerCase(),
      );
      const legacyMember = sameName.find(
        (member) => member.readerKeyHash === null,
      );
      if (legacyMember) {
        // An invite code and a public display name cannot prove ownership of an old membership.
        return { circle: group, memberId: legacyMember.id };
      }
      if (!key && sameName.length)
        throw new CircleRequestError(
          409,
          "Choose a different display name or refresh the app.",
        );
      if (members.length >= MAX_MEMBERS)
        throw new CircleRequestError(409, "This circle is full.");
      const [member] = await tx
        .insert(squadMembersTable)
        .values({
          squadId: group.id,
          name,
          initials: initials(name),
          readerKeyHash: key,
        })
        .returning({ id: squadMembersTable.id });
      return { circle: group, memberId: member.id };
    });
    res.json(await detail(circle, memberId));
  } catch (error) {
    respondToError(error, res);
  }
});

async function updateStreak(tx: Transaction, circle: SquadRow, today: string) {
  if (circle.lastCompletedDay === today) return;
  const members = await circleMembers(tx, circle.id);
  if (
    members.length < 2 ||
    !members.every(
      (member) =>
        member.checkInDay === today &&
        ["done", "covered", "paused"].includes(member.status),
    ) ||
    !members.some(
      (member) => member.status === "done" || member.status === "covered",
    )
  )
    return;
  await tx
    .update(squadsTable)
    .set({
      lastCompletedDay: today,
      streakDays:
        circle.lastCompletedDay === getDay(-1) ? circle.streakDays + 1 : 1,
    })
    .where(eq(squadsTable.id, circle.id));
}

router.post("/squads/:code/checkin", async (req, res) => {
  const input = CheckInSquadMemberBody.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: "Enter a valid reading check-in." });
    return;
  }
  try {
    const code = codeFor(req.params.code);
    const { memberId, status, unitsRead, rukusDelta } = input.data;
    const id = await db.transaction(async (tx) => {
      const circle = await findCircle(tx, code, true);
      const [member] = await tx
        .select()
        .from(squadMembersTable)
        .where(
          and(
            eq(squadMembersTable.squadId, circle.id),
            eq(squadMembersTable.id, memberId),
            isNull(squadMembersTable.departure),
          ),
        );
      if (!member) throw new CircleRequestError(404, "Member not found.");
      verifyCircleReader(member, input.data.readerKey);
      if (circle.goalMode === "khatam")
        throw new CircleRequestError(
          400,
          "Complete your assigned Para from the Circle.",
        );
      const today = getDay();
      const wasCurrent =
        member.checkInDay === today ||
        (circle.goalMode === "legacy" &&
          !member.checkInDay &&
          member.status === "done");
      if (
        wasCurrent &&
        (member.status === "covered" || member.status === "done")
      )
        return circle.id;
      const target = circle.goalTarget;
      const oldUnits = wasCurrent ? member.unitsReadToday : 0;
      const count =
        circle.goalMode === "legacy"
          ? status === "done"
            ? (rukusDelta ?? target)
            : oldUnits
          : Math.min(target, Math.max(oldUnits, unitsRead ?? 0));
      if (circle.goalMode === "shared" && status === "done" && count < target) {
        throw new CircleRequestError(
          400,
          "Finish the shared goal before marking it complete.",
        );
      }
      const nextStatus =
        circle.goalMode === "shared" && count >= target ? "done" : status;
      await tx
        .update(squadMembersTable)
        .set({
          status: nextStatus,
          checkInDay: today,
          unitsReadToday: count,
          coveredBy: null,
          completedTodayAt:
            nextStatus === "done" ? new Date().toISOString() : null,
          rukusReadToday: circle.goalMode === "legacy" ? count : 0,
        })
        .where(eq(squadMembersTable.id, memberId));
      if (circle.goalMode === "legacy" && nextStatus === "done") {
        await tx
          .update(squadsTable)
          .set({
            completedRukus: Math.min(
              TOTAL_QURAN_RUKUS,
              circle.completedRukus + count,
            ),
          })
          .where(eq(squadsTable.id, circle.id));
      }
      await updateStreak(tx, circle, today);
      return circle.id;
    });
    const [updated] = await db
      .select()
      .from(squadsTable)
      .where(eq(squadsTable.id, id));
    res.json(await detail(updated));
  } catch (error) {
    respondToError(error, res);
  }
});

router.post("/squads/:code/cover", async (req, res) => {
  const input = CoverFriendRukuBody.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: "Enter a valid member to cover." });
    return;
  }
  try {
    const code = codeFor(req.params.code);
    const id = await db.transaction(async (tx) => {
      const circle = await findCircle(tx, code, true);
      if (circle.goalMode === "khatam")
        throw new CircleRequestError(400, "Choose a claimed Para to cover.");
      const members = await circleMembers(tx, circle.id);
      const target = members.find(
        (member) => member.id === input.data.targetMemberId,
      );
      const coverer =
        input.data.covererId === undefined
          ? members.find(
              (member) =>
                member.name.toLowerCase() ===
                cleanName(input.data.coveredByName, 24).toLowerCase(),
            )
          : members.find((member) => member.id === input.data.covererId);
      if (!target || !coverer)
        throw new CircleRequestError(404, "Member not found.");
      verifyCircleReader(coverer, input.data.readerKey);
      if (target.id === coverer.id)
        throw new CircleRequestError(400, "Choose another member to cover.");
      const today = getDay();
      if (
        (circle.goalMode === "legacy" || target.checkInDay === today) &&
        ["done", "covered"].includes(target.status)
      )
        return circle.id;
      await tx
        .update(squadMembersTable)
        .set({
          status: "covered",
          coveredBy: coverer.name,
          checkInDay: today,
          unitsReadToday: circle.goalTarget,
          completedTodayAt: new Date().toISOString(),
        })
        .where(eq(squadMembersTable.id, target.id));
      if (circle.goalMode === "legacy") {
        await tx
          .update(squadsTable)
          .set({
            completedRukus: Math.min(
              TOTAL_QURAN_RUKUS,
              circle.completedRukus + 1,
            ),
          })
          .where(eq(squadsTable.id, circle.id));
      }
      await updateStreak(tx, circle, today);
      return circle.id;
    });
    const [updated] = await db
      .select()
      .from(squadsTable)
      .where(eq(squadsTable.id, id));
    res.json(await detail(updated));
  } catch (error) {
    respondToError(error, res);
  }
});

router.post("/squads/:code/portions", async (req, res) => {
  const input = UpdateCirclePortionBody.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: "Choose a valid Para and action." });
    return;
  }
  try {
    const code = codeFor(req.params.code);
    const { juzNumber, memberId, action } = input.data;
    const circle = await db.transaction(async (tx) => {
      const group = await findCircle(tx, code, true);
      if (group.goalMode !== "khatam")
        throw new CircleRequestError(
          400,
          "This circle uses a shared daily goal.",
        );
      const members = await circleMembers(tx, group.id);
      const member = members.find((member) => member.id === memberId);
      if (!member) throw new CircleRequestError(404, "Member not found.");
      verifyCircleReader(member, input.data.readerKey);
      const where = and(
        eq(circlePortionsTable.squadId, group.id),
        eq(circlePortionsTable.juzNumber, juzNumber),
      );
      const [portion] = await tx
        .select()
        .from(circlePortionsTable)
        .where(where);
      if (action === "claim") {
        if (portion && portion.memberId !== memberId)
          throw new CircleRequestError(
            409,
            "Someone has already claimed this Para.",
          );
        if (!portion)
          await tx
            .insert(circlePortionsTable)
            .values({ squadId: group.id, juzNumber, memberId });
        return group;
      }
      if (!portion) throw new CircleRequestError(400, "Claim the Para first.");
      if ((action === "complete") !== (portion.memberId === memberId)) {
        throw new CircleRequestError(
          400,
          "Choose the action for your assigned portion.",
        );
      }
      if (portion.completedById === null) {
        await tx
          .update(circlePortionsTable)
          .set({ completedById: memberId })
          .where(where);
      }
      return group;
    });
    res.json(await detail(circle));
  } catch (error) {
    respondToError(error, res);
  }
});

router.post("/squads/:code/management", async (req, res) => {
  const parsed = ManageCircleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose a valid Circle action." });
    return;
  }

  try {
    const code = codeFor(req.params.code);
    const { memberId, readerKey, targetMemberId, action } = parsed.data;
    if (
      action === "remove" &&
      (!targetMemberId || targetMemberId === memberId)
    ) {
      throw new CircleRequestError(400, "Choose another member to remove.");
    }

    const updated = await db.transaction(async (tx) => {
      const circle = await findCircle(tx, code, true);
      const [actor] = await tx
        .select()
        .from(squadMembersTable)
        .where(
          and(
            eq(squadMembersTable.squadId, circle.id),
            eq(squadMembersTable.id, memberId),
          ),
        );
      if (!actor?.readerKeyHash) {
        throw new CircleRequestError(
          403,
          "This action requires a membership linked to your device.",
        );
      }
      verifyCircleReader(actor, readerKey);
      if (action === "leave" && actor.departure === "left") return null;
      if (actor.departure || (action !== "leave" && !actor.isHost)) {
        throw new CircleRequestError(
          403,
          "Only the Circle host can manage other members or delete the Circle.",
        );
      }

      if (action === "delete") {
        await tx.delete(squadsTable).where(eq(squadsTable.id, circle.id));
        return null;
      }

      const leavingId =
        targetMemberId && action === "remove" ? targetMemberId : memberId;
      const members = await circleMembers(tx, circle.id);
      const leaving = members.find(({ id }) => id === leavingId);
      if (!leaving)
        throw new CircleRequestError(
          404,
          "This member is no longer in the Circle.",
        );

      if (leaving.isHost) {
        const nextHost = members.find(
          ({ id, readerKeyHash }) => id !== memberId && !!readerKeyHash,
        );
        if (!nextHost) {
          throw new CircleRequestError(
            409,
            "A device-linked member is needed to take over as host. You can delete the Circle here.",
          );
        }
        await tx
          .update(squadMembersTable)
          .set({ isHost: true })
          .where(eq(squadMembersTable.id, nextHost.id));
      }
      await tx
        .delete(circlePortionsTable)
        .where(
          and(
            eq(circlePortionsTable.squadId, circle.id),
            eq(circlePortionsTable.memberId, leavingId),
            isNull(circlePortionsTable.completedById),
          ),
        );
      await tx
        .update(squadMembersTable)
        .set({
          departure: action === "leave" ? "left" : "removed",
          isHost: false,
        })
        .where(eq(squadMembersTable.id, leavingId));
      return action === "remove" ? circle : null;
    });
    res.setHeader("Cache-Control", "no-store");
    res.json(updated ? { circle: await detail(updated) } : {});
  } catch (error) {
    respondToError(error, res);
  }
});

router.post("/squads/:code/progress", async (req, res) => {
  const parsed = SyncCircleProgressBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter valid Circle reading totals." });
    return;
  }

  try {
    const code = codeFor(req.params.code);
    const { memberId, readerKey, portions, day, unitsRead } = parsed.data;
    const circle = await findCircle(db, code);
    if (
      circle.goalMode === "legacy" ||
      (circle.goalMode === "khatam" &&
        (!portions?.length || unitsRead !== undefined || day)) ||
      (circle.goalMode === "shared" &&
        (!day || unitsRead === undefined || portions))
    ) {
      throw new CircleRequestError(
        400,
        "Choose the progress format for this Circle.",
      );
    }

    let verseCounts: Map<number, number> | undefined;
    if (circle.goalMode === "khatam") {
      const members = await circleMembers(db, circle.id);
      const member = members.find((member) => member.id === memberId);
      if (!member) throw new CircleRequestError(404, "Member not found.");
      verifyCircleReader(member, readerKey);
      verseCounts = await getJuzVerseCounts().catch(() => {
        throw new CircleRequestError(
          503,
          "Para details are temporarily unavailable. Try syncing again.",
        );
      });
    }

    await db.transaction(async (tx) => {
      const group = await findCircle(tx, code, true);
      const [member] = await tx
        .select()
        .from(squadMembersTable)
        .where(
          and(
            eq(squadMembersTable.id, memberId),
            eq(squadMembersTable.squadId, group.id),
            isNull(squadMembersTable.departure),
          ),
        );
      if (!member) throw new CircleRequestError(404, "Member not found.");
      verifyCircleReader(member, readerKey);
      if (group.goalMode === "khatam" && portions && verseCounts) {
        const reported = new Map<number, number>();
        for (const { juzNumber, versesRead } of portions) {
          reported.set(
            juzNumber,
            Math.max(versesRead, reported.get(juzNumber) ?? 0),
          );
        }
        const assignments = await tx
          .select()
          .from(circlePortionsTable)
          .where(
            and(
              eq(circlePortionsTable.squadId, group.id),
              eq(circlePortionsTable.memberId, memberId),
            ),
          );
        if (
          [...reported.keys()].some(
            (number) => !assignments.some((item) => item.juzNumber === number),
          )
        ) {
          throw new CircleRequestError(
            400,
            "Only your assigned Paras can receive your progress.",
          );
        }
        for (const assignment of assignments) {
          const number = assignment.juzNumber;
          const verseCount = verseCounts.get(number);
          const count = reported.get(number);
          if (
            assignment.completedById !== null ||
            !verseCount ||
            count === undefined
          )
            continue;
          const versesRead = Math.min(
            verseCount,
            Math.max(count, assignment.versesRead),
          );
          if (
            versesRead === assignment.versesRead &&
            verseCount === assignment.verseCount
          )
            continue;
          await tx
            .update(circlePortionsTable)
            .set({
              versesRead,
              verseCount,
              completedById: versesRead === verseCount ? memberId : null,
            })
            .where(
              and(
                eq(circlePortionsTable.squadId, group.id),
                eq(circlePortionsTable.juzNumber, number),
              ),
            );
        }
        return;
      }

      const today = getDay();
      if (
        group.goalMode !== "shared" ||
        day !== today ||
        unitsRead === undefined
      )
        return;
      const current = member.checkInDay === today;
      if (
        current &&
        (member.status === "covered" ||
          member.status === "done" ||
          member.unitsReadToday >= unitsRead)
      )
        return;
      const count = Math.min(unitsRead, group.goalTarget);
      const done = count === group.goalTarget;
      await tx
        .update(squadMembersTable)
        .set({
          status: done
            ? "done"
            : current && member.status === "paused"
              ? "paused"
              : "pending",
          checkInDay: today,
          unitsReadToday: count,
          coveredBy: null,
          completedTodayAt: done ? new Date().toISOString() : null,
        })
        .where(eq(squadMembersTable.id, memberId));
      if (done) await updateStreak(tx, group, today);
    });

    res.setHeader("Cache-Control", "no-store");
    res.json(await detail(await findCircle(db, code)));
  } catch (error) {
    respondToError(error, res);
  }
});

export default router;
