import {
  ArrowUpRight,
  Bell,
  MessageSquareText,
  Moon,
  PauseCircle,
  Sun,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { AppSheet } from "@/components/app-sheet";
import { GoalPicker } from "@/components/goal-picker";
import { PROFILE_NAME_LIMIT, useAppState } from "@/lib/app-state";
import { cn } from "@/lib/utils";

function ProfileNameForm() {
  const { profileName, setProfileName } = useAppState();
  const [name, setName] = useState(profileName);
  const [saved, setSaved] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = name.trim().replace(/\s+/g, " ");
    setProfileName(cleaned);
    setName(cleaned);
    setSaved(true);
  };

  return (
    <form onSubmit={submit} className="space-y-2 border-b border-border pb-4">
      <label htmlFor="profile-name" className="block text-sm font-semibold">
        Your name
      </label>
      <div className="flex gap-2">
        <input
          id="profile-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setSaved(false);
          }}
          autoComplete="nickname"
          dir="auto"
          maxLength={PROFILE_NAME_LIMIT}
          placeholder="Name to show on your cards"
          aria-describedby="profile-name-hint"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-primary/65"
        />
        <button
          type="submit"
          disabled={name === profileName}
          className="min-h-11 shrink-0 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-45"
        >
          Save name
        </button>
      </div>
      <p id="profile-name-hint" className="text-xs text-muted-foreground">
        Shown on Home and on personal share cards.
      </p>
      {saved && (
        <p role="status" className="text-xs font-medium text-primary">
          {profileName ? "Name saved." : "Name removed."}
        </p>
      )}
    </form>
  );
}

function DailyReminderSettings() {
  const { dailyReminder, demo } = useAppState();
  const {
    enabled,
    busy,
    notice,
    supported,
    installFirst,
    available,
    loading,
    schedule,
    enable,
    disable,
    preview,
  } = dailyReminder;
  const description = demo
    ? "Turn on reminders from your personal preferences after leaving Judge Demo Mode."
    : installFirst
      ? "On iPhone or iPad, add Wird al-Quran to your Home Screen and open it there."
      : !supported
        ? "This browser can’t receive Wird reminders."
        : loading && !enabled
          ? "Checking notification availability…"
          : !available && !enabled
            ? "Daily reminders are currently unavailable."
            : schedule
              ? `Daily between ${schedule} if you haven’t finished your goal.`
              : "A daily notification if you haven’t finished your goal.";

  return (
    <section
      aria-labelledby="daily-reminder-title"
      className="rounded-2xl border border-border bg-background p-3.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3
            id="daily-reminder-title"
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <Bell className="size-4 shrink-0 text-primary" aria-hidden="true" />{" "}
            Daily reading reminder
          </h3>
          <p
            id="daily-reminder-description"
            className="mt-1 text-xs leading-relaxed text-muted-foreground"
          >
            {description}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-label="Daily reading reminder"
          aria-describedby="daily-reminder-description"
          aria-checked={!demo && enabled}
          disabled={demo || busy || !supported || (!enabled && !available)}
          onClick={() => void (enabled ? disable() : enable())}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
        >
          <span
            className={cn(
              "relative h-7 w-12 rounded-full border border-border",
              enabled && !demo ? "bg-primary" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute left-1 top-1 size-5 rounded-full bg-card shadow-sm transition-transform motion-reduce:transition-none",
                enabled && !demo && "translate-x-5",
              )}
            />
          </span>
        </button>
      </div>
      {!demo && enabled && (
        <button
          type="button"
          onClick={() => void preview()}
          className="mt-1 min-h-10 rounded-lg text-sm font-semibold text-primary hover:underline"
        >
          Preview notification
        </button>
      )}
      {!demo && (notice || busy) && (
        <p
          role="status"
          className="mt-1 text-xs leading-relaxed text-muted-foreground"
        >
          {busy ? "Updating your reminder…" : notice}
        </p>
      )}
    </section>
  );
}

export function GoalSheet() {
  const {
    goalSheetOpen,
    setGoalSheetOpen,
    goal,
    setGoal,
    paused,
    setPaused,
    theme,
    toggleTheme,
    demo,
    toggleDemo,
  } = useAppState();
  return (
    <AppSheet
      open={goalSheetOpen}
      onOpenChange={setGoalSheetOpen}
      title="Goal & Preferences"
      testId="modal-goal-sheet"
    >
      <div className="space-y-4 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
        {goalSheetOpen && <ProfileNameForm />}
        <GoalPicker value={goal} onChange={setGoal} />
        <DailyReminderSettings />
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3.5">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold">
              <PauseCircle className="size-4 text-primary" /> Excused pause
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Keep your streak safe while you take a break.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Excused pause"
            aria-checked={paused}
            onClick={() => setPaused(!paused)}
            className={cn(
              "relative h-7 w-12 shrink-0 rounded-full border border-border",
              paused ? "bg-primary" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute left-1 top-1 size-5 rounded-full bg-card shadow-sm transition-transform motion-reduce:transition-none",
                paused && "translate-x-5",
              )}
            />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-2 text-xs font-semibold hover:bg-muted"
          >
            {theme === "dark" ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
          <button
            type="button"
            aria-pressed={demo}
            onClick={toggleDemo}
            className={cn(
              "min-h-11 rounded-xl border border-border px-2 text-xs font-semibold hover:bg-muted",
              demo && "border-primary/40 text-primary",
            )}
          >
            {demo ? "Demo Mode On" : "Judge Demo Mode"}
          </button>
        </div>
        <a
          href="https://tally.so/r/WJAP4Q"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-background px-3.5 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <MessageSquareText className="size-4 shrink-0" aria-hidden="true" />
          <span>Send feedback</span>
          <span className="sr-only"> (opens in a new tab)</span>
          <ArrowUpRight
            className="ml-auto size-4 shrink-0"
            aria-hidden="true"
          />
        </a>
      </div>
    </AppSheet>
  );
}
