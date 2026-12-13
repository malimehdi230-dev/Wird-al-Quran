import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Languages,
  MessageCircle,
  Pause,
  Play,
  Search,
  Share2,
  Volume2,
} from "lucide-react";
import {
  getQuranChapter,
  getQuranJuz,
  getQuranPage,
  getQuranRuku,
  useGetQuranReadingIndex,
  useListQuranChapters,
  useListQuranJuzs,
  type QuranVerse,
  type QuranWord,
} from "@workspace/api-client-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useAppState } from "@/lib/app-state";
import { useAudio } from "@/hooks/use-audio";
import { AppSheet } from "@/components/app-sheet";
import { MushafReading } from "@/components/mushaf-reading";
import { QariAudioBar } from "@/components/qari-audio-bar";
import { QuranCompanion } from "@/components/quran-companion";
import type { CompanionPassage } from "@/lib/demo-companion";
import { QuranNavigator } from "@/components/quran-navigator";
import { SurahContextCard } from "@/components/surah-context-card";
import {
  StoryCardModal,
  type StoryCardPayload,
} from "@/components/story-card-modal";
import { ErrorState, VerseSkeleton } from "@/components/states";
import { cn } from "@/lib/utils";
import { JUZ_NAMES } from "@/lib/quran-navigation";
import { GOAL_UNITS, READER_LIMITS, goalProgressText } from "@/lib/wird-goal";
import type { ReadingPortion } from "@/lib/wird-progress";

const FONT_SIZES = [26, 28, 30, 32, 34];
type ReaderPreferences = {
  layout: "mushaf" | "study";
  fontIdx: number;
  showTranslation: boolean;
};

function loadReaderPreferences(): ReaderPreferences {
  const defaults: ReaderPreferences = {
    layout: "mushaf",
    fontIdx: 2,
    showTranslation: true,
  };
  try {
    const saved = JSON.parse(
      localStorage.getItem("wc-reader-preferences") ?? "null",
    );
    if (!saved) return defaults;
    return {
      layout: saved.layout === "study" ? "study" : "mushaf",
      fontIdx:
        Number.isInteger(saved.fontIdx) &&
        saved.fontIdx >= 0 &&
        saved.fontIdx < FONT_SIZES.length
          ? saved.fontIdx
          : defaults.fontIdx,
      showTranslation: saved.showTranslation !== false,
    };
  } catch {
    return defaults;
  }
}

