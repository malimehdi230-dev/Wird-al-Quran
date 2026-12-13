import { Fragment, type CSSProperties } from "react";
import type {
  QuranChapterSummary,
  QuranVerse,
} from "@workspace/api-client-react";
import { mushafFont, useMushafPage, useSurahCalligraphy } from "@/lib/qul-mushaf";
import { cn } from "@/lib/utils";

const BISMILLAH = "\u0628\u0650\u0633\u0652\u0645\u0650 \u0671\u0644\u0644\u0651\u064e\u0647\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0652\u0645\u064e\u0640\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650";
const ARABIC_NUMBERS = new Intl.NumberFormat("ar-EG", { useGrouping: false });

interface AyahActions {
  currentAyah?: string;
  playingKey: string | null;
  onSelectAyah: (verse: QuranVerse) => void;
}

function MushafPage({
  page, ayat, currentAyah, playingKey, onSelectAyah,
}: AyahActions & { page: number; ayat: QuranVerse[] }) {
  const { ref, glyphs } = useMushafPage(page);
  const glyphStyle = {
    fontFamily: mushafFont(page),
    "--qpc-night-palette": "--wird-qpc-night-" + page,
  } as CSSProperties;

  return (
    <span ref={ref} data-mushaf-page={page}>
      {ayat.map((verse) => {
        const text = verse.textUthmani.trimEnd();
        const lastWord = text.lastIndexOf(" ") + 1;
        const words = glyphs?.[verse.verseKey];
        const hasGlyphs = Boolean(words && words.length > 1);
        return (
          <Fragment key={verse.id}>
            <span
              id={"reading-ayah-" + verse.verseKey}
              className={cn(
                "scroll-mt-24",
                (currentAyah === verse.verseKey ||
                  playingKey === "rv-" + verse.verseKey) && "mushaf-ayah-active",
              )}
            >
              {hasGlyphs ? (
                <>
                  <span className="sr-only">{text}</span>
                  <span aria-hidden="true" className="qpc-v4-glyph" style={glyphStyle}>
                    {words!.slice(0, -2).join(" ")}
                  </span>
                  {words!.length > 2 && " "}
                </>
              ) : text.slice(0, lastWord)}
              <span className="whitespace-nowrap">
                {hasGlyphs ? (
                  <span aria-hidden="true" className="qpc-v4-glyph" style={glyphStyle}>
                    {words!.at(-2)}
                  </span>
                ) : text.slice(lastWord)}{" "}
                <button
                  type="button"
                  className="mushaf-ayah-marker"
                  aria-label={"Ayah " + verse.verseKey + " options"}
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
    </span>
  );
}

export function MushafReading({
  verses, chapters, arabicSize, primaryHeading, ...actions
}: AyahActions & {
  verses: QuranVerse[];
  chapters: QuranChapterSummary[];
  arabicSize: number;
  primaryHeading: boolean;
}) {
  const showCalligraphy = useSurahCalligraphy();
  const passages = new Map<number, Map<number, QuranVerse[]>>();
  for (const verse of verses) {
    let pages = passages.get(verse.chapterId);
    if (!pages) {
      pages = new Map();
      passages.set(verse.chapterId, pages);
    }
    const ayat = pages.get(verse.pageNumber);
    if (ayat) ayat.push(verse);
    else pages.set(verse.pageNumber, [verse]);
  }
  const first = verses[0];
  const last = verses.at(-1);
  if (!first || !last) return null;

  return (
    <div className="mushaf-paper" data-testid="mushaf-reading">
      <div className="mushaf-meta flex justify-between gap-2 text-[11px] font-semibold">
        <span>
          {first.juzNumber === last.juzNumber
            ? "Juz " + first.juzNumber
            : "Juz " + first.juzNumber + "\u2013" + last.juzNumber}
        </span>
        <span>
          {first.pageNumber === last.pageNumber
            ? "Page " + first.pageNumber
            : "Pages " + first.pageNumber + "\u2013" + last.pageNumber}
        </span>
      </div>
      {[...passages].map(([chapterId, pages]) => {
        const chapter = chapters.find(({ id }) => id === chapterId);
        const startsSurah = pages.values().next().value?.[0]?.verseNumber === 1;
        const isPrimary = primaryHeading && chapterId === first.chapterId;
        const Heading = isPrimary ? "h1" : "h2";
        return (
          <section key={chapterId} className="mushaf-passage">
            <Heading
              className="mushaf-heading"
              data-testid={isPrimary ? "text-surah-name" : undefined}
            >
              {chapter?.nameSimple ?? "Surah " + chapterId}
              {chapter?.nameArabic && (
                <span className={showCalligraphy ? "sr-only" : "font-quran text-[0.85em]"} lang="ar" dir="rtl" translate="no">
                  {chapter.nameArabic}
                </span>
              )}
              {showCalligraphy && (
                <span className="surah-calligraphy" aria-hidden="true" dir="ltr" translate="no">
                  {"surah" + String(chapterId).padStart(3, "0")}
                </span>
              )}
            </Heading>
            {startsSurah && chapterId !== 1 && chapterId !== 9 && (
              <p className="font-quran text-center text-[1.55rem]" dir="rtl" lang="ar" translate="no">
                {BISMILLAH}
              </p>
            )}
            <p
              className="font-quran text-center"
              dir="rtl"
              lang="ar"
              translate="no"
              style={{ fontSize: arabicSize, lineHeight: 2.06 }}
            >
              {[...pages].map(([page, ayat]) => (
                <MushafPage key={page} page={page} ayat={ayat} {...actions} />
              ))}
            </p>
          </section>
        );
      })}
    </div>
  );
}
