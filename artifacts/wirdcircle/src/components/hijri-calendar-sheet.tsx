import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Calendar, Moon, Sparkles, X } from "lucide-react";
import { useAppState } from "@/lib/app-state";
import {
  buildHijriMonthGrid,
  getHijriMilestones,
  type MoonOffset,
} from "@/lib/hijri-calendar";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const OFFSETS: Array<{ value: MoonOffset; label: string }> = [
  { value: -1, label: "-1d" },
  { value: 0, label: "0" },
  { value: 1, label: "+1d" },
];

export function HijriCalendarSheet() {
  const {
    calendarSheetOpen,
    setCalendarSheetOpen,
    moonOffset,
    setMoonOffset,
    resetMoonOffsetToAuto,
    isManualMoonOffset,
    detectedRegion,
    activeWirdLog,
  } = useAppState();

  const monthData = useMemo(
    () => buildHijriMonthGrid(moonOffset),
    [moonOffset],
  );
  const milestones = useMemo(
    () => getHijriMilestones(moonOffset),
    [moonOffset],
  );

  useEffect(() => {
    if (!calendarSheetOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCalendarSheetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [calendarSheetOpen, setCalendarSheetOpen]);

  if (!calendarSheetOpen || typeof document === "undefined") return null;

  const completedInMonth = monthData.days.filter(
    (d) => activeWirdLog[d.isoKey] === "completed",
  ).length;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Islamic Calendar and Wird Log"
      data-testid="modal-hijri-calendar"
      onClick={() => setCalendarSheetOpen(false)}
    >
      <div
        className="rise max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-black/8 bg-card p-4 dark:border-white/10 sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-black/8 pb-4 dark:border-white/10">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              Islamic Calendar &amp; Wird Log
            </p>
            <h2
              className="font-display mt-1 text-2xl text-foreground"
              data-testid="text-calendar-month-heading"
            >
              {monthData.monthName} {monthData.year} AH
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCalendarSheetOpen(false)}
            aria-label="Close Islamic calendar"
            data-testid="button-close-calendar"
            className="ease-quiet flex h-8 w-8 items-center justify-center rounded-full border border-black/8 hover:bg-muted dark:border-white/10"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Moon-Sighting Adjustment Toggle (-1 / 0 / +1 day) */}
        <div className="mt-4 rounded-xl border border-black/8 bg-background/60 px-3.5 py-2.5 dark:border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Moon className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
              <span>Local moon sighting</span>
            </div>
            <div
              className="inline-flex rounded-full border border-black/8 bg-card p-0.5 text-[11px] dark:border-white/10"
              role="group"
              aria-label="Moon sighting day offset"
            >
              {OFFSETS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMoonOffset(opt.value)}
                  data-testid={`button-moon-offset-${opt.value}`}
                  aria-pressed={moonOffset === opt.value}
                  className={cn(
                    "ease-quiet rounded-full px-2.5 py-1 font-mono font-medium",
                    moonOffset === opt.value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground"
            data-testid="text-region-caption"
          >
            {isManualMoonOffset ? (
              <>
                <span>
                  Manual override ({moonOffset > 0 ? `+${moonOffset}` : moonOffset}{" "}
                  {Math.abs(moonOffset) === 1 ? "day" : "days"})
                </span>
                <button
                  type="button"
                  onClick={resetMoonOffsetToAuto}
                  data-testid="button-reset-moon-auto"
                  className="ease-quiet font-medium text-primary hover:underline"
                >
                  Reset to auto
                </button>
              </>
            ) : detectedRegion.countryName ? (
              <span>
                Auto-adjusted for {detectedRegion.countryName} (
                {detectedRegion.defaultHijriOffset === -1
                  ? "Local Sighting · -1 day"
                  : "Umm al-Qura · 0 days"}
                )
              </span>
            ) : (
              <span>Umm al-Qura calendar · adjust if your committee differs</span>
            )}
          </div>
        </div>

        {/* Monthly Hijri Grid */}
        <div className="mt-5">
          <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div
            className="grid grid-cols-7 gap-1.5"
            data-testid="grid-hijri-days"
          >
            {Array.from({ length: monthData.leadingEmptyCells }).map((_, i) => (
              <span key={`empty-${i}`} className="h-10" />
            ))}
            {monthData.days.map((cell) => {
              const status = activeWirdLog[cell.isoKey];
              return (
                <div
                  key={cell.isoKey}
                  title={`${monthData.monthName} ${cell.hijriDay} (${cell.gregorianLabel})${cell.isWhiteDay ? " · White Day" : ""}`}
                  className={cn(
                    "flex h-10 flex-col items-center justify-center rounded-xl text-xs transition-colors",
                    cell.isToday
                      ? "border border-primary bg-primary/8 font-semibold text-primary"
                      : cell.isWhiteDay
                        ? "border border-dashed border-accent/40 text-foreground"
                        : "text-foreground/85",
                  )}
                >
                  <span className="leading-none">{cell.hijriDay}</span>
                  <span className="mt-1 flex h-1.5 items-center justify-center">
                    {status === "completed" ? (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#0E3F32] dark:bg-primary"
                        aria-label="Completed Wird"
                      />
                    ) : status === "paused" ? (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#C6923A]"
                        aria-label="Excused or Travel Pause"
                      />
                    ) : null}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-3.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0E3F32] dark:bg-primary" />
                Wird read ({completedInMonth})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#C6923A]" />
                Excused / Pause
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded border border-dashed border-accent/60" />
              White Days
            </span>
          </div>
        </div>

        {/* Quiet Milestone Strip */}
        <div
          className="mt-5 grid grid-cols-1 gap-2.5 border-t border-black/8 pt-4 dark:border-white/10 sm:grid-cols-2"
          data-testid="strip-hijri-milestones"
        >
          <div className="rounded-xl border border-black/8 bg-background/70 px-3.5 py-2.5 dark:border-white/10">
            <p className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <Sparkles className="h-3 w-3 text-accent" strokeWidth={1.5} />
              {milestones.ramadanTitle}
            </p>
            <p className="mt-0.5 text-xs font-medium text-foreground">
              {milestones.ramadanDetail}
            </p>
          </div>
          <div className="rounded-xl border border-black/8 bg-background/70 px-3.5 py-2.5 dark:border-white/10">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {milestones.whiteDaysTitle}
            </p>
            <p className="mt-0.5 text-xs font-medium text-foreground">
              {milestones.whiteDaysDetail}
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
