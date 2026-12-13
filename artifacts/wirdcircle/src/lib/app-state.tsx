import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import { DEFAULT_GOAL, READER_LIMITS, loadGoal, type ReaderMode, type WirdGoal } from "@/lib/wird-goal";
import { useCircleReading } from "@/hooks/use-circle-reading";
import { useDailyReminder } from "@/hooks/use-daily-reminder";
import { loadReadingLog, recordReading, type ReadingLog, type ReadingPortion } from "@/lib/wird-progress";
import { getGetQuranReadingIndexQueryKey, useGetQuranReadingIndex, type SquadDetail } from "@workspace/api-client-react";
import {
  buildDemoWirdLog,
  formatHijriFull,
  formatHijriShort,
  getAdjustedToday,
  inferRegionFromTimezone,
  type DetectedRegion,
  type MoonOffset,
} from "@/lib/hijri-calendar";

export type Theme = "light" | "dark";
export type NavTab = "home" | "read" | "squad";
export type TourName =
  | NavTab
  | "circle-create"
  | "circle-join";

type ReaderLocation = {
  mode: ReaderMode;
  number: number;
  ayah?: string;
};
const DEMO_READER_LOCATION: ReaderLocation = { mode: "surah", number: 1 };

function loadReaderLocation(): ReaderLocation | null {
  try {
    const location = JSON.parse(localStorage.getItem("wc-reader-location") ?? "null");
    if (!location || !Object.hasOwn(READER_LIMITS, location.mode)) return null;
    const mode = location.mode as ReaderMode;
    if (!Number.isInteger(location.number) || location.number < 1 ||
        location.number > READER_LIMITS[mode]) return null;
    return {
      mode,
      number: location.number,
      ayah: typeof location.ayah === "string" && /^\d{1,3}:\d{1,3}$/.test(location.ayah)
        ? location.ayah
        : undefined,
    };
  } catch {
    return null;
  }
}

function tabFromUrl(): NavTab {
  if (typeof window === "undefined") return "home";
  const params = new URLSearchParams(window.location.search);
  const tab = params.get("tab");
  if (tab === "circle") return "squad";
  if (tab === "salah") return "read";
  if (tab === "home" || tab === "read" || tab === "squad") return tab;
  return params.has("squad") ? "squad" : "home";
}

