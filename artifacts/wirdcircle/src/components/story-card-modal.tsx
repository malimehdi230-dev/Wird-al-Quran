import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toBlob } from "html-to-image";
import {
  Check,
  Copy,
  Download,
  Lock,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import {
  useGetQuranChapter,
  useGetSquad,
  getGetQuranChapterQueryKey,
  getGetSquadQueryKey,
  type QuranVerse,
} from "@workspace/api-client-react";
import { useAppState } from "@/lib/app-state";
import { PRAYER_DECK } from "@/lib/salah-deck";
import { cn } from "@/lib/utils";
import {
  MILESTONE_META,
  MILESTONE_ORDER,
  useMilestones,
  type MilestoneTier,
} from "@/lib/milestones";
import { MilestoneCardCanvas } from "@/components/milestone-cards";

export type StoryCardTheme = "emerald" | "obsidian" | "alabaster";
export type ShareCardMode = "habit" | "circle" | "salah" | "ayah" | "milestone";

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
    label: "Pine Emerald",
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
  | { kind: "habit" }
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
      percent: number;
    };

interface CardRenderData {
  mode: ShareCardMode;
  theme: ThemePalette;
  // Mode A: Habit
  streakDays: number;
  habitCompleted: boolean;
  commitmentText: string;
  // Mode B: Circle
  circleName: string;
  circlePercent: number;
  circleRukus: number;
  circleTotalRukus: number;
  circleCode: string;
  circleMemberCount: number;
  // Mode C: SalahXP
  salahSurahName: string;
  salahSurahArabic: string;
  salahPercent: number;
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
      ? Math.min(100, Math.max(0, Math.round(data.circlePercent)))
      : Math.min(100, Math.max(0, Math.round(data.salahPercent)));
  const ringOffset =
    ringCircumference - (ringPercent / 100) * ringCircumference;

  const topLeftLabel =
    mode === "habit"
      ? "Daily Quran Habit"
      : mode === "circle"
        ? "Khatam Circle"
        : mode === "salah"
          ? "Salah Comprehension"
          : "Ayah Reflection";

  const topRightLabel =
    mode === "habit"
      ? data.habitCompleted
        ? `${data.streakDays}-Day Streak`
        : "Daily Wird"
      : mode === "circle"
        ? `${data.circleMemberCount} Members`
        : mode === "salah"
          ? `Surah ${data.salahSurahName}`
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
          {topLeftLabel}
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

      {/* MODE A: DAILY HABIT / STREAK */}
      {mode === "habit" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 28,
            marginTop: "auto",
            marginBottom: "auto",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignSelf: "flex-start",
              border: `1px solid ${theme.border}`,
              backgroundColor: theme.surface,
              borderRadius: 999,
              padding: "8px 16px",
              fontSize: 12,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: theme.accent,
            }}
          >
            {data.habitCompleted
              ? `${data.streakDays}-Day Consistent Wird · ${data.commitmentText}`
              : `Today's Wird · ${data.commitmentText}`}
          </div>

          <h2
            style={{
              fontFamily: "'Instrument Serif', Georgia, serif",
              fontSize: 44,
              lineHeight: 1.18,
              fontWeight: 400,
              margin: 0,
              color: theme.ink,
            }}
          >
            {data.habitCompleted
              ? "“The most beloved deeds to Allah are the most consistent, even if small.”"
              : "A small, steady portion. Begin where you are, and return again tomorrow."}
          </h2>

          <div
            style={{
              height: 1,
              width: 72,
              backgroundColor: theme.accent,
            }}
          />

          <p
            style={{
              fontSize: 14,
              lineHeight: 1.65,
              color: theme.muted,
              margin: 0,
            }}
          >
            {data.habitCompleted
              ? "Sahih al-Bukhari · Quiet daily presence with the Quran — a few minutes every day beats a rushed sprint once a year."
              : "Quiet daily presence with the Quran · Wird al-Quran"}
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
                strokeLinecap="round"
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
                Khatam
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
            Our Khatam Circle reached {ringPercent}% together.
          </h2>

          <p
            style={{
              fontSize: 14,
              lineHeight: 1.55,
              color: theme.muted,
              margin: 0,
            }}
          >
            {data.circleRukus} of {data.circleTotalRukus} Rukus read together ·
            Jump in and read your daily portion with us.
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
                strokeLinecap="round"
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
                Understood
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
            I now understand {ringPercent}% of Surah {data.salahSurahName} in
            Salah.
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
            Learning the words we stand with every day — quietly, word by word.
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
          Build your daily habit · Wird al-Quran
        </span>
      </div>
    </div>
  );
}

