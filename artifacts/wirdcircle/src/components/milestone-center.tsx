import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Lock, X } from "lucide-react";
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
  const { demo, wirdCompletedToday, milestonesVaultOpen, setMilestonesVaultOpen } =
    useAppState();
  const { statuses, cardData, currentStreak, juzCompleted, squadReady, unlockedCount } =
    useMilestones();

  const [sharePayload, setSharePayload] = useState<StoryCardPayload | null>(null);

  const celebrate = (tier: MilestoneTier) => {
    setSharePayload((prev) => {
      if (
        prev?.kind === "milestone" &&
        prev.celebrate &&
        MILESTONE_META[prev.tier].rank >= MILESTONE_META[tier].rank
      ) {
        return prev;
      }
      return { kind: "milestone", tier, celebrate: true };
    });
  };

  // Daily / Weekly / Monthly: fire when today's Wird flips to complete
  const prevWird = useRef(wirdCompletedToday);
  useEffect(() => {
    if (!prevWird.current && wirdCompletedToday) {
      const s = currentStreak;
      const tier: MilestoneTier =
        s > 0 && s % 30 === 0 ? "monthly" : s > 0 && s % 7 === 0 ? "weekly" : "daily";
      celebrate(tier);
    }
    prevWird.current = wirdCompletedToday;
  }, [wirdCompletedToday, currentStreak]);

  // Juz / Khatam: fire when the circle crosses a Para boundary
  const prevJuz = useRef<{ demo: boolean; juz: number } | null>(null);
  useEffect(() => {
    if (!squadReady) return;
    const prev = prevJuz.current;
    if (prev && prev.demo === demo && juzCompleted > prev.juz) {
      celebrate(juzCompleted >= 30 ? "khatam" : "juz");
    }
    prevJuz.current = { demo, juz: juzCompleted };
  }, [juzCompleted, demo, squadReady]);

  const openTier = (tier: MilestoneTier) => {
    setSharePayload({ kind: "milestone", tier });
  };

  useEffect(() => {
    if (!milestonesVaultOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sharePayload) setMilestonesVaultOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [milestonesVaultOpen, sharePayload, setMilestonesVaultOpen]);

  const vault =
    milestonesVaultOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Wird Milestones"
            data-testid="modal-milestones-vault"
            onClick={() => setMilestonesVaultOpen(false)}
          >
            <div
            className="rise max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-black/8 bg-card dark:border-white/10 sm:rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-black/8 px-5 py-4 dark:border-white/10">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    {demo
                      ? "Judge Demo Mode · All tiers unlocked"
                      : `${unlockedCount} of 5 unlocked`}
                  </p>
                  <h2 className="font-display text-2xl leading-tight text-foreground">
                    Wird Milestones
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Each higher achievement unlocks a richer card. Tap an
                    unlocked card to share it.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMilestonesVaultOpen(false)}
                  aria-label="Close milestones"
                  data-testid="button-close-milestones"
                  className="ease-quiet flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/8 bg-background hover:bg-muted dark:border-white/10"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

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
                        <div
                          className={cn(
                            !st.unlocked && "opacity-35 grayscale",
                          )}
                        >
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
                      <p className="mt-2.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                        Tier {meta.rank}
                      </p>
                      <p className="text-sm font-medium text-foreground">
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
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {vault}
      <StoryCardModal
        open={sharePayload !== null}
        onClose={() => setSharePayload(null)}
        payload={sharePayload}
      />
    </>
  );
}
