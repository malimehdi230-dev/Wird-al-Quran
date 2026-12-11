export type MoonOffset = -1 | 0 | 1;

export interface DetectedRegion {
  countryCode: string | null;
  countryName: string | null;
  defaultHijriOffset: -1 | 0;
  source: "server" | "timezone" | "default";
}

const TIMEZONE_LOCAL_SIGHTING_MAP: Record<
  string,
  { countryCode: string; countryName: string }
> = {
  "Asia/Karachi": { countryCode: "PK", countryName: "Pakistan" },
  "Asia/Kolkata": { countryCode: "IN", countryName: "India" },
  "Asia/Calcutta": { countryCode: "IN", countryName: "India" },
  "Asia/Dhaka": { countryCode: "BD", countryName: "Bangladesh" },
  "Asia/Colombo": { countryCode: "LK", countryName: "Sri Lanka" },
  "Asia/Kathmandu": { countryCode: "NP", countryName: "Nepal" },
  "Asia/Katmandu": { countryCode: "NP", countryName: "Nepal" },
  "Asia/Muscat": { countryCode: "OM", countryName: "Oman" },
  "Africa/Casablanca": { countryCode: "MA", countryName: "Morocco" },
  "Asia/Kuala_Lumpur": { countryCode: "MY", countryName: "Malaysia" },
  "Asia/Kuching": { countryCode: "MY", countryName: "Malaysia" },
  "Asia/Jakarta": { countryCode: "ID", countryName: "Indonesia" },
  "Asia/Makassar": { countryCode: "ID", countryName: "Indonesia" },
  "Asia/Jayapura": { countryCode: "ID", countryName: "Indonesia" },
  "Asia/Singapore": { countryCode: "SG", countryName: "Singapore" },
  "Asia/Brunei": { countryCode: "BN", countryName: "Brunei" },
  "Africa/Johannesburg": { countryCode: "ZA", countryName: "South Africa" },
};

export function inferRegionFromTimezone(): DetectedRegion {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const match = TIMEZONE_LOCAL_SIGHTING_MAP[tz];
    if (match) {
      return {
        countryCode: match.countryCode,
        countryName: match.countryName,
        defaultHijriOffset: -1,
        source: "timezone",
      };
    }
  } catch {
    // Ignore Intl errors
  }
  return {
    countryCode: null,
    countryName: null,
    defaultHijriOffset: 0,
    source: "default",
  };
}

export interface HijriParts {
  day: number;
  month: number;
  monthName: string;
  year: number;
}

export interface HijriCalendarCell {
  hijriDay: number;
  isoKey: string;
  weekday: number; // 0 = Sun .. 6 = Sat
  isToday: boolean;
  isWhiteDay: boolean;
  gregorianLabel: string;
}

export interface HijriMonthData {
  today: HijriParts;
  todayIsoKey: string;
  monthName: string;
  year: number;
  leadingEmptyCells: number;
  days: HijriCalendarCell[];
}

export interface HijriMilestones {
  ramadanTitle: string;
  ramadanDetail: string;
  whiteDaysTitle: string;
  whiteDaysDetail: string;
}

const LONG_FMT = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const NUM_FMT = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
});

const GREG_SHORT_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

function toIsoKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, delta: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + delta);
  return next;
}

export function getHijriParts(date: Date): HijriParts {
  try {
    const longParts = LONG_FMT.formatToParts(date);
    const numParts = NUM_FMT.formatToParts(date);
    const day = Number(numParts.find((p) => p.type === "day")?.value ?? "1");
    const month = Number(numParts.find((p) => p.type === "month")?.value ?? "1");
    const year = Number(numParts.find((p) => p.type === "year")?.value ?? "1448");
    const monthName =
      longParts.find((p) => p.type === "month")?.value ?? "Hijri";
    return { day, month, monthName, year };
  } catch {
    return { day: 1, month: 1, monthName: "Muharram", year: 1448 };
  }
}

export function getAdjustedToday(offset: MoonOffset): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
}

export function formatHijriFull(offset: MoonOffset): string {
  const p = getHijriParts(getAdjustedToday(offset));
  return `${p.monthName} ${p.day}, ${p.year} AH`;
}