const MODE_TABS: Array<{ id: ShareCardMode; label: string }> = [
  { id: "habit", label: "Daily Habit" },
  { id: "circle", label: "Circle" },
  { id: "salah", label: "SalahXP" },
  { id: "ayah", label: "Ayah" },
  { id: "milestone", label: "Milestones" },
];

interface StoryCardModalProps {
  open: boolean;
  onClose: () => void;
  payload: StoryCardPayload | null;
}

export function StoryCardModal({ open, onClose, payload }: StoryCardModalProps) {
  const {
    demo,
    commitment,
    demoSquad,
    squadCode,
    overallSalahPercent,
  } = useAppState();
  const milestones = useMilestones();

  const exportRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<ShareCardMode>(payload?.kind ?? "habit");
  const [themeId, setThemeId] = useState<StoryCardTheme>("emerald");
  const [milestoneTier, setMilestoneTier] = useState<MilestoneTier>("daily");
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

  // Sync mode whenever the modal opens with a new payload
  useEffect(() => {
    if (open && payload) {
      setMode(payload.kind);
      if (payload.kind === "ayah") {
        setSelectedVerseId(payload.initialVerseId);
      }
      if (payload.kind === "milestone") {
        setMilestoneTier(payload.tier);
      }
      setExportError(null);
    }
  }, [open, payload]);

  // Lock background scroll & support Escape to close
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const liveSquadQ = useGetSquad(squadCode, {
    query: {
      enabled: open && !demo && squadCode.length >= 6,
      queryKey: getGetSquadQueryKey(squadCode),
      retry: false,
    },
  });

  const fallbackFatihahQ = useGetQuranChapter(1, {
    query: {
      enabled: open && payload?.kind !== "ayah",
      queryKey: getGetQuranChapterQueryKey(1),
    },
  });

  if (!open || !payload) return null;

  const activeSquad = demo
    ? demoSquad
    : liveSquadQ.data ?? {
        ...demoSquad,
        name: "Your Khatam Circle",
        code: "",
        streakDays: 0,
        completedRukus: 0,
        totalRukus: 556,
        khatamPercent: 0,
        members: [],
      };
  const ayahVerses =
    payload.kind === "ayah"
      ? payload.verses
      : fallbackFatihahQ.data?.verses ?? [];
  const ayahSurahName =
    payload.kind === "ayah" ? payload.surahName : "Al-Fatihah";
  const selectedVerse =
    ayahVerses.find((v) => v.id === selectedVerseId) ?? ayahVerses[0];

  const salahSurahName =
    payload.kind === "salah" ? payload.surahName : PRAYER_DECK[0].nameSimple;
  const salahSurahArabic =
    payload.kind === "salah"
      ? payload.surahNameArabic
      : PRAYER_DECK[0].nameArabic;
  const salahPercent =
    payload.kind === "salah" ? payload.percent : overallSalahPercent;

  const commitmentText =
    commitment === "2_rukus"
      ? "2 Rukus"
      : commitment === "3_pages"
        ? "3 Pages"
        : "1 Short Surah";

  const theme = THEMES[themeId];
  const isMilestone = mode === "milestone";
  const tierMeta = MILESTONE_META[milestoneTier];
  const mData = milestones.cardData;
  const celebrating = payload.kind === "milestone" && payload.celebrate;

  const selectMilestoneMode = () => {
    const highest = [...milestones.statuses].reverse().find((st) => st.unlocked);
    if (!milestones.statuses.find((st) => st.tier === milestoneTier)?.unlocked) {
      setMilestoneTier(highest?.tier ?? "daily");
    }
    setMode("milestone");
  };

  const milestoneCaption: Record<MilestoneTier, string> = {
    daily: `Day ${mData.dayNumber} · Daily Wird complete (${mData.commitmentLabel}). Small & consistent — Wird al-Quran: `,
    weekly: `Best Quran streak: ${milestones.bestStreak} days. Last 7 days: ${mData.weekCompleted} reading days · ${mData.weekUnits} ${mData.unitsLabel} · ${mData.weekKeptPercent}% kept. Wird al-Quran: `,
    monthly: `A ${milestones.bestStreak}-day Quran streak — ${mData.monthDots.filter(Boolean).length} of the last 30 days recorded (${mData.hijriMonthStamp}). Wird al-Quran: `,
    juz: `Juz ${mData.juzNumber} ${mData.juzCompletedCount >= mData.juzNumber ? "complete" : "in progress"} · ${mData.juzName}. ${mData.juzCompletedCount} of 30 Paras on the Khatam journey — Wird al-Quran: `,
    khatam: `Khatam al-Quran ${mData.khatamCompletedCount >= 30 ? "complete" : "in progress"} — ${mData.khatamCompletedCount} of 30 Paras (${mData.hijriDate}). O Allah, make the Quran the spring of my heart. Wird al-Quran: `,
  };

  const cardData: CardRenderData = {
    mode,
    theme,
    streakDays: milestones.currentStreak,
    habitCompleted: milestones.todayCompleted,
    commitmentText,
    circleName: activeSquad.name,
    circlePercent: activeSquad.khatamPercent,
    circleRukus: activeSquad.completedRukus,
    circleTotalRukus: activeSquad.totalRukus,
    circleCode: activeSquad.code,
    circleMemberCount: activeSquad.members.length,
    salahSurahName,
    salahSurahArabic,
    salahPercent,
    ayahSurahName,
    selectedVerse,
    reflection,
  };

  const appUrl =
    typeof window !== "undefined" ? window.location.origin : "";

  const captionText =
    mode === "milestone"
      ? `${milestoneCaption[milestoneTier]}${appUrl}`
      : mode === "habit"
      ? cardData.habitCompleted
        ? `${cardData.streakDays}-Day Consistent Wird · ${cardData.commitmentText} completed today. Build your daily Quran habit with Wird al-Quran: ${appUrl}`
        : `A quiet daily portion with the Quran · ${cardData.commitmentText}. Begin your Wird with Wird al-Quran: ${appUrl}`
      : mode === "circle"
        ? `Our Khatam Circle (${cardData.circleName}) reached ${Math.round(cardData.circlePercent)}% together! Join us with code ${cardData.circleCode} on Wird al-Quran: ${appUrl}?squad=${cardData.circleCode}`
        : mode === "salah"
          ? `I now understand ${cardData.salahPercent}% of Surah ${cardData.salahSurahName} in Salah — learning the words we stand with every day on Wird al-Quran: ${appUrl}`
          : selectedVerse
            ? `"${selectedVerse.translation.replace(/<[^>]+>/g, "")}" — Surah ${ayahSurahName} (${selectedVerse.verseKey})${reflection.trim() ? `\n\n${reflection.trim()}` : ""}\n\nBuild your daily Quran habit · Wird al-Quran: ${appUrl}`
            : `Build your daily Quran habit with Wird al-Quran: ${appUrl}`;

  const fileName = isMilestone
    ? `wird-al-quran-${milestoneTier}-milestone.png`
    : "wird-al-quran-card.png";

  const renderPngBlob = async (): Promise<Blob> => {
    if (!exportRef.current) throw new Error("Export surface not ready");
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

  const handleCopyCaption = () => {
    navigator.clipboard?.writeText(captionText).catch(() => {});
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 1800);
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(captionText)}`;

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Share Studio"
      data-testid="modal-story-card"
      onClick={onClose}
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
        <div ref={exportRef}>
          {isMilestone ? (
            <MilestoneCardCanvas tier={milestoneTier} data={mData} />
          ) : (
            <ShareCardCanvas data={cardData} />
          )}
        </div>
      </div>

      {/* Modal Card: max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl */}
      <div
        className="rise max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-black/10 bg-card dark:border-white/12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Crisp Sticky Header + Close (X) */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/8 bg-card/95 px-5 py-3.5 backdrop-blur-md dark:border-white/10">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {celebrating && isMilestone
                ? `Milestone Unlocked · Tier ${tierMeta.rank}`
                : "Share Studio · 1080 × 1920"}
            </p>
            <h2 className="font-display text-xl leading-tight text-foreground">
              {isMilestone ? tierMeta.title : "Inspire a Daily Habit"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share Studio"
            data-testid="button-close-story-modal"
            className="ease-quiet flex h-8 w-8 items-center justify-center rounded-full border border-black/8 bg-background hover:bg-muted dark:border-white/10"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* 4 Switchable Card Modes */}
          <div
            className="grid grid-cols-5 gap-1 rounded-xl border border-black/8 bg-background/70 p-1 text-[11px] dark:border-white/10"
            role="tablist"
            aria-label="Share card modes"
          >
            {MODE_TABS.map((tab) => {
              const active = mode === tab.id;
              const disabled =
                (tab.id === "milestone" && milestones.unlockedCount === 0) ||
                (tab.id === "circle" && !demo && !liveSquadQ.data);
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-disabled={disabled}
                  disabled={disabled}
                  onClick={() =>
                    tab.id === "milestone" ? selectMilestoneMode() : setMode(tab.id)
                  }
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

          {/* Crisp Scaled 9:16 Live Preview (234 x 416) */}
          <div
            className="mx-auto overflow-hidden rounded-2xl border border-black/10 dark:border-white/10"
            style={{ width: 234, height: 416 }}
          >
            <div
              style={{
                width: CANVAS_W,
                height: CANVAS_H,
                transform: `scale(${234 / CANVAS_W})`,
                transformOrigin: "top left",
              }}
            >
              {isMilestone ? (
                <MilestoneCardCanvas tier={milestoneTier} data={mData} />
              ) : (
                <ShareCardCanvas data={cardData} />
              )}
            </div>
          </div>

          {/* Milestone Tier Selector (escalating prestige) */}
          {isMilestone && (
            <div className="space-y-2">
              <div
                className="grid grid-cols-5 gap-1.5"
                role="radiogroup"
                aria-label="Milestone tier"
              >
                {MILESTONE_ORDER.map((t) => {
                  const st = milestones.statuses.find((x) => x.tier === t);
                  const unlocked = !!st?.unlocked;
                  const active = t === milestoneTier;
                  return (
                    <button
                      key={t}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={!unlocked}
                      onClick={() => setMilestoneTier(t)}
                      data-testid={`button-milestone-tier-${t}`}
                      className={cn(
                        "ease-quiet flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-center",
                        active
                          ? "border-primary bg-primary/8"
                          : "border-black/8 hover:border-primary/40 dark:border-white/10",
                        !unlocked && "cursor-not-allowed opacity-45",
                      )}
                    >
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-full border border-black/15 text-[9px] font-medium"
                        style={{
                          backgroundColor: MILESTONE_META[t].bg,
                          color: t === "daily" ? "#0E3F32" : "#E5C158",
                        }}
                      >
                        {unlocked ? MILESTONE_META[t].rank : <Lock className="h-2.5 w-2.5" strokeWidth={2} />}
                      </span>
                      <span className="text-[10px] leading-tight font-medium text-foreground">
                        {MILESTONE_META[t].title.split(" ")[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-center text-[11px] text-muted-foreground">
                {tierMeta.edition}
              </p>
            </div>
          )}

          {/* 3 Editorial Theme Swatches */}
          <div className={cn("grid grid-cols-3 gap-2", isMilestone && "hidden")}>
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

          {/* Ayah Selector + Optional 1-line Reflection (Mode D only) */}
          {mode === "ayah" && ayahVerses.length > 0 && (
            <div className="space-y-3 rounded-xl border border-black/8 bg-background/60 p-3.5 dark:border-white/10">
              <div>
                <label
                  htmlFor="story-ayah-select"
                  className="block text-[11px] uppercase tracking-[0.16em] text-muted-foreground"
                >
                  Featured Ayah
                </label>
                <select
                  id="story-ayah-select"
                  value={selectedVerse?.id ?? ""}
                  onChange={(e) => setSelectedVerseId(Number(e.target.value))}
                  data-testid="select-story-ayah"
                  className="ease-quiet mt-1.5 h-9 w-full rounded-lg border border-black/10 bg-card px-2.5 text-xs outline-none focus:border-primary dark:border-white/12"
                >
                  {ayahVerses.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.verseKey} —{" "}
                      {v.translation.replace(/<[^>]+>/g, "").slice(0, 44)}
                      {v.translation.length > 44 ? "…" : ""}
                    </option>
                  ))}
                </select>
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

          {exportError && (
            <p className="text-center text-xs text-destructive">{exportError}</p>
          )}

          {savedToast && (
            <div
              className="rise flex items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary"
              data-testid="toast-card-saved"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
              Saved! {fileName} downloaded.
            </div>
          )}

          {/* Multi-Channel Share Actions */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleNativeShare}
                disabled={busyAction !== null}
                data-testid="button-native-share-card"
                className="ease-quiet inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
              >
                <Share2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                {busyAction === "share" ? "Preparing..." : "Share Card"}
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={busyAction !== null}
                data-testid="button-download-story-png"
                className="ease-quiet inline-flex items-center justify-center gap-2 rounded-full border border-black/10 bg-background px-4 py-2.5 text-xs font-medium text-foreground hover:border-primary/40 disabled:opacity-50 dark:border-white/12"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                {busyAction === "download"
                  ? "Saving..."
                  : savedToast
                    ? "Saved!"
                    : "Download PNG"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="button-share-whatsapp"
                className="ease-quiet inline-flex items-center justify-center gap-1.5 rounded-full border border-black/8 bg-background/70 px-3 py-2 text-xs font-medium text-foreground hover:border-primary/40 dark:border-white/10"
              >
                <MessageCircle className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                WhatsApp
              </a>

              <button
                type="button"
                onClick={handleCopyCaption}
                data-testid="button-copy-story-caption"
                className="ease-quiet inline-flex items-center justify-center gap-1.5 rounded-full border border-black/8 bg-background/70 px-3 py-2 text-xs font-medium text-foreground hover:border-primary/40 dark:border-white/10"
              >
                {copiedCaption ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
                    Copy Caption
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(modalContent, document.body);
}
