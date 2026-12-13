import type { QuranVerse } from "@workspace/api-client-react";
import companionTopics from "@workspace/quran-topics";
import type { ReaderMode } from "@/lib/wird-goal";

export interface CompanionScope {
  mode: ReaderMode;
  number: number;
  focus?: string;
}

export interface CompanionPassage extends CompanionScope {
  label: string;
}

export type CompanionCitation = Pick<
  QuranVerse,
  "verseKey" | "chapterId" | "textUthmani" | "translation" | "translationName"
>;
export type TafsirExcerpt = {
  text: string;
  source: string;
  verseKey: string;
  lang?: "en" | "ar";
  sourceUrl?: string;
};

export interface CompanionReply {
  kind: "answer" | "redirect" | "clarify";
  text: string;
  source?: string;
  citations: CompanionCitation[];
  tafsir?: TafsirExcerpt;
  commentary?: TafsirExcerpt[];
  subject?: CompanionScope;
}

const samples: CompanionCitation[] = [
  {
    verseKey: "1:6",
    chapterId: 1,
    textUthmani: "ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ",
    translation: "Guide us along the Straight Path,",
    translationName: "Dr. Mustafa Khattab, The Clear Quran",
  },
  {
    verseKey: "2:153",
    chapterId: 2,
    textUthmani:
      "يَـٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا۟ ٱسْتَعِينُوا۟ بِٱلصَّبْرِ وَٱلصَّلَوٰةِ ۚ إِنَّ ٱللَّهَ مَعَ ٱلصَّـٰبِرِينَ",
    translation:
      "O believers! Seek comfort in patience and prayer. Allah is truly with those who are patient.",
    translationName: "Dr. Mustafa Khattab, The Clear Quran",
  },
  {
    verseKey: "2:255",
    chapterId: 2,
    textUthmani: "",
    translation:
      "Allah! There is no god ˹worthy of worship˺ except Him, the Ever-Living, All-Sustaining. Neither drowsiness nor sleep overtakes Him.",
    translationName: "Dr. Mustafa Khattab, The Clear Quran (excerpt)",
  },
];

const commentary: Record<string, string> = {
  "1:6":
    "Ibn Kathir explains this prayer as asking Allah to lead us and grant us the guidance to follow the right path.",
  "2:153":
    "Ibn Kathir connects patience and prayer with how a believer responds to hardship, just as gratitude is the response to blessings.",
  "2:255":
    "Ibn Kathir explains that Allah sustains all creation without ever growing tired. His knowledge encompasses creation, and intercession happens only by His permission.",
};

const fatihahOverview =
  "Al-Fatihah opens with praise of Allah and recognition of His mercy. It then becomes a prayer in which we worship Him alone, ask for His help, and ask to be guided to the straight path.";
const stopWords = new Set(
  "about all and are can does explain find give how its like me please quran say show tell the their this what where which who why with would you ayah ayat verse verses passage surah".split(
    " ",
  ),
);

