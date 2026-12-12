import { lazy, Suspense, useEffect } from "react";
import {
  BookOpen,
  Calendar,
  Compass,
  Home as HomeIcon,
  Moon,
  SlidersHorizontal,
  Sun,
  Users,
} from "lucide-react";
import { useAppState, type NavTab } from "@/lib/app-state";
import { HomeScreen } from "@/components/home-screen";
import { GoalSheet } from "@/components/goal-sheet";
import { HijriCalendarSheet } from "@/components/hijri-calendar-sheet";
import { MilestoneCenter } from "@/components/milestone-center";
import { cn } from "@/lib/utils";

const ReadScreen = lazy(() =>
  import("@/components/read-screen").then((module) => ({
    default: module.ReadScreen,
  })),
);
const SquadScreen = lazy(() =>
  import("@/components/squad-screen").then((module) => ({
    default: module.SquadScreen,
  })),
);
const JudgeTour = lazy(() =>
  import("@/components/judge-tour").then((module) => ({
    default: module.JudgeTour,
  })),
);
const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  screenTitle: string;
  icon: typeof HomeIcon;
}> = [
  { id: "home", label: "Home", screenTitle: "Today", icon: HomeIcon },
  { id: "read", label: "Read", screenTitle: "Read", icon: BookOpen },
  { id: "squad", label: "Circle", screenTitle: "Circle", icon: Users },
];

function FirstVisitGuide() {
  const {
    activeTab,
    demo,
    tour,
    startTour,
    goalSheetOpen,
    calendarSheetOpen,
    milestonesVaultOpen,
  } = useAppState();
  useEffect(() => {
    if (
      demo &&
      !tour &&
      !goalSheetOpen &&
      !calendarSheetOpen &&
      !milestonesVaultOpen
    ) {
      startTour(activeTab);
    }
  }, [
    activeTab,
    calendarSheetOpen,
    demo,
    goalSheetOpen,
    milestonesVaultOpen,
    startTour,
    tour,
  ]);
  return null;
}