function loadCircleReaderKey() {
  try {
    const saved = localStorage.getItem("wc-circle-reader-key");
    if (saved && /^[a-f0-9]{64}$/.test(saved)) return saved;
  } catch {}
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

export type WirdLogStatus = "completed" | "paused";

export const INITIAL_DEMO_SQUAD: SquadDetail = {
  id: 0,
  code: "NOOR24",
  name: "Fajr Circle",
  streakDays: 6,
  completedRukus: 0,
  totalRukus: 556,
  goalMode: "khatam",
  goal: { unit: "para", target: 30 },
  completedUnits: 7,
  targetUnits: 30,
  khatamPercent: 23.3,
  portions: Array.from({ length: 9 }, (_, index) => ({
    juzNumber: index + 1,
    memberId: index % 4 + 1,
    completedById: index < 7 ? index % 4 + 1 : null,
    ...(index === 8 ? { versesRead: 27, verseCount: 159 } : {}),
  })),
  members: [
    {
      id: 1,
      name: "Ali",
      initials: "AL",
      status: "done",
      coveredBy: null,
      completedTodayAt: "6:40 am",
      rukusReadToday: 2,
      isHost: true,
    },
    {
      id: 2,
      name: "Hamza",
      initials: "HM",
      status: "done",
      coveredBy: null,
      completedTodayAt: "7:12 am",
      rukusReadToday: 2,
      isHost: false,
    },
    {
      id: 3,
      name: "Zainab",
      initials: "ZN",
      status: "done",
      coveredBy: null,
      completedTodayAt: "8:05 am",
      rukusReadToday: 2,
      isHost: false,
    },
    {
      id: 4,
      name: "Omar",
      initials: "OM",
      status: "pending",
      coveredBy: null,
      completedTodayAt: null,
      rukusReadToday: 0,
      isHost: false,
    },
  ],
};

function todayIsoForOffset(offset: MoonOffset): string {
  const d = getAdjustedToday(offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function loadSavedWirdLog(legacyOffset: MoonOffset): Record<string, WirdLogStatus> {
  if (typeof window === "undefined") return {};
  try {
    const updated = localStorage.getItem("wc-wird-log-v2");
    const raw = updated ?? localStorage.getItem("wc-wird-log");
    const entries = Object.entries(JSON.parse(raw ?? "{}") ?? {});
    return Object.fromEntries(entries.flatMap(([key, status]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || (status !== "completed" && status !== "paused")) return [];
      if (updated || !legacyOffset) return [[key, status]];
      const day = new Date(key + "T00:00:00Z");
      if (Number.isNaN(day.getTime())) return [];
      day.setUTCDate(day.getUTCDate() - legacyOffset);
      return [[day.toISOString().slice(0, 10), status]];
    }));
  } catch {
    return {};
  }
}

export const PROFILE_NAME_LIMIT = 40;

function normalizeProfileName(name: string) {
  return Array.from(name.trim().replace(/\s+/g, " "))
    .slice(0, PROFILE_NAME_LIMIT)
    .join("")
    .trimEnd();
}

const TOUR_SEEN_PREFIX = "wc-tour-seen:";

function tourSeen(name: TourName) {
  try {
    return localStorage.getItem(`${TOUR_SEEN_PREFIX}${name}`) === "1";
  } catch {
    return false;
  }
}

function markTourSeen(name: TourName) {
  try {
    localStorage.setItem(`${TOUR_SEEN_PREFIX}${name}`, "1");
  } catch {}
}

interface AppState {
  profileName: string;
  setProfileName: (name: string) => void;
  theme: Theme;
  toggleTheme: () => void;
  demo: boolean;
  toggleDemo: () => void;
  startJudgeDemo: () => void;
  tour: TourName | null;
  startTour: (name: TourName, force?: boolean) => void;
  closeTour: () => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  goal: WirdGoal;
  setGoal: (goal: WirdGoal) => void;
  goalCount: number;
  goalPercent: number;
  readingLog: ReadingLog;
  todayKey: string;
  completedParas: number[];
  markReading: (verseIds: number[], portions: ReadingPortion[]) => void;
  readerLocation: ReaderLocation;
  openReader: (mode: ReaderMode, number?: number, ayah?: string) => void;
  saveReaderAyah: (ayah: string) => void;
  paused: boolean;
  setPaused: (p: boolean) => void;
  wirdCompletedToday: boolean;
  goalSheetOpen: boolean;
  dailyReminder: ReturnType<typeof useDailyReminder>;
  setGoalSheetOpen: (open: boolean) => void;
  milestonesVaultOpen: boolean;
  setMilestonesVaultOpen: (open: boolean) => void;
  // Hijri Calendar & Wird Log
  calendarSheetOpen: boolean;
  setCalendarSheetOpen: (open: boolean) => void;
  moonOffset: MoonOffset;
  setMoonOffset: (offset: MoonOffset) => void;
  resetMoonOffsetToAuto: () => void;
  isManualMoonOffset: boolean;
  detectedRegion: DetectedRegion;
  hijriDate: string;
  hijriShortDate: string;
  activeWirdLog: Record<string, WirdLogStatus>;
  // Shared Squad state
  demoSquad: SquadDetail | null;
  setDemoSquad: Dispatch<SetStateAction<SquadDetail | null>>;
  demoMemberName: string;
  setDemoMemberName: (name: string) => void;
  squadCode: string;
  setSquadCode: (code: string) => void;
  memberCircleCode: string;
  circleMemberId: number | undefined;
  circleReaderKey: string;
  myName: string;
  setCircleMember: (code: string, name: string, id?: number) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [savedProfileName, setSavedProfileName] = useState(() => {
    try {
      return normalizeProfileName(
        localStorage.getItem("wc-profile-name") ??
          localStorage.getItem("wc-member-name") ??
          "",
      );
    } catch {
      return "";
    }
  });
  const [theme, setTheme] = useState<Theme>(() =>
    typeof window !== "undefined" && localStorage.getItem("wc-theme") === "dark"
      ? "dark"
      : "light",
  );
  const [demo, setDemo] = useState<boolean>(() =>
    typeof window !== "undefined" && localStorage.getItem("wc-demo") === "1",
  );
  const [demoProfileName, setDemoProfileName] = useState("");
  const profileName = demo ? demoProfileName : savedProfileName;
  const setProfileName = (name: string) => {
    const nextName = normalizeProfileName(name);
    if (demo) {
      setDemoProfileName(nextName);
      return;
    }
    setSavedProfileName(nextName);
    try {
      localStorage.setItem("wc-profile-name", nextName);
    } catch {}
  };
  const [tour, setTour] = useState<TourName | null>(null);
  const guidesOpened = useRef(new Set<TourName>());
  const [activeTab, setTab] = useState<NavTab>(tabFromUrl);
  const setActiveTab = useCallback((tab: NavTab) => {
    if (tab !== tabFromUrl()) {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab === "squad" ? "circle" : tab);
      window.history.pushState(null, "", url);
    }
    setTab(tab);
  }, []);
  useEffect(() => {
    const syncTab = () => setTab(tabFromUrl());
    window.addEventListener("popstate", syncTab);
    return () => window.removeEventListener("popstate", syncTab);
  }, []);
  const [savedGoal, setSavedGoal] = useState(loadGoal);
  const [demoGoal, setDemoGoal] = useState(DEFAULT_GOAL);
  const goal = demo ? demoGoal : savedGoal;
  const setGoal = demo ? setDemoGoal : setSavedGoal;
  const [savedPaused, setSavedPaused] = useState(() => localStorage.getItem("wc-paused") === "1");
  const [demoPaused, setDemoPaused] = useState(false);
  const paused = demo ? demoPaused : savedPaused;
  const [savedReading, setSavedReading] = useState(loadReadingLog);
  const [demoReading, setDemoReading] = useState<ReadingLog>({});
  const readingLog = demo ? demoReading : savedReading;
  const [clockDay, setClockDay] = useState(() => todayIsoForOffset(0));
  const [savedReaderLocation, setSavedReaderLocation] = useState(loadReaderLocation);
  const [demoReaderLocation, setDemoReaderLocation] = useState<ReaderLocation | null>(DEMO_READER_LOCATION);
  const readerLocation: ReaderLocation = (demo ? demoReaderLocation : savedReaderLocation) ?? {
    mode: goal.unit === "ayah" ? "surah" : goal.unit,
    number: 1,
  };
  const updateReaderLocation = demo ? setDemoReaderLocation : setSavedReaderLocation;
  const openReader = useCallback((mode: ReaderMode, number = 1, ayah?: string) => {
    updateReaderLocation((previous) =>
      previous?.mode === mode && previous.number === number && (!ayah || previous.ayah === ayah)
        ? previous
        : { mode, number, ayah },
    );
    setActiveTab("read");
  }, [setActiveTab, updateReaderLocation]);

  const saveReaderAyah = (ayah: string) => {
    updateReaderLocation((previous) => previous?.ayah === ayah
      ? previous
      : { ...readerLocation, ayah },
    );
  };
  useEffect(() => {
    if (!savedReaderLocation) return;
    try { localStorage.setItem("wc-reader-location", JSON.stringify(savedReaderLocation)); } catch {}
  }, [savedReaderLocation]);
  const [goalSheetOpen, setGoalSheetOpen] = useState<boolean>(false);
  const [milestonesVaultOpen, setMilestonesVaultOpen] =
    useState<boolean>(false);
  const [calendarSheetOpen, setCalendarSheetOpen] = useState<boolean>(false);
  const [detectedRegion, setDetectedRegion] = useState<DetectedRegion>(() =>
    inferRegionFromTimezone(),
  );
  const [isManualMoonOffset, setIsManualMoonOffset] = useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      localStorage.getItem("wc-moon-offset-manual") === "1",
  );
  const [moonOffset, setMoonOffsetState] = useState<MoonOffset>(() => {
    if (
      typeof window !== "undefined" &&
      localStorage.getItem("wc-moon-offset-manual") === "1"
    ) {
      const saved = Number(localStorage.getItem("wc-moon-offset"));
      if (saved === -1 || saved === 0 || saved === 1) return saved;
    }
    return inferRegionFromTimezone().defaultHijriOffset;
  });

  const setMoonOffset = useCallback((offset: MoonOffset) => {
    setMoonOffsetState(offset);
    setIsManualMoonOffset(true);
    try {
      localStorage.setItem("wc-moon-offset", String(offset));
      localStorage.setItem("wc-moon-offset-manual", "1");
    } catch {}
  }, []);

  const resetMoonOffsetToAuto = useCallback(() => {
    setIsManualMoonOffset(false);
    setMoonOffsetState(detectedRegion.defaultHijriOffset);
    try {
      localStorage.removeItem("wc-moon-offset-manual");
      localStorage.removeItem("wc-moon-offset");
    } catch {}
  }, [detectedRegion.defaultHijriOffset]);

  useEffect(() => {
    let cancelled = false;
    const base = import.meta.env.BASE_URL ?? "/";
    fetch(`${base}api/region`, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            countryCode?: string | null;
            countryName?: string | null;
            defaultHijriOffset?: -1 | 0;
          } | null,
        ) => {
          if (cancelled || !data || !data.countryCode) return;
          const serverRegion: DetectedRegion = {
            countryCode: data.countryCode,
            countryName: data.countryName ?? data.countryCode,
            defaultHijriOffset: data.defaultHijriOffset === -1 ? -1 : 0,
            source: "server",
          };
          setDetectedRegion(serverRegion);
          if (localStorage.getItem("wc-moon-offset-manual") !== "1") {
            setMoonOffsetState(serverRegion.defaultHijriOffset);
          }
        },
      )
      .catch(() => {
        // Keep instant timezone-inferred fallback cleanly
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [savedWirdLog, setSavedWirdLog] = useState<
    Record<string, WirdLogStatus>
  >(() => loadSavedWirdLog(moonOffset));

  const [demoWirdLog, setDemoWirdLog] = useState<Record<string, WirdLogStatus>>({});
  const [demoSquad, setDemoSquad] = useState<SquadDetail | null>(INITIAL_DEMO_SQUAD);
  const [demoMemberName, setDemoMemberName] = useState("Ali");
  const [squadCode, setSquadCode] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    const urlCode = new URLSearchParams(window.location.search).get("squad");
    if (urlCode) return urlCode.trim().toUpperCase();
    return localStorage.getItem("wc-squad-code") ?? "";
  });
  const [myName, setMyName] = useState<string>(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("wc-member-name") ?? ""
      : "",
  );
  const [memberCircleCode, setMemberCircleCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("wc-member-circle") ?? localStorage.getItem("wc-squad-code") ?? "";
  });
  const [circleReaderKey] = useState(loadCircleReaderKey);
  const [circleMemberId, setCircleMemberId] = useState<number | undefined>(() => {
    try {
      const id = Number(localStorage.getItem("wc-circle-member-id"));
      return Number.isSafeInteger(id) && id > 0 ? id : undefined;
    } catch { return undefined; }
  });
  function setCircleMember(code: string, name: string, id?: number) {
    setMemberCircleCode(code);
    setMyName(name);
    setCircleMemberId(id);
  }
  useEffect(() => {
    try {
      localStorage.setItem("wc-member-name", myName);
      localStorage.setItem("wc-member-circle", memberCircleCode);
      localStorage.setItem("wc-circle-reader-key", circleReaderKey);
      if (circleMemberId) localStorage.setItem("wc-circle-member-id", String(circleMemberId));
      else localStorage.removeItem("wc-circle-member-id");
    } catch {}
  }, [circleMemberId, circleReaderKey, memberCircleCode, myName]);
  const { recordCircleReading, resetDemoCircleReading } = useCircleReading({
    squadCode, memberCircleCode, circleMemberId, circleReaderKey, myName, demo, demoMemberName, demoSquad, setDemoSquad,
  });

  useEffect(() => {
    const refresh = () => setClockDay(todayIsoForOffset(0));
    const intervalId = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const hijriDate = useMemo(() => formatHijriFull(moonOffset), [moonOffset, clockDay]);
  const hijriShortDate = useMemo(() => formatHijriShort(moonOffset), [moonOffset, clockDay]);
  const todayKey = clockDay;
  const goalCount = readingLog[todayKey]?.[goal.unit]?.length ?? 0;
  const goalPercent = Math.min(100, Math.round(goalCount / goal.target * 100));
  const hasReachedGoal = goalCount >= goal.target;
  const activeWirdLog = useMemo(() => {
    const log = demo ? { ...buildDemoWirdLog(0), ...demoWirdLog } : { ...savedWirdLog };
    if (hasReachedGoal) log[todayKey] = "completed";
    else if (paused && log[todayKey] !== "completed") log[todayKey] = "paused";
    return log;
  }, [demo, demoWirdLog, savedWirdLog, todayKey, hasReachedGoal, paused]);
  const wirdCompletedToday = activeWirdLog[todayKey] === "completed";
  const liveGoalComplete = savedWirdLog[todayKey] === "completed" ||
    (savedReading[todayKey]?.[savedGoal.unit]?.length ?? 0) >= savedGoal.target;
  const dailyReminder = useDailyReminder(
    goalSheetOpen && !demo,
    liveGoalComplete ? todayKey : null,
    savedPaused,
  );
  const completedParas = useMemo(() =>
    [...new Set(Object.values(readingLog).flatMap((day) => day.para ?? []))], [readingLog]);

  const markReading = useCallback((verseIds: number[], portions: ReadingPortion[]) => {
    const updateLog = demo ? setDemoReading : setSavedReading;
    const day = todayIsoForOffset(0);
    setClockDay(day);
    updateLog((previous) => recordReading(previous, day, verseIds, portions));
    recordCircleReading(verseIds, portions);
  }, [demo, recordCircleReading]);

  const hasReadingToday = (readingLog[todayKey]?.ayah?.length ?? 0) > 0;
  const { data: readingIndex } = useGetQuranReadingIndex({
    query: { queryKey: getGetQuranReadingIndexQueryKey(), enabled: hasReadingToday, staleTime: Infinity },
  });
  useEffect(() => {
    if (hasReadingToday && readingIndex) markReading([], readingIndex.portions);
  }, [hasReadingToday, markReading, readingIndex, todayKey]);

  const setPaused = (value: boolean) => {
    const updatePause = demo ? setDemoPaused : setSavedPaused;
    const updateLog = demo ? setDemoWirdLog : setSavedWirdLog;
    updatePause(value);
    updateLog((previous) => {
      if (previous[todayKey] === "completed") return previous;
      const next = { ...previous };
      if (value) next[todayKey] = "paused";
      else delete next[todayKey];
      return next;
    });
  };

  useEffect(() => {
    if (!hasReachedGoal && !paused) return;
    const updateLog = demo ? setDemoWirdLog : setSavedWirdLog;
    updateLog((previous) => {
      const nextStatus = hasReachedGoal ? "completed" : "paused";
      if (previous[todayKey] === "completed" || previous[todayKey] === nextStatus) return previous;
      return { ...previous, [todayKey]: nextStatus };
    });
  }, [demo, hasReachedGoal, paused, todayKey]);

  useEffect(() => {
    try { localStorage.setItem("wc-wird-log-v2", JSON.stringify(savedWirdLog)); } catch {}
  }, [savedWirdLog]);

  useEffect(() => {
    try { localStorage.setItem("wc-reading-log", JSON.stringify(savedReading)); } catch {}
  }, [savedReading]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("wc-theme", theme);
  }, [theme]);

  const startTour = useCallback(
    (name: TourName, replay = false) => {
      if (tour || (!demo && !replay)) return;
      if (!replay && (guidesOpened.current.has(name) || tourSeen(name))) return;
      if (demo) {
        guidesOpened.current.add(name);
        markTourSeen(name);
      }
      setTour(name);
    },
    [demo, tour],
  );

  const closeTour = useCallback(() => {
    setTour(null);
  }, []);

  function startJudgeDemo() {
    setDemoGoal(DEFAULT_GOAL);
    setDemoProfileName("");
    setDemoReaderLocation(DEMO_READER_LOCATION);
    setDemoSquad(INITIAL_DEMO_SQUAD);
    setDemoMemberName("Ali");
    resetDemoCircleReading();
    setDemoReading({});
    setDemoWirdLog({});
    setDemoPaused(false);
    setGoalSheetOpen(false);
    // Form hints belong to the demo session. Screen guides are remembered across sessions.
    for (const name of ["circle-create", "circle-join"] as const) {
      guidesOpened.current.delete(name);
      try { localStorage.removeItem(`${TOUR_SEEN_PREFIX}${name}`); } catch {}
    }
    closeTour();
    setActiveTab("home");
    setDemo(true);
  }

  useEffect(() => {
    localStorage.setItem("wc-demo", demo ? "1" : "0");
  }, [demo]);

  useEffect(() => {
    localStorage.setItem("wc-goal", JSON.stringify(savedGoal));
  }, [savedGoal]);

  useEffect(() => {
    localStorage.setItem("wc-paused", savedPaused ? "1" : "0");
  }, [savedPaused]);

  useEffect(() => {
    if (typeof window === "undefined" || demo) return;
    const url = new URL(window.location.href);
    if (squadCode) {
      url.searchParams.set("squad", squadCode);
      localStorage.setItem("wc-squad-code", squadCode);
    } else {
      url.searchParams.delete("squad");
      localStorage.removeItem("wc-squad-code");
    }
    window.history.replaceState({}, "", url.toString());
  }, [squadCode, demo]);

  return (
    <Ctx.Provider
      value={{
        profileName,
        setProfileName,
        theme,
        toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
        demo,
        toggleDemo: () => {
          if (demo) {
            closeTour();
            setDemo(false);
          }
          else startJudgeDemo();
        },
        startJudgeDemo,
        tour,
        startTour,
        closeTour,
        activeTab,
        setActiveTab,
        goal,
        setGoal,
        goalCount,
        goalPercent,
        readingLog,
        todayKey,
        completedParas,
        markReading,
        readerLocation,
        openReader,
        saveReaderAyah,
        paused,
        setPaused,
        wirdCompletedToday,
        goalSheetOpen,
        dailyReminder,
        setGoalSheetOpen,
        milestonesVaultOpen,
        setMilestonesVaultOpen,
        calendarSheetOpen,
        setCalendarSheetOpen,
        moonOffset,
        setMoonOffset,
        resetMoonOffsetToAuto,
        isManualMoonOffset,
        detectedRegion,
        hijriDate,
        hijriShortDate,
        activeWirdLog,
        demoSquad,
        setDemoSquad,
        demoMemberName,
        setDemoMemberName,
        squadCode,
        setSquadCode,
        memberCircleCode,
        circleMemberId,
        circleReaderKey,
        myName,
        setCircleMember,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAppState() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAppState outside provider");
  return c;
}
