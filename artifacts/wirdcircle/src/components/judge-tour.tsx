import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { useAppState, type NavTab } from "@/lib/app-state";
import { cn } from "@/lib/utils";

const steps: {
  tab: NavTab;
  target: string;
  title: string;
  description: string;
}[] = [
  {
    tab: "home",
    target: "home-goal",
    title: "Set your daily Wird",
    description:
      "Open preferences to choose how much Quran you want to read each day. Add your name there to personalize your milestone cards.",
  },
  {
    tab: "read",
    target: "reader-browse",
    title: "Find a passage and start reading",
    description:
      "Browse by Surah, Para, or Ruku. Mark ayat as read to count them toward your daily Wird.",
  },
  {
    tab: "read",
    target: "reader-companion",
    title: "Ask the Quran Companion",
    description:
      "Ask about the passage on screen or explore a question across the Quran. Open ayah references from the answer to read them in context.",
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
  const { setActiveTab, closeJudgeTour } = useAppState();
  const [index, setIndex] = useState(0);
  const [spotlight, setSpotlight] = useState<DOMRect | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    setActiveTab(step.tab);
    setSpotlight(null);
    let frame = 0;
    let anchor: HTMLElement | null = null;
    function locate() {
      const target = document.querySelector<HTMLElement>(
        `[data-tour-target="${step.target}"]`,
      );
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

  function advance() {
    if (!last) {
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
          className={cn("fixed inset-0 z-[60]", !spotlight && "bg-black/65")}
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
            next.current?.focus();
          }}
          onPointerDownOutside={(event) => event.preventDefault()}
          className={cn(
            "fixed inset-x-4 z-[61] mx-auto max-w-sm rounded-2xl border border-primary/20 bg-card p-4 text-card-foreground shadow-2xl sm:p-5",
            spotlight && spotlight.bottom > window.innerHeight * 0.58
              ? "top-[max(1rem,env(safe-area-inset-top))]"
              : "bottom-[max(1rem,env(safe-area-inset-bottom))]",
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
            <Dialog.Title className="font-display text-3xl leading-none">
              {step.title}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {step.description}
            </Dialog.Description>
          </div>
          <div className="mt-4 flex items-center justify-end gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => {
                  setIndex(index - 1);
                  if (index === 1) next.current?.focus();
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold hover:bg-muted"
              >
                <ArrowLeft className="size-4" aria-hidden="true" /> Back
              </button>
            )}
            <button
              ref={next}
              type="button"
              onClick={advance}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              {last ? "Start reading" : "Next"}
              {last ? (
                <BookOpen className="size-4" aria-hidden="true" />
              ) : (
                <ArrowRight className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function JudgeTour() {
  const { demo, judgeTourOpen } = useAppState();
  return demo && judgeTourOpen ? <Walkthrough /> : null;
}
