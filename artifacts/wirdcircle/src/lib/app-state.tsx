import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SquadDetail } from "@workspace/api-client-react";
import {
  PRAYER_DECK,
  TOTAL_PRAYER_DECK_WORDS,
  buildDemoMasteredSet,
  loadSavedMasteredSet,
  saveMasteredSet,
} from "@/lib/salah-deck";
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
export type NavTab = "home" | "read" | "squad" | "salah";
export type Commitment = "2_rukus" | "3_pages" | "1_short_surah";
export type WirdLogStatus = "completed" | "paused";

export const INITIAL_DEMO_SQUAD: SquadDetail = {
  id: 0,
  code: "NOOR24",
  name: "Fajr Circle",
  streakDays: 6,
  completedRukus: 134,
  totalRukus: 556,
  khatamPercent: 24.1,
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

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function loadSavedWirdLog(): Record<string, WirdLogStatus> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem("wc-wird-log");
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, WirdLogStatus>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

interface AppState {
  theme: Theme;
  toggleTheme: () => void;
  demo: boolean;
  toggleDemo: () => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  commitment: Commitment;
  setCommitment: (c: Commitment) => void;
  paused: boolean;
  setPaused: (p: boolean) => void;
  wirdCompletedToday: boolean;
  setWirdCompletedToday: (v: boolean) => void;
  activeChapterId: number;
  setActiveChapterId: (id: number) => void;
  activeRukuNumber: number;
  setActiveRukuNumber: (n: number) => void;
  activePageNumber: number;
  setActivePageNumber: (n: number) => void;
  goalSheetOpen: boolean;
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
  demoSquad: SquadDetail;
  coverDemoFriend: (memberId: number) => void;
  addDemoMember: (name: string) => void;
  squadCode: string;
  setSquadCode: (code: string) => void;
  myName: string;
  setMyName: (name: string) => void;
  // Shared SalahXP mastery state
  masteredSet: Set<string>;
  markMastered: (wordKey: string) => void;
  toggleMastered: (wordKey: string) => void;
  overallSalahPercent: number;
  totalSalahMastered: number;
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() =>
    typeof window !== "undefined" && localStorage.getItem("wc-theme") === "dark"
      ? "dark"
      : "light",
  );
  const [demo, setDemo] = useState<boolean>(() =>
    typeof window !== "undefined" && localStorage.getItem("wc-demo") === "1",
  );
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (typeof window === "undefined") return "home";
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "home" || t === "read" || t === "squad" || t === "salah") {
      return t;
    }
    return "home";
  });
  const [commitment, setCommitment] = useState<Commitment>(() => {
    if (typeof window === "undefined") return "1_short_surah";
    const saved = localStorage.getItem("wc-commitment");
    if (
      saved === "2_rukus" ||
      saved === "3_pages" ||
      saved === "1_short_surah"
    ) {
      return saved;
    }
    return "1_short_surah";
  });
  const [paused, setPausedState] = useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      localStorage.getItem("wc-paused") === "1",
  );
  const [wirdCompletedToday, setWirdCompletedTodayState] =
    useState<boolean>(false);
  const [activeChapterId, setActiveChapterId] = useState<number>(1);
  const [activeRukuNumber, setActiveRukuNumber] = useState<number>(1);
  const [activePageNumber, setActivePageNumber] = useState<number>(1);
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
  >(() => loadSavedWirdLog());

  const [demoSquad, setDemoSquad] = useState<SquadDetail>(INITIAL_DEMO_SQUAD);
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

  const [savedMastered, setSavedMastered] = useState<Set<string>>(() =>
    loadSavedMasteredSet(),
  );
  const [demoMastered, setDemoMastered] = useState<Set<string>>(() =>
    buildDemoMasteredSet(),
  );

  const hijriDate = useMemo(() => formatHijriFull(moonOffset), [moonOffset]);
  const hijriShortDate = useMemo(
    () => formatHijriShort(moonOffset),
    [moonOffset],
  );

  const activeWirdLog = useMemo(() => {
    const base = demo
      ? { ...buildDemoWirdLog(moonOffset), ...savedWirdLog }
      : { ...savedWirdLog };
    const todayKey = todayIsoForOffset(moonOffset);
    if (wirdCompletedToday) base[todayKey] = "completed";
    else if (paused) base[todayKey] = "paused";
    return base;
  }, [demo, moonOffset, savedWirdLog, wirdCompletedToday, paused]);

  const setWirdCompletedToday = useCallback(
    (v: boolean) => {
      setWirdCompletedTodayState(v);
      if (v) {
        const key = todayIsoForOffset(moonOffset);
        setSavedWirdLog((prev) => {
          const next = { ...prev, [key]: "completed" as const };
          try {
            localStorage.setItem("wc-wird-log", JSON.stringify(next));
          } catch {}
          return next;
        });
      }
    },
    [moonOffset],
  );

  const setPaused = useCallback(
    (p: boolean) => {
      setPausedState(p);
      if (p) {
        const key = todayIsoForOffset(moonOffset);
        setSavedWirdLog((prev) => {
          const next = { ...prev, [key]: "paused" as const };
          try {
            localStorage.setItem("wc-wird-log", JSON.stringify(next));
          } catch {}
          return next;
        });
      }
    },
    [moonOffset],
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("wc-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("wc-demo", demo ? "1" : "0");
    if (demo) {
      setDemoSquad(INITIAL_DEMO_SQUAD);
      setDemoMastered(buildDemoMasteredSet());
    }
  }, [demo]);

  useEffect(() => {
    localStorage.setItem("wc-commitment", commitment);
  }, [commitment]);

  useEffect(() => {
    localStorage.setItem("wc-paused", paused ? "1" : "0");
  }, [paused]);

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

  const coverDemoFriend = useCallback((memberId: number) => {
    setDemoSquad((prev) => {
      const target = prev.members.find((m) => m.id === memberId);
      if (!target || target.status !== "pending") return prev;
      const nextRukus = Math.min(prev.totalRukus, prev.completedRukus + 1);
      const nextPercent =
        Math.round((nextRukus / prev.totalRukus) * 1000) / 10;
      const updatedMembers = prev.members.map((m) =>
        m.id === memberId
          ? {
              ...m,
              status: "covered" as const,
              coveredBy: "Ali",
              completedTodayAt: "Just now",
            }
          : m,
      );
      const allAccountedFor = updatedMembers.every(
        (m) => m.status !== "pending",
      );
      return {
        ...prev,
        completedRukus: nextRukus,
        khatamPercent: nextPercent,
        streakDays: allAccountedFor ? prev.streakDays + 1 : prev.streakDays,
        members: updatedMembers,
      };
    });
  }, []);

  const addDemoMember = useCallback((rawName: string) => {
    const clean = rawName.replace(/<[^>]*>/g, "").trim().slice(0, 24);
    if (!clean) return;
    setDemoSquad((prev) => {
      if (prev.members.length >= 30) return prev;
      if (
        prev.members.some(
          (m) => m.name.toLowerCase() === clean.toLowerCase(),
        )
      ) {
        return prev;
      }
      const nextId =
        prev.members.reduce((max, m) => Math.max(max, m.id), 0) + 1;
      return {
        ...prev,
        members: [
          ...prev.members,
          {
            id: nextId,
            name: clean,
            initials: makeInitials(clean),
            status: "pending",
            coveredBy: null,
            completedTodayAt: null,
            rukusReadToday: 0,
            isHost: false,
          },
        ],
      };
    });
  }, []);

  const masteredSet = demo ? demoMastered : savedMastered;

  const markMastered = useCallback(
    (wordKey: string) => {
      if (demo) {
        setDemoMastered((prev) => {
          if (prev.has(wordKey)) return prev;
          const next = new Set(prev);
          next.add(wordKey);
          return next;
        });
      } else {
        setSavedMastered((prev) => {
          if (prev.has(wordKey)) return prev;
          const next = new Set(prev);
          next.add(wordKey);
          saveMasteredSet(next);
          return next;
        });
      }
    },
    [demo],
  );

  const toggleMastered = useCallback(
    (wordKey: string) => {
      const updater = (prev: Set<string>) => {
        const next = new Set(prev);
        if (next.has(wordKey)) next.delete(wordKey);
        else next.add(wordKey);
        return next;
      };
      if (demo) {
        setDemoMastered(updater);
      } else {
        setSavedMastered((prev) => {
          const next = updater(prev);
          saveMasteredSet(next);
          return next;
        });
      }
    },
    [demo],
  );

  const totalSalahMastered = useMemo(() => {
    return PRAYER_DECK.reduce((sum, surah) => {
      const prefix = `${surah.id}:`;
      let count = 0;
      masteredSet.forEach((k) => {
        if (k.startsWith(prefix)) count++;
      });
      return sum + Math.min(surah.wordCount, count);
    }, 0);
  }, [masteredSet]);

  const overallSalahPercent = Math.round(
    (totalSalahMastered / TOTAL_PRAYER_DECK_WORDS) * 100,
  );

  return (
    <Ctx.Provider
      value={{
        theme,
        toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
        demo,
        toggleDemo: () => setDemo((d) => !d),
        activeTab,
        setActiveTab,
        commitment,
        setCommitment,
        paused,
        setPaused,
        wirdCompletedToday,
        setWirdCompletedToday,
        activeChapterId,
        setActiveChapterId,
        activeRukuNumber,
        setActiveRukuNumber,
        activePageNumber,
        setActivePageNumber,
        goalSheetOpen,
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
        coverDemoFriend,
        addDemoMember,
        squadCode,
        setSquadCode,
        myName,
        setMyName,
        masteredSet,
        markMastered,
        toggleMastered,
        overallSalahPercent,
        totalSalahMastered,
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
