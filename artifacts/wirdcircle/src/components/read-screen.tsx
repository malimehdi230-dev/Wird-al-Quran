import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Languages,
  Pause,
  Play,
  Share2,
  Volume2,
  X,
} from "lucide-react";
import {
  useGetQuranChapter,
  useGetQuranRuku,
  useGetQuranPage,
  useListQuranChapters,
  useGetSquad,
  useCheckInSquadMember,
  getGetQuranChapterQueryKey,
  getGetQuranRukuQueryKey,
  getGetQuranPageQueryKey,
  getGetSquadQueryKey,
  type QuranVerse,
  type QuranWord,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppState } from "@/lib/app-state";
import { useAudio } from "@/hooks/use-audio";
import { SurahContextCard } from "@/components/surah-context-card";
import {
  StoryCardModal,
  type StoryCardPayload,
} from "@/components/story-card-modal";
import { ErrorState, VerseSkeleton } from "@/components/states";
import { cn } from "@/lib/utils";

const FONT_SIZES = [26, 28, 30, 32, 34];

function ReaderVerseItem({
  verse,
  arabicSize,
  showTranslation,
  playingKey,
  onToggleAudio,
  onShare,
}: {
  verse: QuranVerse;
  arabicSize: number;
  showTranslation: boolean;
  playingKey: string | null;
  onToggleAudio: (key: string, url: string | null) => void;
  onShare: (verse: QuranVerse) => void;
}) {
  const [selectedWord, setSelectedWord] = useState<QuranWord | null>(null);
  const words = verse.words.filter((w) => w.charTypeName === "word");
  const verseAudioKey = `rv-${verse.verseKey}`;
  const isPlaying = playingKey === verseAudioKey;

  return (
    <article
      data-testid={`card-verse-${verse.verseKey}`}
      className={cn(
        "ease-quiet rounded-2xl border bg-card p-4 dark:border-white/10 sm:p-6",
        isPlaying ? "border-primary/40" : "border-black/8",
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="inline-flex h-7 items-center rounded-full border border-accent/30 bg-accent/10 px-2.5 font-mono text-[11px] text-accent">
          {verse.verseKey}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onShare(verse)}
            aria-label="Share Ayah Card"
            data-testid={`button-share-verse-${verse.verseKey}`}
            className="ease-quiet flex h-7 w-7 items-center justify-center rounded-full border border-black/8 text-muted-foreground hover:border-primary/40 hover:text-foreground dark:border-white/10"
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
              "ease-quiet inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] disabled:opacity-40",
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
            <span dir="rtl" className="font-quran text-lg leading-none text-primary">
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
            <Volume2 className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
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

export function ReadScreen() {
  const {
    demo,
    commitment,
    setPaused,
    wirdCompletedToday,
    setWirdCompletedToday,
    activeChapterId,
    setActiveChapterId,
    activeRukuNumber,
    setActiveRukuNumber,
    activePageNumber,
    setActivePageNumber,
    squadCode,
    myName,
  } = useAppState();

  const queryClient = useQueryClient();
  const { playingKey, toggle } = useAudio();

  const [readerMode, setReaderMode] = useState<"surah" | "ruku" | "page">(() =>
    commitment === "2_rukus"
      ? "ruku"
      : commitment === "3_pages"
        ? "page"
        : "surah",
  );
  const [fontIdx, setFontIdx] = useState<number>(2); // 30px default
  const [showTranslation, setShowTranslation] = useState<boolean>(true);
  const [contextDrawerOpen, setContextDrawerOpen] = useState<boolean>(false);
  const [storyPayload, setStoryPayload] = useState<StoryCardPayload | null>(
    null,
  );

  useEffect(() => {
    if (!contextDrawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setContextDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [contextDrawerOpen]);

  // Floating Qari Audio state
  const qariAudioRef = useRef<HTMLAudioElement | null>(null);
  const [qariPlaying, setQariPlaying] = useState(false);
  const [qariIndex, setQariIndex] = useState(0);
  const [qariProgress, setQariProgress] = useState(0);

  useEffect(() => {
    setReaderMode(
      commitment === "2_rukus"
        ? "ruku"
        : commitment === "3_pages"
          ? "page"
          : "surah",
    );
  }, [commitment]);

  const chaptersQ = useListQuranChapters();
  const chapterQ = useGetQuranChapter(activeChapterId, {
    query: {
      enabled: readerMode === "surah" && activeChapterId >= 1,
      queryKey: getGetQuranChapterQueryKey(activeChapterId),
    },
  });
  const rukuQ = useGetQuranRuku(activeRukuNumber, {
    query: {
      enabled: readerMode === "ruku" && activeRukuNumber >= 1,
      queryKey: getGetQuranRukuQueryKey(activeRukuNumber),
    },
  });
  const pageQ = useGetQuranPage(activePageNumber, {
    query: {
      enabled: readerMode === "page" && activePageNumber >= 1,
      queryKey: getGetQuranPageQueryKey(activePageNumber),
    },
  });
  const liveSquadQ = useGetSquad(squadCode, {
    query: {
      enabled: !demo && squadCode.length >= 6,
      queryKey: getGetSquadQueryKey(squadCode),
      retry: false,
    },
  });
  const checkInMutation = useCheckInSquadMember();

  const activeQuery =
    readerMode === "surah" ? chapterQ : readerMode === "ruku" ? rukuQ : pageQ;
  const verses = activeQuery.data?.verses ?? [];
  const playableVerses = verses.filter((v) => Boolean(v.audioUrl));
  const passageSig = playableVerses.map((v) => v.verseKey).join(",");

  useEffect(() => {
    qariAudioRef.current?.pause();
    qariAudioRef.current = null;
    setQariPlaying(false);
    setQariIndex(0);
    setQariProgress(0);
  }, [passageSig]);

  useEffect(() => {
    return () => {
      qariAudioRef.current?.pause();
      qariAudioRef.current = null;
    };
  }, []);

  const playQariAt = (index: number) => {
    const verse = playableVerses[index];
    if (!verse?.audioUrl) {
      setQariPlaying(false);
      return;
    }
    qariAudioRef.current?.pause();
    const audio = new Audio(verse.audioUrl);
    qariAudioRef.current = audio;
    setQariIndex(index);

    audio.ontimeupdate = () => {
      const vp =
        audio.duration && Number.isFinite(audio.duration)
          ? audio.currentTime / audio.duration
          : 0;
      setQariProgress(
        Math.min(100, ((index + vp) / Math.max(1, playableVerses.length)) * 100),
      );
    };
    audio.onended = () => {
      if (index + 1 < playableVerses.length) playQariAt(index + 1);
      else {
        setQariPlaying(false);
        setQariProgress(100);
        setQariIndex(0);
      }
    };
    audio.onerror = () => setQariPlaying(false);
    setQariPlaying(true);
    audio.play().catch(() => setQariPlaying(false));
  };

  const toggleQari = () => {
    if (playableVerses.length === 0) return;
    if (qariPlaying) {
      qariAudioRef.current?.pause();
      setQariPlaying(false);
      return;
    }
    if (
      qariAudioRef.current &&
      qariAudioRef.current.paused &&
      qariAudioRef.current.currentTime > 0
    ) {
      setQariPlaying(true);
      qariAudioRef.current.play().catch(() => setQariPlaying(false));
      return;
    }
    playQariAt(qariIndex);
  };

  const handleScrub = (pct: number) => {
    if (playableVerses.length === 0) return;
    const targetIdx = Math.min(
      playableVerses.length - 1,
      Math.floor((pct / 100) * playableVerses.length),
    );
    setQariProgress(pct);
    playQariAt(targetIdx);
  };

  const meta =
    chapterQ.data?.chapter ??
    chaptersQ.data?.chapters.find((c) => c.id === activeChapterId);

  const derivedChapterId =
    readerMode === "surah" ? activeChapterId : verses[0]?.chapterId ?? 1;
  const derivedSurahName =
    chaptersQ.data?.chapters.find((c) => c.id === derivedChapterId)
      ?.nameSimple ??
    meta?.nameSimple ??
    "Al-Fatihah";

  const handleCompleteWird = async () => {
    setWirdCompletedToday(true);
    setPaused(false);
    setContextDrawerOpen(true);

    const squad = liveSquadQ.data;
    if (!demo && squad) {
      const me =
        squad.members.find(
          (m) => m.name.toLowerCase() === myName.trim().toLowerCase(),
        ) ?? squad.members[0];
      if (me) {
        try {
          const updated = await checkInMutation.mutateAsync({
            code: squad.code,
            data: {
              memberId: me.id,
              status: "done",
              rukusDelta: commitment === "2_rukus" ? 2 : 1,
            },
          });
          queryClient.setQueryData(getGetSquadQueryKey(squad.code), updated);
        } catch {
          // Drawer still opens cleanly
        }
      }
    }
  };

  const arabicSize = FONT_SIZES[fontIdx] ?? 30;
  const currentQariVerse = playableVerses[qariIndex] ?? playableVerses[0];

  return (
    <div className="rise pb-32 md:pb-28" data-testid="screen-read">
      {/* Slim Reader Top Bar: Surah/Ruku selector, A-/A+ stepper, Translation toggle */}
      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-black/8 bg-card p-2.5 dark:border-white/10">
        <div className="inline-flex rounded-full border border-black/8 p-0.5 text-[11px] dark:border-white/10">
          {(["surah", "ruku", "page"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setReaderMode(m)}
              data-testid={`button-reader-mode-${m}`}
              className={cn(
                "ease-quiet rounded-full px-2.5 py-1 capitalize",
                readerMode === m
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m}
            </button>
          ))}
        </div>

        {readerMode === "surah" ? (
          <select
            value={activeChapterId}
            onChange={(e) => setActiveChapterId(Number(e.target.value))}
            data-testid="select-surah"
            className="ease-quiet h-8 min-w-[140px] flex-1 rounded-full border border-black/8 bg-background px-3 text-xs outline-none focus:border-primary dark:border-white/10"
          >
            {chaptersQ.data?.chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id}. {c.nameSimple}
              </option>
            )) ?? <option value={1}>1. Al-Fatihah</option>}
          </select>
        ) : readerMode === "ruku" ? (
          <div className="flex flex-1 items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveRukuNumber(Math.max(1, activeRukuNumber - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-black/8 hover:bg-muted dark:border-white/10"
              aria-label="Previous Ruku"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <span className="px-2 font-mono text-xs">
              Ruku {activeRukuNumber} / 556
            </span>
            <button
              type="button"
              onClick={() =>
                setActiveRukuNumber(Math.min(556, activeRukuNumber + 1))
              }
              className="flex h-8 w-8 items-center justify-center rounded-full border border-black/8 hover:bg-muted dark:border-white/10"
              aria-label="Next Ruku"
            >
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        ) : (
          <div className="flex flex-1 items-center gap-1">
            <button
              type="button"
              onClick={() => setActivePageNumber(Math.max(1, activePageNumber - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-black/8 hover:bg-muted dark:border-white/10"
              aria-label="Previous Page"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <span className="px-2 font-mono text-xs">
              Page {activePageNumber} / 604
            </span>
            <button
              type="button"
              onClick={() =>
                setActivePageNumber(Math.min(604, activePageNumber + 1))
              }
              className="flex h-8 w-8 items-center justify-center rounded-full border border-black/8 hover:bg-muted dark:border-white/10"
              aria-label="Next Page"
            >
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        )}

        {/* A- / A+ Arabic Font-Size Stepper */}
        <div
          className="inline-flex items-center rounded-full border border-black/8 bg-background p-0.5 dark:border-white/10"
          aria-label="Arabic font size"
        >
          <button
            type="button"
            onClick={() => setFontIdx((i) => Math.max(0, i - 1))}
            disabled={fontIdx === 0}
            data-testid="button-font-decrease"
            className="ease-quiet h-7 rounded-full px-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-35"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() =>
              setFontIdx((i) => Math.min(FONT_SIZES.length - 1, i + 1))
            }
            disabled={fontIdx === FONT_SIZES.length - 1}
            data-testid="button-font-increase"
            className="ease-quiet h-7 rounded-full px-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-35"
          >
            A+
          </button>
        </div>

        {/* English Translation Toggle */}
        <button
          type="button"
          onClick={() => setShowTranslation((s) => !s)}
          aria-pressed={showTranslation}
          data-testid="button-toggle-translation"
          className={cn(
            "ease-quiet inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs",
            showTranslation
              ? "border-primary/40 bg-primary/8 text-primary"
              : "border-black/8 text-muted-foreground dark:border-white/10",
          )}
        >
          <Languages className="h-3.5 w-3.5" strokeWidth={1.5} />
          EN
        </button>
      </div>

      {/* Surah Header */}
      <div className="mb-6 flex items-end justify-between gap-4 px-1">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {readerMode === "surah" && meta
              ? `${meta.revelationPlace} · ${meta.versesCount} verses`
              : readerMode === "ruku"
                ? `Ruku ${activeRukuNumber} of 556`
                : `Mushaf Page ${activePageNumber}`}
          </p>
          <h1
            className="font-display mt-1 text-2xl sm:text-3xl"
            data-testid="text-surah-name"
          >
            {readerMode === "surah"
              ? meta?.nameSimple ?? "Al-Fatihah"
              : readerMode === "ruku"
                ? `Ruku ${activeRukuNumber}`
                : `Page ${activePageNumber}`}
          </h1>
        </div>
        {readerMode === "surah" && meta && (
          <span
            dir="rtl"
            translate="no"
            className="font-quran text-4xl text-primary"
          >
            {meta.nameArabic}
          </span>
        )}
      </div>

      {readerMode === "surah" && meta?.bismillahPre && activeChapterId !== 1 && (
        <p
          dir="rtl"
          translate="no"
          className="font-quran mb-6 text-center text-[28px] text-primary"
        >
          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
        </p>
      )}

      {/* Verse List */}
      {activeQuery.isLoading ? (
        <VerseSkeleton />
      ) : activeQuery.isError ? (
        <ErrorState
          message={activeQuery.error?.message}
          onRetry={() => activeQuery.refetch()}
        />
      ) : (
        <div className="space-y-4">
          {verses.map((v) => (
            <ReaderVerseItem
              key={v.id}
              verse={v}
              arabicSize={arabicSize}
              showTranslation={showTranslation}
              playingKey={playingKey}
              onToggleAudio={toggle}
              onShare={(verse) =>
                setStoryPayload({
                  kind: "ayah",
                  surahName: derivedSurahName,
                  verses,
                  initialVerseId: verse.id,
                })
              }
            />
          ))}
        </div>
      )}

      {/* STICKY FLOATING BOTTOM AUDIO & ACTION BAR */}
      {verses.length > 0 && (
        <div
          className="sticky bottom-[74px] z-20 mt-6 rounded-2xl border border-black/10 bg-[#FAF8F5]/95 p-3 backdrop-blur-md dark:border-white/12 dark:bg-[#161A18]/95 md:bottom-5"
          data-testid="bar-floating-reader"
        >
          <div className="flex items-center gap-2.5">
            {/* Qari Play/Pause */}
            <button
              type="button"
              onClick={toggleQari}
              aria-label={qariPlaying ? "Pause recitation" : "Play recitation"}
              data-testid="button-qari-play"
              className={cn(
                "ease-quiet flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
                qariPlaying
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-black/10 bg-card text-foreground dark:border-white/15",
              )}
            >
              {qariPlaying ? (
                <Pause className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Play className="h-4 w-4 translate-x-[1px]" strokeWidth={1.5} />
              )}
            </button>

            {/* Scrubber */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="truncate font-medium text-foreground">
                  Alafasy
                </span>
                <span className="font-mono text-muted-foreground">
                  {currentQariVerse?.verseKey ?? ""}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(qariProgress)}
                onChange={(e) => handleScrub(Number(e.target.value))}
                aria-label="Audio progress"
                className="mt-1 h-1 w-full cursor-pointer accent-[#0E3F32]"
              />
            </div>

            {/* Share Ayah Card */}
            <button
              type="button"
              onClick={() =>
                setStoryPayload({
                  kind: "ayah",
                  surahName: derivedSurahName,
                  verses,
                  initialVerseId: currentQariVerse?.id ?? verses[0]?.id,
                })
              }
              data-testid="button-floating-share-ayah"
              aria-label="Share Ayah Card"
              className="ease-quiet inline-flex h-9 items-center gap-1.5 rounded-full border border-black/10 bg-card px-3 text-xs font-medium text-foreground hover:border-primary/40 dark:border-white/15"
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Share Ayah</span>
            </button>

            {/* Complete Today's Wird -> Opens Context Unlock Drawer */}
            <button
              type="button"
              onClick={handleCompleteWird}
              data-testid="button-complete-wird"
              className="ease-quiet inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-95"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
              {wirdCompletedToday ? "Context" : "Complete"}
            </button>
          </div>
        </div>
      )}

      {/* CONTEXT UNLOCK DRAWER */}
      {contextDrawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Surah Context Unlocked"
          data-testid="drawer-context-unlock"
          onClick={() => setContextDrawerOpen(false)}
        >
          <div
            className="rise max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-black/8 bg-background p-4 dark:border-white/10 sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <Check className="h-4 w-4" strokeWidth={2} />
                Today's Wird Completed
              </span>
              <button
                type="button"
                onClick={() => setContextDrawerOpen(false)}
                aria-label="Close context drawer"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-black/8 bg-card dark:border-white/10"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <SurahContextCard chapterId={derivedChapterId} />

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setContextDrawerOpen(false);
                  setStoryPayload({
                    kind: "ayah",
                    surahName: derivedSurahName,
                    verses,
                    initialVerseId: verses[0]?.id,
                  });
                }}
                data-testid="button-drawer-share-ayah"
                className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/15"
              >
                <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                Share Ayah Reflection Card
              </button>
              <button
                type="button"
                onClick={() => setContextDrawerOpen(false)}
                className="ease-quiet rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
              >
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      <StoryCardModal
        open={storyPayload !== null}
        onClose={() => setStoryPayload(null)}
        payload={storyPayload}
      />
    </div>
  );
}
