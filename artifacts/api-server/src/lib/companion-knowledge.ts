import surahThemes from "./data/qul-surah-themes";
import { summarizeBundledSurahTheme } from "./quranFoundation";
import type { CompanionScope } from "./companion-intent";
import {
  getQuranChapters,
  getQuranCompanionSurahInfo,
  type NormalizedChapterSummary,
} from "./quranFoundation";

type QuranFact =
  | "surahs"
  | "paras"
  | "ayat"
  | "first"
  | "last"
  | "longest"
  | "shortest"
  | "introduction"
  | "language"
  | "recipient"
  | "heart";
type SurahFact = "overview" | "ayah-count" | "name" | "revelation" | "number";
export type KnowledgeQuestion =
  | { kind: "quran-fact"; fact: QuranFact }
  | { kind: "surah-fact"; fact: SurahFact; name?: string; chapterId?: number };

const QURAN = /\b(?:quran|qur an|koran|mushaf)\b/;
const COUNT = /\b(?:how many|kitni|kitne|(?:total )?number of|total)\b/;
const SURAH = /\b(?:surah|sura|surat|chapter)\s+/g;
const THIS_SURAH = /\b(?:this|current|selected) (?:surah|sura|surat|chapter)\b/;
const THIS_PASSAGE = /\b(?:this|current|selected) passage\b/;
const AYAH_COUNT = /\b(?:ayahs?|ayat|ayats|aayaat|verses?)\b/;
const OVERVIEW =
  /\b(?:about|summary|overview|detail|details|main (?:message|theme)|themes?|purpose|story|lessons?|learn from|teach(?:es)? us|tell(?:s)? us|explain|summari[sz]e)\b/;
const NAME_END =
  /\b(?:is about|is|was|were|has|have|had|about|mean|means|say|says|tell|tells|teach|teaches|talk|talks|speak|speaks|reveal(?:ed)?|in the quran|in quran|in simple|please|comes|detail|details)\b/;
