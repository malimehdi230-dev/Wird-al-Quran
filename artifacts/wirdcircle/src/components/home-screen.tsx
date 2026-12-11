import { useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Flame,
  PauseCircle,
  Share2,
  Lock,
  Users,
} from "lucide-react";
import {
  useGetSquad,
  useListQuranChapters,
  getGetSquadQueryKey,
} from "@workspace/api-client-react";
import { useAppState } from "@/lib/app-state";
import { StoryCardModal } from "@/components/story-card-modal";
import { cn } from "@/lib/utils";
import { MILESTONE_META, useMilestones } from "@/lib/milestones";
import { TOTAL_PRAYER_DECK_WORDS } from "@/lib/salah-deck";
import { getAdjustedToday } from "@/lib/hijri-calendar";

function MiniRing({ percent }: { percent: number }) {
  const size = 48;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, percent)) / 100) * c;

  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="ease-quiet text-primary"
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-medium text-foreground">
        {percent}%
      </span>
    </div>
  );
}

export function HomeScreen() {
  const {
    demo,
    hijriDate,
    commitment,
    paused,
    wirdCompletedToday,
    activeWirdLog,
    moonOffset,
    activeChapterId,
    activeRukuNumber,
    activePageNumber,
    setActiveTab,
    setGoalSheetOpen,
    setCalendarSheetOpen,
    demoSquad,
    squadCode,
    overallSalahPercent,
    totalSalahMastered,
    setMilestonesVaultOpen,
  } = useAppState();
  const milestones = useMilestones();

  const [shareOpen, setShareOpen] = useState(false);

  const chaptersQ = useListQuranChapters();
  const liveSquadQ = useGetSquad(squadCode, {
    query: {
      enabled: !demo && squadCode.length >= 6,
      queryKey: getGetSquadQueryKey(squadCode),
      retry: false,
    },
  });

  const activeSquad = demo ? demoSquad : liveSquadQ.data ?? null;
  const activeSurah = chaptersQ.data?.chapters.find(
    (c) => c.id === activeChapterId,
  );

  const goalLabel =
    commitment === "1_short_surah"
      ? `Surah ${activeSurah?.nameSimple ?? "Al-Fatihah"}`
      : commitment === "2_rukus"
        ? `2 Rukus · Ruku ${activeRukuNumber}`
        : `3 Pages · Page ${activePageNumber}`;

  const today = getAdjustedToday(moonOffset);
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const isWirdCompletedToday =
    wirdCompletedToday || activeWirdLog[todayKey] === "completed";
  const progressPercent = isWirdCompletedToday ? 100 : demo ? 72 : 0;
  const streakDays = milestones.currentStreak;
  const pendingFriend = activeSquad?.members.find(
    (m) => m.status === "pending",
  );

  const visibleMembers = activeSquad ? activeSquad.members.slice(0, 5) : [];
  const overflowCount = activeSquad
    ? Math.max(0, activeSquad.members.length - 5)
    : 0;

  return (
    <div className="rise space-y-5 pt-3" data-testid="screen-home">
      {/* HERO CARD: Deep Pine Emerald with subtle 5% geometric line pattern */}
      <section
        className="relative overflow-hidden rounded-2xl border border-black/8 bg-[#0E3F32] p-4 text-[#F9F7F2] dark:border-white/10 sm:p-6"
        data-testid="card-home-hero"
      >
        {/* Subtle 5% opacity geometric line pattern */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.055]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="wird-geo-lines"
              width="64"
              height="64"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M32 0 L64 32 L32 64 L0 32 Z M0 0 L64 64 M64 0 L0 64"
                fill="none"
                stroke="#F9F7F2"
                strokeWidth="0.9"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#wird-geo-lines)" />
        </svg>

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F9F7F2]/75">
            <span className="uppercase tracking-[0.18em]">
              As-salamu alaykum
            </span>
            <button
              type="button"
              onClick={() => setCalendarSheetOpen(true)}
              className="ease-quiet underline-offset-4 hover:text-[#F9F7F2] hover:underline"
            >
              {hijriDate}
            </button>
          </div>

          <p className="mt-4 text-xs uppercase tracking-[0.16em] text-[#D6AE68]">
            Today's Wird · {goalLabel}
          </p>

          <div className="mt-1.5 flex items-baseline justify-between gap-4">
            <h1 className="font-display text-2xl leading-tight text-[#F9F7F2] sm:text-3xl">
              {isWirdCompletedToday
                ? "Today's reading is complete."
                : "Return to your quiet portion."}
            </h1>
            {activeSurah && commitment === "1_short_surah" && (
              <span
                dir="rtl"
                translate="no"
                className="font-quran hidden shrink-0 text-3xl text-[#D6AE68] sm:inline"
              >
                {activeSurah.nameArabic}
              </span>
            )}
          </div>

          {/* Warm Brass (#C6923A) Progress Bar */}
          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between text-xs text-[#F9F7F2]/75">
              <span>
                {paused
                  ? "Travel pause active · Streak preserved"
                  : isWirdCompletedToday
                    ? "Completed today"
                    : demo
                      ? "5 of 7 verses read"
                      : "Ready to begin"}
              </span>
              <span className="font-mono text-[#D6AE68]">
                {progressPercent}%
              </span>
            </div>
            <div className="h-[4px] w-full overflow-hidden rounded-full bg-[#F9F7F2]/15">
              <div
                className="ease-quiet h-full rounded-full bg-[#C6923A]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Tactile Ivory CTA -> Opens Read Screen + Share Habit Button */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab("read")}
              data-testid="button-home-continue-reading"
              className="ease-quiet inline-flex items-center gap-2 rounded-full bg-[#F9F7F2] px-5 py-2.5 text-sm font-medium text-[#0E3F32] hover:bg-white"
            >
                {isWirdCompletedToday ? "Revisit Passage" : "Continue Reading"}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              data-testid="button-home-share-habit"
              aria-label="Share daily habit card"
              className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-[#F9F7F2]/20 bg-[#F9F7F2]/10 px-3.5 py-2 text-xs font-medium text-[#F9F7F2] hover:bg-[#F9F7F2]/18"
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Share Habit
            </button>
          </div>
        </div>
      </section>

      {/* COMPACT 2-COLUMN QUICK STATS ROW */}
      <section className="grid grid-cols-2 gap-3.5" data-testid="row-home-stats">
        {/* Left Card: Daily Streak + 1-tap Pause icon -> opens Goal/Pause Sheet */}
        <div className="flex flex-col justify-between rounded-2xl border border-black/8 bg-card p-4 dark:border-white/10 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              <Flame className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
              Streak
            </span>
            <button
              type="button"
              onClick={() => setGoalSheetOpen(true)}
              aria-label="Edit goal or pause streak"
              title="Goal & Travel Pause"
              data-testid="button-home-pause-streak"
              className={cn(
                "ease-quiet flex h-7 w-7 items-center justify-center rounded-full border",
                paused
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-black/8 text-muted-foreground hover:border-primary/40 hover:text-foreground dark:border-white/10",
              )}
            >
              <PauseCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>

          <div className="mt-3">
            <p
              className="font-display text-2xl leading-none text-foreground"
              data-testid="text-home-streak"
            >
              {streakDays} {streakDays === 1 ? "day" : "days"}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {paused
                ? "Excused pause active — streak safe"
                : streakDays >= 1
                  ? "Daily rhythm active"
                  : "Complete today's wird to begin"}
            </p>
          </div>
        </div>

        {/* Right Card: SalahXP Mastery % ring -> taps straight into SalahXP */}
        <button
          type="button"
          onClick={() => setActiveTab("salah")}
          data-testid="card-home-salah-stat"
          className="ease-quiet flex flex-col justify-between rounded-2xl border border-black/8 bg-card p-4 text-left hover:border-primary/40 dark:border-white/10 sm:p-5"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              SalahXP
            </span>
            <ChevronRight
              className="h-3.5 w-3.5 text-muted-foreground"
              strokeWidth={1.5}
            />
          </div>

          <div className="mt-2.5 flex items-center gap-3">
            <MiniRing percent={overallSalahPercent} />
            <p className="text-xs leading-snug text-muted-foreground">
              <span className="block font-medium text-foreground">
                {totalSalahMastered} of {TOTAL_PRAYER_DECK_WORDS} words
              </span>
              <span className="mt-1 block">
                Understand the core words you recite in daily prayer
              </span>
            </p>
          </div>
        </button>
      </section>

      {/* WIRD MILESTONES -> opens the 5-tier prestige vault */}
      <button
        type="button"
        onClick={() => setMilestonesVaultOpen(true)}
        data-testid="card-home-milestones"
        className="ease-quiet flex w-full items-center justify-between gap-3 rounded-2xl border border-black/8 bg-card p-4 text-left hover:border-primary/40 dark:border-white/10 sm:p-5"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            Wird Milestones · {milestones.unlockedCount} of 5
          </p>
          <div className="mt-3 grid w-full grid-cols-5 gap-2">
            {milestones.statuses.map((st) => {
              const meta = MILESTONE_META[st.tier];
              const label: Record<typeof st.tier, string> = {
                daily: "Daily",
                weekly: "7-Day",
                monthly: "30-Day",
                juz: "Para",
                khatam: "Khatam",
              };
              return (
                <span key={st.tier} className="flex min-w-0 flex-col items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-8 w-full items-center justify-center rounded-md border text-[10px] font-medium",
                      st.unlocked
                        ? "border-[#C6923A]/60"
                        : "border-black/10 bg-muted text-muted-foreground dark:border-white/10",
                    )}
                    style={
                      st.unlocked
                        ? {
                            backgroundColor: meta.bg,
                            color: st.tier === "daily" ? "#0E3F32" : "#E5C158",
                          }
                        : undefined
                    }
                  >
                    {st.unlocked ? meta.rank : <Lock className="h-2.5 w-2.5" strokeWidth={2} />}
                  </span>
                  <span className="text-[10px] leading-tight text-muted-foreground">
                    {label[st.tier]}
                  </span>
                </span>
              );
            })}
          </div>
          <p className="mt-2.5 text-xs leading-snug text-muted-foreground">
            {milestones.unlockedCount === 0
              ? "Complete today's wird to unlock your first shareable card"
              : `${milestones.unlockedCount}/5 milestone cards unlocked — tap to view vault`}
          </p>
        </div>
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground"
          strokeWidth={1.5}
        />
      </button>

      {/* KHATAM CIRCLE PULSE STRIP */}
      <button
        type="button"
        onClick={() => setActiveTab("squad")}
        data-testid="card-home-squad-pulse"
        className="ease-quiet flex w-full items-center justify-between gap-4 rounded-2xl border border-black/8 bg-card p-4 text-left hover:border-primary/40 dark:border-white/10 sm:p-5"
      >
        {activeSquad ? (
          <>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                  {activeSquad.name} · {activeSquad.members.length} members ·{" "}
                  {Math.round(activeSquad.khatamPercent)}% of Khatam completed
                </p>
              </div>

              <div className="mt-3 flex items-center gap-2.5">
                <div className="flex items-center -space-x-2">
                  {visibleMembers.map((m) => {
                    const isDone =
                      m.status === "done" || m.status === "covered";
                    const isPending = m.status === "pending";
                    return (
                      <div key={m.id} className="relative">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-card bg-muted text-xs font-medium text-foreground ring-1 ring-black/8 dark:ring-white/10">
                          {m.initials}
                        </span>
                        {isDone ? (
                          <span className="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                          </span>
                        ) : isPending ? (
                          <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-card bg-[#C6923A]" />
                        ) : null}
                      </div>
                    );
                  })}
                  {overflowCount > 0 && (
                    <span
                      data-testid="badge-squad-overflow"
                      className="relative z-10 flex h-9 items-center justify-center rounded-full border-2 border-card bg-primary/10 px-2.5 font-mono text-[11px] font-medium text-primary ring-1 ring-primary/25"
                    >
                      +{overflowCount}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {activeSquad.members.length}{" "}
                  {activeSquad.members.length === 1 ? "member" : "members"}
                </span>
              </div>

              <p className="mt-2.5 text-xs text-muted-foreground">
                {pendingFriend ? (
                  <span className="font-medium text-accent">
                    {pendingFriend.name} needs a Ruku cover →
                  </span>
                ) : (
                  "Everyone in your circle is accounted for today."
                )}
              </p>
            </div>

            <ChevronRight
              className="h-4 w-4 shrink-0 text-muted-foreground"
              strokeWidth={1.5}
            />
          </>
        ) : (
          <>
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/8 bg-muted/60 dark:border-white/10">
                <Users className="h-4 w-4 text-primary" strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Khatam Circle
                </p>
                <p className="text-xs text-muted-foreground">
                  Read Quran together with friends or family — split goals, track shared progress, and cover each other on busy days.
                </p>
              </div>
            </div>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-muted-foreground"
              strokeWidth={1.5}
            />
          </>
        )}
      </button>

      <StoryCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        payload={{ kind: "habit" }}
      />
    </div>
  );
}
