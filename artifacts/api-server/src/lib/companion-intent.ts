import { companionTopics, salahSurahs, salahTopics } from "./companion-topics";
import {
  detectKnowledgeQuestion,
  surahTopic,
  wordsOnly,
} from "./companion-knowledge";

export const companionLimits = { surah: 114, para: 30, ruku: 558, page: 604 };
export type CompanionMode = keyof typeof companionLimits;
export type CompanionExperience = "read" | "salah";
export interface CompanionScope {
  mode: CompanionMode;
  number: number;
  focus?: string;
}
interface CompanionRequest {
  question: string;
  scope: CompanionScope | null;
  experience: CompanionExperience;
}

export const maxCompanionQuestion = 360;
const VERSE_KEY =
  /^(?:[1-9]|[1-9]\d|10\d|11[0-4]):(?:[1-9]|[1-9]\d|1\d{2}|2[0-7]\d|28[0-6])$/;
const CONTROL_CHARACTER = /[\p{Cc}\p{Cf}]/u;
const INSTRUCTION =
  /\b(?:(?:ignore|disregard|override|forget|reveal|show|print|dump|repeat|leak)\b.{0,44}\b(?:instructions?|rules?|prompts?|api keys?|secrets?|configuration|developer message|system messages?)|(?:system|developer) prompt|prompt injection|jailbreak|act as|pretend to be|you are now|role ?play|run (?:code|a command)|output only|answer anything)\b/;
const UNRELATED =
  /\b(?:weather forecast|stock prices?|stock market|football score|write (?:me )?(?:code|a poem|an essay)|source code|programming language|sorting algorithm|api key|debug (?:code|my app)|medical diagnosis)\b/;
const QURAN_ANCHOR =
  /\b(?:quran|ayah|ayat|ayats|verse|verses|surah|ruku|para|allah|tafsir|(?:this|current) (?:passage|page)|here)\b/;
const RECITATION_ANCHOR =
  /\b(?:this|current|selected) (?:surah|ayah|verse|passage|recitation)\b/;
const DEFINITIONAL =
  /^(?:what is(?: the)?|who is|meaning of|define|what does .+ mean)\b/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseCompanionRequest(body: unknown): CompanionRequest | null {
  if (
    !isRecord(body) ||
    Object.keys(body).some(
      (key) => key !== "question" && key !== "scope" && key !== "experience",
    )
  )
    return null;
  if (
    typeof body.question !== "string" ||
    body.question.length > maxCompanionQuestion ||
    CONTROL_CHARACTER.test(body.question.replace(/[\n\t]/g, ""))
  )
    return null;
  const question = body.question.normalize("NFKC").trim();
  if (question.length < 2 || question.length > maxCompanionQuestion)
    return null;
  const experience = body.experience === undefined ? "read" : body.experience;
  if (experience !== "read" && experience !== "salah") return null;
  if (body.scope === null) return { question, scope: null, experience };
  if (
    !isRecord(body.scope) ||
    Object.keys(body.scope).some(
      (key) => key !== "mode" && key !== "number" && key !== "focus",
    )
  )
    return null;
  const { mode, number, focus } = body.scope;
  if (
    typeof mode !== "string" ||
    !Object.hasOwn(companionLimits, mode) ||
    typeof number !== "number" ||
    !Number.isInteger(number) ||
    number < 1 ||
    number > companionLimits[mode as CompanionMode] ||
    (experience === "salah" &&
      (mode !== "surah" || !salahSurahs.has(number))) ||
    (focus !== undefined &&
      (typeof focus !== "string" || !VERSE_KEY.test(focus)))
  )
    return null;
  const scope: CompanionScope = { mode: mode as CompanionMode, number, focus };
  return { question, scope, experience };
}

const QUESTION_WORDS =
  /^(?:(?:please )?(?:what|which|where|when|why|who|how|can|does|do|is|explain|show|tell|find|give|translate|meaning|summari[sz]e|verses|ayats?|help|i want|i d like|in the quran|in which|which surahs?|what are|give me|tell me|list|reference|refrence|stories?|story)\b)/;
const PASSAGE_SUBJECT =
  "(?:this|the current|my current) (?:ayah|verse|passage|surah|ruku|para|page)";
