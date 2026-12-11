import { useEffect, useRef, useState } from "react";
import { AppSheet } from "@/components/app-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { circleProgress } from "@/lib/circle-progress";
import { GOAL_UNITS, goalProgressText } from "@/lib/wird-goal";
import { TOTAL_CORE_PRAYER_WORDS } from "@/lib/salah-deck";
import { Check, Copy, Download, MessageCircle, Share2 } from "lucide-react";
import {
  useGetQuranChapter,
  useGetSquad,
  getGetQuranChapterQueryKey,
  getGetSquadQueryKey,
  type QuranVerse,
} from "@workspace/api-client-react";
import { useAppState } from "@/lib/app-state";
import { cn } from "@/lib/utils";
import {
  MILESTONE_META,
  useMilestones,
  type MilestoneTier,
} from "@/lib/milestones";
import { MilestoneCardCanvas } from "@/components/milestone-cards";

export type StoryCardTheme = "emerald" | "obsidian" | "alabaster";
export type ShareCardMode = "streak" | "circle" | "salah" | "ayah";

interface ThemePalette {
  id: StoryCardTheme;
  label: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  ringTrack: string;
  ringStroke: string;
  border: string;
  swatch: string;
}

const THEMES: Record<StoryCardTheme, ThemePalette> = {
  emerald: {
    id: "emerald",
    label: "Pine",
    bg: "#0E3F32",
    surface: "#124B3C",
    ink: "#F9F7F2",
    muted: "rgba(249, 247, 242, 0.74)",
    accent: "#D6AE68",
    ringTrack: "rgba(249, 247, 242, 0.16)",
    ringStroke: "#D6AE68",
    border: "rgba(249, 247, 242, 0.16)",
    swatch: "#0E3F32",
  },
  obsidian: {
    id: "obsidian",
    label: "Obsidian",
    bg: "#0E1110",
    surface: "#161A18",
    ink: "#EFECE6",
    muted: "rgba(239, 236, 230, 0.68)",
    accent: "#D6AE68",
    ringTrack: "rgba(239, 236, 230, 0.12)",
    ringStroke: "#3C8D73",
    border: "rgba(239, 236, 230, 0.14)",
    swatch: "#0E1110",
  },
  alabaster: {
    id: "alabaster",
    label: "Alabaster",
    bg: "#F9F7F2",
    surface: "#FFFFFF",
    ink: "#181A18",
    muted: "rgba(24, 26, 24, 0.64)",
    accent: "#B5853E",
    ringTrack: "rgba(24, 26, 24, 0.08)",
    ringStroke: "#0E3F32",
    border: "rgba(24, 26, 24, 0.10)",
    swatch: "#F9F7F2",
  },
};

export type StoryCardPayload =
  | { kind: "streak" }
  | { kind: "circle" }
  | { kind: "milestone"; tier: MilestoneTier; celebrate?: boolean }
  | {
      kind: "ayah";
      surahName: string;
      verses: QuranVerse[];
      initialVerseId?: number;
    }
  | {
      kind: "salah";
      surahName: string;
      surahNameArabic: string;
      wordsMastered: number;
      wordsTotal: number;
    };

interface CardRenderData {
  mode: ShareCardMode;
  theme: ThemePalette;
  readerName: string;
  demo: boolean;
  streakDays: number;
  bestStreak: number;
  recentWeek: Array<{ label: string; lit: boolean; paused: boolean }>;
  dailyProgress: string;
  hijriDate: string;
  // Mode B: Circle
  circleName: string;
  circlePercent: number;
  circleCount: number;
  circleTarget: number;
  circleUnit: string;
  circleIsDaily: boolean;
  circleCode: string;
  circleMemberCount: number;
  // Mode C: SalahXP
  salahSurahName: string;
  salahSurahArabic: string;
  salahPercent: number;
  salahWordsMastered: number;
  salahWordsTotal: number;
  // Mode D: Ayah
  ayahSurahName: string;
  selectedVerse?: QuranVerse;
  reflection: string;
}

const CANVAS_W = 540;
const CANVAS_H = 960;