function ReaderVerseItem({
  verse,
  arabicSize,
  showTranslation,
  playingKey,
  onToggleAudio,
  onShare,
  onAsk,
  onRead,
  markedRead,
  inSheet = false,
}: {
  verse: QuranVerse;
  arabicSize: number;
  showTranslation: boolean;
  playingKey: string | null;
  onToggleAudio: (key: string, url: string | null) => void;
  onShare: (verse: QuranVerse) => void;
  onAsk: (verse: QuranVerse) => void;
  onRead: () => void;
  markedRead: boolean;
  inSheet?: boolean;
}) {
  const [selectedWord, setSelectedWord] = useState<QuranWord | null>(null);
  const words = verse.words.filter((w) => w.charTypeName === "word");
  const verseAudioKey = `rv-${verse.verseKey}`;
  const isPlaying = playingKey === verseAudioKey;

  return (
    <article
      id={inSheet ? undefined : `reading-ayah-${verse.verseKey}`}
      data-testid={inSheet ? undefined : `card-verse-${verse.verseKey}`}
      className={cn(
        inSheet
          ? "p-4 sm:p-5"
          : "ease-quiet scroll-mt-24 rounded-2xl border bg-card p-4 dark:border-white/10 sm:p-6",
        !inSheet && (isPlaying ? "border-primary/40" : "border-black/8"),
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        {!inSheet && (
          <span className="inline-flex h-7 items-center rounded-full border border-border bg-background px-2.5 font-mono text-[11px] text-primary">
            {verse.verseKey}
          </span>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAsk(verse)}
            aria-haspopup="dialog"
            aria-label={`Ask about ayah ${verse.verseKey}`}
            title="Ask about this ayah"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-primary/25 px-2.5 text-xs font-semibold text-primary hover:bg-muted"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            {inSheet && "Ask"}
          </button>
          <button
            type="button"
            onClick={onRead}
            disabled={markedRead}
            aria-label={
              markedRead
                ? "Ayah marked as read"
                : "Mark read through " + verse.verseKey
            }
            className={cn(
              "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-border text-muted-foreground hover:bg-muted disabled:border-primary/20 disabled:bg-primary/8 disabled:text-primary",
              inSheet ? "px-2.5 text-xs font-semibold" : "min-w-11",
            )}
          >
            <Check className="size-4" aria-hidden="true" />
            {inSheet && (markedRead ? "Marked as read" : "Mark read to here")}
          </button>
          <button
            type="button"
            onClick={() => onShare(verse)}
            aria-label="Share Ayah Card"
            data-testid={`button-share-verse-${verse.verseKey}`}
            className="ease-quiet flex size-11 items-center justify-center rounded-full border border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
          >
            <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => onToggleAudio(verseAudioKey, verse.audioUrl)}
            disabled={!verse.audioUrl}
            aria-label={isPlaying ? "Pause verse" : "Play verse"}
            data-testid={`button-play-verse-${verse.verseKey}`}
            className={cn(
              "ease-quiet inline-flex min-h-11 items-center gap-1 rounded-full border px-2.5 text-[11px] disabled:opacity-40",
              isPlaying
                ? "border-primary bg-primary text-primary-foreground"
                : "border-black/8 text-muted-foreground hover:text-foreground dark:border-white/10",
            )}
          >
            {isPlaying ? (
              <Pause className="h-3 w-3" strokeWidth={1.5} />
            ) : (
              <Play className="h-3 w-3" strokeWidth={1.5} />
            )}
            {isPlaying ? "Playing" : "Listen"}
          </button>
        </div>
      </div>

      {/* Generous Arabic Amiri Script */}
      <p
        dir="rtl"
        lang="ar"
        translate="no"
        style={{ fontSize: `${arabicSize}px`, lineHeight: 2.25 }}
        className="font-quran text-right text-foreground"
      >
        {words.length > 0
          ? words.map((w) => (
              <span
                key={w.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedWord(w);
                  onToggleAudio(`rw-${w.id}`, w.audioUrl ?? verse.audioUrl);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedWord(w);
                    onToggleAudio(`rw-${w.id}`, w.audioUrl ?? verse.audioUrl);
                  }
                }}
                className={cn(
                  "ease-quiet cursor-pointer rounded-md px-1",
                  selectedWord?.id === w.id
                    ? "bg-accent/15 text-primary"
                    : "hover:bg-muted/70",
                )}
              >
                {w.textUthmani}{" "}
              </span>
            ))
          : verse.textUthmani}
        <span className="mr-1.5 inline-block text-[0.58em] text-accent">
          ﴿{verse.verseNumber.toLocaleString("ar-EG")}﴾
        </span>
      </p>

      {/* Inline Word Detail (only appears cleanly when a word is tapped) */}
      {selectedWord && (
        <div
          translate="no"
          className="rise mt-3 flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-accent/25 bg-background/70 px-3.5 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span
              dir="rtl"
              className="font-quran text-lg leading-none text-primary"
            >
              {selectedWord.textUthmani}
            </span>
            <span className="font-medium text-foreground">
              {selectedWord.translation ?? "—"}
            </span>
            {selectedWord.transliteration && (
              <span className="italic text-muted-foreground">
                {selectedWord.transliteration}
              </span>
            )}
          </div>
          {selectedWord.audioUrl && (
            <Volume2
              className="h-3.5 w-3.5 text-muted-foreground"
              strokeWidth={1.5}
            />
          )}
        </div>
      )}

      {showTranslation && (
        <p
          translate="no"
          className="mt-4 border-t border-black/6 pt-3.5 text-[15px] leading-relaxed text-muted-foreground dark:border-white/8"
          data-testid={`text-translation-${verse.verseKey}`}
        >
          {verse.translation.replace(/<[^>]+>/g, "")}
        </p>
      )}
    </article>
  );
}

const fetchers = {
  surah: getQuranChapter,
  para: getQuranJuz,
  page: getQuranPage,
  ruku: getQuranRuku,
};
type QuranPassage = Awaited<
  ReturnType<(typeof fetchers)[keyof typeof fetchers]>
