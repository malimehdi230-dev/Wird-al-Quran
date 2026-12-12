interface Topic {
  id: string;
  terms: readonly string[];
  summary: string;
  verses: readonly string[];
}

export const salahSurahs: ReadonlySet<number> = new Set([
  1, 108, 112, 113, 114,
]);
const prayerTopic: Topic = {
  id: "prayer",
  terms: [
    "prayer",
    "pray",
    "salah",
    "salat",
    "namaz",
    "khushu",
    "recite in prayer",
  ],
  summary:
    "The Quran directs believers to establish prayer in remembrance of Allah and describes humility in prayer as a quality of successful believers.",
  verses: ["20:14", "23:1", "23:2"],
};

export const salahTopics: readonly Topic[] = [
  {
    id: "khushu",
    terms: [
      "khushu",
      "humility in prayer",
      "focus in prayer",
      "focus during salah",
      "concentrate in prayer",
    ],
    summary:
      "The Quran describes humility in prayer as a quality of successful believers. It also links establishing prayer with remembering Allah.",
    verses: ["23:1", "23:2", "20:14"],
  },
  {
    id: "wudu",
    terms: [
      "wudu",
      "wudhu",
      "ablution",
      "wash before prayer",
      "tayammum",
      "purification before salah",
    ],
    summary:
      "Ayah 5:6 describes purification before prayer. It also describes tayammum with clean earth when water is unavailable under the circumstances named in the ayah.",
    verses: ["5:6"],
  },
  {
    id: "qiblah",
    terms: [
      "qiblah",
      "qibla",
      "prayer direction",
      "direction of prayer",
      "face when i pray",
    ],
    summary:
      "Al-Baqarah directs worshippers to turn toward Al-Masjid Al-Haram wherever they are.",
    verses: ["2:144", "2:150"],
  },
  {
    id: "prayer-times",
    terms: [
      "prayer times",
      "times for prayer",
      "times for salah",
      "fajr",
      "dawn prayer",
      "when to pray",
      "when should i pray",
    ],
    summary:
      "The Quran describes prayer as prescribed at appointed times. Surah Al-Isra mentions prayer from the decline of the sun to the darkness of night and recitation at dawn.",
    verses: ["4:103", "17:78"],
  },
  {
    id: "bowing-and-prostration",
    terms: [
      "bow in prayer",
      "prostrate in prayer",
      "bowing",
      "prostration",
      "sujood",
      "sujud",
      "sajdah",
      "ruku in salah",
    ],
    summary:
      "The Quran couples establishing prayer with bowing alongside those who bow, and calls believers to bow, prostrate, and worship their Lord.",
    verses: ["2:43", "22:77"],
  },
  {
    id: "reciting-al-fatihah",
    terms: [
      "al fatihah",
      "al fatiha",
      "surah fatiha",
      "opening prayer",
      "straight path",
    ],
    summary:
      "In Al-Fatihah, the worshipper declares that worship and requests for help are directed to Allah alone, then asks for guidance to the straight path.",
    verses: ["1:5", "1:6"],
  },
  prayerTopic,
];

