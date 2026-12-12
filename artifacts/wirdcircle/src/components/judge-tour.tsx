import { useEffect, useRef, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { GoalPicker } from "@/components/goal-picker";
import { PROFILE_NAME_LIMIT, useAppState, type NavTab } from "@/lib/app-state";
import { cn } from "@/lib/utils";

const steps: {
  tab: NavTab;
  target?: string;
  fallbackTarget?: string;
  title: string;
  description: string;
}[] = [
  {
    tab: "home",
    title: "Set up your daily Wird",
    description:
      "Set the name that appears on your sample milestone cards and choose what you want to read each day.",
  },
  {
    tab: "read",
    target: "reader-browse",
    title: "Find a passage",
    description:
      "Browse by Surah, Para, Ruku, or page. The demo starts in Al-Fatihah so you can try a short reading session.",
  },
  {
    tab: "read",
    target: "reader-mark",
    fallbackTarget: "reader-progress",
    title: "Log your reading",
    description:
      "Use Mark shown ayahs read at the end of the passage, or open an ayah’s menu to mark up to that point. Your progress counts toward the goal you chose.",
  },
  {
    tab: "read",
    target: "reader-companion",
    title: "Ask the Quran Companion",
    description:
      "Try a question about Al-Fatihah or switch to Across the Quran and ask about patience. Tap an ayah reference to jump to it.",
  },
  {
    tab: "squad",
    target: "circle-progress",
    title: "Read together in a Circle",
    description:
      "See your Circle’s progress and copy the invite to bring others in. Open Settings to leave the Circle or manage it as host.",
  },
  {
    tab: "squad",
    target: "circle-assignments",
    title: "Split the 30 Paras",
    description:
      "Claim an available Para. As you mark ayat as read in your assignment, the Circle can see your progress.",
  },
  {
    tab: "home",
    target: "home-milestones",
    title: "Share your milestones",
    description:
      "A share card opens when you reach a goal. Reopen any earned card in Wird Milestones to share or download it.",
  },
];

function Walkthrough() {
  const {
    setActiveTab,
    closeJudgeTour,
    goal,
    setGoal,
    profileName,
    setProfileName,
  } = useAppState();
  const [index, setIndex] = useState(0);
  const [name, setName] = useState(profileName);
  const [draftGoal, setDraftGoal] = useState(goal);
  const [spotlight, setSpotlight] = useState<DOMRect | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const step = steps[index];
  const setup = index === 0;
  const last = index === steps.length - 1;

  useEffect(() => {
    setActiveTab(step.tab);
    setSpotlight(null);
    if (!step.target) return;
    let frame = 0;
    let anchor: HTMLElement | null = null;
    function locate() {
      const mark = document.querySelector<HTMLElement>(
        `[data-tour-target="${step.target}"]`,
      );
      const target =
        mark ??
        (step.fallbackTarget
          ? document.querySelector<HTMLElement>(
              `[data-tour-target="${step.fallbackTarget}"]`,
            )
          : null);
      if (!target) {
        anchor = null;
        setSpotlight(null);
        return;
      }
      if (anchor !== target) {
        anchor = target;
        target.scrollIntoView({ block: "center", behavior: "instant" });
      }
      const { left, right, top, bottom } = target.getBoundingClientRect();
      const x = Math.max(4, left - 5);
      const y = Math.max(4, top - 5);
      const width = Math.min(window.innerWidth - 4, right + 5) - x;
      const height = Math.min(window.innerHeight - 4, bottom + 5) - y;
      setSpotlight(
        width > 0 && height > 0 ? new DOMRect(x, y, width, height) : null,
      );
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(locate);
    }
    const main = document.querySelector("main");
    const observer = new MutationObserver(schedule);
    if (main) observer.observe(main, { childList: true, subtree: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [setActiveTab, step]);

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!last) {
      if (setup) {
        setProfileName(name);
        setGoal(draftGoal);
      }
      setIndex(index + 1);
      return;
    }
    setActiveTab("read");
    window.scrollTo({ top: 0, behavior: "instant" });
    closeJudgeTour();
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) closeJudgeTour();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className={cn("fixed inset-0 z-50", !spotlight && "bg-black/65")}
        >
          {spotlight && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed rounded-xl border-2 border-wird-gold shadow-[0_0_0_200vmax_rgb(0_0_0/0.65)]"
              style={{
                left: spotlight.x,
                top: spotlight.y,
                width: spotlight.width,
                height: spotlight.height,
              }}
            />
          )}
        </Dialog.Overlay>
        <Dialog.Content
          data-testid="judge-tour"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            title.current?.focus();
          }}
          onPointerDownOutside={(event) => event.preventDefault()}
          className={cn(
            "fixed inset-x-4 z-[51] mx-auto max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-2xl border border-primary/20 bg-card p-4 text-card-foreground shadow-2xl outline-none sm:p-5",
            setup
              ? "top-1/2 max-w-md -translate-y-1/2"
              : spotlight && spotlight.bottom > window.innerHeight * 0.58
                ? "top-[max(1rem,env(safe-area-inset-top))] max-w-sm"
                : "bottom-[max(1rem,env(safe-area-inset-bottom))] max-w-sm",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-primary">
              Judge Demo · {index + 1} of {steps.length}
            </span>
            <Dialog.Close className="-mr-2 min-h-11 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:text-foreground">
              Skip tour
            </Dialog.Close>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <Dialog.Title
              ref={title}
              tabIndex={-1}
              className="font-display text-3xl leading-none outline-none"
            >
              {step.title}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {step.description}
            </Dialog.Description>
          </div>
          <form onSubmit={advance}>
            {setup && (
              <div className="my-4 space-y-4 rounded-xl border border-border bg-muted/20 p-3 sm:p-4">
                <div className="space-y-2">
                  <label
                    htmlFor="judge-demo-name"
                    className="block text-sm font-semibold"
                  >
                    Your name{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="judge-demo-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={PROFILE_NAME_LIMIT}
                    autoComplete="nickname"
                    placeholder="e.g. Amina"
                    dir="auto"
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-primary/65"
                  />
                </div>
                <GoalPicker value={draftGoal} onChange={setDraftGoal} />
              </div>
            )}
            {setup && (
              <p className="text-xs text-muted-foreground">
                These settings apply to your demo session.
              </p>
            )}
            <div className="mt-4 flex items-center justify-end gap-2">
              {!setup && (
                <button
                  type="button"
                  onClick={() => {
                    setIndex(index - 1);
                    if (index === 1) title.current?.focus();
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold hover:bg-muted"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" /> Back
                </button>
              )}
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                {setup ? "Save and continue" : last ? "Start reading" : "Next"}
                {last ? (
                  <BookOpen className="size-4" aria-hidden="true" />
                ) : (
                  <ArrowRight className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function JudgeTour() {
  const { demo, judgeTourOpen } = useAppState();
  return demo && judgeTourOpen ? <Walkthrough /> : null;
}
