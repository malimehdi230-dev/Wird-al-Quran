export const GOAL_UNITS = {
  ruku: { singular: "Ruku", plural: "Rukus", max: 20 },
  page: { singular: "Page", plural: "Pages", max: 50 },
  para: { singular: "Para", plural: "Paras", max: 30 },
  surah: { singular: "Surah", plural: "Surahs", max: 114 },
  ayah: { singular: "Ayah", plural: "Ayahs", max: 200 },
} as const;

export type GoalUnit = keyof typeof GOAL_UNITS;
export type ReaderMode = Exclude<GoalUnit, "ayah">;
export const READER_LIMITS = {
  surah: 114,
  para: 30,
  page: 604,
  ruku: 558,
} satisfies Record<ReaderMode, number>;
export type WirdGoal = { unit: GoalUnit; target: number; presetId?: string };

export const GOAL_PRESETS = [
  { presetId: "ruku-1", unit: "ruku", target: 1, hint: "Light daily start" },
  { presetId: "ruku-2", unit: "ruku", target: 2, hint: "Steady daily arc" },
  { presetId: "page-2", unit: "page", target: 2, hint: "Gentle Mushaf habit" },
  {
    presetId: "page-4",
    unit: "page",
    target: 4,
    hint: "About one fifth of a Para · Khatam in five months",
  },
  {
    presetId: "page-5",
    unit: "page",
    target: 5,
    hint: "About a quarter Para daily",
  },
  {
    presetId: "page-10",
    unit: "page",
    target: 10,
    hint: "About half a Para daily",
  },
  {
    presetId: "para-1",
    unit: "para",
    target: 1,
    label: "1 Complete Para (Juz)",
    hint: "30-day Khatam pace",
  },
  {
    presetId: "surah-1",
    unit: "surah",
    target: 1,
    hint: "Focused Surah reading",
  },
  {
    presetId: "ayah-10",
    unit: "ayah",
    target: 10,
    hint: "Short daily reflection",
  },
] as const satisfies ReadonlyArray<WirdGoal & { hint: string; label?: string }>;

export const DEFAULT_GOAL: WirdGoal = {
  unit: "surah",
  target: 1,
  presetId: "surah-1",
};

export function goalLabel(goal: WirdGoal) {
  const unit = GOAL_UNITS[goal.unit];
  return `${goal.target} ${goal.target === 1 ? unit.singular : unit.plural}`;
}

export function goalProgressText(goal: WirdGoal, count: number) {
  return `${count} / ${goalLabel(goal)} ${goal.unit === "para" ? "completed" : "read"} today`;
}

export function loadGoal(): WirdGoal {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("wc-goal") ?? "null",
    );
    if (
      value &&
      typeof value === "object" &&
      "unit" in value &&
      "target" in value &&
      typeof value.unit === "string" &&
      Object.hasOwn(GOAL_UNITS, value.unit)
    ) {
      const unit = value.unit as GoalUnit;
      const { target } = value;
      if (
        typeof target === "number" &&
        Number.isInteger(target) &&
        target >= 1 &&
        target <= GOAL_UNITS[unit].max
      ) {
        const preset = GOAL_PRESETS.find(
          (option) =>
            "presetId" in value &&
            option.presetId === value.presetId &&
            option.unit === unit &&
            option.target === target,
        );
        return { unit, target, presetId: preset?.presetId };
      }
    }
    const legacy = localStorage.getItem("wc-commitment");
    if (legacy === "2_rukus")
      return { unit: "ruku", target: 2, presetId: "ruku-2" };
    if (legacy === "3_pages") return { unit: "page", target: 3 };
  } catch {
    return DEFAULT_GOAL;
  }
  return DEFAULT_GOAL;
}