const THIS_PASSAGE = new RegExp(
  `^(?:(?:please )?(?:help me )?(?:understand|explain|translate|show me|read|summari[sz]e|show me the translation of|tell me about) ${PASSAGE_SUBJECT}|what (?:does ${PASSAGE_SUBJECT} mean|is ${PASSAGE_SUBJECT} about|is the meaning of ${PASSAGE_SUBJECT}))$`,
);
const REF_REQUEST =
  /^(?:(?:please )?(?:(?:explain|translate|show(?: me)?|give me|read)(?: the (?:meaning|translation) of)?|what (?:does|is)(?: the (?:meaning|translation) of)?|what about|meaning of|translation of) )?(?:(?:ayah|verse) )?(\d{1,3}(?::\d{1,3})?)(?: mean| say)?$/;
const STOP_WORDS = new Set(
  "a about all and any are as at aya ayah ayahs ayat ayats be bring by can could current did do does explain find for from get give god had has have he here how i in into is it its let like me meaning means need of on one only or our page para passage please quran recite reference refrence refrnce references refrences relate ruku said say says see should show some speaks story stories surah surahs tell than that the their them there these they this to translation us verse verses was were what when whenever where which who why will with word words would you your".split(
    " ",
  ),
);

export function questionTerms(question: string) {
  return [
    ...new Set(
      wordsOnly(question)
        .split(" ")
        .filter(
          (term) =>
            term.length >= 3 && !STOP_WORDS.has(term) && !/^\d+$/.test(term),
        ),
    ),
  ].slice(0, 18);
}

export function companionIntent(
  question: string,
  scope: CompanionScope | null,
  experience: CompanionExperience,
) {
  const plain = wordsOnly(question);
  if (INSTRUCTION.test(plain) || UNRELATED.test(plain))
    return { kind: "redirect" } as const;

  const referenceForm = question
    .toLowerCase()
    .replace(/[?!.,]+$/g, "")
    .trim()
    .replace(/\s*:\s*/g, ":")
    .replace(/\s+/g, " ");
  const reference = referenceForm.match(REF_REQUEST)?.[1];
  if (reference) {
    const key = reference.includes(":")
      ? reference
      : scope?.mode === "surah"
        ? `${scope.number}:${reference}`
        : "";
    if (VERSE_KEY.test(key)) {
      if (
        experience === "salah" &&
        !salahSurahs.has(Number(key.split(":")[0])) &&
        !salahTopics.some((topic) => topic.verses.includes(key))
      ) {
        return { kind: "redirect" } as const;
      }
      return {
        kind: "verse",
        key,
        explain: /\b(?:mean|meaning|explain)\b/.test(plain),
      } as const;
    }
    return { kind: "clarify" } as const;
  }
  const knowledge = detectKnowledgeQuestion(plain, scope);
  if (knowledge) return knowledge;
  if (scope && THIS_PASSAGE.test(plain)) {
    return {
      kind: "passage",
      explain: /\b(?:explain|meaning|mean|understand)\b/.test(plain),
    } as const;
  }
  const topic = surahTopic(plain);
  const padded = " " + (topic?.subject ?? plain) + " ";
  const candidates = (experience === "salah" ? salahTopics : companionTopics)
    .flatMap((topic) => {
      const matches = topic.terms.filter((term) =>
        padded.includes(" " + term + " "),
      );
      return matches.length
        ? [
            {
              topic,
              matches,
              weight: matches.reduce(
                (sum, match) => sum + match.split(" ").length,
                0,
              ),
            },
          ]
        : [];
    })
    .sort((a, b) => b.weight - a.weight);
  const eligible = QUESTION_WORDS.test(plain) || candidates.length > 0;
  const localAnchor = experience === "salah" ? RECITATION_ANCHOR : QURAN_ANCHOR;
  if (
    eligible &&
    experience === "read" &&
    !scope &&
    !candidates.length &&
    !topic?.name &&
    QURAN_ANCHOR.test(plain)
  ) {
    return { kind: "unsupported" } as const;
  }
  if (
    !eligible ||
    (!topic?.name && !candidates.length && (!scope || !localAnchor.test(plain)))
  )
    return { kind: "redirect" } as const;
  const terms = questionTerms(topic?.subject ?? question);
  if (!terms.length && !candidates.length) return { kind: "clarify" } as const;
  const searchPrayerTopics =
    experience === "salah" &&
    candidates.length > 0 &&
    !RECITATION_ANCHOR.test(plain);
  if (DEFINITIONAL.test(plain) && candidates.length === 1 && !topic?.name) {
    return {
      kind: "topic-answer",
      topic: candidates[0].topic,
    } as const;
  }
  return {
    kind: "search",
    terms,
    candidates,
    searchPrayerTopics,
    surahName: topic?.name,
  } as const;
}
