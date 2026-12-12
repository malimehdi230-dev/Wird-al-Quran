import { chooseCompanionTopic } from "./companion-gemini";
import {
  companionIntent,
  wordsOnly,
  type CompanionExperience,
  type CompanionScope,
} from "./companion-intent";
import {
  getQuranChapters,
  getQuranCompanionPassagePage,
  getQuranCompanionVerse,
  QuranApiError,
  type NormalizedVerse,
  type QuranCompanionTafsir,
} from "./quranFoundation";

function cite(verse: NormalizedVerse) {
  return {
    verseKey: verse.verseKey,
    chapterId: verse.chapterId,
    textUthmani: verse.textUthmani,
    translation: verse.translation,
    translationName: verse.translationName,
  };
}

interface Reply {
  kind: "answer" | "redirect" | "clarify";
  text: string;
  citations: ReturnType<typeof cite>[];
  tafsir?: QuranCompanionTafsir;
}

const REDIRECT: Reply = {
  kind: "redirect",
  text: "I’m here to help you explore the Quran. Try asking about an ayah, a Surah, or a theme like patience or gratitude.",
  citations: [],
};
const SALAH_REDIRECT: Reply = {
  kind: "redirect",
  text: "I can help with the Surah you recite in Salah and Quranic guidance on prayer. Try asking about Al-Fatihah, wudu, or qiblah. For other Quran topics, open the companion in Read.",
  citations: [],
};

function clarify(text: string): Reply {
  return { kind: "clarify", text, citations: [] };
}

const passageCache = new Map<
  string,
  { expires: number; verses: Promise<NormalizedVerse[]> }
>();
const CACHE_DURATION = 5 * 60_000;
let chaptersCache:
  { expires: number; result: ReturnType<typeof getQuranChapters> } | undefined;

function getChapters() {
  if (chaptersCache && chaptersCache.expires > Date.now())
    return chaptersCache.result;
  const result = getQuranChapters().catch((error) => {
    if (chaptersCache?.result === result) chaptersCache = undefined;
    throw error;
  });
  chaptersCache = { expires: Date.now() + CACHE_DURATION, result };
  return result;
}

function getPassage(scope: CompanionScope) {
  const key = scope.mode + ":" + scope.number;
  const entry = passageCache.get(key);
  if (entry && entry.expires > Date.now()) return entry.verses;
  passageCache.delete(key);
  if (passageCache.size >= 24)
    passageCache.delete(passageCache.keys().next().value!);
  const verses = (async () => {
    const first = await getQuranCompanionPassagePage(
      scope.mode,
      scope.number,
      1,
    );
    const rest = Array.from(
      { length: Math.min(12, Math.max(0, first.pagination.totalPages - 1)) },
      (_, i) => i + 2,
    );
    const result = [...first.verses];
    for (let i = 0; i < rest.length; i += 4) {
      const pages = await Promise.all(
        rest
          .slice(i, i + 4)
          .map((page) =>
            getQuranCompanionPassagePage(scope.mode, scope.number, page),
          ),
      );
      result.push(...pages.flatMap((page) => page.verses));
    }
    return result;
  })().catch((error) => {
    if (passageCache.get(key)?.verses === verses) passageCache.delete(key);
    throw error;
  });
  passageCache.set(key, { expires: Date.now() + CACHE_DURATION, verses });
  return verses;
}

function withinScope(verse: NormalizedVerse, scope: CompanionScope | null) {
  if (!scope) return true;
  return (
    {
      surah: verse.chapterId,
      para: verse.juzNumber,
      ruku: verse.rukuNumber,
      page: verse.pageNumber,
    }[scope.mode] === scope.number &&
    (!scope.focus || scope.focus === verse.verseKey)
  );
}

async function getVerse(key: string, includeTafsir = false) {
  try {
    const verse = await getQuranCompanionVerse(key, includeTafsir);
    return verse?.verseKey === key ? verse : null;
  } catch (error) {
    if (error instanceof QuranApiError && error.status === 404) return null;
    throw error;
  }
}

