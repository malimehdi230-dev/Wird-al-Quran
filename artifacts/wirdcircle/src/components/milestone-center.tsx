import { useEffect, useRef, useState } from "react";
import { AppSheet } from "@/components/app-sheet";
import { Lock } from "lucide-react";
import { useAppState } from "@/lib/app-state";
import {
  MILESTONE_META,
  useMilestones,
  type MilestoneTier,
} from "@/lib/milestones";
import { MilestoneCardThumb } from "@/components/milestone-cards";
import {
  StoryCardModal,
  type StoryCardPayload,
} from "@/components/story-card-modal";
import { cn } from "@/lib/utils";

/**
 * Global milestone layer: watches for newly earned milestones (Daily Wird,
 * 7/30-day streaks, Juz and Khatam completion) and pops the matching card in
 * the Share Studio. Also renders the Milestones vault gallery.
 */
export function MilestoneCenter() {
  const {
    demo,
    todayKey,
    wirdCompletedToday,
    milestonesVaultOpen,
    setMilestonesVaultOpen,
    goalSheetOpen,
    calendarSheetOpen,
  } = useAppState();
  const { statuses, cardData, bestStreak, juzCompleted, unlockedCount } =
    useMilestones();

  const [sharePayload, setSharePayload] = useState<StoryCardPayload | null>(
    null,
  );

  const previousProgress = useRef({
    demo,
    todayKey,
    wirdCompletedToday,
    bestStreak,
    juzCompleted,
  });
  useEffect(() => {
    const before = previousProgress.current;
    previousProgress.current = {
      demo,
      todayKey,
      wirdCompletedToday,
      bestStreak,
      juzCompleted,
    };
    if (before.demo !== demo) return;

    const daily =
      wirdCompletedToday &&
      (before.todayKey !== todayKey || !before.wirdCompletedToday);
    const para = juzCompleted > before.juzCompleted;
    // Demo history is available for browsing the gallery. It should not
    // turn a daily check-in into a newly earned weekly or monthly streak.
    const weekly = daily && !demo && before.bestStreak < 7 && bestStreak >= 7;
    const monthly =
      daily && !demo && before.bestStreak < 30 && bestStreak >= 30;
    let tier: MilestoneTier | undefined;
    if (para) tier = juzCompleted === 30 ? "khatam" : "juz";
    else if (monthly) tier = "monthly";
    else if (weekly) tier = "weekly";
    else if (daily) tier = "daily";

    if (tier) {
      const earned = { kind: "milestone", tier, celebrate: true } as const;
      setSharePayload((openCard) => openCard ?? earned);
    }
  }, [demo, todayKey, wirdCompletedToday, bestStreak, juzCompleted]);

  const openTier = (tier: MilestoneTier) => {
    setMilestonesVaultOpen(false);
    setSharePayload({ kind: "milestone", tier });
  };

  const vault = (
    <AppSheet
      open={milestonesVaultOpen && !sharePayload}
      onOpenChange={setMilestonesVaultOpen}
      title="Wird Milestones"
      description={
        demo
          ? "Judge Demo Mode · All tiers unlocked"
          : unlockedCount + " of 5 unlocked"
      }
      testId="modal-milestones-vault"
      width="max-w-2xl"
    >
      <div className="overflow-y-auto overscroll-contain">
        <div
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 py-5"
          data-testid="gallery-milestones"
        >
          {statuses.map((st) => {
            const meta = MILESTONE_META[st.tier];
            return (
              <div key={st.tier} className="w-[168px] shrink-0 snap-start">
                <button
                  type="button"
                  disabled={!st.unlocked}
                  onClick={() => openTier(st.tier)}
                  data-testid={`button-open-milestone-${st.tier}`}
                  aria-label={
                    st.unlocked
                      ? `Open ${meta.title} card`
                      : `${meta.title} locked: ${st.progressLabel}`
                  }
                  className={cn(
                    "ease-quiet relative block overflow-hidden rounded-xl border border-black/10 dark:border-white/12",
                    st.unlocked
                      ? "hover:-translate-y-0.5 hover:border-primary/50"
                      : "cursor-not-allowed",
                  )}
                >
                  <div className={cn(!st.unlocked && "opacity-35 grayscale")}>
                    <MilestoneCardThumb
                      tier={st.tier}
                      data={cardData}
                      width={168}
                    />
                  </div>
                  {!st.unlocked && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white">
                        <Lock className="h-4 w-4" strokeWidth={1.5} />
                      </span>
                    </span>
                  )}
                </button>
                <p className="mt-2.5 text-sm font-medium text-foreground">
                  {meta.title}
                </p>
                {st.unlocked ? (
                  <p className="text-[11px] text-primary">
                    Unlocked · tap to share
                  </p>
                ) : (
                  <div className="mt-1">
                    <div className="h-[3px] w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-[#C6923A]"
                        style={{ width: `${Math.round(st.progress * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                      {st.progressLabel}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppSheet>
  );

  return (
    <>
      {vault}
      <StoryCardModal
        open={sharePayload !== null && !goalSheetOpen && !calendarSheetOpen}
        onClose={() => setSharePayload(null)}
        payload={sharePayload}
      />
    </>
  );
}
