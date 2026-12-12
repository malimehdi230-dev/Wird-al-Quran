import { useState } from "react";
import { BookOpen, ChevronRight, MessageCircle, Share2, Sparkles } from "lucide-react";
import {
  useGetQuranChapter,
  getGetQuranChapterQueryKey,
} from "@workspace/api-client-react";
import { useAppState } from "@/lib/app-state";
import { useAudio } from "@/hooks/use-audio";
import { PRAYER_DECK, TOTAL_CORE_PRAYER_WORDS, countMasteredWords } from "@/lib/salah-deck";
import { SalahTapReader } from "@/components/salah-tap-reader";
import { KhushuQuiz } from "@/components/khushu-quiz";
import { QuranCompanion, type CompanionPassage } from "@/components/quran-companion";
import { StoryCardModal } from "@/components/story-card-modal";
import { ErrorState, VerseSkeleton } from "@/components/states";
import { cn } from "@/lib/utils";

type SalahMode = "learn" | "quiz";

export function SalahXP() {
  const {
    masteredSet,
    markMastered,
    toggleMastered,
    overallSalahPercent,
    totalSalahMastered,
    openReader,
  } = useAppState();
  const { playingKey, toggle } = useAudio();

  const [selectedSurahId, setSelectedSurahId] = useState<number>(1);
  const [mode, setMode] = useState<SalahMode>("learn");
  const [storyOpen, setStoryOpen] = useState<boolean>(false);
  const [companion, setCompanion] = useState<CompanionPassage | null>(null);

  const chapterQ = useGetQuranChapter(selectedSurahId, undefined, {
    query: {
      enabled: true,
      queryKey: getGetQuranChapterQueryKey(selectedSurahId),
    },
  });

  const activeDeckMeta =
    PRAYER_DECK.find((s) => s.id === selectedSurahId) ?? PRAYER_DECK[0];

  const activeSurahWordCount = activeDeckMeta.wordCount;
  const activeSurahMastered = countMasteredWords(selectedSurahId, activeSurahWordCount, masteredSet);
  const activeSurahPercent = Math.round(
    (activeSurahMastered / Math.max(1, activeSurahWordCount)) * 100,
  );

  return (
    <div className="rise space-y-3.5" data-testid="screen-salah">
      {/* Live Salah Understanding % Bar Anchored at Top */}
      <section
        className="rounded-2xl border border-border bg-card p-3.5 sm:p-4"
        data-testid="section-salah-meter"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Salah Understanding
            </p>
            <h2
              className="font-display mt-1.5 text-xl sm:text-2xl"
              data-testid="text-salah-headline"
            >
              Understand the words you recite
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {totalSalahMastered} of {TOTAL_CORE_PRAYER_WORDS} core words mastered across {PRAYER_DECK.length} prayer Surahs
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p
              className="font-display text-2xl leading-none text-primary sm:text-3xl"
              data-testid="text-salah-overall-percent"
            >
              {overallSalahPercent}%
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Overall
            </p>
          </div>
        </div>

        <div className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-muted">
          <div
            className="ease-quiet h-full rounded-full bg-primary"
            style={{ width: `${overallSalahPercent}%` }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-black/6 pt-3.5 dark:border-white/8">
          <div className="inline-flex rounded-full border border-black/8 bg-background p-0.5 text-xs dark:border-white/10">
            <button
              type="button"
              onClick={() => setMode("learn")}
              data-testid="button-salah-mode-learn"
              className={cn(
                "ease-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium",
                mode === "learn"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
              Tap Words
            </button>
            <button
              type="button"
              onClick={() => setMode("quiz")}
              data-testid="button-salah-mode-quiz"
              className={cn(
                "ease-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium",
                mode === "quiz"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
              60s Quiz
            </button>
          </div>

          <button
            type="button"
            onClick={() => setStoryOpen(true)}
            data-testid="button-share-salah-milestone"
            className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-black/8 bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 dark:border-white/10"
          >
            <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">Share Milestone</span>
            <span className="sm:hidden">Share</span>
          </button>
        </div>
      </section>

      {/* Clean Horizontal Surah Pill Selector */}
      <div
        className="flex snap-x snap-proximity gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0"
        data-testid="section-prayer-deck"
      >
        {PRAYER_DECK.map((surah) => {
          const isSelected = surah.id === selectedSurahId;
          const mastered = Math.min(
            surah.wordCount,
            countMasteredWords(surah.id, surah.wordCount, masteredSet),
          );
          const pct = Math.round((mastered / surah.wordCount) * 100);

          return (
            <button
              key={surah.id}
              type="button"
              onClick={() => {
                setSelectedSurahId(surah.id);
                setMode("learn");
              }}
              data-testid={`button-deck-surah-${surah.id}`}
              aria-pressed={isSelected}
              className={cn(
                "ease-quiet flex min-w-0 shrink-0 basis-[29%] snap-start flex-col rounded-2xl border px-2.5 py-2.5 text-left",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-black/8 bg-card text-foreground hover:border-primary/40 dark:border-white/10",
              )}
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className="truncate text-xs font-medium">
                  {surah.nameSimple}
                </span>
                <span
                  className={cn(
                    "shrink-0 font-mono text-[10px]",
                    isSelected
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground",
                  )}
                >
                  {pct}%
                </span>
              </div>
              <span
                dir="rtl"
                translate="no"
                className={cn(
                  "font-quran mt-0.5 text-base leading-tight",
                  isSelected ? "text-primary-foreground/90" : "text-primary",
                )}
              >
                {surah.nameArabic}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setCompanion({
          mode: "surah",
          number: selectedSurahId,
          label: "Surah " + activeDeckMeta.nameSimple,
        })}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 text-left text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="inline-flex items-center gap-2">
          <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex flex-col py-2">
            <span>Salah Companion</span>
            <span className="text-xs font-normal text-muted-foreground">Ask about {activeDeckMeta.nameSimple} or prayer</span>
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
      </button>

      {/* Tap Words Reader OR 60s Khushu Quiz */}
      {chapterQ.isLoading ? (
        <VerseSkeleton count={3} />
      ) : chapterQ.isError ? (
        <ErrorState
          message={chapterQ.error?.message}
          onRetry={() => chapterQ.refetch()}
        />
      ) : mode === "quiz" ? (
        <KhushuQuiz
          chapterId={selectedSurahId}
          surahName={activeDeckMeta.nameSimple}
          verses={chapterQ.data?.verses ?? []}
          masteredSet={masteredSet}
          onMarkMastered={markMastered}
          onExit={() => setMode("learn")}
          onPlayAudio={toggle}
          surahMasteryPercent={activeSurahPercent}
          onShareMilestone={() => setStoryOpen(true)}
        />
      ) : (
        <SalahTapReader
          chapterId={selectedSurahId}
          verses={chapterQ.data?.verses ?? []}
          playingKey={playingKey}
          onToggleAudio={toggle}
          masteredSet={masteredSet}
          onToggleMastered={toggleMastered}
        />
      )}

      {companion && (
        <QuranCompanion
          passage={companion}
          source="salah"
          onClose={() => setCompanion(null)}
          onCitation={({ chapterId, verseKey }) => {
            setCompanion(null);
            openReader("surah", chapterId, verseKey);
          }}
        />
      )}
      <StoryCardModal
        open={storyOpen}
        onClose={() => setStoryOpen(false)}
        payload={{
          kind: "salah",
          surahName: activeDeckMeta.nameSimple,
          surahNameArabic: activeDeckMeta.nameArabic,
          wordsMastered: activeSurahMastered,
          wordsTotal: activeSurahWordCount,
        }}
      />
    </div>
  );
}
