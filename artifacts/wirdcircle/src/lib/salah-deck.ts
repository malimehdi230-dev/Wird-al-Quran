export interface PrayerSurahMeta {
  id: number;
  nameSimple: string;
  nameArabic: string;
  translatedName: string;
  versesCount: number;
  wordCount: number;
  coreWordCount?: number;
  demoMasteredCount: number;
}

export const PRAYER_DECK: PrayerSurahMeta[] = [
  {
    id: 1,
    nameSimple: "Al-Fatihah",
    nameArabic: "الفاتحة",
    translatedName: "The Opener",
    versesCount: 7,
    wordCount: 29,
    demoMasteredCount: 20, // 69% -> leaves 9 unmastered words for live quiz growth
  },
  {
    id: 108,
    nameSimple: "Al-Kawthar",
    nameArabic: "الكوثر",
    translatedName: "The Abundance",
    versesCount: 3,
    wordCount: 10,
    demoMasteredCount: 7,
  },
  {
    id: 112,
    nameSimple: "Al-Ikhlas",
    nameArabic: "الإخلاص",
    translatedName: "The Sincerity",
    versesCount: 4,
    wordCount: 15,
    demoMasteredCount: 10,
  },
  {
    id: 113,
    nameSimple: "Al-Falaq",
    nameArabic: "الفلق",
    translatedName: "The Daybreak",
    versesCount: 5,
    wordCount: 23,
    coreWordCount: 13, // First three ayahs
    demoMasteredCount: 15,
  },
  {
    id: 114,
    nameSimple: "An-Nas",
    nameArabic: "الناس",
    translatedName: "Mankind",
    versesCount: 6,
    wordCount: 20,
    coreWordCount: 8, // First three ayahs
    demoMasteredCount: 14,
  },
];

export const TOTAL_CORE_PRAYER_WORDS = PRAYER_DECK.reduce(
  (sum, surah) => sum + (surah.coreWordCount ?? surah.wordCount),
  0,
);

export function makeWordKey(chapterId: number, wordIndex: number): string {
  return `${chapterId}:${wordIndex}`;
}

export function countMasteredWords(chapterId: number, wordCount: number, mastered: Set<string>): number {
  let count = 0;
  for (let index = 0; index < wordCount; index++) {
    if (mastered.has(makeWordKey(chapterId, index))) count++;
  }
  return count;
}

export function buildDemoMasteredSet(): Set<string> {
  const set = new Set<string>();
  for (const surah of PRAYER_DECK) {
    for (let i = 0; i < surah.demoMasteredCount; i++) {
      set.add(makeWordKey(surah.id, i));
    }
  }
  return set;
}

export function loadSavedMasteredSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem("wc-salah-mastered");
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      return new Set(arr.filter((x): x is string => typeof x === "string"));
    }
  } catch {
    // ignore invalid storage
  }
  return new Set();
}

export function saveMasteredSet(set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("wc-salah-mastered", JSON.stringify(Array.from(set)));
  } catch {
    // ignore quota errors
  }
}

export const FALLBACK_MEANING_DISTRACTORS = [
  "Lord of the worlds",
  "The Most Merciful",
  "The straight path",
  "We seek help",
  "Day of Judgment",
  "I seek refuge",
  "The Eternal Refuge",
  "So pray to your Lord",
  "From the evil of",
  "The Lord of daybreak",
  "The Sovereign of mankind",
  "Those You have blessed",
  "In the name of",
  "All praise and thanks",
  "You alone we worship",
];
