import { useCallback, useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Languages,
  PauseCircle,
  Share2,
} from "lucide-react";
import {
  useGetQuranChapter,
  useGetQuranRuku,
  useGetQuranPage,
  useListQuranChapters,
  useCheckInSquadMember,
  getGetQuranChapterQueryKey,
  getGetQuranRukuQueryKey,
  getGetQuranPageQueryKey,
  getGetSquadQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppState } from "@/lib/app-state";
import { useAudio } from "@/hooks/use-audio";
import { VerseCard } from "@/components/verse-card";
import { QariAudioBar } from "@/components/qari-audio-bar";
import { SquadKhatam } from "@/components/squad-khatam";
import { SurahContextCard } from "@/components/surah-context-card";
import { StoryCardModal, type StoryCardPayload } from "@/components/story-card-modal";
import { ErrorState, VerseSkeleton } from "@/components/states";
import { cn } from "@/lib/utils";

type Commitment = "1_short_surah" | "2_rukus" | "3_pages";

const COMMITMENTS: Array<{
  id: Commitment;
  label: string;
  subtitle: string;
}> = [
  { id: "2_rukus", label: "2 Rukus", subtitle: "Steady daily arc" },
  { id: "3_pages", label: "3 Pages", subtitle: "Mushaf rhythm" },
  { id: "1_short_surah", label: "1 Short Surah", subtitle: "Focused presence" },
];

