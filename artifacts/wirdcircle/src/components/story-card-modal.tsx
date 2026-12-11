import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Check, Copy, Download, X } from "lucide-react";
import type { QuranVerse } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

export type StoryCardTheme = "emerald" | "obsidian" | "alabaster";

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
    label: "Deep Pine Emerald",
    bg: "#0E3F32",
    surface: "#124B3C",
    ink: "#F9F7F2",
    muted: "rgba(249, 247, 242, 0.72)",
    accent: "#D6AE68",
    ringTrack: "rgba(249, 247, 242, 0.16)",
    ringStroke: "#D6AE68",
    border: "rgba(249, 247, 242, 0.16)",
    swatch: "#0E3F32",
  },
  obsidian: {
    id: "obsidian",
    label: "Midnight Obsidian",
    bg: "#0E1110",
    surface: "#161A18",
    ink: "#EFECE6",
    muted: "rgba(239, 236, 230, 0.66)",
    accent: "#D6AE68",
    ringTrack: "rgba(239, 236, 230, 0.12)",
    ringStroke: "#3C8D73",
    border: "rgba(239, 236, 230, 0.14)",
    swatch: "#0E1110",
  },
  alabaster: {
    id: "alabaster",
    label: "Warm Alabaster",
    bg: "#F9F7F2",
    surface: "#FFFFFF",
    ink: "#181A18",
    muted: "rgba(24, 26, 24, 0.62)",
    accent: "#B5853E",
    ringTrack: "rgba(24, 26, 24, 0.08)",
    ringStroke: "#0E3F32",
    border: "rgba(24, 26, 24, 0.10)",
    swatch: "#F9F7F2",
  },
};

export type StoryCardPayload =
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

interface StoryCardCanvasProps {
  theme: ThemePalette;
  payload: StoryCardPayload;
  selectedVerse?: QuranVerse;
  reflection: string;
}

function StoryCardCanvas({
  theme,
  payload,
  selectedVerse,
  reflection,
}: StoryCardCanvasProps) {
  const ringSize = 360;
  const ringStroke = 10;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const salahPercent =
    payload.kind === "salah" ? Math.min(100, Math.max(0, payload.percent)) : 0;
  const ringOffset =
    ringCircumference - (salahPercent / 100) * ringCircumference;

  return (
    <div
      style={{
        width: 1080,
        height: 1920,
        backgroundColor: theme.bg,
        color: theme.ink,
        padding: "120px 96px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      {/* Top Editorial Hairline Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `1px solid ${theme.border}`,
          paddingBottom: 36,
        }}
      >
        <span
          style={{
            fontSize: 24,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: theme.muted,
          }}
        >
          {payload.kind === "ayah" ? "Ayah Reflection" : "Salah Comprehension"}
        </span>
        <span
          style={{
            fontSize: 24,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: theme.accent,
          }}
        >
          {payload.kind === "ayah"
            ? `${payload.surahName} · ${selectedVerse?.verseKey ?? ""}`
            : `Surah ${payload.surahName}`}
        </span>
      </div>

      {/* Main Content */}
      {payload.kind === "ayah" && selectedVerse ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 56,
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
              fontSize: selectedVerse.textUthmani.length > 140 ? 60 : 74,
              lineHeight: 2.15,
              textAlign: "right",
              color: theme.ink,
              margin: 0,
            }}
          >
            {selectedVerse.textUthmani}{" "}
            <span style={{ color: theme.accent, fontSize: "0.65em" }}>
              ﴿{selectedVerse.verseNumber.toLocaleString("ar-EG")}﴾
            </span>
          </p>

          <div
            style={{
              height: 1,
              width: 140,
              backgroundColor: theme.accent,
            }}
          />

          <p
            translate="no"
            style={{
              fontFamily: "'Instrument Serif', Georgia, serif",
              fontSize: 48,
              lineHeight: 1.38,
              color: theme.ink,
              margin: 0,
            }}
          >
            “{selectedVerse.translation.replace(/<[^>]+>/g, "")}”
          </p>

          <p
            style={{
              fontSize: 26,
              color: theme.muted,
              margin: 0,
              letterSpacing: "0.04em",
            }}
          >
            Surah {payload.surahName} · Ayah {selectedVerse.verseKey}
          </p>

          {reflection.trim() && (
            <div
              style={{
                borderLeft: `3px solid ${theme.accent}`,
                paddingLeft: 32,
                marginTop: 12,
              }}
            >
              <p
                style={{
                  fontSize: 30,
                  lineHeight: 1.55,
                  color: theme.muted,
                  margin: 0,
                }}
              >
                {reflection.trim()}
              </p>
            </div>
          )}
        </div>
      ) : payload.kind === "salah" ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 64,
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
              fontSize: 82,
              color: theme.accent,
              lineHeight: 1.4,
            }}
          >
            {payload.surahNameArabic}
          </span>

          {/* Refined Emerald / Brass SVG Progress Ring */}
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
                  fontSize: 112,
                  lineHeight: 1,
                  color: theme.ink,
                }}
              >
                {salahPercent}%
              </span>
              <span
                style={{
                  marginTop: 12,
                  fontSize: 22,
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
              fontSize: 72,
              lineHeight: 1.2,
              fontWeight: 400,
              maxWidth: 820,
              margin: 0,
              color: theme.ink,
            }}
          >
            I now understand {salahPercent}% of Surah {payload.surahName} in
            Salah.
          </h2>

          <p
            style={{
              fontSize: 28,
              lineHeight: 1.6,
              color: theme.muted,
              maxWidth: 720,
              margin: 0,
            }}
          >
            Learning the words we stand with every day — quietly, word by word.
          </p>
        </div>
      ) : null}

      {/* Subtle Wordmark Footer */}
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          borderTop: `1px solid ${theme.border}`,
          paddingTop: 36,
        }}
      >
        <span
          style={{
            fontFamily: "'Instrument Serif', Georgia, serif",
            fontSize: 44,
            color: theme.ink,
          }}
        >
          WirdCircle
        </span>
        <span
          style={{
            fontSize: 22,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: theme.muted,
          }}
        >
          Wird al-Quran · Quiet Daily Presence
        </span>
      </div>
    </div>
  );
}