export default function Home() {
  const {
    theme,
    toggleTheme,
    demo,
    toggleDemo,
    activeTab,
    setActiveTab,
    startTour,
    tour,
    closeTour,
    hijriDate,
    hijriShortDate,
    setGoalSheetOpen,
    setCalendarSheetOpen,
  } = useAppState();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  useEffect(() => {
    if (
      tour &&
      tour !== activeTab &&
      !(
        activeTab === "squad" &&
        (tour === "circle-create" || tour === "circle-join")
      )
    ) {
      closeTour();
    }
  }, [activeTab, closeTour, tour]);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-[100dvh] bg-background text-foreground md:flex">
      {/* DESKTOP FIXED LEFT SIDEBAR (224px wide, >= 768px) */}
      <aside
        className="hidden bg-wird-cover text-cover-ink md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-56 md:flex-col md:justify-between md:px-4 md:py-6"
        data-testid="sidebar-desktop"
      >
        <div>
          <div className="flex items-center gap-2.5 px-3 pb-7">
            <BookOpen
              className="size-5 shrink-0 text-wird-gold"
              aria-hidden="true"
            />
            <span
              className="font-display text-2xl tracking-tight"
              data-testid="text-wordmark"
            >
              Wird al-Quran
            </span>
          </div>

          <nav className="space-y-1" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  data-testid={`nav-desktop-${item.id}`}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "ease-quiet flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-wird-gold",
                    isActive
                      ? "bg-wird-gold text-wird-gold-ink"
                      : "text-cover-ink/85 hover:bg-cover-ink/12 hover:text-cover-ink",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Stack: Dark/Light Toggle + Judge Demo Mode Pill Switch */}
        <div className="space-y-2 border-t border-cover-ink/20 pt-4">
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="button-theme"
            className="ease-quiet flex min-h-11 w-full items-center justify-between rounded-xl border border-cover-ink/25 px-3.5 py-2 text-xs font-medium hover:bg-cover-ink/12 focus-visible:outline-2 focus-visible:outline-wird-gold"
          >
            <span className="inline-flex items-center gap-2">
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleDemo}
            aria-pressed={demo}
            data-testid="button-demo"
            className={cn(
              "ease-quiet flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-wird-gold",
              demo
                ? "border-wird-gold bg-wird-gold/12 text-wird-gold"
                : "border-cover-ink/25 text-cover-ink/85 hover:bg-cover-ink/12",
            )}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  demo ? "bg-wird-gold" : "bg-cover-ink/55",
                )}
              />
              Judge Demo Mode
            </span>
            <span className="font-mono text-[10px] uppercase">
              {demo ? "On" : "Off"}
            </span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <div className="flex min-h-[100dvh] flex-1 flex-col md:pl-56">
        {/* ULTRA-SLIM TOP APP BAR (56px = h-14) */}
        <header
          className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-md sm:px-6"
          data-testid="topbar-app"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xl text-foreground md:text-2xl">
              {activeTab === "home" && (
                <span className="md:hidden">Wird al-Quran</span>
              )}
              <span
                className={
                  activeTab === "home" ? "hidden md:inline" : undefined
                }
              >
                {currentNav.screenTitle}
              </span>
            </span>
            {activeTab !== "home" && (
              <button
                type="button"
                onClick={() => setCalendarSheetOpen(true)}
                data-testid="button-hijri-date-desktop"
                aria-label="Open Islamic Calendar and Wird Log"
                className="ease-quiet hidden items-center gap-1.5 rounded-full border border-black/8 bg-card/80 px-2.5 py-1 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground dark:border-white/10 sm:inline-flex"
              >
                <Calendar className="h-3 w-3 text-primary" strokeWidth={1.5} />
                <span>{hijriDate}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Tappable Hijri date on mobile */}
            {activeTab !== "home" && (
              <button
                type="button"
                onClick={() => setCalendarSheetOpen(true)}
                data-testid="button-hijri-date-mobile"
                aria-label="Open Islamic Calendar and Wird Log"
                className="ease-quiet inline-flex items-center gap-1 rounded-full border border-black/8 bg-card/80 px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/40 dark:border-white/10 sm:hidden"
              >
                <Calendar className="h-3 w-3 text-primary" strokeWidth={1.5} />
                <span>{hijriShortDate}</span>
              </button>
            )}

            {demo && (
              <button
                type="button"
                onClick={() => startTour(activeTab, true)}
                aria-label={`Open ${currentNav.label} guide`}
                data-testid="button-screen-guide"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-2.5 text-xs font-semibold text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Compass className="size-4" aria-hidden="true" />
                Guide
              </button>
            )}

            {/* Quick Judge Demo Pill on Mobile so judges can test in 1 tap */}
            <button
              type="button"
              onClick={toggleDemo}
              aria-pressed={demo}
              data-testid="button-demo-mobile"
              className={cn(
                "ease-quiet inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium md:hidden",
                demo
                  ? "border-accent bg-accent/12 text-accent"
                  : "border-black/8 text-muted-foreground dark:border-white/10",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  demo ? "bg-accent" : "bg-muted-foreground/40",
                )}
              />
              Demo
            </button>

            <button
              type="button"
              onClick={() => setGoalSheetOpen(true)}
              aria-label="Daily goal and settings"
              data-testid="button-topbar-settings"
              className="ease-quiet grid size-11 place-items-center rounded-full border border-border bg-card text-foreground hover:border-primary/40"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </header>

        {/* ACTIVE SCREEN */}
        <main
          className={cn(
            "mx-auto w-full flex-1 px-3 py-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-5 md:px-6 md:py-6 md:pb-6",
            activeTab === "read" ? "max-w-[42rem]" : "max-w-2xl",
          )}
        >
          <Suspense
            fallback={
              <p role="status" className="p-4 text-sm text-muted-foreground">
                Loading {currentNav.label}…
              </p>
            }
          >
            <div key={activeTab} className="rise">
              {activeTab === "home" && <HomeScreen />}
              {activeTab === "read" && <ReadScreen />}
              {activeTab === "squad" && <SquadScreen />}
              <FirstVisitGuide />
            </div>
          </Suspense>
        </main>
      </div>

      {/* MOBILE FIXED BOTTOM TAB BAR (< 768px) */}
      <nav
        aria-label="Bottom navigation"
        data-testid="tabbar-mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-3 border-t border-cover-ink/15 bg-wird-cover pb-[env(safe-area-inset-bottom)] text-cover-ink md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              data-testid={`nav-mobile-${item.id}`}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "ease-quiet flex flex-col items-center justify-center gap-1 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-wird-gold",
                isActive ? "text-wird-gold" : "text-cover-ink/80",
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-12 place-items-center rounded-xl",
                  isActive && "bg-wird-gold text-wird-gold-ink",
                )}
              >
                <Icon
                  className="size-5"
                  strokeWidth={isActive ? 2 : 1.5}
                  aria-hidden="true"
                />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* CLEAN GOAL & TRAVEL PAUSE SHEET + ISLAMIC CALENDAR SHEET */}
      <GoalSheet />
      <HijriCalendarSheet />
      <MilestoneCenter />
      {demo && tour && tour !== "circle-create" && tour !== "circle-join" && (
        <Suspense fallback={null}>
          <JudgeTour />
        </Suspense>
      )}
    </div>
  );
}
