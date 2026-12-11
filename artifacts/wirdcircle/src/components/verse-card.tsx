import { useState } from "react";
import { Pause, Play, Share2, Volume2 } from "lucide-react";
import type { QuranVerse, QuranWord } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

interface Props {
  verse: QuranVerse;
  playingKey: string | null;
  onToggle: (key: string, url: string | null) => void;
  hideTranslation?: boolean;
  showTranslation?: boolean;
  onShare?: (verse: QuranVerse) => void;
}

export function VerseCard({
  verse,
  playingKey,
  onToggle,
  hideTranslation,
  showTranslation = true,
  onShare,
}: Props) {
  const [active, setActive] = useState<QuranWord | null>(null);
  const [revealed, setRevealed] = useState(!hideTranslation);
  const verseKey = `v-${verse.verseKey}`;
  const isPlaying = playingKey === verseKey;
  const words = verse.words.filter((w) => w.charTypeName === "word");
  const showTr = hideTranslation ? revealed : showTranslation;

  return (
    <article
      data-testid={`card-verse-${verse.verseKey}`}
      className={cn(
        "ease-quiet rise rounded-xl border bg-card p-6 sm:p-8",
        isPlaying ? "border-primary/40" : "border-border",
      )}
    >
      <header className="mb-4 flex items-center justify-between gap-2">
        <span className="font-mono text-xs tracking-wider text-muted-foreground">{verse.verseKey}</span>
        <div className="flex items-center gap-1.5">
          {onShare && (
            <button
              type="button"
              onClick={() => onShare(verse)}
              data-testid={`button-share-verse-${verse.verseKey}`}
              aria-label="Share Ayah Reflection Card"
              className="ease-quiet inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-2.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Card</span>
            </button>
          )}
          <button
            onClick={() => onToggle(verseKey, verse.audioUrl)}
            disabled={!verse.audioUrl}
            data-testid={`button-play-verse-${verse.verseKey}`}
            aria-label={isPlaying ? "Pause verse" : "Play verse"}
            className={cn(
              "ease-quiet inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs disabled:opacity-40",
              isPlaying ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
            )}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Play className="h-3.5 w-3.5" strokeWidth={1.5} />}
            {isPlaying ? "Playing" : "Listen"}
          </button>
        </div>
      </header>

      <p dir="rtl" lang="ar" translate="no" className="font-quran text-right text-[28px] sm:text-[32px]">
        {words.length > 0
          ? words.map((w) => (
              <span
                key={w.id}
                role="button"
                tabIndex={0}
                data-testid={`word-${verse.verseKey}-${w.position}`}
                onMouseEnter={() => setActive(w)}
                onFocus={() => setActive(w)}
                onClick={() => {
                  setActive(w);
                  onToggle(`w-${w.id}`, w.audioUrl);
                }}
                className={cn(
                  "ease-quiet cursor-pointer rounded-md px-1",
                  active?.id === w.id ? "bg-accent/15 text-primary" : "hover:bg-muted",
                  playingKey === `w-${w.id}` && "underline decoration-accent underline-offset-8",
                )}
              >
                {w.textUthmani}{" "}
              </span>
            ))
          : verse.textUthmani}
        <span className="mr-2 text-[0.6em] text-accent">﴿{verse.verseNumber.toLocaleString("ar-EG")}﴾</span>
      </p>

      <div className="mt-3 min-h-[44px] border-t border-border pt-3 text-sm" translate="no" data-testid={`text-word-detail-${verse.verseKey}`}>
        {active ? (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span dir="rtl" className="font-quran text-xl leading-none">{active.textUthmani}</span>
            <span className="italic text-muted-foreground">{active.transliteration ?? ""}</span>
            <span className="font-medium">{active.translation ?? "—"}</span>
            {active.audioUrl && <Volume2 className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Hover or tap a word to see its meaning.</span>
        )}
      </div>

      {showTr ? (
        <p translate="no" className="mt-4 text-[15px] leading-relaxed text-foreground/85" data-testid={`text-translation-${verse.verseKey}`}>
          {verse.translation.replace(/<[^>]+>/g, "")}
        </p>
      ) : hideTranslation ? (
        <button
          onClick={() => setRevealed(true)}
          data-testid={`button-reveal-${verse.verseKey}`}
          className="ease-quiet mt-4 w-full rounded-lg border border-dashed border-border py-3 text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground"
        >
          Say what it means in your head, then tap to reveal
        </button>
      ) : null}
    </article>
  );
}
