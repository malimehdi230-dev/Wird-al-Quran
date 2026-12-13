import { gunzipSync } from "node:zlib";
import { wordsOnly } from "./companion-knowledge";
import type { QuranCompanionTafsir } from "./quranFoundation";

interface TafsirIndex {
  covers: Record<string, string>;
  sections: Record<string, string[]>;
}

export type TafsirLanguage = "en" | "ar";
const editions: Record<TafsirLanguage, () => Promise<string>> = {
  en: () => import("./data/qul-tafsir-en").then((module) => module.default),
  ar: () => import("./data/qul-tafsir-ar").then((module) => module.default),
};
const loaded = new Map<TafsirLanguage, Promise<TafsirIndex>>();

function tafsirIndex(language: TafsirLanguage) {
  let pending = loaded.get(language);
  if (!pending) {
    pending = editions[language]().then((payload) =>
      JSON.parse(gunzipSync(Buffer.from(payload, "base64")).toString("utf8")) as TafsirIndex,
    );
    loaded.set(language, pending);
  }
  return pending;
}

export function tafsirLanguage(question: string): TafsirLanguage {
  if (/\b(?:in arabic|arabic tafsir)\b|\u0628\u0627\u0644\u0639\u0631\u0628\u064a\u0629/iu.test(question)) return "ar";
  if (/\b(?:in english|english tafsir)\b/iu.test(question)) return "en";
  const arabic = question.match(/\p{Script=Arabic}/gu)?.length ?? 0;
  const latin = question.match(/\p{Script=Latin}/gu)?.length ?? 0;
  return arabic > latin ? "ar" : "en";
}

function overlap(paragraph: string, terms: readonly string[]) {
  const normalized = " " + wordsOnly(paragraph) + " ";
  return terms.reduce((sum, term) => sum + Number(normalized.includes(" " + term + " ")), 0);
}

function excerpt(paragraphs: string[], terms: readonly string[]) {
  let mostRelevant = 0;
  let best = 0;
  if (terms.length) {
    paragraphs.forEach((paragraph, index) => {
      const score = overlap(paragraph, terms);
      if (score > best) {
        mostRelevant = index;
        best = score;
      }
    });
  }
  const limit = 2000;
  const text = paragraphs.slice(mostRelevant).join("\n\n");
  if (text.length <= limit) return text;
  const boundary = text.lastIndexOf(" ", limit);
  return text.slice(0, boundary > limit / 2 ? boundary : limit) + "\u2026";
}

export async function getBundledTafsir(
  verseKey: string,
  language: TafsirLanguage,
  terms: readonly string[] = [],
): Promise<QuranCompanionTafsir | undefined> {
  const { covers, sections } = await tafsirIndex(language);
  const anchor = covers[verseKey];
  if (!anchor) return undefined;
  return {
    verseKey,
    groupKey: anchor,
    source: "Tafsir Ibn Kathir \u00b7 QUL",
    text: excerpt(sections[anchor], terms),
    lang: language,
    sourceUrl: "https://qul.tarteel.ai/resources/tafsir/tafsir-ibn-kathir-" +
      (language === "ar" ? "arabic" : "english"),
  };
}

export async function searchBundledTafsir(
  terms: readonly string[],
  language: TafsirLanguage,
  scopeKeys?: readonly string[],
) {
  if (terms.length < 2) return [];
  const { covers, sections } = await tafsirIndex(language);
  const representatives = new Map<string, string>();
  for (const key of scopeKeys ?? Object.keys(sections)) {
    const anchor = covers[key];
    if (anchor && !representatives.has(anchor)) representatives.set(anchor, key);
  }
  const minimum = Math.max(2, Math.ceil(terms.length * 0.67));
  return [...representatives]
    .map(([anchor, key]) => ({
      key,
      score: sections[anchor].reduce(
        (best, paragraph) => Math.max(best, overlap(paragraph, terms)), 0,
      ),
    }))
    .filter(({ score }) => score >= minimum)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ key }) => key);
}
