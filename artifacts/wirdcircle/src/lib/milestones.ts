import { useMemo } from "react";
import { useGetSquad, getGetSquadQueryKey } from "@workspace/api-client-react";
import { useAppState, type Commitment, type WirdLogStatus } from "@/lib/app-state";
import {
  getAdjustedToday,
  getHijriParts,
  type MoonOffset,
} from "@/lib/hijri-calendar";

export type MilestoneTier = "daily" | "weekly" | "monthly" | "juz" | "khatam";

export const MILESTONE_ORDER: MilestoneTier[] = [
  "daily",
  "weekly",
  "monthly",
  "juz",
  "khatam",
];

export const MILESTONE_META: Record<
  MilestoneTier,
  { rank: number; title: string; edition: string; bg: string }
> = {
  daily: { rank: 1, title: "Daily Wird", edition: "Quiet Paper & Pine", bg: "#F9F7F2" },
  weekly: { rank: 2, title: "Weekly Streak", edition: "Deep Emerald & Brass", bg: "#0E3F32" },
  monthly: { rank: 3, title: "Monthly Istiqamah", edition: "Midnight Obsidian & Gold", bg: "#0B100E" },
  juz: { rank: 4, title: "Juz Complete", edition: "Royal Teal Medallion", bg: "#072720" },
  khatam: { rank: 5, title: "Khatam al-Quran", edition: "Tazhib Edition", bg: "#071A15" },
};

export const JUZ_NAMES = [
  "Alif Lam Meem",
  "Sayaqool",
  "Tilkal Rusul",
  "Lan Tana Loo",
  "Wal Mohsanat",
  "La Yuhibbullah",
  "Wa Iza Samiu",
  "Wa Lau Annana",
  "Qalal Malao",
  "Wa A'lamu",
  "Yatazeroon",
  "Wa Ma Min Dabbah",
  "Wa Ma Ubarriu",
  "Rubama",
  "Subhanallazi",
  "Qal Alam",
  "Iqtaraba",
  "Qad Aflaha",
  "Wa Qalallazina",
  "Amman Khalaq",
  "Utlu Ma Oohi",
  "Wa Man Yaqnut",
  "Wa Mali",
  "Faman Azlam",
  "Ilayhi Yuraddu",
  "Ha Meem",
  "Qala Fama Khatbukum",
  "Qad Sami Allah",
  "Tabarakallazi",
  "Amma Yatasaaloon",
];

function isoKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shiftDays(base: Date, delta: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + delta);
}

/** Current streak: consecutive completed days ending today (or yesterday if
 *  today is not yet done). Paused days preserve the chain without adding. */
export function computeCurrentStreak(
  log: Record<string, WirdLogStatus>,
  offset: MoonOffset,
): number {
  const today = getAdjustedToday(offset);
  let cursor = log[isoKey(today)] === "completed" ? today : shiftDays(today, -1);
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const status = log[isoKey(cursor)];
    if (status === "completed") streak++;
    else if (status !== "paused") break;
    cursor = shiftDays(cursor, -1);
  }
  return streak;
}

/** Longest chain ever recorded in the Wird log (paused days preserve it). */
export function computeBestStreak(log: Record<string, WirdLogStatus>): number {
  const keys = Object.keys(log).sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of keys) {
    const [y, m, d] = k.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const contiguous =
      prev !== null && isoKey(shiftDays(prev, 1)) === isoKey(date);
    if (!contiguous) run = 0;
    if (log[k] === "completed") run++;
    best = Math.max(best, run);
    prev = date;
  }
  return best;
}

export interface MilestoneStatus {
  tier: MilestoneTier;
  unlocked: boolean;
  progress: number; // 0..1
  progressLabel: string;
}

export interface MilestoneCardData {
  hijriDate: string;
  hijriMonthStamp: string;
  dayNumber: number;
  dailyCompleted: boolean;
  commitmentLabel: string;
  unitsLabel: string;
  weekDays: Array<{ label: string; lit: boolean }>;
  weekCompleted: number;
  weekUnits: number;
  weekKeptPercent: number;
  monthDots: boolean[];
  juzNumber: number;
  juzName: string;
  juzCompletedCount: number;
  khatamCompletedCount: number;
}

function commitmentUnits(c: Commitment): { perDay: number; label: string; short: string } {
  if (c === "2_rukus") return { perDay: 2, label: "Rukus", short: "2 Rukus" };
  if (c === "3_pages") return { perDay: 3, label: "Pages", short: "3 Pages" };
  return { perDay: 1, label: "Surahs", short: "1 Short Surah" };
}

