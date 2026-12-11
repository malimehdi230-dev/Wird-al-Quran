import { useState } from "react";
import { Check, Pause, Play, Volume2 } from "lucide-react";
import type { QuranVerse, QuranWord } from "@workspace/api-client-react";
import { makeWordKey } from "@/lib/salah-deck";
import { cn } from "@/lib/utils";

interface SalahTapReaderProps {
  chapterId: number;
  verses: QuranVerse[];
  playingKey: string | null;
  onToggleAudio: (key: string, url: string | null) => void;
  masteredSet: Set<string>;
  onToggleMastered: (wordKey: string) => void;
}

interface SelectedWordState {
  verseId: number;
  word: QuranWord;
  wordKey: string;
  verseAudioUrl: string | null;
}

export function SalahTapReader({
  chapterId,
  verses,
  playingKey,
  onToggleAudio,
  masteredSet,
  onToggleMastered,
}: SalahTapReaderProps) {
  const [selected, setSelected] = useState<SelectedWordState | null>(null);

  let runningIndex = 0;

  return (
    <div className="space-y-4" data-testid="salah-tap-reader">
      {verses.map((verse, verseIndex) => {
        const words = verse.words.filter((w) => w.charTypeName === "word");
        const startIndex = runningIndex;
        runningIndex += words.length;

        const verseAudioKey = `sv-${verse.verseKey}`;
        const isVersePlaying = playingKey === verseAudioKey;
        const activeInThisVerse =
          selected && selected.verseId === verse.id ? selected : null;

        return (
          <article
            key={verse.id}
            data-testid={`salah-verse-${verse.verseKey}`}
            className={cn(
              "ease-quiet rise rounded-xl border bg-card p-4 sm:p-6",
              isVersePlaying ? "border-primary/40" : "border-border",
            )}
          >
            <header className="mb-4 flex items-center justify-between gap-3">
              <span className="font-mono text-xs tracking-wider text-muted-foreground">
                {verse.verseKey}
              </span>
              <button
                onClick={() => onToggleAudio(verseAudioKey, verse.audioUrl)}
                disabled={!verse.audioUrl}
                data-testid={`button-salah-play-verse-${verse.verseKey}`}
                aria-label={isVersePlaying ? "Pause ayah" : "Play ayah"}
                className={cn(
                  "ease-quiet inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs disabled:opacity-40",
                  isVersePlaying
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:border-primary/40",
                )}
              >
                {isVersePlaying ? (
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                {isVersePlaying ? "Playing" : "Listen"}
              </button>
            </header>

            {/* Tappable Arabic Word Tokens */}
            <div
              dir="rtl"
              lang="ar"
              translate="no"
              className="flex flex-wrap items-baseline justify-start gap-x-2 gap-y-2.5"
            >
              {words.map((word, idx) => {
                const wordKey = makeWordKey(chapterId, startIndex + idx);
                const isSelected = activeInThisVerse?.wordKey === wordKey;
                const isMastered = masteredSet.has(wordKey);
                const isWordPlaying = playingKey === `sw-${word.id}`;

                return (
                  <button
                    key={word.id}
                    type="button"
                    data-testid={`salah-word-${verse.verseKey}-${word.position}`}
                    onClick={() => {
                      setSelected({
                        verseId: verse.id,
                        word,
                        wordKey,
                        verseAudioUrl: verse.audioUrl,
                      });
                      onToggleAudio(
                        `sw-${word.id}`,
                        word.audioUrl ?? verse.audioUrl,
                      );
                    }}
                    className={cn(
                      "ease-quiet font-quran rounded-lg border px-2.5 py-0.5 text-[28px] leading-[1.9] sm:text-[32px]",
                      isSelected
                        ? "border-accent bg-accent/15 text-foreground"
                        : isMastered
                          ? "border-primary/25 bg-primary/5 text-foreground hover:border-primary/50"
                          : "border-transparent bg-background/60 text-foreground hover:border-border hover:bg-muted/60",
                      isWordPlaying && "ring-1 ring-primary/40",
                    )}
                  >
                    {word.textUthmani}
                  </button>
                );
              })}
              <span className="font-quran self-center px-1 text-lg text-accent">
                ﴿{verse.verseNumber.toLocaleString("ar-EG")}﴾
              </span>
            </div>

            {/* Crisp Inline Word Detail Card */}
            {activeInThisVerse ? (
              <div
                translate="no"
                data-testid={`salah-word-detail-${verse.verseKey}`}
                className="rise mt-5 rounded-lg border border-accent/35 bg-background/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                    <span
                      dir="rtl"
                      className="font-quran text-2xl leading-none text-primary"
                    >
                      {activeInThisVerse.word.textUthmani}
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {activeInThisVerse.word.translation ?? "—"}
                    </span>
                    {activeInThisVerse.word.transliteration && (
                      <span className="text-xs italic text-muted-foreground">
                        {activeInThisVerse.word.transliteration}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onToggleAudio(
                          `sw-${activeInThisVerse.word.id}`,
                          activeInThisVerse.word.audioUrl ??
                            activeInThisVerse.verseAudioUrl,
                        )
                      }
                      disabled={
                        !activeInThisVerse.word.audioUrl &&
                        !activeInThisVerse.verseAudioUrl
                      }
                      aria-label="Play word audio"
                      data-testid={`button-play-word-${activeInThisVerse.word.id}`}
                      className="ease-quiet inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs text-foreground hover:border-primary/40 disabled:opacity-40"
                    >
                      <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Hear
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleMastered(activeInThisVerse.wordKey)}
                      aria-pressed={masteredSet.has(activeInThisVerse.wordKey)}
                      data-testid={`button-mark-known-${activeInThisVerse.word.id}`}
                      className={cn(
                        "ease-quiet inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs",
                        masteredSet.has(activeInThisVerse.wordKey)
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:border-primary/40",
                      )}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {masteredSet.has(activeInThisVerse.wordKey)
                        ? "Known"
                        : "Mark known"}
                    </button>
                  </div>
                </div>
              </div>
            ) : verseIndex === 0 && (
              <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
                Tap any Arabic word above for its exact meaning, transliteration, and audio.
              </p>
            )}

            <p
              translate="no"
              className="mt-4 text-[15px] leading-relaxed text-foreground/80"
              data-testid={`salah-translation-${verse.verseKey}`}
            >
              {verse.translation.replace(/<[^>]+>/g, "")}
            </p>
          </article>
        );
      })}
    </div>
  );
}