interface StoryCardModalProps {
  open: boolean;
  onClose: () => void;
  payload: StoryCardPayload | null;
}

export function StoryCardModal({ open, onClose, payload }: StoryCardModalProps) {
  const exportRef = useRef<HTMLDivElement | null>(null);
  const [themeId, setThemeId] = useState<StoryCardTheme>("emerald");
  const [selectedVerseId, setSelectedVerseId] = useState<number | undefined>(
    undefined,
  );
  const [reflection, setReflection] = useState("");
  const [exporting, setExporting] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  if (!open || !payload) return null;

  const theme = THEMES[themeId];
  const selectedVerse =
    payload.kind === "ayah"
      ? payload.verses.find(
          (v) => v.id === (selectedVerseId ?? payload.initialVerseId),
        ) ?? payload.verses[0]
      : undefined;

  const captionText =
    payload.kind === "ayah" && selectedVerse
      ? `"${selectedVerse.translation.replace(/<[^>]+>/g, "")}" — Surah ${payload.surahName} (${selectedVerse.verseKey})${reflection.trim() ? `\n\n${reflection.trim()}` : ""}\n\nShared via WirdCircle`
      : payload.kind === "salah"
        ? `I now understand ${payload.percent}% of Surah ${payload.surahName} in Salah — learning the words we stand with every day.\n\nShared via WirdCircle`
        : "";

  const handleDownloadPng = async () => {
    if (!exportRef.current) return;
    setExporting(true);
    setExportError(null);
    try {
      await document.fonts?.ready;
      const dataUrl = await toPng(exportRef.current, {
        width: 1080,
        height: 1920,
        pixelRatio: 1,
        cacheBust: true,
        backgroundColor: theme.bg,
      });

      const link = document.createElement("a");
      const filename =
        payload.kind === "ayah" && selectedVerse
          ? `wirdcircle-ayah-${selectedVerse.verseKey.replace(":", "-")}.png`
          : payload.kind === "salah"
            ? `wirdcircle-salahxp-${payload.surahName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`
            : "wirdcircle-story.png";
      link.download = filename;
      link.href = dataUrl;
      link.click();
    } catch {
      setExportError("Could not generate PNG. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const handleCopyCaption = () => {
    navigator.clipboard?.writeText(captionText).catch(() => {});
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Riya'-Safe Story Card Generator"
      data-testid="modal-story-card"
    >
      {/* Offscreen 1080x1920 Export Surface */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: -9999,
          top: 0,
          width: 1080,
          height: 1920,
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        <div ref={exportRef}>
          <StoryCardCanvas
            theme={theme}
            payload={payload}
            selectedVerse={selectedVerse}
            reflection={reflection}
          />
        </div>
      </div>

      <div className="rise max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Riya'-Safe Story Card · 1080 × 1920
            </p>
            <h2 className="font-display mt-1 text-2xl sm:text-3xl">
              {payload.kind === "ayah"
                ? "Ayah Reflection Card"
                : "SalahXP Milestone Card"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story card generator"
            data-testid="button-close-story-modal"
            className="ease-quiet flex h-8 w-8 items-center justify-center rounded-full border border-border hover:bg-muted"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-[270px_1fr]">
          {/* Exact 9:16 Scaled Live Preview (270 x 480) */}
          <div className="mx-auto overflow-hidden rounded-xl border border-border" style={{ width: 270, height: 480 }}>
            <div
              style={{
                width: 1080,
                height: 1920,
                transform: "scale(0.25)",
                transformOrigin: "top left",
              }}
            >
              <StoryCardCanvas
                theme={theme}
                payload={payload}
                selectedVerse={selectedVerse}
                reflection={reflection}
              />
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* Theme Picker */}
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  Editorial Theme
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {(Object.values(THEMES) as ThemePalette[]).map((t) => {
                    const active = t.id === themeId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setThemeId(t.id)}
                        data-testid={`button-story-theme-${t.id}`}
                        className={cn(
                          "ease-quiet flex flex-col items-start gap-2 rounded-lg border p-2.5 text-left",
                          active
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/40",
                        )}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-border"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span className="text-[11px] font-medium leading-tight text-foreground">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ayah Selector + Optional 1-line reflection (Ayah mode only) */}
              {payload.kind === "ayah" && payload.verses.length > 0 && (
                <>
                  <div>
                    <label
                      htmlFor="story-ayah-select"
                      className="block text-xs uppercase tracking-[0.16em] text-muted-foreground"
                    >
                      Featured Ayah
                    </label>
                    <select
                      id="story-ayah-select"
                      value={selectedVerse?.id ?? ""}
                      onChange={(e) => setSelectedVerseId(Number(e.target.value))}
                      data-testid="select-story-ayah"
                      className="ease-quiet mt-2 h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                    >
                      {payload.verses.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.verseKey} — {v.translation.replace(/<[^>]+>/g, "").slice(0, 48)}
                          {v.translation.length > 48 ? "…" : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="story-reflection-input"
                        className="uppercase tracking-[0.16em] text-muted-foreground"
                      >
                        Personal reflection (optional)
                      </label>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {reflection.length}/140
                      </span>
                    </div>
                    <textarea
                      id="story-reflection-input"
                      rows={2}
                      maxLength={140}
                      placeholder="One quiet takeaway to remember today..."
                      value={reflection}
                      onChange={(e) =>
                        setReflection(
                          e.target.value.replace(/<[^>]*>/g, "").slice(0, 140),
                        )
                      }
                      data-testid="input-story-reflection"
                      className="ease-quiet mt-2 w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>
                </>
              )}

              <p className="text-xs leading-relaxed text-muted-foreground">
                Designed to share the Quran's words and comprehension — never page counts, streaks, or personal ego.
              </p>

              {exportError && (
                <p className="text-xs text-destructive">{exportError}</p>
              )}
            </div>

            {/* Export Actions */}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={exporting}
                data-testid="button-download-story-png"
                className="ease-quiet inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
              >
                <Download className="h-4 w-4" strokeWidth={1.5} />
                {exporting ? "Exporting PNG..." : "Download PNG"}
              </button>
              <button
                type="button"
                onClick={handleCopyCaption}
                data-testid="button-copy-story-caption"
                className="ease-quiet inline-flex items-center justify-center gap-2 rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:border-primary/40"
              >
                {copiedCaption ? (
                  <>
                    <Check className="h-4 w-4 text-primary" strokeWidth={1.5} />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" strokeWidth={1.5} />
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
}
