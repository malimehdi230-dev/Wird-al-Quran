import { chooseCompanionTopic } from "./companion-gemini";
import {
  companionIntent,
  type CompanionExperience,
  type CompanionScope,
} from "./companion-intent";
import {
  answerKnowledge,
  getNamedCompanionSurah,
  wordsOnly,
} from "./companion-knowledge";
import { salahSurahs } from "./companion-topics";
import {
  getQuranCompanionPassagePage,
  getQuranCompanionVerse,
  QuranApiError,
  searchQuranVerses,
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
  source?: string;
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
    text: verse.translation || verse.textUthmani,
    source: verse.translation ? verse.translationName : "Quran Foundation",
    citations: [cite(verse)],
    ...(tafsir && { tafsir }),
  };
}

const NO_MATCH =
  "I couldn’t find a clear match in this passage. Try a specific ayah reference or switch to Across the Quran for a broader topic.";
const RELATED_TERMS: Record<string, readonly string[]> = {
  guidance: ["guide", "guided", "guides"],
  fasting: ["fast", "fasts"],
  patience: ["patient", "steadfast"],
  forgiveness: ["forgive", "forgiven"],
  gratitude: ["grateful", "thankful", "thanks"],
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
  if (intent.kind === "unsupported")
    return clarify(
      "I couldn’t find a clear answer to that Quran question. Try naming the Surah or asking about one part of the question.",
    );
  if (intent.kind === "clarify")
    return clarify(
      isSalah
        ? "Try an ayah from your recitation, like 1:6, or a question about prayer."
        : "Please name an ayah, like 1:6, or ask about a Quranic topic.",
    );
  if (intent.kind === "quran-fact" || intent.kind === "surah-fact") {
    const answer = await answerKnowledge(intent, isSalah);
    if ("salahRedirect" in answer) return SALAH_REDIRECT;
    if ("clarify" in answer) return clarify(answer.clarify);
    return { kind: "answer", ...answer, citations: [] };
  }
  if (intent.kind === "topic-answer") {
    return { kind: "answer", text: intent.topic.summary, citations: [] };
  }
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
    if (scope.mode === "surah" && intent.explain) {
      const answer = await answerKnowledge(
        { kind: "surah-fact", fact: "overview", chapterId: scope.number },
        isSalah,
      );
      if ("clarify" in answer) return clarify(answer.clarify);
      if ("salahRedirect" in answer) return SALAH_REDIRECT;
      return { kind: "answer", ...answer, citations: [] };
    }
    const { verses } = await getQuranCompanionPassagePage(
      scope.mode,
      scope.number,
      1,
    );
    if (!verses.length)
      return clarify("I couldn’t find any ayat for this passage.");
    const opening = verses[0];
    return {
      kind: "answer",
      text: opening.translation || opening.textUthmani,
      source: opening.translation
        ? opening.translationName
        : "Quran Foundation",
      citations: verses.slice(0, 3).map(cite),
    };
  }
  if (intent.kind !== "search") return redirect;
  let searchScope = scope;
  if (intent.surahName) {
    const chapter = await getNamedCompanionSurah(intent.surahName);
    if (!chapter)
      return clarify(
        "I couldn’t match that Surah. Try its name or number, like Al-Fatihah or Surah 1.",
      );
    if (isSalah && !salahSurahs.has(chapter.id)) return SALAH_REDIRECT;
    searchScope = { mode: "surah", number: chapter.id };
  }
  if (!searchScope || (intent.searchPrayerTopics && !intent.surahName)) {
    const topic = await chooseCompanionTopic(intent.candidates);
    if (topic) {
      const verses = await Promise.all(
        topic.verses.map((key) => getVerse(key).catch(() => null)),
      );
      const citations = verses.filter((verse) => verse !== null).map(cite);
      return { kind: "answer", text: topic.summary, citations };
    }
    if (!isSalah && intent.terms.length) {
      const keys = await searchQuranVerses(intent.terms.join(" ")).catch(
        () => [] as string[],
      );
      const verses = await Promise.all(
        keys.slice(0, 3).map((key) => getVerse(key).catch(() => null)),
      );
      const found = verses.filter(
        (verse) => verse !== null,
      ) as NormalizedVerse[];
      if (found.length) {
        const first = found[0];
        return {
          kind: "answer",
          text: first.translation,
          source: first.translationName,
          citations: found.map(cite),
        };
      }
    }
    return redirect;
  }

  const focusedVerse = searchScope.focus
    ? await getVerse(searchScope.focus)
    : null;
  const verses = searchScope.focus
    ? focusedVerse && withinScope(focusedVerse, searchScope)
      ? [focusedVerse]
      : []
    : await getPassage(searchScope);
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
        if (
          tokens.has(term) ||
          RELATED_TERMS[term]?.some((related) => tokens.has(related))
        )
          return true;
        const variant = term.endsWith("s") ? term.slice(0, -1) : term + "s";
        return term.length >= 4 && tokens.has(variant);
      }).length;
      return { verse, score: (known.has(verse.verseKey) ? 10 : 0) + overlap };
    })
    .filter(({ verse, score }) => score > 0 && verse.translation)
    .sort((a, b) => b.score - a.score);

  if (!ranked.length) {
    return clarify(
      isSalah
        ? "I couldn’t find a clear match in this recitation. Try a specific ayah or switch to Prayer in the Quran."
        : NO_MATCH,
    );
  }
  const best = ranked[0].verse;
  return {
    kind: "answer",
    text: best.translation,
    source: best.translationName,
    citations: ranked.slice(0, 2).map(({ verse }) => cite(verse)),
  };
}
