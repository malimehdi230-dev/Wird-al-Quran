import { gunzipSync } from "node:zlib";
import { wordsOnly } from "./companion-knowledge";

type BundledVerse = [arabic: string, english: string, transliteration: string, ...footnotes: string[]];
type Corpus = Record<string, BundledVerse>;
type Hit = { verseKey: string; score: number };

let corpus: Promise<Corpus> | undefined;
let searchIndex: Promise<Map<string, string[]>> | undefined;

function texts() {
  corpus ??= import("./data/qul-companion-texts").then(({ default: payload }) =>
    JSON.parse(gunzipSync(Buffer.from(payload, "base64")).toString("utf8")) as Corpus,
  );
  return corpus;
}

export async function bundledVerse(verseKey: string) {
  return (await texts())[verseKey];
}

function normalizeTerm(text: string) {
  return wordsOnly(text)
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064a")
    .replace(/\u0640/g, "");
}

function phonetic(text: string) {
  return normalizeTerm(text.replace(/(?<=[a-z])['\u2019](?=[a-z])/gi, ""))
    .replace(/([aeiou])\1+/g, "$1");
}

function index() {
  searchIndex ??= texts().then((verses) => {
    const inverted = new Map<string, string[]>();
    for (const [key, [arabic, english, transliteration]] of Object.entries(verses)) {
      const tokens = new Set((normalizeTerm(arabic + " " + english + " " + transliteration) + " " + phonetic(transliteration)).split(" "));
      for (const token of tokens) {
        if (token.length < 3) continue;
        const postings = inverted.get(token);
        if (postings) postings.push(key);
        else inverted.set(token, [key]);
      }
    }
    return inverted;
  });
  return searchIndex;
}

function wordForms(term: string) {
  if (!/^[a-z]{4,}$/.test(term)) return [term];
  const stem = term.endsWith("ies")
    ? term.slice(0, -3) + "y"
    : term.endsWith("s") ? term.slice(0, -1) : term;
  return [...new Set([term, stem, stem + "s", stem + "es"])];
}

export async function searchBundledVerses(
  terms: readonly string[],
  allows?: (verseKey: string) => boolean,
  minimum = 1,
): Promise<Hit[]> {
  if (!terms.length) return [];
  const inverted = await index();
  const found = new Map<string, { hits: number; weight: number }>();
  for (const term of new Set(terms.map(normalizeTerm))) {
    const forms = new Set([...wordForms(term), phonetic(term)]);
    const occurrences = new Set([...forms].flatMap((form) => inverted.get(form) ?? []));
    if (!occurrences.size) continue;
    const importance = Math.log(1 + 6236 / occurrences.size);
    for (const verseKey of occurrences) {
      if (allows && !allows(verseKey)) continue;
      const result = found.get(verseKey) ?? { hits: 0, weight: 0 };
      result.hits += 1;
      result.weight += importance;
      found.set(verseKey, result);
    }
  }
  return [...found.entries()]
    .filter(([, { hits }]) => hits >= minimum)
    .map(([verseKey, { hits, weight }]) => ({ verseKey, score: weight + hits }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}
