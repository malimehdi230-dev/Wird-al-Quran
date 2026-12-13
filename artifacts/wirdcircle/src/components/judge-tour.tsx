import { useEffect, useRef, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { SquadDetail } from "@workspace/api-client-react";
import { GoalPicker } from "@/components/goal-picker";
import {
  PROFILE_NAME_LIMIT,
  useAppState,
  type TourName,
} from "@/lib/app-state";
import { cn } from "@/lib/utils";

interface Step {
  target?: string;
  fallbackTarget?: string;
  title: string;
  description: string;
}

const TOURS: Record<TourName, Step[]> = {
  home: [
    {
      title: "Set up your daily Wird",
      description:
        "Add a name for your sample milestone cards and choose how much Quran to read each day.",
    },
    {
      target: "home-progress",
      title: "Your daily reading goal",
      description:
        "See what you’ve read today and how much is left. Start reading here or open Preferences to change your goal.",
    },
    {
      target: "home-streak",
      title: "See your reading streak",
      description:
        "Your reading streak grows each day you complete your Wird. Open it to see the full streak and daily rhythm.",
    },
    {
      target: "home-share",
      title: "Share your streak",
      description:
        "Open Share Studio to preview a card with your progress and the name you chose.",
    },
    {
      target: "home-milestones",
      title: "Wird Milestones",
      description:
        "Find your earned cards here. You can reopen one to share it or download it as a PNG.",
    },
    {
      target: "home-calendar",
      title: "Hijri calendar",
      description:
        "See today’s Hijri date and explore the Wird log for the month.",
    },
  ],
  read: [
    {
      target: "reader-layout",
      title: "Mushaf or Study mode",
      description:
        "Switch between the clean Mushaf view and Study view with translations and word details.",
    },
    {
      target: "reader-browse",
      title: "Find a passage",
      description:
        "Browse by Surah, Para, Ruku, or page and jump straight to any passage.",
    },
    {
      target: "reader-context",
      title: "Open Surah context",
      description:
        "Read the Surah’s background and main themes before you begin. If your passage spans more than one Surah, choose one in the context panel.",
    },
    {
      target: "reader-progress",
      title: "Track today’s Wird",
      description:
        "Watch your daily goal progress fill up as you mark ayat read.",
    },
    {
      target: "reader-companion",
      title: "Ask the Quran Companion",
      description:
        "Ask about the passage you’re reading or switch to Across the Quran for a broader topic.",
    },
    {
      target: "reader-audio",
      fallbackTarget: "reader-layout",
      title: "Listen and explore an ayah",
      description:
        "Use the recitation controls when audio is available. Open an ayah’s options to listen, share it, or ask about it.",
    },
    {
      target: "reader-mark",
      fallbackTarget: "reader-progress",
      title: "Mark ayat read",
      description:
        "Mark shown ayahs read to count them toward your goal and Circle progress.",
    },
  ],
  squad: [
    {
      target: "circle-progress",
      title: "Circle progress",
      description:
        "See how far your Circle has come toward its shared reading goal.",
    },
    {
      target: "circle-members",
      title: "See each member’s progress",
      description:
        "Compare each member’s reading. In Khatam mode you can see who claimed or completed each Para.",
    },
    {
      target: "circle-assignments",
      title: "Para assignments",
      description:
        "Claim a Para and read it together. Completed Paras count toward the Khatam.",
    },
    {
      target: "circle-invite",
      fallbackTarget: "circle-progress",
      title: "Invite others",
      description:
        "Copy the Circle code or invite link so friends and family can join.",
    },
    {
      target: "circle-settings",
      fallbackTarget: "circle-progress",
      title: "Manage your Circle",
      description:
        "Circle settings lets members leave and hosts remove members or delete the Circle. Use Share on the Circle card to share your group’s progress.",
    },
  ],
  "circle-create": [
    {
      target: "circle-create-name",
      title: "Name your Circle",
      description:
        "Give your Circle a name. This appears on the Circle progress card and invite.",
    },
    {
      target: "circle-create-mode",
      title: "Choose a goal mode",
      description:
        "Pick a full 30-Para Khatam or a shared daily goal for all members.",
    },
    {
      target: "circle-create-submit",
      title: "Create the Circle",
      description:
        "Create the Circle and copy its invite code to bring others in.",
    },
  ],
  "circle-join": [
    {
      target: "circle-join-code",
      title: "Enter the join code",
      description: "Paste the code shared by the Circle host, like NOOR24.",
    },
    {
      target: "circle-join-name",
      title: "Set your display name",
      description:
        "This name is shown to other Circle members alongside your reading totals.",
    },
    {
      target: "circle-join-submit",
      title: "Join the Circle",
      description:
        "Join the Circle to claim a Para and share your reading progress.",
    },
  ],
};

const EMPTY_CIRCLE_GUIDE: Step[] = [
  {
    target: "circle-open-create",
    title: "Create a Circle",
    description:
      "Start a 30-Para Khatam or set a shared daily reading goal. Your Circle will get a code you can share.",
  },
  {
    target: "circle-open-join",
    title: "Join a Circle",
    description:
      "Enter a code and the name you want members to see alongside your progress.",
  },
];

const SHARED_CIRCLE_GUIDE = TOURS.squad.map((step) =>
  step.target === "circle-assignments"
    ? {
        target: "circle-shared-goal",
        title: "Read toward a shared goal",
        description:
          "Everyone works toward the same daily target. Marks in the reader update your Circle’s progress.",
      }
    : step,
);

const GUIDE_NAME: Record<TourName, string> = {
  home: "Home guide",
  read: "Read guide",
  squad: "Circle guide",
  "circle-create": "Create Circle guide",
  "circle-join": "Join Circle guide",
};

function Walkthrough({ tour, circleMode }: { tour: TourName; circleMode?: NonNullable<SquadDetail["goalMode"]> }) {
  const { closeTour, demo, goal, setGoal, profileName, setProfileName } =
    useAppState();
  const steps =
    tour !== "squad"
      ? TOURS[tour]
      : !circleMode
        ? EMPTY_CIRCLE_GUIDE
        : circleMode === "khatam"
          ? TOURS.squad
          : SHARED_CIRCLE_GUIDE;
  const [index, setIndex] = useState(0);
  const [name, setName] = useState(profileName);
  const [draftGoal, setDraftGoal] = useState(goal);
  const [spotlight, setSpotlight] = useState<DOMRect | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef(
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const step = steps[index];
  const setup = tour === "home" && index === 0;
  const last = index === steps.length - 1;

  useEffect(() => {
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
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("scroll", schedule, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [step]);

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
    closeTour();
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) closeTour();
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
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const formField =
              tour === "circle-create"
                ? "circle-create-name"
                : tour === "circle-join"
                  ? "circle-join-code"
                  : undefined;
            const target = formField
              ? document.querySelector<HTMLElement>(
                  `[data-tour-target="${formField}"]`,
                )
              : returnFocus.current?.isConnected
                ? returnFocus.current
                : document.querySelector<HTMLElement>(
                    '[data-testid="button-screen-guide"]',
                  );
            target?.focus({ preventScroll: true });
          }}
          onPointerDownOutside={(event) => event.preventDefault()}
          className={cn(
            "fixed inset-x-4 z-[51] mx-auto max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-2xl border border-primary/20 bg-card p-4 text-card-foreground shadow-2xl outline-none sm:p-5",
            setup || !spotlight
              ? "top-1/2 max-w-md -translate-y-1/2"
              : spotlight && spotlight.bottom > window.innerHeight * 0.58
                ? "top-[max(1rem,env(safe-area-inset-top))] max-w-sm"
                : "bottom-[max(1rem,env(safe-area-inset-bottom))] max-w-sm",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-primary">
              {GUIDE_NAME[tour]} · {index + 1} of {steps.length}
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
              {setup && !demo
                ? "Add the name you want on your milestone cards and choose how much Quran to read each day."
                : step.description}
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
            {setup && demo && (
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
                {setup ? "Save and continue" : last ? "Done" : "Next"}
                {last ? (
                  <Check className="size-4" aria-hidden="true" />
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

export function JudgeTour({ circleMode }: { circleMode?: NonNullable<SquadDetail["goalMode"]> }) {
  const { tour } = useAppState();
  return tour ? <Walkthrough key={tour + (circleMode ?? "")} tour={tour} circleMode={circleMode} /> : null;
}