function verseReply(
  verse: NormalizedVerse & { tafsir?: QuranCompanionTafsir },
): Reply {
  const { tafsir } = verse;
  return {
    kind: "answer",
    text: tafsir
      ? "Here is the ayah and an excerpt from its tafsir."
      : "Here is the ayah with its English translation.",
    citations: [cite(verse)],
    ...(tafsir && { tafsir }),
  };
}

async function metadata(
  plain: string,
  scope: CompanionScope | null,
  experience: CompanionExperience,
): Promise<Reply> {
  if (!/\b(?:quran|surah|surahs|ayats?|verses|chapters)\b/.test(plain))
    return REDIRECT;
  if (/^when was\b/.test(plain)) {
    return clarify(
      "Try asking where a Surah was revealed or what its name means.",
    );
  }
  const { chapters } = await getChapters();
  if (
    /^how many (?:surahs|chapters) are (?:there )?in (?:the )?quran$/.test(
      plain,
    )
  ) {
    if (chapters.length !== 114)
      return clarify("The full Surah index is unavailable right now.");
    return {
      kind: "answer",
      text: "The Quran has " + chapters.length + " Surahs.",
      citations: [],
    };
  }
  const chapterId = plain.match(/\bsurah (\d{1,3})\b/)?.[1];
  const requested =
    chapters.find((chapter) => String(chapter.id) === chapterId) ??
    chapters.find((chapter) =>
      [chapter.nameSimple, chapter.nameComplex].some((name) =>
        (" " + plain + " ").includes(" surah " + wordsOnly(name) + " "),
      ),
    );
  const chapter =
    requested ??
    (scope?.mode === "surah" && /\b(?:this|current) surah\b/.test(plain)
      ? chapters.find(({ id }) => id === scope.number)
      : undefined);
  if (!chapter)
    return clarify(
      "Please include the Surah’s name or number, such as Surah 1.",
    );
  if (experience === "salah" && chapter.id !== scope?.number)
    return SALAH_REDIRECT;
  const opener = await getVerse(chapter.id + ":1");
  return {
    kind: "answer",
    text: `Surah ${chapter.nameSimple} (${chapter.id}) has ${chapter.versesCount} ayat. Its name means “${chapter.translatedName}.” The Quran Foundation classifies it as ${chapter.revelationPlace === "makkah" ? "Meccan" : chapter.revelationPlace === "madinah" ? "Medinan" : chapter.revelationPlace}.`,
    citations: opener ? [cite(opener)] : [],
  };
}

const NO_MATCH =
  "I couldn’t find a clear match in this passage. Try a specific ayah reference or switch to Across the Quran for a broader topic.";

const SHORT_SURAH_OVERVIEWS: Record<number, { text: string; ayat: number[] }> =
  {
    1: {
      text: "Al-Fatihah begins with praise of Allah. It turns to worship and asking Him for help, then asks for guidance to the straight path.",
      ayat: [2, 5, 6],
    },
    108: {
      text: "Al-Kawthar opens with a gift of abundance, then calls for prayer and sacrifice to Allah.",
      ayat: [1, 2],
    },
    112: {
      text: "Al-Ikhlas affirms that Allah is One, self-sufficient, and without any equal.",
      ayat: [1, 2, 3, 4],
    },
    113: {
      text: "Al-Falaq seeks refuge in the Lord of daybreak from harms including darkness and envy.",
      ayat: [1, 2, 3, 5],
    },
    114: {
      text: "An-Nas seeks refuge in Allah, the Lord and God of humanity, from the whispers that enter people’s hearts.",
      ayat: [1, 3, 4, 5],
    },
  };