export const companionTopics: readonly Topic[] = [
  {
    id: "guidance",
    terms: [
      "guidance",
      "straight path",
      "guide me",
      "al fatihah",
      "al fatiha",
      "surah fatiha",
      "opening prayer",
    ],
    summary:
      "Al-Fatihah asks Allah for help and guidance to the straight path. The opening of Al-Baqarah describes the Quran as guidance.",
    verses: ["1:5", "1:6", "2:2"],
  },
  {
    id: "oneness",
    terms: [
      "oneness",
      "tawhid",
      "tawheed",
      "al ikhlas",
      "surah ikhlas",
      "one god",
      "who is allah",
    ],
    summary:
      "Surah Al-Ikhlas affirms that Allah is One, self-sufficient, and without any equal.",
    verses: ["112:1", "112:2", "112:3", "112:4"],
  },
  prayerTopic,
  {
    id: "patience",
    terms: [
      "patience",
      "patient",
      "sabr",
      "hardship",
      "difficult times",
      "difficulty",
      "ease",
    ],
    summary:
      "The Quran directs believers to seek help through patience and prayer. Surah Ash-Sharh pairs hardship with ease.",
    verses: ["2:153", "94:5", "94:6"],
  },
  {
    id: "mercy",
    terms: [
      "mercy",
      "merciful",
      "forgiveness",
      "forgive",
      "repent",
      "repentance",
      "tawbah",
      "hope",
      "despair",
    ],
    summary:
      "The Quran calls people who have wronged themselves to have hope in Allah’s mercy and to turn back to Him.",
    verses: ["39:53", "39:54"],
  },
  {
    id: "remembrance",
    terms: [
      "remembrance",
      "remember allah",
      "dhikr",
      "zikr",
      "tranquility",
      "peace of heart",
      "peace in the heart",
    ],
    summary:
      "The Quran speaks of hearts finding comfort in the remembrance of Allah and calls believers to remember Him often.",
    verses: ["13:28", "33:41", "33:42"],
  },
  {
    id: "fasting",
    terms: ["fasting", "fast", "ramadan", "sawm", "roza"],
    summary:
      "Al-Baqarah connects fasting with mindfulness of Allah and identifies Ramadan as the month in which the Quran was revealed.",
    verses: ["2:183", "2:184", "2:185"],
  },
  {
    id: "cleanliness",
    terms: [
      "cleanliness",
      "cleaniness",
      "clean",
      "taharat",
      "taharah",
      "purification",
      "purity",
      "purify",
    ],
    summary:
      "The Quran emphasizes both physical and spiritual purity. It says Allah loves those who purify themselves, and it instructs believers to cleanse themselves before standing for prayer.",
    verses: ["2:222", "9:108", "5:6"],
  },
  {
    id: "charity",
    terms: [
      "charity",
      "giving",
      "zakat",
      "sadaqah",
      "sadaqa",
      "spending in charity",
      "helping the poor",
    ],
    summary:
      "The Quran likens spending in Allah’s cause to a grain that multiplies and describes giving to people in need as part of righteousness.",
    verses: ["2:177", "2:261", "2:262"],
  },
  {
    id: "gratitude",
    terms: ["gratitude", "grateful", "thankful", "thanks to allah", "shukr"],
    summary:
      "The Quran links gratitude to Allah with increase and calls believers to give thanks for what He provides.",
    verses: ["14:7", "2:172"],
  },
  {
    id: "parents",
    terms: [
      "parents",
      "mother",
      "father",
      "kind to parents",
      "honor parents",
      "honour parents",
    ],
    summary:
      "The Quran tells people to treat their parents with kindness and to pray for mercy for them.",
    verses: ["17:23", "17:24"],
  },
  {
    id: "justice",
    terms: ["justice", "fairness", "fairly", "oppression", "stand for justice"],
    summary:
      "The Quran directs believers to uphold justice even when it is against themselves or their relatives, and even toward people they dislike.",
    verses: ["4:135", "5:8"],
  },
  {
    id: "trust",
    terms: [
      "tawakkul",
      "trust allah",
      "rely on allah",
      "trust in allah",
      "reliance",
    ],
    summary:
      "The Quran connects seeking advice and making a decision with trusting Allah. It also speaks of Allah being sufficient for those who rely on Him.",
    verses: ["3:159", "65:3"],
  },
  {
    id: "musa",
    terms: ["musa", "moses", "pharaoh", "firawn"],
    summary:
      "In Surah Ta-Ha, Allah calls Musa, tells him to go to Pharaoh, and records Musa’s prayer for help in carrying out that task.",
    verses: ["20:11", "20:24", "20:25", "20:28"],
  },
  {
    id: "ibrahim",
    terms: [
      "ibrahim",
      "abraham",
      "prophet ibrahim",
      "story of ibrahim",
      "stories of ibrahim",
    ],
    summary:
      "The Quran recounts Ibrahim’s search for truth, his challenge to idol worship, and how Allah protected him from the fire. It also describes his prayer for a righteous son and his role in raising the foundations of the Kaaba with Ismail.",
    verses: ["6:74", "21:51", "21:69", "37:99", "2:127"],
  },
  {
    id: "nooh",
    terms: [
      "nooh",
      "nuh",
      "noah",
      "story of nooh",
      "story of nuh",
      "story of noah",
    ],
    summary:
      "The Quran recounts how Nuh called his people to worship Allah alone, built the ark under Allah’s guidance, and was saved with the believers while the flood overtook those who rejected his message.",
    verses: ["71:1", "11:26", "11:44", "71:26"],
  },
  {
    id: "yusuf",
    terms: ["yusuf", "joseph", "story of yusuf", "story of joseph"],
    summary:
      "Surah Yusuf begins with Yusuf telling his father about a dream and later recounts its fulfillment when his family is reunited.",
    verses: ["12:4", "12:5", "12:100"],
  },
  {
    id: "maryam",
    terms: ["maryam", "mary", "isa", "jesus", "birth of isa", "birth of jesus"],
    summary:
      "Surah Maryam recounts the announcement of a child to Maryam and records Isa speaking as an infant.",
    verses: ["19:16", "19:19", "19:20", "19:30"],
  },
  {
    id: "laylat-al-qadr",
    terms: [
      "laylat al qadr",
      "laylatul qadr",
      "night of decree",
      "night of power",
      "night of destiny",
    ],
    summary:
      "Surah Al-Qadr describes the night of revelation as better than a thousand months and speaks of peace until dawn.",
    verses: ["97:1", "97:3", "97:5"],
  },
  {
    id: "ayat-al-kursi",
    terms: ["ayat al kursi", "ayatul kursi", "throne verse"],
    summary:
      "Ayat al-Kursi is ayah 255 of Al-Baqarah. It speaks of Allah’s knowledge, authority, and care over the heavens and the earth.",
    verses: ["2:255"],
  },
  {
    id: "revelation",
    terms: [
      "when was the quran revealed",
      "when did the quran come down",
      "quran revelation",
    ],
    summary:
      "The Quran names Ramadan as the month of its revelation and the Night of Decree as the night it was sent down.",
    verses: ["2:185", "97:1"],
  },
  {
    id: "quran-language",
    terms: [
      "what language is the quran",
      "language of the quran",
      "is the quran in arabic",
      "why is the quran in arabic",
    ],
    summary:
      "Surah Yusuf describes the Quran as having been revealed in Arabic so its audience could understand it.",
    verses: ["12:2"],
  },
  {
    id: "honesty",
    terms: [
      "honesty",
      "truthfulness",
      "be truthful",
      "telling the truth",
      "honest",
      "speaking the truth",
    ],
    summary:
      "The Quran calls believers to speak truthfully and to keep company with people who are truthful.",
    verses: ["33:70", "9:119"],
  },
  {
    id: "dua",
    terms: ["dua", "duaa", "supplication", "call on allah", "ask allah"],
    summary:
      "The Quran says Allah is near and responds to the person who calls on Him. It encourages people to turn to Him in supplication.",
    verses: ["2:186", "40:60"],
  },
  {
    id: "neighbours",
    terms: [
      "neighbours",
      "neighbors",
      "neighbour",
      "neighbor",
      "kind to others",
    ],
    summary:
      "The Quran calls for kindness to parents, relatives, orphans, and people in need. It also specifically mentions neighbors, both near and distant.",
    verses: ["4:36"],
  },
  {
    id: "resurrection",
    terms: [
      "resurrection",
      "life after death",
      "rise again",
      "raised after death",
      "bring the dead back",
    ],
    summary:
      "The Quran answers doubts about resurrection by pointing to Allah’s power to create life in the first place. The One who first gave life can give it again.",
    verses: ["36:78", "36:79"],
  },
  {
    id: "marriage",
    terms: ["marriage", "married life", "husband and wife", "spouses"],
    summary:
      "The Quran describes tranquility, affection, and mercy between spouses as signs of Allah. It also instructs people to live with their spouses in kindness.",
    verses: ["30:21", "4:19"],
  },
  {
    id: "quran-preservation",
    terms: [
      "preserved",
      "preservation",
      "protect the quran",
      "changed over time",
    ],
    summary:
      "Surah Al-Hijr says Allah sent down the Reminder and will preserve it.",
    verses: ["15:9"],
  },
];
