import type { GoalUnit, ReaderMode } from "./wird-goal";

export type ReadingDay = Partial<Record<GoalUnit, number[]>>;
export type ReadingLog = Record<string, ReadingDay>;

export interface ReadingPortion {
  unit: ReaderMode;
  number: number;
  firstVerseId: number;
  versesCount: number;
}

export function loadReadingLog(): ReadingLog {
  try {
    return JSON.parse(localStorage.getItem("wc-reading-log") ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export function recordReading(
  log: ReadingLog,
  day: string,
  verseIds: number[],
  portions: ReadingPortion[],
): ReadingLog {
  const previous = log[day] ?? {};
  const today = new Set([...(previous.ayah ?? []), ...verseIds]);
  const todayIds = [...today];
  let changed = today.size !== (previous.ayah?.length ?? 0);
  const history = Object.values(log);
  const allRead = new Set([
    ...history.flatMap((entry) => entry.ayah ?? []),
    ...today,
  ]);
  const updated: ReadingDay = { ...previous, ayah: todayIds };
  const includesPortion = (read: Set<number>, portion: ReadingPortion) => {
    for (let offset = 0; offset < portion.versesCount; offset++) {
      if (!read.has(portion.firstVerseId + offset)) return false;
    }
    return portion.versesCount > 0;
  };
  for (const portion of portions) {
    if (updated[portion.unit]?.includes(portion.number)) continue;
    if (!includesPortion(today, portion)) {
      const end = portion.firstVerseId + portion.versesCount;
      if (!todayIds.some((id) => id >= portion.firstVerseId && id < end))
        continue;
      const completedBefore = history.some((entry) =>
        entry[portion.unit]?.includes(portion.number),
      );
      if (completedBefore || !includesPortion(allRead, portion)) continue;
    }
    updated[portion.unit] = [
      ...new Set([...(updated[portion.unit] ?? []), portion.number]),
    ];
    changed = true;
  }
  return changed ? { ...log, [day]: updated } : log;
}
