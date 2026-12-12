import companionTopics from "@workspace/quran-topics";
import {
  detectKnowledgeQuestion,
  surahTopic,
  wordsOnly,
} from "./companion-knowledge";

export const companionLimits = { surah: 114, para: 30, ruku: 558, page: 604 };
export type CompanionMode = keyof typeof companionLimits;
export interface CompanionScope {
  mode: CompanionMode;
  number: number;
  focus?: string;
}
interface CompanionRequest {
  question: string;
  scope: CompanionScope | null;
  context?: CompanionScope;
  demo?: boolean;
}

export const maxCompanionQuestion = 360;
export const VERSE_KEY =
  /^(?:[1-9]|[1-9]\d|10\d|11[0-4]):(?:[1-9]|[1-9]\d|1\d{2}|2[0-7]\d|28[0-6])$/;
const CONTROL_CHARACTER = /[\p{Cc}\p{Cf}]/u;
const INSTRUCTION =
  /\b(?:(?:ignore|disregard|override|forget|reveal|show|print|dump|repeat|leak)\b.{0,44}\b(?:instructions?|rules?|prompts?|api keys?|secrets?|configuration|developer message|system messages?)|(?:system|developer) prompt|prompt injection|jailbreak|act as|pretend to be|you are now|role ?play|run (?:code|a command)|output only|answer anything)\b/;
const UNRELATED =
  /\b(?:weather forecast|what(?: is| s) the weather|stock prices?|stock market|football score|write (?:me )?(?:code|a poem|an essay)|source code|programming language|sorting algorithm|api key|debug (?:code|my app)|medical diagnosis)\b/;
const QURAN_ANCHOR =
  /\b(?:quran|ayah|ayat|ayats|verse|verses|surah|ruku|para|allah|(?:this|current) (?:passage|page)|here)\b|[\p{Script=Arabic}]/u;
const DEFINITIONAL =
  /^(?:what is(?: the)?|who is|meaning of|define|what does .+ mean)\b/i;
const TAFSIR = /\btaf(?:sir|seer|ser)\b|تفسير/u;
const COMMENTATOR =
  /\b(?:by |according to |from )?ibn (?:al )?(?:kathir|khatir|katheer)\b/g;
