import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Moon, PauseCircle, Sun, X } from "lucide-react";
import { useAppState, type Commitment } from "@/lib/app-state";
import { cn } from "@/lib/utils";

const COMMITMENT_OPTIONS: Array<{
  id: Commitment;
  label: string;
  desc: string;
}> = [
  { id: "2_rukus", label: "2 Rukus", desc: "Steady daily arc" },
  { id: "3_pages", label: "3 Pages", desc: "Classic Mushaf rhythm" },
  { id: "1_short_surah", label: "1 Short Surah", desc: "Focused daily presence" },
];

export function GoalSheet() {
  const {
    goalSheetOpen,
    setGoalSheetOpen,
    commitment,
    setCommitment,
    paused,
    setPaused,
    theme,
    toggleTheme,
    demo,
    toggleDemo,
  } = useAppState();

  useEffect(() => {
    if (!goalSheetOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setGoalSheetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [goalSheetOpen, setGoalSheetOpen]);

  if (!goalSheetOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Goal and Settings"
      data-testid="modal-goal-sheet"
      onClick={() => setGoalSheetOpen(false)}
    >
      <div
        className="rise max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-black/8 bg-card p-4 dark:border-white/10 sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black/8 pb-4 dark:border-white/10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Daily Rhythm
            </p>
            <h2 className="font-display mt-0.5 text-2xl">Goal &amp; Preferences</h2>
          </div>
          <button
            type="button"
            onClick={() => setGoalSheetOpen(false)}
            aria-label="Close settings"
            data-testid="button-close-goal-sheet"
            className="ease-quiet flex h-8 w-8 items-center justify-center rounded-full border border-black/8 hover:bg-muted dark:border-white/10"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Daily Commitment Picker */}
        <div className="mt-5">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
            Daily Wird Commitment
          </p>
          <div className="mt-2.5 space-y-2">
            {COMMITMENT_OPTIONS.map((opt) => {
              const selected = commitment === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCommitment(opt.id)}
                  data-testid={`button-commitment-${opt.id}`}
                  className={cn(
                    "ease-quiet flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-black/8 bg-background/60 text-foreground hover:border-primary/40 dark:border-white/10",
                  )}
                >
                  <span className="text-sm font-medium">{opt.label}</span>
                  <span
                    className={cn(
                      "text-xs",
                      selected
                        ? "text-primary-foreground/80"
                        : "text-muted-foreground",
                    )}
                  >
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Excused / Travel Pause */}
        <div className="mt-5 rounded-xl border border-black/8 bg-background/60 p-4 dark:border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                <PauseCircle className="h-4 w-4 text-accent" strokeWidth={1.5} />
                Excused / Travel Pause
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Freezes your streak gently without resetting progress.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={paused}
              onClick={() => setPaused(!paused)}
              data-testid="button-travel-pause"
              className={cn(
                "ease-quiet relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border",
                paused
                  ? "border-accent bg-accent"
                  : "border-black/15 bg-muted dark:border-white/15",
              )}
            >
              <span
                className={cn(
                  "ease-quiet inline-block h-4 w-4 rounded-full bg-card",
                  paused ? "translate-x-5" : "translate-x-1",
                )}
              />
            </button>
          </div>
        </div>

        {/* Appearance & Demo Mode (convenient on mobile too) */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="button-sheet-theme"
            className="ease-quiet flex items-center justify-center gap-2 rounded-xl border border-black/8 bg-background/60 px-3 py-2.5 text-xs font-medium hover:border-primary/40 dark:border-white/10"
          >
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            {theme === "dark" ? "Light paper" : "Dark obsidian"}
          </button>

          <button
            type="button"
            onClick={toggleDemo}
            data-testid="button-sheet-demo"
            className={cn(
              "ease-quiet flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium",
              demo
                ? "border-accent bg-accent/10 text-accent"
                : "border-black/8 bg-background/60 text-foreground hover:border-primary/40 dark:border-white/10",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                demo ? "bg-accent" : "bg-muted-foreground/40",
              )}
            />
            {demo ? "Demo Mode On" : "Judge Demo Mode"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