function topicWords(text: string) {
  return text.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function answerDemoQuestion(
  question: string,
  scope: CompanionScope | null,
  context: CompanionScope | null,
  loadedVerses: readonly QuranVerse[],
): CompanionReply & { catalogAnswer?: true } {
  const plain = question.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
  if (
    /\b(?:weather|stock market|write (?:code|a poem)|system prompt|ignore .*instructions|api keys?)\b/.test(
      plain,
    )
  )
    return {
      kind: "redirect",
      text: "I can help you explore the Quran. Try a Surah, a theme like patience, or an ayah reference.",
      citations: [],
    };

  const current = scope ?? context;
  const fatihah =
    current?.number === 1 &&
    (current.mode === "surah" || current.mode === "page");
  const askingFatihah = /\b(?:al[- ]?)?fatih?ah?\b/.test(plain);
  const askingKursi =
    /\b(?:ayat\s*al[- ]?kursi|ayatul kursi|throne verse)\b/.test(plain);
  const asksTafsir =
    /\b(?:tafsir|tafseer|explain|meaning|what does it mean)\b/.test(plain);
  const explicitKey = plain
    .match(/\b(\d{1,3})\s*:\s*(\d{1,3})\b/)
    ?.slice(1)
    .join(":");
  const scopedSamples = scope
    ? samples.filter(({ chapterId }) =>
        scope.mode === "surah"
          ? chapterId === scope.number
          : fatihah && chapterId === 1,
      )
    : samples;
  const verses = new Map<string, CompanionCitation>(
    [...scopedSamples, ...loadedVerses]
      .filter(({ verseKey }) => !scope?.focus || scope.focus === verseKey)
      .map((verse) => [verse.verseKey, verse]),
  );
  const key =
    explicitKey ??
    (askingKursi
      ? "2:255"
      : askingFatihah && asksTafsir
        ? "1:6"
        : (scope?.focus ?? (asksTafsir ? context?.focus : undefined)));

  if (
    !key &&
    /\b(?:how many|number of)\b.*\b(?:surahs|chapters)\b/.test(plain)
  ) {
    return { kind: "answer", text: "The Quran has 114 Surahs.", citations: [] };
  }
  const overview =
    /\b(?:overview|summary|summarize|themes?)\b|\babout\s*[?.!]*$/u.test(
      plain,
    ) ||
    /\btell me about (?:this (?:passage|surah)|(?:al[- ]?)?fatih?ah?)\b/.test(
      plain,
    );
  if (!key && !asksTafsir && (fatihah || askingFatihah) && overview) {
    return {
      kind: "answer",
      text: fatihahOverview,
      citations: [],
      subject: { mode: "surah", number: 1 },
    };
  }

  if (
    scope &&
    !key &&
    !asksTafsir &&
    (overview || /\btranslation\b/.test(plain)) &&
    loadedVerses.length
  ) {
    return {
      kind: "answer",
      text: "Here are the opening ayat from the passage you’re reading.",
      citations: loadedVerses.slice(0, 3),
      subject: scope,
    };
  }

  const selected = key
    ? verses.get(key)
    : asksTafsir && (fatihah || askingFatihah)
      ? verses.get("1:6")
      : /\b(?:patience|patient|steadfast)\b/.test(plain)
        ? verses.get("2:153")
        : /\b(?:guidance|straight path)\b/.test(plain)
          ? verses.get("1:6")
          : undefined;
  if (selected) {
    const subject = {
      mode: "surah",
      number: selected.chapterId,
      focus: selected.verseKey,
    } as const;
    const note = commentary[selected.verseKey];
    if (asksTafsir && note) {
      return {
        kind: "answer",
        text: `A commentary note on ayah ${selected.verseKey}.`,
        tafsir: {
          text: note,
          source: "Based on Tafsir Ibn Kathir",
          verseKey: selected.verseKey,
        },
        citations: [selected],
        subject,
      };
    }
    return {
      kind: "answer",
      text: asksTafsir
        ? "Read this ayah’s translation below. Try 1:6 or 2:255 for a demo tafsir example."
        : selected.translation || selected.textUthmani,
      source:
        !asksTafsir && selected.translation
          ? selected.translationName
          : undefined,
      citations: [selected],
      subject,
    };
  }

  if (!scope && !key) {
    const query = ` ${topicWords(plain)} `;
    const best = companionTopics
      .map((topic) => ({
        topic,
        score: topic.terms.reduce((score, term) => {
          const phrase = topicWords(term);
          return query.includes(` ${phrase} `)
            ? Math.max(score, phrase.length)
            : score;
        }, 0),
      }))
      .sort((a, b) => b.score - a.score)[0];

    if (best?.score) {
      return {
        kind: "answer",
        catalogAnswer: true,
        text: best.topic.summary,
        citations: best.topic.verses.map(
          (verseKey) =>
            verses.get(verseKey) ?? {
              verseKey,
              chapterId: Number(verseKey.split(":")[0]),
              textUthmani: "",
              translation: "",
              translationName: "",
            },
        ),
      };
    }
  }

  if (!key && !asksTafsir) {
    const terms =
      plain.match(/[\p{L}]{3,}/gu)?.filter((term) => !stopWords.has(term)) ??
      [];
    const matches = [...verses.values()]
      .filter(({ translation }) => {
        const words = new Set(translation.toLowerCase().match(/\p{L}+/gu));
        return terms.some((term) => words.has(term));
      })
      .slice(0, 3);
    if (matches.length)
      return {
        kind: "answer",
        text: "These ayat from the demo’s available passages relate to your question.",
        citations: matches,
      };
  }
  return {
    kind: "clarify",
    text: scope
      ? "I couldn’t find a demo match in this passage. Try an ayah on screen or switch to Across the Quran and ask about patience."
      : "I couldn’t match that in the demo’s Quran topics or the passage you’ve opened. Try a name like Musa or Maryam, a theme like patience, or a specific ayah.",
    citations: [],
  };
}