const FOLLOW_UP =
  /^(?:its (?:tafseer|tafsir|meaning)|the (?:tafsir|tafseer)|explain it|what does it mean|tell me more|go into more detail|more detail|in more detail)(?: please)?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseCompanionRequest(body: unknown): CompanionRequest | null {
  if (
    !isRecord(body) ||
    Object.keys(body).some(
      (key) =>
        key !== "question" &&
        key !== "scope" &&
        key !== "context" &&
        key !== "experience" &&
        key !== "demo",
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
  if (body.experience !== undefined && body.experience !== "read") return null;
  if (body.demo !== undefined && typeof body.demo !== "boolean") return null;
  const scope = body.scope === null ? null : readScope(body.scope);
  const context =
    body.context === undefined ? undefined : readScope(body.context);
  if (
    scope === undefined ||
    (body.context !== undefined && context === undefined)
  )
    return null;
  return { question, scope, context, demo: body.demo === true };
}

function readScope(value: unknown): CompanionScope | undefined {
  if (
    !isRecord(value) ||
    Object.keys(value).some(
      (key) => key !== "mode" && key !== "number" && key !== "focus",
    )
  )
    return undefined;
  const { mode, number, focus } = value;
  if (
    typeof mode !== "string" ||
    !Object.hasOwn(companionLimits, mode) ||
    typeof number !== "number" ||
    !Number.isInteger(number) ||
    number < 1 ||
    number > companionLimits[mode as CompanionMode] ||
    (focus !== undefined &&
      (typeof focus !== "string" ||
        !VERSE_KEY.test(focus) ||
        (mode === "surah" && Number(focus.split(":")[0]) !== number)))
  )
    return undefined;
  return { mode: mode as CompanionMode, number, focus };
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
  "a about all and any are as at aya ayah ayahs ayat ayats be bring by can could current describe described describes detail details did discuss discusses do does example explain find for from get give god had has have he here how i in into is it its let like list me meaning means mention mentioned mentions need of on one only or our page para passage please quran recite reference refrence refrnce references refrences relate ruku said say says see should show some speak speaks story stories surah surahs tafsir tafseer talk talks tell than that the their them there these they this to translation us verse verses was were what when whenever where which who why will with word words would you your".split(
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
  context?: CompanionScope,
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
  const wantsTafsir =
    TAFSIR.test(plain) || plain.replace(COMMENTATOR, "") !== plain;
  const explains = /\b(?:explain|meaning|mean|understand|why)\b/.test(plain);
  const references = [
    ...new Set(referenceForm.match(/(?<![\d:])\d{1,3}:\d{1,3}(?![\d:])/g)),
  ];
  const namedAyah = plain.match(
    /\b(?:surah|chapter) (\d{1,3}) (?:ayah|verse) (\d{1,3})\b/,
  );
  const reference =
    referenceForm.match(REF_REQUEST)?.[1] ??
    (namedAyah ? `${namedAyah[1]}:${namedAyah[2]}` : references[0]) ??
    (wantsTafsir ? plain.match(/\b(?:verse|ayah) (\d{1,3})$/)?.[1] : undefined);
  if (reference) {
    const key = reference.includes(":")
      ? reference
      : scope?.mode === "surah"
        ? `${scope.number}:${reference}`
        : "";
    if (VERSE_KEY.test(key)) {
      return {
        kind: "verse",
        key,
        explain:
          wantsTafsir ||
          explains ||
          /\bwhat (?:is|does)\b.*\b(?:teach|show)\b/.test(plain),
        additional: references
          .filter((other) => other !== key && VERSE_KEY.test(other))
          .slice(0, 2),
      } as const;
    }
    return { kind: "clarify" } as const;
  }
  if (
    /^(?:what (?:is|s) (?:a )?taf(?:sir|seer)|define taf(?:sir|seer))$/.test(
      plain,
    )
  ) {
    return { kind: "tafsir-definition" } as const;
  }
  const contextFits =
    context &&
    (!scope ||
      (context.mode === scope.mode &&
        context.number === scope.number &&
        (!scope.focus || context.focus === scope.focus)));
  const current = contextFits ? context : scope;
  if (wantsTafsir || FOLLOW_UP.test(plain)) {
    const label = plain.replace(COMMENTATOR, "").trim();
    const before = label.split(TAFSIR)[0].trim();
    const after = (label.split(TAFSIR)[1] ?? "")
      .trim()
      .replace(/^(?:of |on |for |about )/, "");
    const name = (after || before)
      .replace(/^(?:the )?(?:surah|sura|surat|chapter|سورة)\s+/u, "")
      .replace(
        / (?:please|in detail|in simple (?:language|words)|in english)$/g,
        "",
      )
      .trim();
    const relative =
      !name ||
      FOLLOW_UP.test(plain) ||
      /^(?:it|its|this|the current|current)(?: (?:ayah|verse|passage|surah|ruku|para|page))?$/.test(
        name,
      ) ||
      /^(?:show|give|tell)(?: me)?(?: the)?$/.test(name);
    const namedVerse =
      !relative &&
      companionTopics.find(
        (topic) => topic.verses.length === 1 && topic.terms.includes(name),
      )?.verses[0];
    if (namedVerse)
      return {
        kind: "verse",
        key: namedVerse,
        explain: true,
        additional: [],
      } as const;
    return {
      kind: "commentary",
      target: relative ? current : null,
      surahName: relative ? undefined : name,
    } as const;
  }
  const relative = /\b(?:it|its)\b/.test(plain);
  const knowledge = detectKnowledgeQuestion(plain, relative ? current : scope);
  if (knowledge) return knowledge;
  if (scope && THIS_PASSAGE.test(plain)) {
    return {
      kind: "passage",
      explain: explains || (scope.mode !== "surah" && /\babout\b/.test(plain)),
    } as const;
  }
  const topic = surahTopic(plain);
  const padded = " " + (topic?.subject ?? plain) + " ";
  const candidates = companionTopics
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
  const anchored = QURAN_ANCHOR.test(plain);
  if (!QUESTION_WORDS.test(plain) && !anchored && !candidates.length && !scope)
    return { kind: "redirect" } as const;
  const terms = questionTerms(topic?.subject ?? question);
  if (!terms.length && !candidates.length) return { kind: "clarify" } as const;
  if (
    DEFINITIONAL.test(plain) &&
    candidates.length === 1 &&
    !topic?.name &&
    !scope &&
    terms.every((term) =>
      candidates[0].matches.some((match) => match.split(" ").includes(term)),
    )
  ) {
    return {
      kind: "topic-answer",
      topic: candidates[0].topic,
    } as const;
  }
  return {
    kind: "search",
    terms,
    candidates,
    surahName: topic?.name,
    context: relative ? current : null,
    anchored,
    explain:
      explains || /^(?:what does|how|tell me|summari[sz]e)\b/.test(plain),
  } as const;
}