export function useMilestones() {
  const {
    demo,
    demoSquad,
    squadCode,
    activeWirdLog,
    moonOffset,
    hijriDate,
    commitment,
    wirdCompletedToday,
  } = useAppState();

  const liveSquadQ = useGetSquad(squadCode, {
    query: {
      enabled: !demo && squadCode.length >= 6,
      queryKey: getGetSquadQueryKey(squadCode),
      retry: false,
    },
  });
  const squad = demo ? demoSquad : liveSquadQ.data ?? null;

  return useMemo(() => {
    const currentStreak = computeCurrentStreak(activeWirdLog, moonOffset);
    const bestStreak = Math.max(currentStreak, computeBestStreak(activeWirdLog));
    const today = getAdjustedToday(moonOffset);
    const todayCompleted =
      wirdCompletedToday || activeWirdLog[isoKey(today)] === "completed";

    const totalRukus = squad?.totalRukus ?? 556;
    const completedRukus = squad?.completedRukus ?? 0;
    const rukusPerJuz = totalRukus / 30;
    const juzCompleted = Math.min(30, Math.floor(completedRukus / rukusPerJuz));
    const squadReady = demo || !squadCode || liveSquadQ.isSuccess || liveSquadQ.isError;

    const units = commitmentUnits(commitment);
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = shiftDays(today, i - 6);
      return {
        label: d.toLocaleDateString("en", { weekday: "narrow" }),
        lit: demo || activeWirdLog[isoKey(d)] === "completed",
        paused: activeWirdLog[isoKey(d)] === "paused",
      };
    });
    const weekCompleted = weekDays.filter((d) => d.lit).length;
    const weekPaused = weekDays.filter((d) => !d.lit && d.paused).length;
    const weekKeptPercent = Math.round(
      (weekCompleted / Math.max(1, 7 - weekPaused)) * 100,
    );

    const monthDots = Array.from({ length: 30 }, (_, i) => {
      const d = shiftDays(today, i - 29);
      return demo || activeWirdLog[isoKey(d)] === "completed";
    });

    const hp = getHijriParts(today);
    const juzNumber = demo ? 1 : Math.max(1, juzCompleted);

    const cardData: MilestoneCardData = {
      hijriDate,
      hijriMonthStamp: `${hp.monthName} ${hp.year} AH`,
      dayNumber: Math.max(1, currentStreak),
      dailyCompleted: todayCompleted,
      commitmentLabel: units.short,
      unitsLabel: units.label,
      weekDays: weekDays.map(({ label, lit }) => ({ label, lit })),
      weekCompleted: demo ? 7 : weekCompleted,
      weekUnits: (demo ? 7 : weekCompleted) * units.perDay,
      weekKeptPercent: demo ? 100 : weekKeptPercent,
      monthDots,
      juzNumber,
      juzName: JUZ_NAMES[juzNumber - 1],
      juzCompletedCount: demo ? 1 : juzCompleted,
      khatamCompletedCount: demo ? 30 : juzCompleted,
    };

    const firstJuzRukus = Math.ceil(rukusPerJuz);
    const statuses: MilestoneStatus[] = [
      {
        tier: "daily",
        unlocked: demo || todayCompleted,
        progress: todayCompleted ? 1 : 0,
        progressLabel: todayCompleted
          ? "Unlocked"
          : "Complete today's Wird to unlock",
      },
      {
        tier: "weekly",
        unlocked: demo || bestStreak >= 7,
        progress: Math.min(1, bestStreak / 7),
        progressLabel:
          bestStreak >= 7
            ? "Unlocked"
            : `${Math.min(7, currentStreak)} / 7 days to unlock Weekly Card`,
      },
      {
        tier: "monthly",
        unlocked: demo || bestStreak >= 30,
        progress: Math.min(1, bestStreak / 30),
        progressLabel:
          bestStreak >= 30
            ? "Unlocked"
            : `${Math.min(30, currentStreak)} / 30 days to unlock Istiqamah Card`,
      },
      {
        tier: "juz",
        unlocked: demo || juzCompleted >= 1,
        progress: Math.min(1, completedRukus / firstJuzRukus),
        progressLabel:
          juzCompleted >= 1
            ? "Unlocked"
            : squad
              ? `${completedRukus} / ${firstJuzRukus} Rukus to complete Juz 1`
              : "Join a Khatam Circle to track Juz progress",
      },
      {
        tier: "khatam",
        unlocked: demo || juzCompleted >= 30,
        progress: juzCompleted / 30,
        progressLabel:
          juzCompleted >= 30
            ? "Unlocked"
            : `${juzCompleted} / 30 Paras to unlock Khatam Card`,
      },
    ];

    return {
      statuses,
      cardData,
      currentStreak,
      bestStreak,
      juzCompleted,
      squadReady,
      unlockedCount: statuses.filter((s) => s.unlocked).length,
      todayCompleted,
    };
  }, [
    demo,
    squad,
    squadCode,
    liveSquadQ.isSuccess,
    liveSquadQ.isError,
    activeWirdLog,
    moonOffset,
    hijriDate,
    commitment,
    wirdCompletedToday,
  ]);
}