function ShareCardCanvas({ data }: { data: CardRenderData }) {
  const { mode, theme } = data;

  const ringSize = 186;
  const ringStroke = 5.5;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringPercent =
    mode === "circle"
      ? data.circlePercent
      : Math.min(100, Math.max(0, Math.round(data.salahPercent)));
  const ringOffset =
    ringCircumference - (ringPercent / 100) * ringCircumference;

  const topLeftLabel =
    mode === "streak"
      ? "Quran reading log"
      : mode === "circle"
        ? "Khatam Circle"
        : mode === "salah"
          ? "Salah Comprehension"
          : "Ayah Reflection";

  const topRightLabel =
    mode === "streak"
      ? data.hijriDate
      : mode === "circle"
        ? `${data.circleMemberCount} Members`
        : mode === "salah"
          ? data.salahSurahName
            ? "Surah " + data.salahSurahName
            : "Core prayer words"
          : `${data.ayahSurahName} · ${data.selectedVerse?.verseKey ?? ""}`;

  return (
    <div
      style={{
        width: CANVAS_W,
        height: CANVAS_H,
        backgroundColor: theme.bg,
        color: theme.ink,
        padding: "56px 46px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Top Editorial Hairline Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `1px solid ${theme.border}`,
          paddingBottom: 18,
          gap: 12,
        }}
      >
        <span
          style={{
            fontSize: 11,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: theme.muted,
          }}
        >
          {data.demo ? `Demo · ${topLeftLabel}` : topLeftLabel}
        </span>
        <span
          style={{
            fontSize: 11,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: theme.accent,
            textAlign: "right",
          }}
        >
          {topRightLabel}
        </span>
      </div>

      {mode === "streak" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 30,
            margin: "auto 0",
          }}
        >
          {data.readerName && (
            <div
              dir="auto"
              style={{
                fontFamily: "'Instrument Serif', 'Amiri', Georgia, serif",
                fontSize: 44,
                lineHeight: 1.12,
                maxWidth: "100%",
                overflowWrap: "anywhere",
                color: theme.ink,
              }}
            >
              {data.readerName}
            </div>
          )}
          <div>
            <div
              style={{
                fontFamily: "'Instrument Serif', Georgia, serif",
                fontSize: 158,
                lineHeight: 0.85,
                fontWeight: 400,
                fontVariantNumeric: "lining-nums tabular-nums",
                color: theme.ink,
              }}
            >
              {data.streakDays}
            </div>
            <h2
              style={{
                margin: "20px 0 0",
                fontFamily: "'Instrument Serif', Georgia, serif",
                fontWeight: 400,
                fontSize: 40,
                lineHeight: 1.1,
                color: theme.ink,
              }}
            >
              {data.streakDays === 1
                ? "Day of Quran reading"
                : "Days of Quran reading"}
            </h2>
            <p style={{ margin: "10px 0 0", fontSize: 17, color: theme.muted }}>
              {data.streakDays > 0
                ? "Current streak"
                : "Ready to start a streak"}
            </p>
          </div>

          <div
            style={{
              alignSelf: "stretch",
              border: `1px solid ${theme.border}`,
              borderRadius: 24,
              backgroundColor: theme.surface,
              padding: "23px 22px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: 12,
                marginBottom: 19,
                fontSize: 16,
                color: theme.muted,
              }}
            >
              <span>Last 7 days</span>
              <span style={{ color: theme.ink, fontWeight: 700 }}>
                Best streak · {data.bestStreak}{" "}
                {data.bestStreak === 1 ? "day" : "days"}
              </span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gap: 6,
              }}
            >
              {data.recentWeek.map(({ label, lit, paused }, index) => (
                <div
                  key={index}
                  style={{ display: "grid", justifyItems: "center", gap: 8 }}
                >
                  <span
                    style={{
                      display: "block",
                      width: 22,
                      height: 22,
                      boxSizing: "border-box",
                      borderRadius: "50%",
                      border: `1px ${paused && !lit ? "dashed" : "solid"} ${lit || paused ? theme.ringStroke : theme.border}`,
                      backgroundColor: lit ? theme.ringStroke : "transparent",
                    }}
                  />
                  <span style={{ fontSize: 13, color: theme.muted }}>
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p
            style={{
              margin: 0,
              fontSize: 16,
              fontWeight: 600,
              color: theme.muted,
            }}
          >
            {data.dailyProgress}
          </p>
        </div>
      )}

      {/* MODE B: CIRCLE MILESTONE */}
      {mode === "circle" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 28,
            marginTop: "auto",
            marginBottom: "auto",
          }}
        >
          <span
            style={{
              fontSize: 12,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: theme.accent,
            }}
          >
            {data.circleName}
          </span>

          <div
            style={{
              position: "relative",
              width: ringSize,
              height: ringSize,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              style={{ transform: "rotate(-90deg)" }}
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={theme.ringTrack}
                strokeWidth={ringStroke}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={theme.ringStroke}
                strokeWidth={ringStroke}
                strokeLinecap={ringPercent ? "round" : "butt"}
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                style={{
                  fontFamily: "'Instrument Serif', Georgia, serif",
                  fontSize: 56,
                  lineHeight: 1,
                  color: theme.ink,
                }}
              >
                {ringPercent}%
              </span>
              <span
                style={{
                  marginTop: 6,
                  fontSize: 10,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  color: theme.muted,
                }}
              >
                {data.circleIsDaily ? "Daily goal" : "Khatam"}
              </span>
            </div>
          </div>

          <h2
            style={{
              fontFamily: "'Instrument Serif', Georgia, serif",
              fontSize: 38,
              lineHeight: 1.2,
              fontWeight: 400,
              margin: 0,
              color: theme.ink,
              maxWidth: 420,
            }}
          >
            {data.circleIsDaily
              ? "Our shared daily reading"
              : "Our Khatam Circle"}{" "}
            reached {ringPercent}% together.
          </h2>

          <p
            style={{
              fontSize: 14,
              lineHeight: 1.55,
              color: theme.muted,
              margin: 0,
            }}
          >
            {data.circleCount} of {data.circleTarget}{" "}
            {data.circleUnit.toLowerCase()} read together · Jump in and read
            your daily portion with us.
          </p>

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              border: `1px solid ${theme.border}`,
              backgroundColor: theme.surface,
              borderRadius: 999,
              padding: "10px 22px",
            }}
          >
            <span
              style={{
                fontSize: 11,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: theme.muted,
              }}
            >
              Join Code
            </span>
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 16,
                fontWeight: 600,
                letterSpacing: "0.16em",
                color: theme.accent,
              }}
            >
              {data.circleCode}
            </span>
          </div>
        </div>
      )}

      {/* MODE C: SALAHXP MASTERY */}
      {mode === "salah" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 28,
            marginTop: "auto",
            marginBottom: "auto",
          }}
        >
          <span
            dir="rtl"
            lang="ar"
            translate="no"
            style={{
              fontFamily: "'Amiri', Georgia, serif",
              fontSize: 42,
              color: theme.accent,
              lineHeight: 1.4,
            }}
          >
            {data.salahSurahArabic}
          </span>

          <div
            style={{
              position: "relative",
              width: ringSize,
              height: ringSize,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              style={{ transform: "rotate(-90deg)" }}
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={theme.ringTrack}
                strokeWidth={ringStroke}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={theme.ringStroke}
                strokeWidth={ringStroke}
                strokeLinecap={ringPercent ? "round" : "butt"}
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                style={{
                  fontFamily: "'Instrument Serif', Georgia, serif",
                  fontSize: 56,
                  lineHeight: 1,
                  color: theme.ink,
                }}
              >
                {ringPercent}%
              </span>
              <span
                style={{
                  marginTop: 6,
                  fontSize: 10,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  color: theme.muted,
                }}
              >
                Words mastered
              </span>
            </div>
          </div>

          <h2
            style={{
              fontFamily: "'Instrument Serif', Georgia, serif",
              fontSize: 38,
              lineHeight: 1.2,
              fontWeight: 400,
              maxWidth: 420,
              margin: 0,
              color: theme.ink,
            }}
          >
            {data.salahWordsMastered} of {data.salahWordsTotal} words mastered
          </h2>

          <p
            style={{
              fontSize: 14,
              lineHeight: 1.6,
              color: theme.muted,
              maxWidth: 380,
              margin: 0,
            }}
          >
            {data.salahSurahName
              ? `Surah ${data.salahSurahName}`
              : "Core Salah vocabulary"}
          </p>
        </div>
      )}

      {/* MODE D: AYAH REFLECTION */}
      {mode === "ayah" && data.selectedVerse && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 26,
            marginTop: "auto",
            marginBottom: "auto",
          }}
        >
          <p
            dir="rtl"
            lang="ar"
            translate="no"
            style={{
              fontFamily: "'Amiri', Georgia, serif",
              fontSize: data.selectedVerse.textUthmani.length > 140 ? 28 : 35,
              lineHeight: 2.15,
              textAlign: "right",
              color: theme.ink,
              margin: 0,
            }}
          >
            {data.selectedVerse.textUthmani}{" "}
            <span style={{ color: theme.accent, fontSize: "0.66em" }}>
              ﴿{data.selectedVerse.verseNumber.toLocaleString("ar-EG")}﴾
            </span>
          </p>

          <div
            style={{
              height: 1,
              width: 72,
              backgroundColor: theme.accent,
            }}
          />

          <p
            translate="no"
            style={{
              fontFamily: "'Instrument Serif', Georgia, serif",
              fontSize: 25,
              lineHeight: 1.38,
              color: theme.ink,
              margin: 0,
            }}
          >
            “{data.selectedVerse.translation.replace(/<[^>]+>/g, "")}”
          </p>

          <p
            style={{
              fontSize: 13,
              color: theme.muted,
              margin: 0,
              letterSpacing: "0.04em",
            }}
          >
            Surah {data.ayahSurahName} · Ayah {data.selectedVerse.verseKey}
          </p>

          {data.reflection.trim() && (
            <div
              style={{
                borderLeft: `2px solid ${theme.accent}`,
                paddingLeft: 16,
                marginTop: 4,
              }}
            >
              <p
                style={{
                  fontSize: 14,
                  lineHeight: 1.55,
                  color: theme.muted,
                  margin: 0,
                }}
              >
                {data.reflection.trim()}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Unified Wird al-Quran Brand Footer */}
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          borderTop: `1px solid ${theme.border}`,
          paddingTop: 18,
          gap: 10,
        }}
      >
        <span
          style={{
            fontFamily: "'Instrument Serif', Georgia, serif",
            fontSize: 22,
            color: theme.ink,
          }}
        >
          Wird al-Quran
        </span>
        <span
          style={{
            fontSize: 10,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: theme.muted,
            textAlign: "right",
          }}
        >
          {mode === "salah" && data.readerName ? (
            <bdi>{data.readerName}</bdi>
          ) : mode === "streak" ? (
            "Daily Quran habit"
          ) : (
            "Build your daily habit"
          )}
        </span>
      </div>
    </div>
  );
}

