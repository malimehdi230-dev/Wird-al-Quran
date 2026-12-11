import { useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { getGetSquadQueryKey, useGetSquad } from "@workspace/api-client-react";
import { useAppState } from "@/lib/app-state";
import { StoryCardModal } from "@/components/story-card-modal";
import { circleProgress } from "@/lib/circle-progress";
import { useMilestones } from "@/lib/milestones";
import { TOTAL_CORE_PRAYER_WORDS } from "@/lib/salah-deck";
import { goalProgressText } from "@/lib/wird-goal";
import { cn } from "@/lib/utils";

const milestoneLabels = ["Daily", "7-Day", "30-Day", "Para", "Khatam"];
const streakCard = { kind: "streak" } as const;

function SalahRing({ percent }: { percent: number }) {
  return (
    <span className="relative grid size-10 shrink-0 place-items-center text-[11px] font-bold tabular-nums text-primary sm:size-14 sm:text-xs">
      <svg
        viewBox="0 0 56 56"
        className="absolute inset-0 size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="28"
          cy="28"
          r="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          opacity=".14"
        />
        <circle
          cx="28"
          cy="28"
          r="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          pathLength="100"
          strokeDasharray={percent + " 100"}
          strokeLinecap={percent ? "round" : "butt"}
        />
      </svg>
      {percent}%
    </span>
  );
}

export function HomeScreen() {
  const {
    goal,
    goalCount,
    goalPercent,
    profileName,
    paused,
    readerLocation,
    setActiveTab,
    setGoalSheetOpen,
    setCalendarSheetOpen,
    setMilestonesVaultOpen,
    hijriDate,
    demo,
    startJudgeDemo,
    wirdCompletedToday,
    demoSquad,
    squadCode,
    overallSalahPercent,
    totalSalahMastered,
  } = useAppState();
  const milestones = useMilestones();
  const [shareOpen, setShareOpen] = useState(false);
  const circle = useGetSquad(squadCode, {
    query: {
      enabled: !demo && !!squadCode,
      queryKey: getGetSquadQueryKey(squadCode),
      retry: false,
    },
  });
  const activeCircle = demo ? demoSquad : circle.data;
  const streakStatus = paused
    ? "Excused pause active — streak safe"
    : milestones.currentStreak > 0
      ? "Daily rhythm active"
      : "Complete today’s Wird to begin";

  return (
    <div className="space-y-3.5">
      <section className="relative isolate overflow-hidden rounded-3xl border border-wird-cover bg-wird-cover p-4 text-cover-ink sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-20 -z-10 size-60 rounded-full border border-cover-ink/18 p-3"
        >
          <div className="size-full rounded-full border border-cover-ink/14 p-3">
            <div className="size-full rounded-full border border-cover-ink/10" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setCalendarSheetOpen(true)}
            className="inline-flex min-h-9 items-center gap-2 rounded-full border border-cover-ink/25 px-3 text-xs font-medium hover:bg-white/10"
          >
            <CalendarDays className="size-3.5 text-wird-gold" aria-hidden="true" />{" "}
            {hijriDate}
          </button>
          <button
            type="button"
            onClick={() => setGoalSheetOpen(true)}
            aria-label={
              profileName ? "Edit your name and goal" : "Add your name"
            }
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-cover-ink/25 px-2.5 text-xs font-medium hover:bg-white/10"
          >
            <UserRound className="size-4" aria-hidden="true" />
            {profileName ? "Preferences" : "Add your name"}
          </button>
        </div>
        <h1 className="font-display mt-4 text-[2.65rem] leading-none sm:text-5xl">
          Your daily Wird
        </h1>
        {profileName && (
          <p className="mt-1.5 break-words text-sm text-cover-ink/90">
            Assalamu alaikum, <bdi className="font-semibold">{profileName}</bdi>
          </p>
        )}
        <div
          className="mt-3 flex items-center justify-between gap-2 text-sm"
          aria-live="polite"
        >
          <span>{goalProgressText(goal, goalCount)}</span>
          <span className="font-semibold tabular-nums">{goalPercent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Daily Wird progress"
          aria-valuenow={goalPercent}
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20"
        >
          <div
            className="h-full rounded-full bg-wird-gold transition-[width] motion-reduce:transition-none"
            style={{ width: goalPercent + "%" }}
          />
        </div>
        <div className="mt-4 grid gap-2 min-[360px]:grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveTab("read")}
            className="inline-flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl bg-wird-gold px-2 text-center text-sm font-bold text-wird-gold-ink hover:bg-wird-gold/90 sm:px-3"
          >
            <BookOpen className="size-4 shrink-0" aria-hidden="true" />
            {goalPercent >= 100
              ? "Keep reading"
              : readerLocation.ayah || readerLocation.number > 1
                ? "Continue reading"
                : "Start reading"}
          </button>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl border border-cover-ink/45 bg-white/8 px-2 text-center text-sm font-bold hover:bg-white/15 sm:px-3"
          >
            <Share2 className="size-4 shrink-0" aria-hidden="true" />
            Share my streak
          </button>
        </div>
        {paused && (
          <p className="mt-2.5 text-xs text-cover-ink/85">
            Excused pause is active.
          </p>
        )}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent/25 bg-accent/6 p-3.5 sm:px-4">
        <div className="min-w-36 flex-1">
          <h2 className="text-sm font-semibold text-foreground">Judge Demo</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {!demo && "Try a sample reading goal and share its milestone card."}
            {demo &&
              (wirdCompletedToday
                ? "Daily Wird complete. Find the card again in Wird Milestones."
                : "Read Al-Fatihah, mark it read, then share your Daily Wird.")}
          </p>
        </div>
        <button
          type="button"
          onClick={startJudgeDemo}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-accent/30 bg-card px-3 text-xs font-semibold text-accent hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-accent"
        >
          {demo ? (
            <RotateCcw className="size-4" aria-hidden="true" />
          ) : (
            <Play className="size-4" aria-hidden="true" />
          )}
          {demo ? "Restart demo" : "Try Judge Demo"}
        </button>
      </section>

      <div className="grid gap-3 min-[360px]:grid-cols-2">
        <button
          type="button"
          onClick={() => setCalendarSheetOpen(true)}
          className="group relative flex min-w-0 flex-col items-start gap-2 rounded-2xl border border-border bg-card p-3.5 text-left hover:border-primary/35 sm:flex-row sm:items-center sm:gap-3"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/8 text-primary sm:size-14 sm:rounded-2xl">
            <Flame className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-muted-foreground">
              Reading streak
            </span>
            <span className="mt-0.5 block text-2xl font-semibold leading-none tabular-nums">
              {milestones.currentStreak}{" "}
              <span className="text-sm">
                {milestones.currentStreak === 1 ? "day" : "days"}
              </span>
            </span>
            <span className="mt-1.5 block text-xs text-muted-foreground">
              {streakStatus}
            </span>
          </span>
          <ChevronRight className="absolute right-3.5 top-4 size-4 shrink-0 text-muted-foreground group-hover:text-primary sm:static" />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("salah")}
          className="group relative flex min-w-0 flex-col items-start gap-2 rounded-2xl border border-border bg-card p-3.5 text-left hover:border-primary/35 sm:flex-row sm:items-center sm:gap-3"
        >
          <SalahRing percent={overallSalahPercent} />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-muted-foreground">
              SalahXP
            </span>
            <span className="mt-0.5 block text-sm font-bold tabular-nums">
              {totalSalahMastered} of {TOTAL_CORE_PRAYER_WORDS} words
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              Understand the core words of daily prayer
            </span>
          </span>
          <ChevronRight className="absolute right-3.5 top-4 size-4 shrink-0 text-muted-foreground group-hover:text-primary sm:static" />
        </button>
      </div>

      <section className="rounded-2xl border border-border bg-card p-3.5">
        <button
          type="button"
          onClick={() => setMilestonesVaultOpen(true)}
          className="group flex min-h-9 w-full items-center gap-2 text-left"
        >
          <Sparkles className="size-4 text-primary" />
          <span className="font-display flex-1 text-2xl leading-tight">
            Wird Milestones
          </span>
          <span className="text-xs tabular-nums text-muted-foreground">
            {milestones.unlockedCount} of 5
          </span>
          <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary" />
        </button>
        <div className="mt-3 grid w-full grid-cols-5 gap-2">
          {milestones.statuses.map((status, index) => (
            <button
              key={status.tier}
              type="button"
              onClick={() => setMilestonesVaultOpen(true)}
              aria-label={
                milestoneLabels[index] +
                (status.unlocked ? " unlocked" : " locked")
              }
              className="min-w-0 rounded-lg text-center focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                className={cn(
                  "mx-auto grid h-9 w-full max-w-12 place-items-center rounded-xl border",
                  status.unlocked
                    ? "border-primary/20 bg-primary/8 text-primary"
                    : "border-border bg-background text-muted-foreground",
                )}
              >
                {status.unlocked ? (
                  <Check className="size-4" />
                ) : (
                  <Lock className="size-3.5" />
                )}
              </span>
              <span className="mt-1.5 block text-[11px] font-medium text-muted-foreground">
                {milestoneLabels[index]}
              </span>
            </button>
          ))}
        </div>
      </section>

      <button
        type="button"
        onClick={() => setActiveTab("squad")}
        className="group flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3.5 text-left hover:border-primary/35"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/8 text-primary">
          <Users className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="font-display block text-2xl leading-none">
            {activeCircle?.name ?? "Khatam Circle"}
          </span>
          <span className="mt-1.5 block text-sm leading-snug text-muted-foreground">
            {activeCircle
              ? activeCircle.members.length +
                (activeCircle.members.length === 1
                  ? " member · "
                  : " members · ") +
                circleProgress(activeCircle).percent +
                "% " +
                (activeCircle.goalMode === "shared"
                  ? "of today’s goal"
                  : "of the Khatam")
              : "Read Quran together with friends or family — split goals, finish a Khatam, and cover each other on busy days."}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
      </button>
      <StoryCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        payload={streakCard}
      />
    </div>
  );
}
