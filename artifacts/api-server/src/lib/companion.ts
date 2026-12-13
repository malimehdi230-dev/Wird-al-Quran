import { getBundledTafsir, searchBundledTafsir, tafsirLanguage, type TafsirLanguage } from "./qul-companion";
import { bundledVerse, searchBundledVerses } from "./qul-verse-search";
import { rankCompanionSources } from "./companion-gemini";
import { companionIntent, questionTerms, type CompanionScope } from "./companion-intent";
import {
  answerKnowledge,
  getCompanionChapter,
  getNamedCompanionSurah,
  wordsOnly,
} from "./companion-knowledge";
import {
  getQuranCompanionPassagePage,
  getQuranCompanionTafsir,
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
  commentary?: QuranCompanionTafsir[];
  subject?: CompanionScope;
}

const REDIRECT: Reply = {
  kind: "redirect",
  text: "I’m here to help you explore the Quran. Try asking about an ayah, a Surah, or a theme like patience or gratitude.",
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

function focusedSubject(verse: NormalizedVerse): CompanionScope {
  return { mode: "surah", number: verse.chapterId, focus: verse.verseKey };
}

function verseReply(
  verse: NormalizedVerse,
  tafsir?: QuranCompanionTafsir,
): Reply {
  return {
    kind: "answer",
    text: verse.translation || verse.textUthmani,
    source: verse.translation ? verse.translationName : "Quran Foundation",
    citations: [cite(verse)],
    subject: focusedSubject(verse),
    ...(tafsir && { tafsir }),
  };
}

const NO_MATCH =
  "I couldn’t find a clear match in this passage. Try a specific ayah reference or switch to Across the Quran for a broader topic.";
const NO_COMMENTARY =
  "I couldn’t verify a tafsir excerpt for that passage. Try a specific ayah, such as 2:255.";
const RELATED_TERMS: Record<string, readonly string[]> = {
  guidance: ["guide", "guided", "guides"],
  fasting: ["fast", "fasts"],
  patience: ["patient", "steadfast"],
  forgiveness: ["forgive", "forgiven"],
  gratitude: ["grateful", "thankful", "thanks"],
};

async function loadVerses(keys: string[]) {
  const verses = await Promise.all(
    keys.map((key) => getVerse(key).catch(() => null)),
  );
  return verses.filter((verse) => verse !== null);
}

async function commentaryFor(verse: NormalizedVerse, language: TafsirLanguage, terms: readonly string[] = []) {
  const relevant = terms.length ? terms : questionTerms(language === "ar" ? verse.textUthmani : verse.translation ?? "");
  const bundled = await getBundledTafsir(verse.verseKey, language, relevant);
  if (bundled || language === "ar") return bundled;
  const commentary = await getQuranCompanionTafsir(verse.verseKey).catch(() => undefined);
  return commentary ?? (await getVerse(verse.verseKey, true).catch(() => null))?.tafsir;
}

async function collectCommentary(verses: NormalizedVerse[], language: TafsirLanguage, terms: readonly string[] = []) {
  const entries = await Promise.all(verses.map((verse) => commentaryFor(verse, language, terms)));
  const seen = new Set<string>();
  return entries.filter((entry): entry is QuranCompanionTafsir => {
    if (!entry) return false;
    const key = entry.groupKey ?? entry.text;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function sampleIndices(count: number) {
  return [
    ...new Set([
      0,
      Math.floor((count - 1) / 3),
      Math.floor(((count - 1) * 2) / 3),
      count - 1,
    ]),
  ].filter((index) => index >= 0 && index < count);
}

async function passageCommentary(
  target: CompanionScope,
  readerScope: CompanionScope | null,
  language: TafsirLanguage,
): Promise<Reply> {
  const chapter =
    target.mode === "surah"
      ? await getCompanionChapter(target.number)
      : undefined;
  const label = chapter
    ? `Surah ${chapter.nameSimple}`
    : `${{ surah: "Surah", para: "Para", ruku: "Ruku", page: "Page" }[target.mode]} ${target.number}`;
  const keys = target.focus
    ? [target.focus]
    : chapter
      ? sampleIndices(chapter.versesCount).map(
          (index) => `${chapter.id}:${index + 1}`,
        )
      : await getPassage(target).then((verses) =>
          sampleIndices(verses.length).map((index) => verses[index].verseKey),
        );
  const verses = (await loadVerses(keys)).filter(
    (verse) => withinScope(verse, target) && withinScope(verse, readerScope),
  );
  const commentary = await collectCommentary(verses, language);
  if (!commentary.length) {
    return verses.length === 1
      ? {
          ...verseReply(verses[0]),
          text: `I couldn’t verify a tafsir excerpt for ayah ${verses[0].verseKey}. Its translation is in the ayah reference below.`,
        }
      : clarify(NO_COMMENTARY);
  }
  return {
    kind: "answer",
    text: target.focus
      ? `Ibn Kathir’s tafsir for ayah ${target.focus}.`
      : `Read Ibn Kathir’s tafsir for selected ayat from ${label}. Ask about a specific ayah for a closer reading.`,
    ...(target.focus ? { tafsir: commentary[0] } : { commentary }),
    citations: verses.map(cite),
    subject: target,
  };
}

function relevance(verse: NormalizedVerse, terms: string[]) {
  const tokens = new Set(
    wordsOnly(`${verse.translation} ${verse.textUthmani}`).split(" "),
  );
  return terms.reduce((score, term) => {
    if (
      tokens.has(term) ||
      RELATED_TERMS[term]?.some((related) => tokens.has(related))
    )
      return score + 2;
    const variants = term.endsWith("s")
      ? [term.slice(0, -1), term.slice(0, -2)]
      : [term + "s", term + "es", term + "ed", term + "ing"];
    return (
      score +
      Number(
        term.length >= 4 && variants.some((variant) => tokens.has(variant)),
      )
    );
  }, 0);
}

export async function answerCompanion(
  question: string,
  scope: CompanionScope | null,
  context?: CompanionScope,
): Promise<Reply> {
  const intent = companionIntent(question, scope, context);
  const language = tafsirLanguage(question);
  if (intent.kind === "redirect") return REDIRECT;
  if (intent.kind === "clarify") {
    return clarify(
      "Please name a Surah, share an ayah reference like 1:6, or ask about a Quranic topic.",
    );
  }
  if (intent.kind === "tafsir-definition") {
    return {
      kind: "answer",
      text: "Tafsir is commentary that explains the meaning and context of Quranic ayat. You can ask for Ibn Kathir’s tafsir on a Surah or an ayah, such as 2:255.",
      citations: [],
    };
  }
  if (intent.kind === "quran-fact" || intent.kind === "surah-fact") {
    const answer = await answerKnowledge(intent);
    if ("clarify" in answer) return clarify(answer.clarify);
    return { kind: "answer", ...answer, citations: [] };
  }
  if (intent.kind === "topic-answer") {
    return { kind: "answer", text: intent.topic.summary, citations: [] };
  }
  if (intent.kind === "resource-reference") {
    return clarify("Which ayah would you like to look up? Try a reference like 1:6.");
  }
  if (intent.kind === "verse-resource") {
    const verse = await getVerse(intent.key);
    if (!verse) return clarify("I couldn’t find that ayah. Check the Surah and ayah number.");
    if (!withinScope(verse, scope)) {
      return clarify("That ayah is outside this passage. Switch to Across the Quran to look it up.");
    }
    const entry = await bundledVerse(verse.verseKey);
    if (!entry) return clarify("I couldn’t find that resource for this ayah.");
    const [, english, transliteration, ...notes] = entry;
    const reply = verseReply(verse);
    if (intent.resource === "transliteration") return {
      ...reply, text: transliteration, source: "English transliteration · QUL",
    };
    if (intent.resource === "footnotes") return {
      ...reply, text: notes.length ? notes.slice(0, 3).join("\n\n") : "Saheeh International has no translator notes for this ayah.",
      source: "Saheeh International · Translator notes",
    };
    if (intent.resource === "comparison" && verse.translation) {
      if (wordsOnly(verse.translation) === wordsOnly(english)) return {
        ...reply, text: english, source: "Saheeh International · QUL",
      };
      return {
        ...reply,
        text: (verse.translationName || "Quran Foundation translation") + "\n" + verse.translation +
          "\n\nSaheeh International\n" + english,
        source: "English translations · " + verse.verseKey,
      };
    }
    return { ...reply, text: english, source: "Saheeh International · QUL" };
  }
  if (intent.kind === "verse") {
    const keys = [intent.key, ...intent.additional];
    const verses = (
      await Promise.all(keys.map((key) => getVerse(key)))
    ).filter((verse) => verse !== null);
    if (verses.length !== keys.length) {
      return clarify(
        "I couldn’t find one of those ayat. Use a Surah and ayah number, like 1:6.",
      );
    }
    if (verses.some((verse) => !withinScope(verse, scope))) {
      return clarify(
        "That ayah is outside this passage. Switch to Across the Quran to look it up.",
      );
    }
    if (verses.length === 1) {
      const verse = verses[0];
      if (!intent.explain) return verseReply(verse);
      const tafsir = await commentaryFor(verse, language);
      return {
        ...verseReply(verse, tafsir),
        text: tafsir
          ? `Ibn Kathir’s tafsir for ayah ${verse.verseKey}.`
          : `I couldn’t verify a tafsir excerpt for ayah ${verse.verseKey}. Its translation is in the ayah reference below.`,
        source: undefined,
      };
    }
    const commentary = intent.explain ? await collectCommentary(verses, language) : [];
    return {
      kind: "answer",
      text: commentary.length
        ? "Read these ayat alongside Ibn Kathir’s commentary."
        : "Open the ayah references to read their translations.",
      commentary,
      citations: verses.map(cite),
    };
  }
  if (intent.kind === "commentary") {
    const named =
      intent.surahName && (await getNamedCompanionSurah(intent.surahName));
    const target: CompanionScope | null = named
      ? { mode: "surah", number: named.id }
      : intent.target;
    if (!target) {
      return clarify(
        "Which Surah or ayah would you like tafsir for? Try “Tafsir of Surah Al-Baqarah” or “Tafsir of 2:255.”",
      );
    }
    if (
      scope &&
      (scope.mode !== target.mode ||
        scope.number !== target.number ||
        (scope.focus && scope.focus !== target.focus))
    ) {
      return clarify(
        "Switch to Across the Quran to read tafsir outside the current passage.",
      );
    }
    return passageCommentary(target, scope, language);
  }
  if (intent.kind === "passage" && scope) {
    if (intent.explain) return passageCommentary(scope, scope, language);
    if (scope.focus) {
      const verse = await getVerse(scope.focus);
      return verse && withinScope(verse, scope)
        ? verseReply(verse)
        : clarify(
            "I couldn’t find that ayah in this passage. Try a reference like 1:6.",
          );
    }
    const { verses } = await getQuranCompanionPassagePage(
      scope.mode,
      scope.number,
      1,
    );
    if (!verses.length)
      return clarify("I couldn’t find any ayat for this passage.");
    return {
      ...verseReply(verses[0]),
      subject: scope,
      citations: verses.slice(0, 3).map(cite),
    };
  }
  if (intent.kind !== "search") return REDIRECT;

  let searchScope = intent.context ?? scope;
  if (intent.topicalTafsir) {
    const named = await getNamedCompanionSurah(intent.topicalTafsir).catch(() => undefined);
    if (named) {
      if (scope && (scope.mode !== "surah" || scope.number !== named.id || scope.focus)) {
        return clarify("Switch to Across the Quran to look up a different Surah.");
      }
      return passageCommentary({ mode: "surah", number: named.id }, scope, language);
    }
  }
  if (intent.surahName) {
    const chapter = await getNamedCompanionSurah(intent.surahName);
    if (!chapter)
      return clarify(
        "I couldn’t match that Surah. Try its name or number, like Al-Fatihah or Surah 1.",
      );
    if (scope && (scope.mode !== "surah" || scope.number !== chapter.id)) {
      return clarify(
        "Switch to Across the Quran to look up a different Surah.",
      );
    }
    searchScope = scope ?? { mode: "surah", number: chapter.id };
  }

  const { terms, candidates, explain } = intent;
  const known = new Set(
    candidates.slice(0, 2).flatMap(({ topic }) => topic.verses),
  );
  let searchUnavailable = false;
  const allowsLocal = intent.anchored || searchScope || candidates.length > 0;
  const localMinimum = terms.length > 1 ? Math.max(2, Math.ceil(terms.length / 2)) : 1;
  const localQuery = allowsLocal && !searchScope?.focus && (!searchScope || searchScope.mode === "surah")
    ? searchBundledVerses(terms, searchScope ? (key) => key.startsWith(searchScope.number + ":") : undefined, localMinimum)
    : Promise.resolve([]);
  const providerQuery =
    searchScope?.focus || !terms.length
      ? []
      : (async () => {
          const keys = await searchQuranVerses(terms.slice(0, 8).join(" "));
          if (keys.length || terms.length < 3) return keys;
          return searchQuranVerses(terms.slice(-2).join(" "));
        })().catch(() => {
          searchUnavailable = true;
          return [];
        });
  const [searchKeys, localHits] = await Promise.all([providerQuery, localQuery]);
  const localScores = new Map(localHits.map(({ verseKey, score }) => [verseKey, score]));
  const keys = searchScope?.focus
    ? [searchScope.focus]
    : [...new Set([...known, ...searchKeys.slice(0, 6), ...localHits.slice(0, 5).map(({ verseKey }) => verseKey)])];
  const scopedKeys =
    searchScope?.mode === "surah"
      ? keys.filter((key) => key.startsWith(searchScope.number + ":"))
      : keys;
  const retrieved = (await loadVerses(scopedKeys.slice(0, 12))).filter(
    (verse) => withinScope(verse, searchScope),
  );
  const minimumOverlap = !intent.anchored && terms.length > 1 ? 3 : 1;
  const rank = (verses: NormalizedVerse[]) =>
    verses
      .map((verse) => ({
        verse,
        overlap: relevance(verse, terms),
        known: known.has(verse.verseKey),
        local: localScores.get(verse.verseKey) ?? 0,
      }))
      .filter(
        ({ overlap, known, local }) =>
          local > 0 ||
          overlap >= minimumOverlap ||
          (known && (intent.anchored || overlap > 0)),
      )
      .sort(
        (a, b) => b.overlap - a.overlap || Number(b.known) - Number(a.known) || b.local - a.local,
      )
      .slice(0, 4)
      .map(({ verse }) => verse);

  let ranked = rank(retrieved);
  if (!ranked.length && searchScope && !searchScope.focus) {
    const passage = await getPassage(searchScope);
    const allowed = new Set(passage.map(({ verseKey }) => verseKey));
    const matches = await searchBundledVerses(terms, (key) => allowed.has(key), localMinimum);
    for (const match of matches) localScores.set(match.verseKey, match.score);
    ranked = rank(passage);
  }
  let fromTafsir = false;
  if (!ranked.length && explain && (intent.anchored || searchScope) && !searchScope?.focus) {
    const allowed = searchScope ? (await getPassage(searchScope)).map(({ verseKey }) => verseKey) : undefined;
    const matches = await searchBundledTafsir(terms, language, allowed);
    ranked = (await loadVerses(matches)).filter((verse) => withinScope(verse, searchScope));
    fromTafsir = ranked.length > 0;
  }
  if (!ranked.length) {
    if (searchScope) return clarify(NO_MATCH);
    if (searchUnavailable && intent.anchored) {
      return clarify(
        "Quran search is temporarily unavailable. You can still ask about a Surah or an ayah reference.",
      );
    }
    return intent.anchored
      ? clarify(
          "I couldn’t find Quran sources that clearly answer that. Try a shorter topic or name the Surah or ayah you have in mind.",
        )
      : REDIRECT;
  }

  const reRanked =
    !fromTafsir && (explain || terms.length > 1)
      ? await rankCompanionSources(terms, await Promise.all(ranked.map(async (verse) => ({
          ...verse,
          alternate: (await bundledVerse(verse.verseKey))?.[1],
        }))))
      : null;
  const chosen = reRanked?.length
    ? reRanked.map((key) => ranked.find((verse) => verse.verseKey === key)!)
    : ranked.slice(0, 3);
  const commentary = explain ? await collectCommentary(chosen, language, terms) : [];
  const primary = chosen[0];
  const catalogAnswer = candidates.find(
    ({ topic, matches }) =>
      terms.every((term) =>
        matches.some((match) => match.split(" ").includes(term)),
      ) &&
      topic.verses.every((key) =>
        chosen.some((verse) => verse.verseKey === key),
      ),
  )?.topic.summary;
  if (language === "en" && chosen.length === 1 && !commentary.length && !catalogAnswer)
    return verseReply(primary);

  return {
    kind: "answer",
    text:
      catalogAnswer ??
      (language === "ar" ? primary.textUthmani : primary.translation || primary.textUthmani),
    source: catalogAnswer ? undefined : (language === "ar" || !primary.translation
      ? "Quran Foundation · " + primary.verseKey
      : primary.translationName + " · " + primary.verseKey),
    citations: chosen.map(cite),
    commentary,
    subject: searchScope ?? focusedSubject(primary),
  };
}
