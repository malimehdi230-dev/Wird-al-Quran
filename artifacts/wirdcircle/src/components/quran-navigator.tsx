import { useState } from "react";
import { Check, ChevronRight, Search, X } from "lucide-react";
import {
  useListQuranChapters,
  useListQuranJuzs,
} from "@workspace/api-client-react";
import { AppSheet } from "@/components/app-sheet";
import { useAppState } from "@/lib/app-state";
import {
  JUZ_NAMES,
  matchesQuranName,
  normalizeQuranSearch,
} from "@/lib/quran-navigation";
import { cn } from "@/lib/utils";
import { GOAL_UNITS, READER_LIMITS, type ReaderMode } from "@/lib/wird-goal";

const numberMatch = /^(?:(para|juz|surah|chapter|page|ruku)\s*)?(\d+)$/;
const numberedModes = {
  para: "para",
  juz: "para",
  surah: "surah",
  chapter: "surah",
  page: "page",
  ruku: "ruku",
} as const;
const sections = ["surah", "para", "page", "ruku"] as const;

export function QuranNavigator({
  onClose,
  initialSection,
}: {
  onClose: () => void;
  initialSection: ReaderMode;
}) {
  const [section, setSection] = useState(initialSection);
  const [input, setInput] = useState("");
  const [chosenSection, setChosenSection] = useState<ReaderMode | null>(null);
  const { completedParas, openReader, readerLocation } = useAppState();
  const chapters = useListQuranChapters({
    query: { queryKey: ["/api/quran/chapters"], staleTime: Infinity },
  });
  const paras = useListQuranJuzs({
    query: { queryKey: ["/api/quran/juzs"], staleTime: Infinity },
  });
  const query = normalizeQuranSearch(input);
  const numeric = query.match(numberMatch);
  const prefix = numeric?.[1] as keyof typeof numberedModes | undefined;
  const searchedMode = prefix ? numberedModes[prefix] : undefined;
  const chapterList = chapters.data?.chapters ?? [];
  const paraList = paras.data?.juzs ?? [];

  const surahs = chapterList.filter(
    (surah) =>
      !query ||
      (numeric
        ? (!searchedMode || searchedMode === "surah") &&
          surah.id === Number(numeric[2])
        : matchesQuranName(query, [
            surah.nameSimple,
            surah.nameArabic,
            surah.translatedName,
            surah.id === 36 ? "Yasin Yaseen" : "",
          ])),
  );
  const juzs = paraList.filter(
    (para) =>
      !query ||
      (numeric
        ? (!searchedMode || searchedMode === "para") &&
          para.juzNumber === Number(numeric[2])
        : matchesQuranName(query, [
            JUZ_NAMES[para.juzNumber - 1] ?? "",
            para.juzNumber === 1 ? "Alif Lam Mim" : "",
          ])),
  );
  const visibleSection =
    chosenSection ??
    searchedMode ??
    (!query
      ? section
      : section === "surah" && !surahs.length && juzs.length
        ? "para"
        : section === "para" && !juzs.length && surahs.length
          ? "surah"
          : section);
  const result =
    visibleSection === "surah"
      ? chapters
      : visibleSection === "para"
        ? paras
        : null;
  const maximum = READER_LIMITS[visibleSection];
  const number = query
    ? Number(numeric?.[2])
    : readerLocation.mode === visibleSection
      ? readerLocation.number
      : 1;
  const validNumber =
    Number.isInteger(number) &&
    number >= 1 &&
    number <= maximum &&
    (!searchedMode || searchedMode === visibleSection);
  const sectionLabel = GOAL_UNITS[visibleSection].singular;
  const choose = (mode: ReaderMode, number: number) => {
    openReader(mode, number);
    onClose();
    window.scrollTo({ top: 0 });
  };
  const formatVerse = (verseKey: string) => {
    const chapter = chapterList.find(
      ({ id }) => id === Number(verseKey.split(":")[0]),
    );
    return chapter ? chapter.nameSimple + " " + verseKey : verseKey;
  };
  const updateSearch = (value: string) => {
    setInput(value);
    setChosenSection(null);
  };

  return (
    <AppSheet
      open
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
      title="Browse Quran"
      tall
      testId="modal-quran-navigator"
    >
      <div className="shrink-0 space-y-3 border-b border-border p-4 sm:px-5">
        <div className="flex h-11 items-center gap-2.5 rounded-xl border border-border bg-background px-3 focus-within:border-primary/60">
          <Search className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <input
            type="search"
            data-sheet-focus
            aria-label="Search Quran"
            placeholder={
              result
                ? "Try Yasin, Para 30, or Page 50"
                : `Enter a ${sectionLabel.toLowerCase()} number`
            }
            value={input}
            onChange={(event) => updateSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !result && validNumber)
                choose(visibleSection, number);
            }}
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-sm placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {input && (
            <button
              type="button"
              onClick={() => updateSearch("")}
              aria-label="Clear search"
              className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <div
          className="grid grid-cols-4 gap-1 rounded-xl bg-muted/70 p-1"
          role="group"
          aria-label="Quran sections"
        >
          {sections.map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={mode === visibleSection}
              onClick={() => {
                setSection(mode);
                setChosenSection(mode);
                if (mode === "page" || mode === "ruku" || !result) setInput("");
              }}
              className={cn(
                "min-h-11 rounded-lg px-1 text-xs font-semibold",
                mode === visibleSection
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {mode === "ruku" ? "Ruku" : GOAL_UNITS[mode].plural}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">
        {!result && (
          <div className="space-y-3 py-4">
            <p className="text-sm text-muted-foreground">
              Choose a number from 1 to {maximum}.
            </p>
            <button
              type="button"
              disabled={!validNumber}
              onClick={() => choose(visibleSection, number)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-45"
            >
              {validNumber
                ? `Go to ${sectionLabel} ${number}`
                : `Go to ${sectionLabel.toLowerCase()}`}
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
        {result?.isPending && (
          <p role="status" className="p-4 text-sm text-muted-foreground">
            Loading Quran index…
          </p>
        )}
        {result?.isError && (
          <p className="p-4 text-sm text-muted-foreground">
            Couldn’t load the Quran index.{" "}
            <button
              type="button"
              onClick={() => result.refetch()}
              className="font-semibold text-primary underline"
            >
              Try again
            </button>
          </p>
        )}
        {result?.isSuccess &&
          !(visibleSection === "surah" ? surahs.length : juzs.length) && (
            <p role="status" className="p-4 text-sm text-muted-foreground">
              No matches. Try another name or number.
            </p>
          )}
        {result && (
          <ul className="divide-y divide-border">
            {visibleSection === "surah"
              ? surahs.map((surah) => (
                  <li key={surah.id}>
                    <button
                      type="button"
                      onClick={() => choose("surah", surah.id)}
                      aria-current={
                        readerLocation.mode === "surah" &&
                        readerLocation.number === surah.id
                          ? "location"
                          : undefined
                      }
                      className="group flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left hover:bg-background focus-visible:bg-background"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-background text-xs font-semibold tabular-nums text-primary">
                        {surah.id}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">
                          {surah.nameSimple}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {surah.translatedName} · {surah.versesCount} ayahs
                        </span>
                        <span className="mt-1 inline-block rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {surah.revelationPlace.toLowerCase().includes("mad")
                            ? "Madani"
                            : "Makki"}
                        </span>
                      </span>
                      <span
                        className="font-quran text-xl leading-tight text-primary"
                        lang="ar"
                        dir="rtl"
                        translate="no"
                      >
                        {surah.nameArabic}
                      </span>
                    </button>
                  </li>
                ))
              : juzs.map((para) => (
                  <li key={para.juzNumber}>
                    <button
                      type="button"
                      onClick={() => choose("para", para.juzNumber)}
                      aria-current={
                        readerLocation.mode === "para" &&
                        readerLocation.number === para.juzNumber
                          ? "location"
                          : undefined
                      }
                      className="group flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left hover:bg-background focus-visible:bg-background"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-background text-xs font-semibold tabular-nums text-primary">
                        {para.juzNumber}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">
                          Para {para.juzNumber} ·{" "}
                          {JUZ_NAMES[para.juzNumber - 1]}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                          {formatVerse(para.firstVerseKey)} –{" "}
                          {formatVerse(para.lastVerseKey)}
                        </span>
                      </span>
                      {completedParas.includes(para.juzNumber) ? (
                        <span
                          aria-label="Completed"
                          className="rounded-full bg-primary/10 p-1.5 text-primary"
                        >
                          <Check className="size-4" />
                        </span>
                      ) : (
                        <ChevronRight
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </li>
                ))}
          </ul>
        )}
      </div>
    </AppSheet>
  );
}