>;
export function ReadScreen() {
  const {
    demo,
    goal,
    goalCount,
    goalPercent,
    markReading,
    readingLog,
    todayKey,
    openReader,
    readerLocation,
    saveReaderAyah,
  } = useAppState();
  const { mode: readerMode, number: activeNumber } = readerLocation;
  const { playingKey, toggle, stop } = useAudio();
  const [preferences, setPreferences] = useState(loadReaderPreferences);
  const { layout, fontIdx, showTranslation } = preferences;
  const [restoreLocation, setRestoreLocation] = useState<
    typeof readerLocation | null
  >(() => (readerLocation.ayah ? readerLocation : null));
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [companion, setCompanion] = useState<CompanionPassage | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const [contextSelection, setContextSelection] = useState<number>();
  const [selectedAyah, setSelectedAyah] = useState<QuranVerse | null>(null);
  const [storyPayload, setStoryPayload] = useState<StoryCardPayload | null>(
    null,
  );
  const { data: chapterData } = useListQuranChapters();
  const { data: juzData } = useListQuranJuzs();
  const { data: readingIndex } = useGetQuranReadingIndex();
  const passage = useInfiniteQuery({
    queryKey: ["quran-reader", readerMode, activeNumber],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }): Promise<QuranPassage> =>
      fetchers[readerMode](
        activeNumber,
        { page: pageParam, per_page: 50 },
        { signal },
      ),
    getNextPageParam: (page) => page.pagination.nextPage ?? undefined,
    staleTime: 5 * 60_000,
  });
  const verses = useMemo(
    () => passage.data?.pages.flatMap((page) => page.verses) ?? [],
    [passage.data],
  );
  const todayVerses = useMemo(
    () => new Set(readingLog[todayKey]?.ayah),
    [readingLog, todayKey],
  );
  const chapter = chapterData?.chapters.find(
    ({ id }) =>
      id === (readerMode === "surah" ? activeNumber : verses[0]?.chapterId),
  );
  const loadedChapter = passage.data?.pages[0];
  const surah =
    readerMode === "surah" && loadedChapter && "chapter" in loadedChapter
      ? loadedChapter.chapter
      : chapter;
  const currentLabel =
    readerMode === "surah"
      ? surah
        ? "Surah " + surah.nameSimple
        : "Surah " + activeNumber
      : GOAL_UNITS[readerMode].singular + " " + activeNumber;
  const contextChapters = readerMode === "surah"
    ? [activeNumber]
    : [...new Set(verses.map(({ chapterId }) => chapterId))];
  const focusChapter = Number(readerLocation.ayah?.split(":")[0]);
  const defaultContextChapter = contextChapters.includes(focusChapter)
    ? focusChapter
    : contextChapters.at(0);
  const contextChapter = contextSelection && contextChapters.includes(contextSelection)
    ? contextSelection
    : defaultContextChapter;
  const {
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = passage;

  useEffect(() => {
    stop();
  }, [readerMode, activeNumber, stop]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "wc-reader-preferences",
        JSON.stringify(preferences),
      );
    } catch {}
  }, [preferences]);

  useEffect(() => {
    if (
      !restoreLocation?.ayah ||
      restoreLocation.mode !== readerMode ||
      restoreLocation.number !== activeNumber
    )
      return;
    const element = document.getElementById(
      `reading-ayah-${restoreLocation.ayah}`,
    );
    if (element) {
      const frame = window.requestAnimationFrame(() => {
        element.scrollIntoView({ block: "start", behavior: "instant" });
        setRestoreLocation(null);
      });
      return () => window.cancelAnimationFrame(frame);
    }
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
      void fetchNextPage();
    }
    return undefined;
  }, [
    restoreLocation,
    readerMode,
    activeNumber,
    layout,
    verses,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  ]);

  function readThrough(last: number) {
    const selection = verses.slice(0, last + 1);
    const first = verses[0];
    if (!first || !selection.length) return;
    const portion = passage.data?.pages[0];
    const parts: ReadingPortion[] = [
      {
        unit: readerMode,
        number: activeNumber,
        firstVerseId: first.id,
        versesCount: portion?.pagination.totalRecords ?? verses.length,
      },
    ];
    for (const chapterId of new Set(
      selection.map((verse) => verse.chapterId),
    )) {
      const chapterVerse = selection.find(
        (verse) => verse.chapterId === chapterId,
      );
      const meta = chapterData?.chapters.find(
        (value) => value.id === chapterId,
      );
      if (meta && chapterVerse) {
        parts.push({
          unit: "surah",
          number: chapterId,
          firstVerseId: chapterVerse.id - chapterVerse.verseNumber + 1,
          versesCount: meta.versesCount,
        });
      }
    }
    for (const juz of juzData?.juzs ?? []) {
      if (selection.some((verse) => verse.juzNumber === juz.juzNumber)) {
        parts.push({
          unit: "para",
          number: juz.juzNumber,
          firstVerseId: juz.firstVerseId,
          versesCount: juz.versesCount,
        });
      }
    }
    const endId = selection.at(-1)?.id ?? first.id;
    for (const range of readingIndex?.portions ?? []) {
      const lastId = range.firstVerseId + range.versesCount - 1;
      if (range.firstVerseId <= endId && lastId >= first.id) parts.push(range);
    }
    markReading(
      selection.map(({ id }) => id),
      parts,
    );
    saveReaderAyah(selection[selection.length - 1].verseKey);
  }

  function changePortion(number: number) {
    setRestoreLocation(null);
    openReader(readerMode, number);
    window.scrollTo({ top: 0 });
  }

  function changeLayout(next: ReaderPreferences["layout"]) {
    if (next === layout) return;
    if (readerLocation.ayah) setRestoreLocation(readerLocation);
    setPreferences((previous) => ({ ...previous, layout: next }));
  }

  function shareVerse(verse: QuranVerse) {
    const verseChapter = chapterData?.chapters.find(
      ({ id }) => id === verse.chapterId,
    );
    setStoryPayload({
      kind: "ayah",
      surahName:
        verseChapter?.nameSimple ??
        surah?.nameSimple ??
        "Surah " + verse.chapterId,
      verses: verses.filter(({ chapterId }) => chapterId === verse.chapterId),
      initialVerseId: verse.id,
    });
  }

  const allVisibleRead =
    verses.length > 0 && verses.every(({ id }) => todayVerses.has(id));
  const hasRecitation = verses.some(({ audioUrl }) => audioUrl !== null);
  const scopeTitle =
    readerMode === "para"
      ? JUZ_NAMES[activeNumber - 1]
      : readerMode === "surah"
        ? (surah?.nameSimple ?? currentLabel)
        : currentLabel;
  const unitLabel = GOAL_UNITS[readerMode].singular;
  const mushafOwnHeading =
    layout === "mushaf" && readerMode === "surah" && verses.length > 0;

  function askAbout(verse?: QuranVerse) {
    setSelectedAyah(null);
    setCompanion({
      mode: readerMode,
      number: activeNumber,
      label: verse ? `Ayah ${verse.verseKey} · ${currentLabel}` : currentLabel,
      focus: verse?.verseKey,
    });
  }

  return (
    <div className="space-y-3.5">
      <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-3.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setNavigatorOpen(true)}
            data-tour-target="reader-browse"
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-background px-3 text-left text-primary hover:border-primary/45 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold">Browse Quran</span>
          </button>
          <div
            className="flex shrink-0 items-center gap-1"
            aria-label="Reading passage"
          >
            <button
              type="button"
              aria-label={`Previous ${unitLabel}`}
              disabled={activeNumber === 1}
              onClick={() => changePortion(activeNumber - 1)}
              className="grid size-11 place-items-center rounded-xl border border-border hover:bg-muted disabled:opacity-30"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Next ${unitLabel}`}
              disabled={activeNumber === READER_LIMITS[readerMode]}
              onClick={() => changePortion(activeNumber + 1)}
              className="grid size-11 place-items-center rounded-xl border border-border hover:bg-muted disabled:opacity-30"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="grid gap-2 min-[380px]:grid-cols-[2fr_3fr]">
          <button
            type="button"
            aria-haspopup="dialog"
            disabled={defaultContextChapter === undefined}
            onClick={() => {
              setContextSelection(defaultContextChapter);
              setContextOpen(true);
            }}
            data-tour-target="reader-context"
            className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 text-left text-sm font-semibold text-primary hover:border-primary/45 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2">
              <Info className="size-4 shrink-0" aria-hidden="true" />
              Surah context
            </span>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => askAbout()}
            data-tour-target="reader-companion"
            className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 text-left text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="inline-flex items-center gap-2">
              <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
              Ask about this passage
            </span>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
        <div data-tour-target="reader-progress" aria-live="polite">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium">
              {goalProgressText(goal, goalCount)}
            </span>
            <span className="font-semibold tabular-nums text-primary">
              {goalPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Daily Wird progress"
            aria-valuenow={goalPercent}
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] motion-reduce:transition-none"
              style={{ width: goalPercent + "%" }}
            />
          </div>
        </div>
      </section>
      <section
        className={cn(
          "rounded-[1.3rem] bg-wird-cover text-cover-ink",
          layout === "mushaf" && verses.length ? "pb-[1.05rem]" : "",
        )}
        aria-label="Quran reader"
      >
        <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2.5 p-3 sm:p-4">
          {!mushafOwnHeading && (
            <div className="min-w-24 flex-1">
              <h1
                className="font-display text-3xl leading-none sm:text-4xl"
                data-testid="text-surah-name"
              >
                {scopeTitle}
              </h1>
              {readerMode === "surah" && surah && layout === "study" && (
                <p className="mt-1 text-xs text-cover-ink/80">
                  {surah.translatedName} · {surah.versesCount} ayahs
                </p>
              )}
            </div>
          )}
          <div
            className="flex shrink-0 items-center gap-0.5 rounded-xl border border-cover-ink/25 p-0.5"
            role="group"
            aria-label="Reading layout"
            data-tour-target="reader-layout"
          >
            {(["mushaf", "study"] as const).map((view) => (
              <button
                key={view}
                type="button"
                aria-pressed={layout === view}
                onClick={() => changeLayout(view)}
                className={cn(
                  "min-h-11 rounded-lg px-2.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-cover-ink",
                  layout === view
                    ? "bg-wird-gold text-wird-gold-ink"
                    : "hover:bg-cover-ink/10",
                )}
              >
                {view === "mushaf" ? "Mushaf" : "Study"}
              </button>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-1 text-xs font-semibold">
            <button
              type="button"
              aria-label="Decrease Arabic text size"
              disabled={fontIdx === 0}
              onClick={() =>
                setPreferences((previous) => ({
                  ...previous,
                  fontIdx: Math.max(0, previous.fontIdx - 1),
                }))
              }
              className="grid min-h-11 min-w-9 place-items-center rounded-lg border border-cover-ink/20 hover:bg-cover-ink/10 disabled:opacity-35"
            >
              A−
            </button>
            <button
              type="button"
              aria-label="Increase Arabic text size"
              disabled={fontIdx === FONT_SIZES.length - 1}
              onClick={() =>
                setPreferences((previous) => ({
                  ...previous,
                  fontIdx: Math.min(
                    FONT_SIZES.length - 1,
                    previous.fontIdx + 1,
                  ),
                }))
              }
              className="grid min-h-11 min-w-9 place-items-center rounded-lg border border-cover-ink/20 hover:bg-cover-ink/10 disabled:opacity-35"
            >
              A+
            </button>
            {layout === "study" && (
              <button
                type="button"
                aria-label="English translation"
                aria-pressed={showTranslation}
                onClick={() =>
                  setPreferences((previous) => ({
                    ...previous,
                    showTranslation: !previous.showTranslation,
                  }))
                }
                className={cn(
                  "grid size-11 place-items-center rounded-lg border border-cover-ink/20",
                  showTranslation
                    ? "bg-wird-gold/15 text-wird-gold"
                    : "hover:bg-cover-ink/10",
                )}
              >
                <Languages className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>
        {layout === "mushaf" && verses.length > 0 && (
          <>
            <MushafReading
              verses={verses}
              chapters={chapterData?.chapters ?? (surah ? [surah] : [])}
              arabicSize={FONT_SIZES[fontIdx]}
              currentAyah={readerLocation.ayah}
              playingKey={playingKey}
              primaryHeading={mushafOwnHeading}
              onSelectAyah={(verse) => {
                saveReaderAyah(verse.verseKey);
                setSelectedAyah(verse);
              }}
            />
            <p className="px-3 pt-4 text-center text-xs text-cover-ink/75">
              Tap an ayah number for translation, audio, or a question.
            </p>
          </>
        )}
      </section>
      {layout === "study" &&
        readerMode === "surah" &&
        surah?.bismillahPre &&
        activeNumber !== 1 && (
          <p
            dir="rtl"
            lang="ar"
            translate="no"
            className="font-quran py-1 text-center text-3xl text-primary"
          >
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
        )}
      {passage.isPending ? (
        <VerseSkeleton />
      ) : passage.isError && !verses.length ? (
        <ErrorState
          message={passage.error.message}
          onRetry={() => passage.refetch()}
        />
      ) : (
        <>
          {verses.length === 0 && (
            <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
              No verses were returned for this portion.
            </p>
          )}
          {layout === "study" &&
            verses.map((verse, index) => (
              <ReaderVerseItem
                key={verse.id}
                verse={verse}
                arabicSize={FONT_SIZES[fontIdx]}
                showTranslation={showTranslation}
                playingKey={playingKey}
                onToggleAudio={toggle}
                onShare={shareVerse}
                onAsk={askAbout}
                markedRead={todayVerses.has(verse.id)}
                onRead={() => readThrough(index)}
              />
            ))}
          {verses.length > 0 && (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-3.5">
              <button
                type="button"
                disabled={allVisibleRead}
                data-tour-target="reader-mark"
                onClick={() => readThrough(verses.length - 1)}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
              >
                <Check className="size-4" />
                {allVisibleRead ? "Marked as read" : "Mark shown ayahs read"}
              </button>
              {passage.hasNextPage && (
                <button
                  type="button"
                  disabled={passage.isFetchingNextPage}
                  onClick={() => passage.fetchNextPage()}
                  className="min-h-11 flex-1 rounded-xl border border-border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                >
                  {passage.isFetchingNextPage ? "Loading…" : "Load more verses"}
                </button>
              )}
              {passage.isFetchNextPageError && (
                <p role="alert" className="w-full text-xs text-destructive">
                  More verses couldn’t load. Tap Load more verses to retry.
                </p>
              )}
            </div>
          )}
          {hasRecitation && (
            <div
              data-tour-target="reader-audio"
              className={cn(
                "rounded-2xl bg-background pb-1",
                layout === "study" &&
                  "sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 md:bottom-4",
              )}
            >
              <QariAudioBar
                verses={verses}
                label={currentLabel}
                onPlay={stop}
                pauseSignal={playingKey}
              />
            </div>
          )}
        </>
      )}
      {navigatorOpen && (
        <QuranNavigator
          initialSection={readerMode}
          onClose={() => {
            setRestoreLocation(null);
            setNavigatorOpen(false);
          }}
        />
      )}
      {contextChapter && (
        <AppSheet
          open={contextOpen}
          onOpenChange={setContextOpen}
          title="Surah context"
        >
          <div className="overflow-y-auto overscroll-contain p-4">
            {contextChapters.length > 1 && (
              <div className="mb-4 space-y-1.5">
                <label htmlFor="reader-context-surah" className="block text-sm font-medium">
                  Surah in this passage
                </label>
                <select
                  id="reader-context-surah"
                  value={contextChapter}
                  onChange={(event) => setContextSelection(Number(event.target.value))}
                  className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-base text-foreground"
                >
                  {contextChapters.map((id) => (
                    <option key={id} value={id}>
                      {chapterData?.chapters.find((item) => item.id === id)?.nameSimple ?? "Surah " + id}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <SurahContextCard chapterId={contextChapter} />
          </div>
        </AppSheet>
      )}
      {selectedAyah && (
        <AppSheet
          open
          onOpenChange={(open) => {
            if (!open) setSelectedAyah(null);
          }}
          title={`Ayah ${selectedAyah.verseKey}`}
        >
          <div className="overflow-y-auto overscroll-contain">
            <ReaderVerseItem
              key={selectedAyah.id}
              inSheet
              verse={selectedAyah}
              arabicSize={FONT_SIZES[fontIdx]}
              showTranslation
              playingKey={playingKey}
              onToggleAudio={toggle}
              onAsk={askAbout}
              onShare={(verse) => {
                setSelectedAyah(null);
                shareVerse(verse);
              }}
              markedRead={todayVerses.has(selectedAyah.id)}
              onRead={() => {
                setSelectedAyah(null);
                readThrough(
                  verses.findIndex(({ id }) => id === selectedAyah.id),
                );
              }}
            />
          </div>
        </AppSheet>
      )}
      {companion && (
        <QuranCompanion
          key={demo ? "demo" : "live"}
          passage={companion}
          demoVerses={demo ? verses : undefined}
          onClose={() => setCompanion(null)}
          onCitation={({ chapterId, verseKey }) => {
            setCompanion(null);
            setRestoreLocation({ mode: "surah", number: chapterId, ayah: verseKey });
            openReader("surah", chapterId, verseKey);
          }}
        />
      )}
      <StoryCardModal
        open={storyPayload !== null}
        onClose={() => setStoryPayload(null)}
        payload={storyPayload}
      />
    </div>
  );
}