export async function answerCompanion(
  question: string,
  scope: CompanionScope | null,
  experience: CompanionExperience,
): Promise<Reply> {
  const isSalah = experience === "salah";
  const redirect = isSalah ? SALAH_REDIRECT : REDIRECT;
  const intent = companionIntent(question, scope, experience);
  if (intent.kind === "redirect") return redirect;
  if (intent.kind === "clarify")
    return clarify(
      isSalah
        ? "Try an ayah from your recitation, like 1:6, or a question about prayer."
        : "Please name an ayah, like 1:6, or ask about a Quranic topic.",
    );
  if (intent.kind === "metadata")
    return metadata(intent.plain, scope, experience);
  if (intent.kind === "verse") {
    const verse = await getVerse(intent.key, intent.explain);
    if (!verse)
      return clarify(
        "I couldn’t find that ayah. Use a Surah and ayah number, like 1:6.",
      );
    if (!withinScope(verse, scope)) {
      return clarify(
        isSalah
          ? "That ayah is outside your current recitation. Switch to Prayer in the Quran to look it up."
          : "That ayah is outside this passage. Switch to Across the Quran to look it up.",
      );
    }
    return verseReply(verse);
  }
  if (intent.kind === "passage" && scope) {
    if (scope.focus) {
      const verse = await getVerse(scope.focus, intent.explain);
      if (verse && withinScope(verse, scope)) return verseReply(verse);
      return clarify(
        "I couldn’t find that ayah in this passage. Try an ayah reference like 1:6.",
      );
    }
    const { verses } = await getQuranCompanionPassagePage(
      scope.mode,
      scope.number,
      1,
    );
    if (!verses.length)
      return clarify("I couldn’t find any ayat for this passage.");
    const overview =
      scope.mode === "surah" ? SHORT_SURAH_OVERVIEWS[scope.number] : undefined;
    if (overview) {
      const sources = verses.filter((verse) =>
        overview.ayat.includes(verse.verseNumber),
      );
      if (sources.length === overview.ayat.length) {
        return {
          kind: "answer",
          text: overview.text,
          citations: sources.map(cite),
        };
      }
    }
    return {
      kind: "answer",
      text: "Here are the opening ayat with their English translations. Ask about a specific ayah to explore it further.",
      citations: verses.slice(0, 3).map(cite),
    };
  }
  if (intent.kind !== "search") return redirect;
  if (!scope || intent.searchPrayerTopics) {
    const topic = await chooseCompanionTopic(intent.candidates);
    if (!topic) return redirect;
    const verses = await Promise.all(topic.verses.map((key) => getVerse(key)));
    const citations = verses.filter((verse) => verse !== null).map(cite);
    if (citations.length !== topic.verses.length)
      return clarify(
        "I couldn’t retrieve all the ayat for that topic. Try a specific ayah reference.",
      );
    return { kind: "answer", text: topic.summary, citations };
  }

  const focusedVerse = scope.focus ? await getVerse(scope.focus) : null;
  const verses = scope.focus
    ? focusedVerse && withinScope(focusedVerse, scope)
      ? [focusedVerse]
      : []
    : await getPassage(scope);
  const known = new Set(intent.candidates.flatMap(({ topic }) => topic.verses));
  const localTopic = intent.candidates.find(({ topic }) =>
    topic.verses.every((key) => verses.some((verse) => verse.verseKey === key)),
  )?.topic;
  if (localTopic) {
    return {
      kind: "answer",
      text: localTopic.summary,
      citations: localTopic.verses.map((key) =>
        cite(verses.find((verse) => verse.verseKey === key)!),
      ),
    };
  }
  const ranked = verses
    .map((verse) => {
      const tokens = new Set(wordsOnly(verse.translation).split(" "));
      const overlap = intent.terms.filter((term) => {
        if (tokens.has(term)) return true;
        const variant = term.endsWith("s") ? term.slice(0, -1) : term + "s";
        return term.length >= 4 && tokens.has(variant);
      }).length;
      return { verse, score: (known.has(verse.verseKey) ? 10 : 0) + overlap };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);

  if (!ranked.length) {
    return clarify(
      isSalah
        ? "I couldn’t find a clear match in this recitation. Try a specific ayah or switch to Prayer in the Quran."
        : NO_MATCH,
    );
  }
  return {
    kind: "answer",
    text: "These ayat may help you explore that question in this passage. Open a reference to read it in context.",
    citations: ranked.slice(0, 3).map(({ verse }) => cite(verse)),
  };
}
