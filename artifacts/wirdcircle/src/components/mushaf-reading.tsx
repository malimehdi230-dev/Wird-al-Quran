import { Fragment } from "react";
import type {
  QuranChapterSummary,
  QuranVerse,
} from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const BISMILLAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";
const ARABIC_NUMBERS = new Intl.NumberFormat("ar-EG", { useGrouping: false });

export function MushafReading({
  verses,
  chapters,
  arabicSize,
  currentAyah,
  playingKey,
  onSelectAyah,
  primaryHeading,
}: {
  verses: QuranVerse[];
  chapters: QuranChapterSummary[];
  arabicSize: number;
  currentAyah?: string;
  playingKey: string | null;
  onSelectAyah: (verse: QuranVerse) => void;
  primaryHeading: boolean;
}) {
  const passages = new Map<number, QuranVerse[]>();
  for (const verse of verses) {
    const passage = passages.get(verse.chapterId);
    if (passage) passage.push(verse);
    else passages.set(verse.chapterId, [verse]);
  }
  const first = verses[0];
  const last = verses.at(-1);
  if (!first || !last) return null;

  return (
    <div className="mushaf-paper" data-testid="mushaf-reading">
      <div className="mushaf-meta flex justify-between gap-2 text-[11px] font-semibold">
        <span>
          {first.juzNumber === last.juzNumber
            ? `Juz ${first.juzNumber}`
            : `Juz ${first.juzNumber}–${last.juzNumber}`}
        </span>
        <span>
          {first.pageNumber === last.pageNumber
            ? `Page ${first.pageNumber}`
            : `Pages ${first.pageNumber}–${last.pageNumber}`}
        </span>
      </div>
      {[...passages].map(([chapterId, ayat]) => {
        const chapter = chapters.find(({ id }) => id === chapterId);
        const isPrimary = primaryHeading && chapterId === first.chapterId;
        const Heading = isPrimary ? "h1" : "h2";
        return (
          <section key={chapterId} className="mushaf-passage">
            <Heading
              className="mushaf-heading"
              data-testid={isPrimary ? "text-surah-name" : undefined}
            >
              {chapter?.nameSimple ?? `Surah ${chapterId}`}
              {chapter?.nameArabic && (
                <span
                  className="font-quran text-[0.85em]"
                  lang="ar"
                  dir="rtl"
                  translate="no"
                >
                  {chapter.nameArabic}
                </span>
              )}
            </Heading>
            {ayat[0].verseNumber === 1 &&
              chapterId !== 1 &&
              chapterId !== 9 && (
                <p
                  className="font-quran text-center text-[1.55rem]"
                  dir="rtl"
                  lang="ar"
                  translate="no"
                >
                  {BISMILLAH}
                </p>
              )}
            <p
              className="font-quran text-center"
              dir="rtl"
              lang="ar"
              translate="no"
              style={{ fontSize: `${arabicSize}px`, lineHeight: 2.06 }}
            >
              {ayat.map((verse) => {
                const text = verse.textUthmani.trimEnd();
                const lastWord = text.lastIndexOf(" ") + 1;
                return (
                  <Fragment key={verse.id}>
                    <span
                      id={`reading-ayah-${verse.verseKey}`}
                      className={cn(
                        "scroll-mt-24",
                        (currentAyah === verse.verseKey ||
                          playingKey === `rv-${verse.verseKey}`) &&
                          "mushaf-ayah-active",
                      )}
                    >
                      {text.slice(0, lastWord)}
                      <span className="whitespace-nowrap">
                        {text.slice(lastWord)}{" "}
                        <button
                          type="button"
                          className="mushaf-ayah-marker"
                          aria-label={`Ayah ${verse.verseKey} options`}
                          aria-haspopup="dialog"
                          onClick={() => onSelectAyah(verse)}
                        >
                          {ARABIC_NUMBERS.format(verse.verseNumber)}
                        </button>
                      </span>
                    </span>{" "}
                  </Fragment>
                );
              })}
            </p>
          </section>
        );
      })}
    </div>
  );
}