const MEANING_OF =
  /\b(?:what(?:'s| is) the meaning of|meaning of|what does the name of)\s+(?:surah|sura|surat|chapter)\s+(.+)$/;
const HEART_OF_QURAN = /\bheart of (?:the )?(?:quran|qur an|koran)\b/;

export function wordsOnly(value: string) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function namedSurah(plain: string) {
  const marker = [...plain.matchAll(SURAH)].at(-1);
  const subject = marker
    ? plain
        .slice(marker.index + marker[0].length)
        .split(NAME_END)[0]
        .trim()
    : undefined;
  return subject &&
    !/^(?:of|in|from|does|are|do|should|can|would)\b/.test(subject)
    ? subject
    : undefined;
}

export function surahTopic(plain: string) {
  const topic = plain.match(
    /\b(?:say|says|tell|tells|teach|teaches|talk|talks|speak|speaks)(?: us)? about (.+)$/,
  );
  if (!topic) return null;
  const target = plain.slice(0, topic.index).trim();
  const name = namedSurah(target);
  return name || THIS_SURAH.test(target) || THIS_PASSAGE.test(target)
    ? { name, subject: topic[1] }
    : null;
}

export function detectKnowledgeQuestion(
  plain: string,
  scope: CompanionScope | null,
): KnowledgeQuestion | null {
  if (surahTopic(plain)) return null;
  const count = COUNT.test(plain);
  const ayahs = AYAH_COUNT.test(plain);
  const named = namedSurah(plain);
  const current =
    THIS_SURAH.test(plain) ||
    (scope?.mode === "surah" && !scope.focus && THIS_PASSAGE.test(plain)) ||
    /^(?:what (?:is )?it about|how many (?:ayats?|ayahs?|verses) (?:does it have|are in it)|where was it revealed)$/.test(
      plain,
    );
  const chapterId =
    scope?.mode === "surah"
      ? scope.number
      : scope?.focus
        ? Number(scope.focus.split(":")[0])
        : undefined;
  const corpus = QURAN.test(plain);

  const meaningOf = plain.match(MEANING_OF)?.[1]?.trim();
  if (meaningOf) {
    return {
      kind: "surah-fact",
      fact: "name",
      name: meaningOf,
    };
  }

  if (HEART_OF_QURAN.test(plain)) {
    return { kind: "quran-fact", fact: "heart" };
  }

  if (!named && !current) {
    if (
      count &&
      (/\b(?:surahs?|suras?|surats?)\b/.test(plain) ||
        (corpus && /\bchapters?\b/.test(plain)))
    ) {
      return { kind: "quran-fact", fact: "surahs" };
    }
    if (
      count &&
      /\b(?:paras?|juz|juzs|ajza)\b/.test(plain) &&
      (corpus || /^how many (?:paras?|juzs?)$/.test(plain))
    ) {
      return { kind: "quran-fact", fact: "paras" };
    }
    if (count && ayahs && corpus) return { kind: "quran-fact", fact: "ayat" };
    if (corpus && /\b(?:which|what) language\b/.test(plain))
      return { kind: "quran-fact", fact: "language" };
    if (corpus && /^who\b.*\b(?:received|revealed|wrote)\b/.test(plain))
      return { kind: "quran-fact", fact: "recipient" };
    if (
      (corpus || /\b(?:surah|chapter)\b/.test(plain)) &&
      !/\b(?:revealed|revelation)\b/.test(plain)
    ) {
      const ordered =
        plain.match(
          /\b(first|last|longest|shortest) (?:surah|sura|chapter)\b/,
        )?.[1] ??
        plain.match(/\b(?:surah|chapter) (?:comes|is) (first|last)\b/)?.[1];
      if (ordered)
        return {
          kind: "quran-fact",
          fact: ordered as "first" | "last" | "longest" | "shortest",
        };
    }
    if (
      /^(?:what (?:is|s) (?:the )?(?:quran|qur an|koran)(?: (?:pak|shareef))?(?: about)?|what (?:is )?the (?:main )?(?:message|purpose) of (?:the )?(?:quran|qur an)(?: pak)?|tell me about (?:the )?quran(?: pak)?|why was (?:the )?quran(?: pak)? revealed)$/.test(
        plain,
      )
    ) {
      return { kind: "quran-fact", fact: "introduction" };
    }
  }

  const fact: SurahFact | undefined =
    count && ayahs
      ? "ayah-count"
      : /\b(?:where|when)\b.*\b(?:revealed|revelation)\b|\b(?:makki|madani|meccan|medinan|makkan|madinan)\b/.test(
            plain,
          )
        ? "revelation"
        : /\b(?:surah|chapter) number\b|\bwhich (?:number|chapter)\b/.test(
              plain,
            )
          ? "number"
          : /\b(?:name|named|called)\b|\b(?:surah|sura|chapter) .+ mean(?:s)?$/.test(
                plain,
              )
            ? "name"
            : OVERVIEW.test(plain) ||
                /^(?:what (?:is|s) (?:the )?)?(?:surah|sura|surat|chapter)\b/.test(
                  plain,
                )
              ? "overview"
              : undefined;
  if (!fact) return null;
  if (current) return { kind: "surah-fact", fact, chapterId };
  if (named) return { kind: "surah-fact", fact, name: named };
  const bare =
    plain.match(
      /^(?:what (?:is|does) |tell me about |explain |where was )((?:al|an|ar|ash|as|ad|at|az) [\p{L} ]+?) (?:about|mean|tell us|teach us|revealed)$/u,
    )?.[1] ??
    plain.match(
      /^how many (?:ayahs?|ayat|ayats|verses) (?:are )?in ((?:al|an|ar|ash|as|ad|at|az) [\p{L} ]+)$/u,
    )?.[1];
  if (bare) return { kind: "surah-fact", fact, name: bare };
  return count && ayahs && !corpus && chapterId && /^how many\b/.test(plain)
    ? { kind: "surah-fact", fact, chapterId }
    : null;
}

const SHORT_OVERVIEWS: Partial<Record<number, string>> = {
  1: "Surah Al-Fatihah is a prayer for guidance. It begins by praising Allah and recognizing His mercy and judgment. It then turns to worshipping Him alone, asking Him for help, and asking to be guided to the straight path.",
  2: "Surah Al-Baqarah teaches how faith and responsibility shape everyday life and community. It recounts stories of Adam, the Children of Israel, and Ibrahim, and gives guidance on prayer, fasting, charity, and fair dealings.",
  18: "Surah Al-Kahf tells four stories about the trials of faith, wealth, knowledge, and power. They include the People of the Cave, the owner of two gardens, Musa’s journey with a wise servant, and Dhul-Qarnayn.",
  27: "Surah An-Naml, meaning “The Ant,” presents the Quran as guidance and calls people to worship Allah alone. It tells how Prophet Sulayman heard an ant warn its colony, learned of the Queen of Sheba through a hoopoe, and invited her to worship Allah.",
  108: "Surah Al-Kawthar opens with a gift of abundance, then calls for prayer and sacrifice to Allah.",
  112: "Surah Al-Ikhlas teaches that Allah is One, self-sufficient, and without any equal. Its short verses focus on the oneness of Allah.",
  113: "Surah Al-Falaq is a prayer for protection. It asks the Lord of daybreak for refuge from harm, darkness, and envy.",
  114: "Surah An-Nas asks Allah, the Lord and God of humanity, for protection from whispers that enter people’s hearts.",
};

const SURAH_ALIASES: Partial<Record<number, string[]>> = {
  1: ["Fatiha", "Fateha", "Fatihah", "Opening"],
  2: ["Baqara", "Bakara"],
  3: ["Al Imran", "Imran"],
  27: ["Namal"],
  36: ["Yaseen", "Ya Seen"],
  55: ["Rehman"],
  67: ["Mulk"],
  112: ["Ikhlaas", "Ikhlas"],
  114: ["Naas"],
};

const TTL_MS = 5 * 60_000;
let chaptersCache:
  { expires: number; result: ReturnType<typeof getQuranChapters> } | undefined;

function getChapters() {
  if (chaptersCache && chaptersCache.expires > Date.now())
    return chaptersCache.result;
  const result = getQuranChapters().catch((error) => {
    if (chaptersCache?.result === result) chaptersCache = undefined;
    throw error;
  });
  chaptersCache = { expires: Date.now() + TTL_MS, result };
  return result;
}

function chapterNameKeys(value: string) {
  const normal = wordsOnly(value)
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي");
  const compact = normal.replaceAll(" ", "");
  const base = normal
    .replace(/^(?:al|an|ar|as|ash|ad|at|ath|az|dh|the) /, "")
    .replaceAll(" ", "");
  return [compact, base];
}

function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 0; i < a.length; i += 1) {
    const current = [i + 1];
    for (let j = 0; j < b.length; j += 1) {
      current[j + 1] = Math.min(
        current[j] + 1,
        previous[j + 1] + 1,
        previous[j] + (a[i] === b[j] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

function fuzzyChapter(
  chapters: NormalizedChapterSummary[],
  asked: string,
): NormalizedChapterSummary | undefined {
  if (/^\d{1,3}$/.test(asked)) return undefined;
  const askedKeys = chapterNameKeys(asked);
  let best: NormalizedChapterSummary | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const chapter of chapters) {
    const names = [
      chapter.nameSimple,
      chapter.nameComplex,
      chapter.nameArabic,
      chapter.translatedName,
      ...(SURAH_ALIASES[chapter.id] ?? []),
    ].filter(Boolean);
    for (const name of names) {
      for (const candidate of chapterNameKeys(name)) {
        const length = Math.min(candidate.length, 8);
        const threshold = length <= 4 ? 1 : length <= 7 ? 2 : 3;
        for (const key of askedKeys) {
          const distance = levenshtein(candidate, key);
          if (distance <= threshold && distance < bestDistance) {
            best = chapter;
            bestDistance = distance;
          }
        }
      }
    }
  }
  return best;
}

function findChapter(chapters: NormalizedChapterSummary[], asked: string) {
  if (/^\d{1,3}$/.test(asked))
    return chapters.find(({ id }) => id === Number(asked));
  const keys = chapterNameKeys(asked);
  const matches = chapters.filter((chapter) =>
    [
      chapter.nameSimple,
      chapter.nameComplex,
      chapter.nameArabic,
      chapter.translatedName,
      ...(SURAH_ALIASES[chapter.id] ?? []),
    ]
      .filter(Boolean)
      .some((name) => chapterNameKeys(name).some((key) => keys.includes(key))),
  );
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) return undefined;
  return fuzzyChapter(chapters, asked);
}

export async function getNamedCompanionSurah(name: string) {
  return findChapter((await getChapters()).chapters, name);
}

export async function getCompanionChapter(id: number) {
  return (await getChapters()).chapters.find((chapter) => chapter.id === id);
}

type KnowledgeAnswer =
  | { text: string; source?: string; subject?: CompanionScope }
  | { clarify: string };

export async function answerKnowledge(
  question: KnowledgeQuestion,
): Promise<KnowledgeAnswer> {
  if (question.kind === "quran-fact") {
    if (question.fact === "surahs")
      return { text: "The Quran has 114 Surahs (chapters)." };
    if (question.fact === "paras")
      return { text: "The Quran is divided into 30 Paras, also called Juz." };
    if (question.fact === "language")
      return { text: "The Quran was revealed in Arabic." };
    if (question.fact === "recipient")
      return {
        text: "Muslims believe Allah revealed the Quran to Prophet Muhammad through the angel Jibril (Gabriel).",
      };
    if (question.fact === "introduction") {
      return {
        text: "The Quran is Islam’s sacred scripture. Muslims believe it is the word of Allah, revealed in Arabic to Prophet Muhammad. Its central themes include worshipping Allah alone, living justly and compassionately, and being accountable for our actions.",
      };
    }
    if (question.fact === "heart")
      return {
        text: "Surah Ya-Sin (chapter 36) is commonly called the heart of the Quran.",
      };
    const { chapters } = await getChapters();
    if (question.fact === "first" || question.fact === "last") {
      const chosen = chapters.find(
        ({ id }) => id === (question.fact === "first" ? 1 : 114),
      );
      return chosen
        ? {
            text: `Surah ${chosen.nameSimple} is the ${question.fact} chapter in the Quran.`,
          }
        : { clarify: "I couldn’t load the Surah index. Please try again." };
    }
    if (chapters.length !== 114)
      return {
        clarify:
          "The full Surah index is unavailable right now. Please try again.",
      };
    if (question.fact === "ayat") {
      const total = chapters.reduce(
        (sum, chapter) => sum + chapter.versesCount,
        0,
      );
      return {
        text: `The Quran has ${total.toLocaleString("en-US")} ayat in the verse numbering used by this reader.`,
      };
    }
    const counts = chapters.map(({ versesCount }) => versesCount);
    const count =
      question.fact === "longest" ? Math.max(...counts) : Math.min(...counts);
    const names = chapters
      .filter(({ versesCount }) => versesCount === count)
      .map(({ nameSimple }) => nameSimple);
    return {
      text: `By ayah count, the ${question.fact} ${names.length === 1 ? "Surah is" : "Surahs are"} ${new Intl.ListFormat("en").format(names)}, with ${count} ayat${names.length > 1 ? " each" : ""}.`,
    };
  }

  const { chapters } = await getChapters();
  const chapter = question.name
    ? findChapter(chapters, question.name)
    : chapters.find(({ id }) => id === question.chapterId);
  if (!chapter)
    return {
      clarify:
        "Which Surah do you mean? Try its name or number, like Al-Fatihah or Surah 1.",
    };
  const name = "Surah " + chapter.nameSimple;
  const subject = { mode: "surah", number: chapter.id } as const;
  switch (question.fact) {
    case "ayah-count":
      return { text: `${name} has ${chapter.versesCount} ayat.`, subject };
    case "number":
      return {
        text: `${name} is chapter ${chapter.id} of the Quran.`,
        subject,
      };
    case "name":
      return { text: `${name} means “${chapter.translatedName}.”`, subject };
    case "revelation": {
      const place = chapter.revelationPlace.toLowerCase();
      return place === "makkah" || place === "madinah"
        ? {
            text: `${name} is classified as ${place === "makkah" ? "Makkan, from before the Hijrah" : "Madinan, from after the Hijrah"}.`,
            subject,
          }
        : {
            clarify: `I couldn’t verify the revelation classification for ${name}.`,
          };
    }
    case "overview": {
      const known = SHORT_OVERVIEWS[chapter.id];
      if (known) return { text: known, subject };
      const overview = await getQuranCompanionSurahInfo(chapter.id).catch(
        () => null,
      );
      const bundled = (surahThemes as Record<string, string>)[String(chapter.id)];
      const theme = bundled && summarizeBundledSurahTheme(bundled);
      return overview
        ? { text: overview.text, source: overview.source, subject }
        : theme
          ? { text: theme, source: "QUL Surah information", subject }
        : {
            text: `${name} is chapter ${chapter.id}, with ${chapter.versesCount} ayat. Its name means “${chapter.translatedName}.” A chapter overview is unavailable right now.`,
            subject,
          };
    }
  }
}