export function formatHijriShort(offset: MoonOffset): string {
  const p = getHijriParts(getAdjustedToday(offset));
  return `${p.monthName} ${p.day}`;
}

export function buildHijriMonthGrid(offset: MoonOffset): HijriMonthData {
  const adjustedToday = getAdjustedToday(offset);
  const todayParts = getHijriParts(adjustedToday);
  const todayIsoKey = toIsoKey(addDays(adjustedToday, -offset));

  // Walk back to Hijri day 1 of this month
  let start = adjustedToday;
  for (let i = 0; i < 32; i++) {
    const prev = addDays(start, -1);
    const prevParts = getHijriParts(prev);
    if (
      prevParts.month !== todayParts.month ||
      prevParts.year !== todayParts.year
    ) {
      break;
    }
    start = prev;
  }

  const days: HijriCalendarCell[] = [];
  let cursor = start;
  for (let i = 0; i < 31; i++) {
    const parts = getHijriParts(cursor);
    if (parts.month !== todayParts.month || parts.year !== todayParts.year) {
      break;
    }
    const localDay = addDays(cursor, -offset);
    const isoKey = toIsoKey(localDay);
    days.push({
      hijriDay: parts.day,
      isoKey,
      weekday: localDay.getDay(),
      isToday: isoKey === todayIsoKey,
      isWhiteDay: parts.day === 13 || parts.day === 14 || parts.day === 15,
      gregorianLabel: GREG_SHORT_FMT.format(localDay),
    });
    cursor = addDays(cursor, 1);
  }

  return {
    today: todayParts,
    todayIsoKey,
    monthName: todayParts.monthName,
    year: todayParts.year,
    leadingEmptyCells: days[0]?.weekday ?? 0,
    days,
  };
}

export function getHijriMilestones(offset: MoonOffset): HijriMilestones {
  const adjustedToday = getAdjustedToday(offset);
  const today = getHijriParts(adjustedToday);

  // 1. Ramadan countdown (Hijri month 9)
  let ramadanTitle = `Ramadan ${today.year} AH`;
  let ramadanDetail = "";
  if (today.month === 9) {
    ramadanTitle = `Ramadan ${today.year} AH`;
    ramadanDetail = `Day ${today.day} of Ramadan`;
  } else {
    for (let d = 1; d <= 360; d++) {
      const future = getHijriParts(addDays(adjustedToday, d));
      if (future.month === 9 && future.day === 1) {
        ramadanTitle = `Ramadan ${future.year} AH`;
        ramadanDetail = d === 1 ? "Begins tomorrow" : `In ${d} days`;
        break;
      }
    }
  }

  // 2. White Days (13th–15th of the Hijri month)
  let whiteDaysTitle = `White Days · 13–15 ${today.monthName}`;
  let whiteDaysDetail = "";
  if (today.day >= 13 && today.day <= 15) {
    whiteDaysDetail = `Today is the ${today.day}th (Sunnah fast)`;
  } else if (today.day < 13) {
    const diff = 13 - today.day;
    whiteDaysDetail = diff === 1 ? "Begins tomorrow" : `In ${diff} days`;
  } else {
    for (let d = 1; d <= 35; d++) {
      const future = getHijriParts(addDays(adjustedToday, d));
      if (future.day === 13) {
        whiteDaysTitle = `White Days · 13–15 ${future.monthName}`;
        whiteDaysDetail = d === 1 ? "Begins tomorrow" : `In ${d} days`;
        break;
      }
    }
  }

  return {
    ramadanTitle,
    ramadanDetail,
    whiteDaysTitle,
    whiteDaysDetail,
  };
}

export function buildDemoWirdLog(offset: MoonOffset): Record<string, "completed" | "paused"> {
  const adjustedToday = getAdjustedToday(offset);
  const log: Record<string, "completed" | "paused"> = {};
  // 6 completed days + 1 excused/paused day earlier
  for (let i = 1; i <= 6; i++) {
    log[toIsoKey(addDays(adjustedToday, -i))] = "completed";
  }
  log[toIsoKey(addDays(adjustedToday, -8))] = "paused";
  log[toIsoKey(addDays(adjustedToday, -9))] = "completed";
  return log;
}
