import { useMemo } from "react";
import { JUZ_NAMES } from "@/lib/quran-navigation";
import { GOAL_UNITS, goalLabel, goalProgressText } from "@/lib/wird-goal";
import { useAppState, type WirdLogStatus } from "@/lib/app-state";
import { getAdjustedToday, getHijriParts } from "@/lib/hijri-calendar";

export type MilestoneTier = "daily" | "weekly" | "monthly" | "juz" | "khatam";

export const MILESTONE_META: Record<
  MilestoneTier,
  { title: string; bg: string }
> = {
  daily: { title: "Daily Wird", bg: "#F9F7F2" },
  weekly: { title: "Weekly Streak", bg: "#0E3F32" },
  monthly: { title: "Monthly Istiqamah", bg: "#0B100E" },
  juz: { title: "Para Complete", bg: "#072720" },
  khatam: { title: "Khatam al-Quran", bg: "#071A15" },
};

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
): number {
  const today = getAdjustedToday(0);
  let cursor =
    log[isoKey(today)] === "completed" ? today : shiftDays(today, -1);
  let streak = 0;
  while (log[isoKey(cursor)]) {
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
  readerName: string;
  demo: boolean;
  hijriDate: string;
  hijriMonthStamp: string;
  dayNumber: number;
  dailyCompleted: boolean;
  dailyProgress: string;
  commitmentLabel: string;
  unitsLabel: string;
  weekDays: Array<{ label: string; lit: boolean; paused: boolean }>;
  weekCompleted: number;
  weekUnits: number | null;
  weekKeptPercent: number | null;
  monthDots: boolean[];
  juzNumber: number;
  juzName: string;
  completedParas: number[];
}

export function useMilestones() {
  const {
    demo,
    profileName,
    readerLocation,
    activeWirdLog,
    moonOffset,
    hijriDate,
    goal,
    goalCount,
    goalPercent,
    readingLog,
    completedParas,
    todayKey,
    wirdCompletedToday,
  } = useAppState();

  const activeJuzNumber = readerLocation.mode === "para" ? readerLocation.number : 1;
  return useMemo(() => {
    const currentStreak = computeCurrentStreak(activeWirdLog);
    const bestStreak = Math.max(
      currentStreak,
      computeBestStreak(activeWirdLog),
    );
    const today = getAdjustedToday(0);
    const todayCompleted =
      wirdCompletedToday || activeWirdLog[todayKey] === "completed";

    const juzCompleted = completedParas.length;

    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = shiftDays(today, i - 6);
      const dayKey = isoKey(d);
      const reading = readingLog[dayKey];
      return {
        label: d.toLocaleDateString("en", { weekday: "narrow" }),
        lit: activeWirdLog[dayKey] === "completed",
        paused: activeWirdLog[dayKey] === "paused",
        read: reading?.[goal.unit]?.length ?? 0,
        hasReadingDetails:
          Array.isArray(reading?.ayah) || Array.isArray(reading?.[goal.unit]),
      };
    });
    const weekCompleted = weekDays.filter((d) => d.lit).length;
    const weekGoalDays = weekDays.filter((d) => !d.paused).length;
    const weekKeptPercent = weekGoalDays
      ? Math.round((weekCompleted / weekGoalDays) * 100)
      : null;
    const weekUnits =
      weekCompleted > 0 && !weekDays.some((d) => d.hasReadingDetails)
        ? null
        : weekDays.reduce((sum, day) => sum + day.read, 0);

    const monthDots = Array.from({ length: 30 }, (_, i) => {
      const d = shiftDays(today, i - 29);
      return activeWirdLog[isoKey(d)] === "completed";
    });

    const hp = getHijriParts(getAdjustedToday(moonOffset));
    const juzNumber = completedParas.at(-1) ?? activeJuzNumber;

    const cardData: MilestoneCardData = {
      readerName: profileName,
      demo,
      hijriDate,
      hijriMonthStamp: `${hp.monthName} ${hp.year} AH`,
      dayNumber: currentStreak,
      dailyCompleted: todayCompleted,
      dailyProgress: goalProgressText(goal, goalCount),
      commitmentLabel: goalLabel(goal),
      unitsLabel: GOAL_UNITS[goal.unit].plural,
      weekDays,
      weekCompleted,
      weekUnits,
      weekKeptPercent,
      monthDots,
      juzNumber,
      juzName: JUZ_NAMES[juzNumber - 1],
      completedParas,
    };

    const statuses: MilestoneStatus[] = [
      {
        tier: "daily",
        unlocked: demo || todayCompleted,
        progress: todayCompleted ? 1 : goalPercent / 100,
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
        progress: juzCompleted >= 1 ? 1 : 0,
        progressLabel:
          juzCompleted >= 1 ? "Unlocked" : "Complete a Para in your reader",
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
      recentWeek: weekDays,
      juzCompleted,
      unlockedCount: statuses.filter((s) => s.unlocked).length,
      todayCompleted,
    };
  }, [
    demo,
    profileName,
    activeJuzNumber,
    activeWirdLog,
    moonOffset,
    hijriDate,
    goal,
    goalCount,
    goalPercent,
    readingLog,
    completedParas,
    todayKey,
    wirdCompletedToday,
  ]);
}