export function DailyWird() {
  const { demo } = useAppState();
  const queryClient = useQueryClient();
  const { playingKey, toggle } = useAudio();

  const [commitment, setCommitment] = useState<Commitment>(() => {
    if (typeof window === "undefined") return "1_short_surah";
    const saved = localStorage.getItem("wc-commitment");
    if (saved === "2_rukus" || saved === "3_pages" || saved === "1_short_surah") {
      return saved;
    }
    return "1_short_surah";
  });

  const [paused, setPaused] = useState<boolean>(() =>
    typeof window !== "undefined" && localStorage.getItem("wc-paused") === "1",
  );
  const [showTranslation, setShowTranslation] = useState<boolean>(true);
  const [chapterId, setChapterId] = useState<number>(1);
  const [rukuNumber, setRukuNumber] = useState<number>(1);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [wirdCompleted, setWirdCompleted] = useState<boolean>(false);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);
  const [storyPayload, setStoryPayload] = useState<StoryCardPayload | null>(null);
  const [activeSquadInfo, setActiveSquadInfo] = useState<{
    code: string;
    memberId: number | null;
    memberName: string;
  } | null>(null);

  const checkInMutation = useCheckInSquadMember();

  useEffect(() => {
    localStorage.setItem("wc-commitment", commitment);
  }, [commitment]);

  useEffect(() => {
    localStorage.setItem("wc-paused", paused ? "1" : "0");
  }, [paused]);

  useEffect(() => {
    setWirdCompleted(false);
  }, [commitment, chapterId, rukuNumber, pageNumber]);

  const chapters = useListQuranChapters();
  const chapterQ = useGetQuranChapter(chapterId, {
    query: {
      enabled: commitment === "1_short_surah" && chapterId >= 1,
      queryKey: getGetQuranChapterQueryKey(chapterId),
    },
  });
  const rukuQ = useGetQuranRuku(rukuNumber, {
    query: {
      enabled: commitment === "2_rukus" && rukuNumber >= 1,
      queryKey: getGetQuranRukuQueryKey(rukuNumber),
    },
  });
  const pageQ = useGetQuranPage(pageNumber, {
    query: {
      enabled: commitment === "3_pages" && pageNumber >= 1,
      queryKey: getGetQuranPageQueryKey(pageNumber),
    },
  });

  const active =
    commitment === "1_short_surah"
      ? chapterQ
      : commitment === "2_rukus"
        ? rukuQ
        : pageQ;

  const verses = active.data?.verses ?? [];
  const meta =
    chapterQ.data?.chapter ??
    chapters.data?.chapters.find((c) => c.id === chapterId);

  const derivedChapterId =
    commitment === "1_short_surah"
      ? chapterId
      : verses[0]?.chapterId ?? 1;

  const handleTogglePause = async () => {
    const nextPaused = !paused;
    setPaused(nextPaused);
    if (!demo && activeSquadInfo?.memberId) {
      try {
        const updated = await checkInMutation.mutateAsync({
          code: activeSquadInfo.code,
          data: {
            memberId: activeSquadInfo.memberId,
            status: nextPaused ? "paused" : "pending",
          },
        });
        queryClient.setQueryData(
          getGetSquadQueryKey(activeSquadInfo.code),
          updated,
        );
      } catch {
        // Keep local pause state even if network check-in fails
      }
    }
  };

  const handleCompleteWird = async () => {
    setWirdCompleted(true);
    if (paused) setPaused(false);

    if (!demo && activeSquadInfo?.memberId) {
      try {
        const rukusDelta =
          commitment === "2_rukus" ? 2 : commitment === "3_pages" ? 2 : 1;
        const updated = await checkInMutation.mutateAsync({
          code: activeSquadInfo.code,
          data: {
            memberId: activeSquadInfo.memberId,
            status: "done",
            rukusDelta,
          },
        });
        queryClient.setQueryData(
          getGetSquadQueryKey(activeSquadInfo.code),
          updated,
        );
      } catch {
        // Surah Context Card still unlocks smoothly
      }
    }
  };

  const handleCoverActivated = useCallback((friendName: string) => {
    setCoverNotice(
      `Covered ${friendName}'s Ruku — your circle's streak stays alive.`,
    );
  }, []);

  const activePassageLabel =
    commitment === "1_short_surah"
      ? meta?.nameSimple ?? "Al-Fatihah"
      : commitment === "2_rukus"
        ? `Ruku ${rukuNumber}`
        : `Page ${pageNumber}`;

  return (
    <div className="space-y-8">
      {/* 1. Flexible Daily Wird Selector + Discreet Travel Pause */}
      <section
        className="rounded-xl border border-border bg-card p-5 sm:p-6"
        data-testid="section-wird-selector"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Daily Commitment
          </p>
          <button
            onClick={handleTogglePause}
            aria-pressed={paused}
            data-testid="button-travel-pause"
            className={cn(
              "ease-quiet inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs",
              paused
                ? "border-accent bg-accent/10 text-accent"
                : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            <PauseCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
            {paused ? "Travel pause active" : "Excused / Travel Pause"}
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {COMMITMENTS.map((c) => {
            const selected = commitment === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setCommitment(c.id)}
                data-testid={`button-commitment-${c.id}`}
                aria-pressed={selected}
                className={cn(
                  "ease-quiet rounded-lg border px-3 py-2.5 text-left",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background/60 text-foreground hover:border-primary/40",
                )}
              >
                <span className="block text-sm font-medium">{c.label}</span>
                <span
                  className={cn(
                    "mt-0.5 hidden text-[11px] sm:block",
                    selected
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground",
                  )}
                >
                  {c.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {paused && (
          <p
            className="mt-3.5 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground"
            data-testid="text-pause-notice"
          >
            Streak safely frozen without resetting progress. Rest or travel with ease — resume whenever you are ready.
          </p>
        )}
      </section>

      {/* 2. Co-Op Squad Khatam Module */}
      <SquadKhatam
        paused={paused}
        onCoverActivated={handleCoverActivated}
        onActiveSquadChange={setActiveSquadInfo}
      />

      {coverNotice && (
        <div
          className="rise flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card px-5 py-3.5 text-sm text-foreground"
          data-testid="banner-cover-notice"
        >
          <span>{coverNotice}</span>
          <button
            onClick={() => setCoverNotice(null)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3. Distraction-Free Quran Reader */}
      <section data-testid="section-reader">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            {commitment === "1_short_surah" ? (
              <>
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  {meta
                    ? `${meta.revelationPlace} · ${meta.versesCount} verses`
                    : "Surah"}
                </p>
                <h1
                  className="font-display mt-1 text-4xl sm:text-5xl"
                  data-testid="text-surah-name"
                >
                  {meta?.nameSimple ?? "Al-Fatihah"}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {meta?.translatedName ?? "The Opener"}
                </p>
              </>
            ) : commitment === "2_rukus" ? (
              <>
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Daily Commitment · 2 Rukus
                </p>
                <h1 className="font-display mt-1 text-4xl sm:text-5xl">
                  Ruku {rukuNumber}
                </h1>
                <p className="text-sm text-muted-foreground">
                  Part 1 of 2 · Ruku {rukuNumber} of 556
                </p>
              </>
            ) : (
              <>
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Daily Commitment · 3 Pages
                </p>
                <h1 className="font-display mt-1 text-4xl sm:text-5xl">
                  Page {pageNumber}
                </h1>
                <p className="text-sm text-muted-foreground">
                  Mushaf page {pageNumber} of 604
                </p>
              </>
            )}
          </div>

          {meta && commitment === "1_short_surah" && (
            <span
              dir="rtl"
              translate="no"
              className="font-quran text-4xl text-primary"
            >
              {meta.nameArabic}
            </span>
          )}
        </div>

        {/* Passage Selector + English Translation Toggle */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          {commitment === "1_short_surah" ? (
            <select
              value={chapterId}
              onChange={(e) => setChapterId(Number(e.target.value))}
              data-testid="select-surah"
              disabled={chapters.isLoading}
              className="ease-quiet h-9 min-w-[200px] flex-1 rounded-full border border-border bg-card px-4 text-sm outline-none focus:border-primary"
            >
              {chapters.data?.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id}. {c.nameSimple} — {c.translatedName}
                </option>
              )) ?? <option value={1}>1. Al-Fatihah — The Opener</option>}
            </select>
          ) : commitment === "2_rukus" ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setRukuNumber((r) => Math.max(1, r - 1))}
                data-testid="button-ruku-prev"
                aria-label="Previous Ruku"
                className="ease-quiet inline-flex h-9 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs hover:border-primary/40"
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                Prev
              </button>
              <input
                type="number"
                min={1}
                max={556}
                value={rukuNumber}
                onChange={(e) =>
                  setRukuNumber(
                    Math.min(556, Math.max(1, Number(e.target.value) || 1)),
                  )
                }
                data-testid="input-ruku"
                className="h-9 w-20 rounded-full border border-border bg-card text-center text-sm outline-none focus:border-primary"
              />
              <button
                onClick={() => setRukuNumber((r) => Math.min(556, r + 1))}
                data-testid="button-ruku-next"
                aria-label="Next Ruku"
                className="ease-quiet inline-flex h-9 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs hover:border-primary/40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                data-testid="button-page-prev"
                aria-label="Previous Page"
                className="ease-quiet inline-flex h-9 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs hover:border-primary/40"
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                Prev
              </button>
              <input
                type="number"
                min={1}
                max={604}
                value={pageNumber}
                onChange={(e) =>
                  setPageNumber(
                    Math.min(604, Math.max(1, Number(e.target.value) || 1)),
                  )
                }
                data-testid="input-page"
                className="h-9 w-20 rounded-full border border-border bg-card text-center text-sm outline-none focus:border-primary"
              />
              <button
                onClick={() => setPageNumber((p) => Math.min(604, p + 1))}
                data-testid="button-page-next"
                aria-label="Next Page"
                className="ease-quiet inline-flex h-9 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs hover:border-primary/40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          )}

          <button
            onClick={() => setShowTranslation((s) => !s)}
            aria-pressed={showTranslation}
            data-testid="button-toggle-translation"
            className={cn(
              "ease-quiet inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs",
              showTranslation
                ? "border-primary/40 bg-card text-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            <Languages className="h-3.5 w-3.5" strokeWidth={1.5} />
            {showTranslation ? "English on" : "Arabic only"}
          </button>
        </div>

        {/* Minimal Qari Audio Play/Pause Bar */}
        {!active.isLoading && !active.isError && verses.length > 0 && (
          <QariAudioBar verses={verses} label={activePassageLabel} />
        )}

        {commitment === "1_short_surah" &&
          meta?.bismillahPre &&
          chapterId !== 1 && (
            <p
              dir="rtl"
              translate="no"
              className="font-quran mb-6 text-center text-[28px] text-primary"
            >
              بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
            </p>
          )}

        {active.isLoading ? (
          <VerseSkeleton />
        ) : active.isError ? (
          <ErrorState
            message={active.error?.message}
            onRetry={() => active.refetch()}
          />
        ) : verses.length === 0 ? (
          <p className="text-sm text-muted-foreground">No verses found.</p>
        ) : (
          <div className="space-y-4">
            {verses.map((v) => (
              <VerseCard
                key={v.id}
                verse={v}
                playingKey={playingKey}
                onToggle={toggle}
                showTranslation={showTranslation}
                onShare={(verse) =>
                  setStoryPayload({
                    kind: "ayah",
                    surahName:
                      chapters.data?.chapters.find((c) => c.id === verse.chapterId)
                        ?.nameSimple ??
                      meta?.nameSimple ??
                      "Al-Fatihah",
                    verses,
                    initialVerseId: verse.id,
                  })
                }
              />
            ))}
            {active.data &&
              active.data.pagination.totalRecords > verses.length && (
                <p className="pt-2 text-center text-xs text-muted-foreground">
                  Showing {verses.length} of{" "}
                  {active.data.pagination.totalRecords} verses
                </p>
              )}

            {/* Complete Today's Wird -> Unlocks Verified Surah Context Card */}
            <div className="pt-4">
              {!wirdCompleted ? (
                <button
                  onClick={handleCompleteWird}
                  data-testid="button-complete-wird"
                  className="ease-quiet flex w-full items-center justify-center gap-2 rounded-xl border border-primary bg-primary px-6 py-3.5 text-sm font-medium text-primary-foreground hover:opacity-95"
                >
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  Complete today's wird &amp; unlock Surah Context Card
                </button>
              ) : (
                <div className="space-y-4">
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card px-5 py-3.5 text-sm"
                    data-testid="banner-wird-complete"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-primary">
                      <Check className="h-4 w-4" strokeWidth={1.5} />
                      Today's wird completed
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setStoryPayload({
                          kind: "ayah",
                          surahName:
                            chapters.data?.chapters.find(
                              (c) => c.id === derivedChapterId,
                            )?.nameSimple ??
                            meta?.nameSimple ??
                            "Al-Fatihah",
                          verses,
                          initialVerseId: verses[0]?.id,
                        })
                      }
                      data-testid="button-share-ayah-story"
                      className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-3 py-1 text-xs font-medium text-accent hover:bg-accent/15"
                    >
                      <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Share Ayah Reflection Card
                    </button>
                  </div>
                  <SurahContextCard chapterId={derivedChapterId} />
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <StoryCardModal
        open={storyPayload !== null}
        onClose={() => setStoryPayload(null)}
        payload={storyPayload}
      />
    </div>
  );
}
