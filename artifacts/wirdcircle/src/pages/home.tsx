import {
  BookOpen,
  Calendar,
  Home as HomeIcon,
  Moon,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { useAppState, type NavTab } from "@/lib/app-state";
import { HomeScreen } from "@/components/home-screen";
import { ReadScreen } from "@/components/read-screen";
import { SquadScreen } from "@/components/squad-screen";
import { SalahXP } from "@/components/salah-xp";
import { GoalSheet } from "@/components/goal-sheet";
import { HijriCalendarSheet } from "@/components/hijri-calendar-sheet";
import { MilestoneCenter } from "@/components/milestone-center";
import { cn } from "@/lib/utils";

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  screenTitle: string;
  icon: typeof HomeIcon;
}> = [
  { id: "home", label: "Home", screenTitle: "Today", icon: HomeIcon },
  { id: "read", label: "Read", screenTitle: "Read", icon: BookOpen },
  { id: "squad", label: "Circle", screenTitle: "Circle", icon: Users },
  { id: "salah", label: "SalahXP", screenTitle: "SalahXP", icon: Sparkles },
];

export default function Home() {
  const {
    theme,
    toggleTheme,
    demo,
    toggleDemo,
    activeTab,
    setActiveTab,
    hijriDate,
    hijriShortDate,
    setGoalSheetOpen,
    setCalendarSheetOpen,
  } = useAppState();

  const currentNav =
    NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-[100dvh] bg-background text-foreground md:flex">
      {/* DESKTOP FIXED LEFT SIDEBAR (224px wide, >= 768px) */}
      <aside
        className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-56 md:flex-col md:justify-between md:border-r md:border-black/8 md:bg-card/80 md:px-4 md:py-6 dark:md:border-white/10"
        data-testid="sidebar-desktop"
      >
        <div>
          <div className="px-3 pb-6">
            <span
              className="font-display text-2xl tracking-tight text-foreground"
              data-testid="text-wordmark"
            >
              Wird al-Quran
            </span>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Quiet daily presence
            </p>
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
                    "ease-quiet flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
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
        <div className="space-y-2 border-t border-black/8 pt-4 dark:border-white/10">
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="button-theme"
            className="ease-quiet flex w-full items-center justify-between rounded-xl border border-black/8 bg-background/70 px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 dark:border-white/10"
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
              "ease-quiet flex w-full items-center justify-between rounded-full border px-3.5 py-2 text-xs font-medium",
              demo
                ? "border-accent bg-accent/12 text-accent"
                : "border-black/8 bg-background/70 text-muted-foreground hover:text-foreground dark:border-white/10",
            )}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  demo ? "bg-accent" : "bg-muted-foreground/40",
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
          className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-black/8 bg-[#FAF8F5]/90 px-4 backdrop-blur-md dark:border-white/10 dark:bg-[#0E1110]/90 sm:px-6"
          data-testid="topbar-app"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xl text-foreground md:text-2xl">
              {currentNav.screenTitle}
            </span>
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
          </div>

          <div className="flex items-center gap-2">
            {/* Tappable Hijri date on mobile */}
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
              className="ease-quiet flex h-9 w-9 items-center justify-center rounded-full border border-black/8 bg-card text-foreground hover:border-primary/40 dark:border-white/10"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </header>

        {/* ACTIVE SCREEN */}
        <main className="mx-auto w-full max-w-xl flex-1 px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-6">
          <div key={activeTab} className="rise">
            {activeTab === "home" && <HomeScreen />}
            {activeTab === "read" && <ReadScreen />}
            {activeTab === "squad" && <SquadScreen />}
            {activeTab === "salah" && <SalahXP />}
          </div>
        </main>
      </div>

      {/* MOBILE FIXED BOTTOM TAB BAR (< 768px) */}
      <nav
        aria-label="Bottom navigation"
        data-testid="tabbar-mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-4 border-t border-black/8 bg-[#FAF8F5]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#0E1110]/90 md:hidden"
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
                "ease-quiet flex flex-col items-center justify-center gap-1 text-[11px] font-medium",
                isActive ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2 : 1.5} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* CLEAN GOAL & TRAVEL PAUSE SHEET + ISLAMIC CALENDAR SHEET */}
      <GoalSheet />
      <HijriCalendarSheet />
      <MilestoneCenter />
    </div>
  );
}