const MODE_TABS: Array<{ id: ShareCardMode; label: string }> = [
  { id: "streak", label: "Streak" },
  { id: "circle", label: "Circle" },
  { id: "salah", label: "SalahXP" },
  { id: "ayah", label: "Ayah" },
];

interface StoryCardModalProps {
  open: boolean;
  onClose: () => void;
  payload: StoryCardPayload | null;
}

export function StoryCardModal({
  open,
  onClose,
  payload,
}: StoryCardModalProps) {
  const {
    demo,
    goal,
    goalCount,
    profileName,
    setGoalSheetOpen,
    demoSquad,
    squadCode,
    totalSalahMastered,
  } = useAppState();
  const milestones = useMilestones();
  const milestone = payload?.kind === "milestone" ? payload : null;
  const initialMode =
    payload && payload.kind !== "milestone" ? payload.kind : "streak";
  const initialVerse =
    payload?.kind === "ayah" ? payload.initialVerseId : undefined;

  const exportRef = useRef<HTMLDivElement | null>(null);
  const captionRef = useRef<HTMLDetailsElement | null>(null);
  const [includeName, setIncludeName] = useState(true);
  const [mode, setMode] = useState<ShareCardMode>(initialMode);
  const [themeId, setThemeId] = useState<StoryCardTheme>("emerald");
  const [selectedVerseId, setSelectedVerseId] = useState<number | undefined>(
    undefined,
  );
  const [reflection, setReflection] = useState("");
  const [busyAction, setBusyAction] = useState<"share" | "download" | null>(
    null,
  );
  const [savedToast, setSavedToast] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setSelectedVerseId(initialVerse);
    setIncludeName(true);
    setExportError(null);
    setCopiedCaption(false);
    setSavedToast(false);
  }, [open, initialMode, initialVerse]);

  const liveSquadQ = useGetSquad(squadCode, {
    query: {
      enabled: open && !milestone && !demo && squadCode.length >= 6,
      queryKey: getGetSquadQueryKey(squadCode),
      retry: false,
    },
  });

  const fallbackFatihahQ = useGetQuranChapter(1, undefined, {
    query: {
      enabled: open && !milestone && payload?.kind !== "ayah",
      queryKey: getGetQuranChapterQueryKey(1),
    },
  });

  if (!open || !payload) return null;

  const activeSquad = demo ? demoSquad : liveSquadQ.data;
  const circleStats = activeSquad ? circleProgress(activeSquad) : null;
  const ayahVerses =
    payload.kind === "ayah"
      ? payload.verses
      : (fallbackFatihahQ.data?.verses ?? []);
  const ayahSurahName =
    payload.kind === "ayah" ? payload.surahName : "Al-Fatihah";
  const selectedVerse =
    ayahVerses.find((v) => v.id === selectedVerseId) ?? ayahVerses[0];

  const salahSurahName = payload.kind === "salah" ? payload.surahName : "";
  const salahSurahArabic =
    payload.kind === "salah" ? payload.surahNameArabic : "الصلاة";
  const salahWordsMastered =
    payload.kind === "salah" ? payload.wordsMastered : totalSalahMastered;
  const salahWordsTotal =
    payload.kind === "salah" ? payload.wordsTotal : TOTAL_CORE_PRAYER_WORDS;
  const salahPercent = Math.round((salahWordsMastered / salahWordsTotal) * 100);
  const isMilestone = milestone !== null;
  const cardReady =
    isMilestone ||
    ((mode !== "ayah" || Boolean(selectedVerse)) &&
      (mode !== "circle" || Boolean(circleStats)));

  const theme = THEMES[themeId];
  const isStreak = !isMilestone && mode === "streak";
  const isPersonalCard = isStreak || isMilestone || mode === "salah";
  const readerName = isPersonalCard && includeName ? profileName : "";
  const milestoneTier = milestone?.tier ?? "daily";
  const tierMeta = MILESTONE_META[milestoneTier];
  const mData = { ...milestones.cardData, readerName };
  const celebrating = milestone?.celebrate === true;
  const canShareImage =
    typeof navigator.share === "function" &&
    (!navigator.canShare ||
      navigator.canShare({
        files: [
          new File(["preview"], "wird-al-quran.png", { type: "image/png" }),
        ],
      }));
  const dailyProgress = goalProgressText(goal, goalCount);

  const goalDays = `${mData.weekCompleted} ${mData.weekCompleted === 1 ? "daily goal" : "daily goals"} met`;
  const unit =
    mData.weekUnits === 1 ? GOAL_UNITS[goal.unit].singular : mData.unitsLabel;
  const loggedReading =
    mData.weekUnits === null
      ? "Reading total unavailable"
      : `${mData.weekUnits} ${unit.toLowerCase()} logged`;
  const weeklyRate =
    mData.weekKeptPercent === null
      ? ""
      : ` · ${mData.weekKeptPercent}% of goals kept`;
  const parasCompleted = mData.completedParas.length;
  const milestoneCaption: Record<MilestoneTier, string> = {
    daily: `${mData.dailyCompleted ? `Day ${mData.dayNumber} of my Wird streak` : "My daily Wird"}. ${mData.dailyProgress}.`,
    weekly: `Best Quran streak: ${milestones.bestStreak} days. Last 7 days: ${goalDays} · ${loggedReading}${weeklyRate}.`,
    monthly: `Best Quran streak: ${milestones.bestStreak} days. ${mData.monthDots.filter(Boolean).length} daily goals met in the last 30 days.`,
    juz: `Para ${mData.juzNumber} ${mData.completedParas.includes(mData.juzNumber) ? "complete" : "in progress"} · ${mData.juzName}. ${parasCompleted} of 30 Paras completed.`,
    khatam: `Khatam al-Quran ${parasCompleted === 30 ? "complete" : "in progress"} · ${parasCompleted} of 30 personal Paras completed (${mData.hijriDate}).`,
  };

  const cardData: CardRenderData = {
    mode,
    theme,
    readerName,
    demo,
    streakDays: milestones.currentStreak,
    bestStreak: milestones.bestStreak,
    recentWeek: milestones.recentWeek,
    dailyProgress,
    hijriDate: mData.hijriDate,
    circleName: activeSquad?.name ?? "Khatam Circle",
    circlePercent: circleStats?.percent ?? 0,
    circleCount: circleStats?.completed ?? 0,
    circleTarget: circleStats?.target ?? 0,
    circleUnit: circleStats?.unit ?? "",
    circleIsDaily: activeSquad?.goalMode === "shared",
    circleCode: activeSquad?.code ?? "",
    circleMemberCount: activeSquad?.members.length ?? 0,
    salahSurahName,
    salahSurahArabic,
    salahPercent,
    salahWordsMastered,
    salahWordsTotal,
    ayahSurahName,
    selectedVerse,
    reflection,
  };

  const appUrl = new URL(
    import.meta.env.BASE_URL,
    window.location.origin,
  ).toString();

  const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(
    window.location.hostname,
  );
  const publicLink = localHost ? "" : " " + appUrl;
  const streakLength =
    milestones.currentStreak +
    (milestones.currentStreak === 1 ? " day" : " days");
  const streakCaption =
    milestones.currentStreak > 0
      ? `My Quran reading streak is at ${streakLength}. ${dailyProgress}.`
      : `I’m starting my Quran reading streak. ${dailyProgress}.`;
  const byline = readerName ? ` — ${readerName}` : "";
  const verseText =
    selectedVerse?.translation.replace(/<[^>]+>/g, "").trim() ||
    selectedVerse?.textUthmani;

  const captionText =
    (demo ? "Demo preview. " : "") +
    (isMilestone
      ? `${milestoneCaption[milestoneTier]}${byline} • Wird al-Quran${publicLink}`
      : isStreak
        ? `${streakCaption}${byline} • Wird al-Quran${publicLink}`
        : mode === "circle"
          ? `${cardData.circleName}: ${cardData.circleCount} of ${cardData.circleTarget} ${cardData.circleUnit.toLowerCase()} logged together · ${cardData.circlePercent}% of ${cardData.circleIsDaily ? "today’s goal" : "our Khatam"}. Join with code ${cardData.circleCode} on Wird al-Quran${localHost ? "" : ` ${appUrl}?squad=${cardData.circleCode}`}.`
          : mode === "salah"
            ? `${salahWordsMastered} of ${salahWordsTotal} words mastered (${salahPercent}%) · ${salahSurahName ? "Surah " + salahSurahName : "Core Salah vocabulary"}${byline} • Wird al-Quran${publicLink}`
            : selectedVerse
              ? `"${verseText}" — Surah ${ayahSurahName} (${selectedVerse.verseKey})${reflection.trim() ? `\n\n${reflection.trim()}` : ""}\n\nWird al-Quran${publicLink}`
              : "");

  const fileName = isMilestone
    ? `wird-al-quran-${milestoneTier}-milestone.png`
    : isStreak
      ? "wird-al-quran-streak.png"
      : "wird-al-quran-card.png";

  const renderPngBlob = async (): Promise<Blob> => {
    if (!cardReady || !exportRef.current)
      throw new Error("Export surface not ready");
    const { toBlob } = await import("html-to-image");
    await document.fonts?.ready;
    const blob = await toBlob(exportRef.current, {
      width: CANVAS_W,
      height: CANVAS_H,
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: isMilestone ? tierMeta.bg : theme.bg,
    });
    if (!blob) throw new Error("Failed to render image");
    return blob;
  };

  const triggerBlobDownload = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = fileName;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const handleDownloadPng = async () => {
    setBusyAction("download");
    setExportError(null);
    try {
      const blob = await renderPngBlob();
      triggerBlobDownload(blob);
    } catch {
      setExportError("Could not generate PNG. Please try again.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleNativeShare = async () => {
    setBusyAction("share");
    setExportError(null);
    try {
      const blob = await renderPngBlob();
      const pngFile = new File([blob], fileName, {
        type: "image/png",
      });
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        (!navigator.canShare || navigator.canShare({ files: [pngFile] }))
      ) {
        await navigator.share({
          files: [pngFile],
          title: "Wird al-Quran",
          text: captionText,
        });
      } else {
        triggerBlobDownload(blob);
      }
    } catch (err) {
      // User cancelling native share sheet is not an error
      if (err instanceof Error && err.name === "AbortError") {
        // no-op
      } else {
        setExportError("Could not open share sheet. Try Download PNG instead.");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCaption = async () => {
    setExportError(null);
    try {
      await navigator.clipboard.writeText(captionText);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      if (captionRef.current) {
        captionRef.current.open = true;
        captionRef.current.scrollIntoView({ block: "nearest" });
      }
      setExportError("Select the caption to copy it.");
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(captionText)}`;
  const cardCanvas = isMilestone ? (
    <MilestoneCardCanvas tier={milestoneTier} data={mData} />
  ) : (
    <ShareCardCanvas data={cardData} />
  );

  const nameControl =
    isPersonalCard &&
    (profileName ? (
      <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={includeName}
          onChange={(event) => setIncludeName(event.target.checked)}
          className="size-4 accent-primary"
        />
        Include my name
      </label>
    ) : (
      !celebrating && (
        <button
          type="button"
          onClick={() => {
            onClose();
            setGoalSheetOpen(true);
          }}
          className="inline-flex min-h-9 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Add my name to the card
        </button>
      )
    ));

  return (
    <AppSheet
      open
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
      title={
        isMilestone
          ? celebrating
            ? tierMeta.title + " unlocked"
            : "Share " + tierMeta.title
          : isStreak
            ? "Share your streak"
            : "Share Studio"
      }
      description={
        isStreak
          ? "A portrait card with your Quran reading streak and the last 7 days."
          : undefined
      }
      testId="modal-story-card"
    >
      {/* Clean Dedicated Offscreen Export Surface (540x960 @ pixelRatio 2 = 1080x1920 PNG) */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: -9999,
          top: 0,
          width: CANVAS_W,
          height: CANVAS_H,
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        {cardReady && <div ref={exportRef}>{cardCanvas}</div>}
      </div>

      <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
        {!isMilestone && (
          <div
            className="grid grid-cols-4 gap-1 rounded-xl border border-black/8 bg-background/70 p-1 text-[11px] dark:border-white/10"
            role="group"
            aria-label="Choose what to share"
          >
            {MODE_TABS.map((tab) => {
              const active = mode === tab.id;
              const disabled = tab.id === "circle" && !activeSquad;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => setMode(tab.id)}
                  data-testid={`button-share-mode-${tab.id}`}
                  className={cn(
                    "ease-quiet rounded-lg py-1.5 font-medium",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                    disabled && "cursor-not-allowed opacity-40",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {!isMilestone && nameControl}

        {/* Crisp Scaled 9:16 Live Preview (234 x 416) */}
        <div
          data-testid="share-card-preview"
          className={cn(
            "relative mx-auto aspect-[9/16] w-[234px] overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 [--card-scale:0.433333]",
            isMilestone &&
              "[@media(max-height:690px)]:w-[198px] [@media(max-height:690px)]:[--card-scale:0.366667]",
          )}
        >
          {cardReady ? (
            <div
              className="absolute left-0 top-0"
              style={{
                width: CANVAS_W,
                height: CANVAS_H,
                transform: "scale(var(--card-scale))",
                transformOrigin: "top left",
              }}
            >
              {cardCanvas}
            </div>
          ) : (
            <p
              role="status"
              className="grid h-full place-items-center bg-muted p-4 text-center text-sm text-muted-foreground"
            >
              {mode === "ayah"
                ? fallbackFatihahQ.isError
                  ? "Ayah details unavailable."
                  : "Loading Ayah details…"
                : liveSquadQ.isError
                  ? "Circle progress unavailable."
                  : "Loading Circle progress…"}
            </p>
          )}
        </div>

        {isMilestone && nameControl}

        {!isMilestone && (
          <div className="grid grid-cols-3 gap-2">
            {(Object.values(THEMES) as ThemePalette[]).map((t) => {
              const active = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  data-testid={`button-story-theme-${t.id}`}
                  className={cn(
                    "ease-quiet flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left",
                    active
                      ? "border-primary bg-primary/8"
                      : "border-black/8 hover:border-primary/40 dark:border-white/10",
                  )}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                    style={{ backgroundColor: t.swatch }}
                  />
                  <span className="truncate text-[11px] font-medium text-foreground">
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Ayah Selector + Optional 1-line Reflection (Mode D only) */}
        {!isMilestone && mode === "ayah" && ayahVerses.length > 0 && (
          <div className="space-y-3 rounded-xl border border-black/8 bg-background/60 p-3.5 dark:border-white/10">
            <div>
              <label
                htmlFor="story-ayah-select"
                className="block text-[11px] uppercase tracking-[0.16em] text-muted-foreground"
              >
                Featured Ayah
              </label>
              <Select
                value={selectedVerse ? String(selectedVerse.id) : undefined}
                onValueChange={(id) => setSelectedVerseId(Number(id))}
              >
                <SelectTrigger
                  id="story-ayah-select"
                  className="mt-1.5 h-11 rounded-xl border-border bg-card shadow-none"
                >
                  <SelectValue placeholder="Choose an ayah" />
                </SelectTrigger>
                <SelectContent className="z-[60] max-h-56 rounded-xl bg-card">
                  {ayahVerses.map((verse) => (
                    <SelectItem key={verse.id} value={String(verse.id)}>
                      Ayah {verse.verseNumber} · {verse.verseKey}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <label
                  htmlFor="story-reflection-input"
                  className="uppercase tracking-[0.16em] text-muted-foreground"
                >
                  1-line reflection (optional)
                </label>
                <span className="font-mono text-muted-foreground">
                  {reflection.length}/140
                </span>
              </div>
              <input
                id="story-reflection-input"
                type="text"
                maxLength={140}
                placeholder="One quiet takeaway to share..."
                value={reflection}
                onChange={(e) =>
                  setReflection(
                    e.target.value.replace(/<[^>]*>/g, "").slice(0, 140),
                  )
                }
                data-testid="input-story-reflection"
                className="ease-quiet mt-1.5 h-9 w-full rounded-lg border border-black/10 bg-card px-3 text-xs outline-none focus:border-primary dark:border-white/12"
              />
            </div>
          </div>
        )}

        {cardReady && (
          <details
            ref={captionRef}
            className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
          >
            <summary className="cursor-pointer font-semibold">
              Share caption
            </summary>
            <p dir="auto" className="mt-2 break-words text-muted-foreground">
              {captionText}
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-9 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
            >
              <MessageCircle className="size-4" aria-hidden="true" /> Send
              caption on WhatsApp
            </a>
            {canShareImage && (
              <button
                type="button"
                onClick={handleCopyCaption}
                className="ml-3 min-h-9 font-medium text-primary underline-offset-4 hover:underline"
              >
                {copiedCaption ? "Copied" : "Copy caption"}
              </button>
            )}
          </details>
        )}
      </div>
      <footer className="shrink-0 space-y-2 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
        {exportError && (
          <p role="alert" className="text-center text-xs text-destructive">
            {exportError}
          </p>
        )}

        {savedToast && (
          <div
            className="rise flex items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary"
            role="status"
            data-testid="toast-card-saved"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2} />
            Saved! {fileName} downloaded.
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={canShareImage ? handleNativeShare : handleDownloadPng}
            disabled={!cardReady || busyAction !== null}
            data-testid={
              canShareImage
                ? "button-native-share-card"
                : "button-download-story-png"
            }
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-2 text-center text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
          >
            {canShareImage ? (
              <Share2 className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <Download className="size-4 shrink-0" aria-hidden="true" />
            )}
            {busyAction
              ? "Preparing…"
              : canShareImage
                ? isStreak
                  ? "Share streak"
                  : "Share card"
                : isStreak
                  ? "Save streak image"
                  : "Save card image"}
          </button>

          {canShareImage ? (
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!cardReady || busyAction !== null}
              data-testid="button-download-story-png"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-2 text-center text-sm font-semibold hover:bg-muted disabled:opacity-50"
            >
              <Download className="size-4 shrink-0" aria-hidden="true" />{" "}
              Download PNG
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCopyCaption}
              disabled={!cardReady}
              data-testid="button-copy-story-caption"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-2 text-center text-sm font-semibold hover:bg-muted"
            >
              {copiedCaption ? (
                <Check
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="size-4 shrink-0" aria-hidden="true" />
              )}
              {copiedCaption ? "Copied" : "Copy caption"}
            </button>
          )}
        </div>
      </footer>
    </AppSheet>
  );
}
