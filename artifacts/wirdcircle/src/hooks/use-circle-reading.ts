import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetSquadQueryKey,
  syncCircleProgress,
  useGetSquad,
  useListQuranJuzs,
  type CircleProgressInput,
  type QuranJuzSummary,
  type SquadDetail,
} from "@workspace/api-client-react";
import { circleGoal } from "@/lib/circle-progress";
import {
  recordReading,
  type ReadingLog,
  type ReadingPortion,
} from "@/lib/wird-progress";

const STORAGE_KEY = "wc-circle-reading";
type LocalReading = Record<string, ReadingLog>;

function loadReading(): LocalReading {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function progressToShare(
  circle: SquadDetail,
  memberId: number,
  log: ReadingLog,
  juzs: QuranJuzSummary[],
  day: string,
): CircleProgressInput | null {
  const goal = circleGoal(circle);
  const member = circle.members.find(({ id }) => id === memberId);
  if (!member) return null;
  if (circle.goalMode === "shared") {
    const current = circle.progressDay === day;
    if (current && (member.status === "covered" || member.status === "done"))
      return null;
    const unitsRead = Math.min(goal.target, log[day]?.[goal.unit]?.length ?? 0);
    if (unitsRead <= (current ? (member.unitsReadToday ?? 0) : 0)) return null;
    return { memberId, day, unitsRead };
  }
  if (circle.goalMode !== "khatam" || !juzs.length) return null;

  const ayat = new Set(Object.values(log).flatMap((entry) => entry.ayah ?? []));
  const portions = (circle.portions ?? []).flatMap((portion) => {
    if (portion.memberId !== memberId || portion.completedById !== null)
      return [];
    const juz = juzs.find(({ juzNumber }) => juzNumber === portion.juzNumber);
    if (!juz) return [];
    let versesRead = 0;
    for (let offset = 0; offset < juz.versesCount; offset++) {
      if (ayat.has(juz.firstVerseId + offset)) versesRead++;
    }
    return versesRead > (portion.versesRead ?? 0)
      ? [{ juzNumber: juz.juzNumber, versesRead }]
      : [];
  });
  return portions.length ? { memberId, portions } : null;
}

export function useCircleReading({
  squadCode,
  memberCircleCode,
  circleMemberId,
  circleReaderKey,
  myName,
  demo,
  demoMemberName,
  demoSquad,
  setDemoSquad,
}: {
  squadCode: string;
  memberCircleCode: string;
  circleMemberId?: number;
  circleReaderKey: string;
  myName: string;
  demo: boolean;
  demoMemberName: string;
  demoSquad: SquadDetail | null;
  setDemoSquad: Dispatch<SetStateAction<SquadDetail | null>>;
}) {
  const queryClient = useQueryClient();
  const [savedReading, setSavedReading] = useState(loadReading);
  const [demoReading, setDemoReading] = useState<LocalReading>({});
  const isJoined = !!(myName && squadCode && memberCircleCode === squadCode);
  const participant = (demo ? demoMemberName : myName).toLowerCase();
  const { data: liveCircle } = useGetSquad(squadCode, {
    query: { enabled: !demo && isJoined, retry: false, staleTime: 15_000 },
  });
  const circle = demo ? demoSquad : liveCircle;
  const member = circle?.members.find(({ id, name }) =>
    demo || circleMemberId === undefined
      ? name.toLowerCase() === participant
      : id === circleMemberId,
  );
  const memberId = demo ? member?.id : (circleMemberId ?? member?.id);
  const key = demo
    ? demoSquad && memberId
      ? demoSquad.code + ":" + demoSquad.name + ":" + memberId
      : ""
    : isJoined && memberId && circle?.goalMode !== "legacy"
      ? squadCode + ":" + memberId
      : "";
  const reading = (demo ? demoReading : savedReading)[key];
  const { data: juzs } = useListQuranJuzs({
    query: {
      enabled: !!(reading && member && circle?.goalMode === "khatam"),
      staleTime: 60 * 60_000,
    },
  });
  const day = new Date().toISOString().slice(0, 10);
  const payload = useMemo(
    () =>
      key && circle && member && reading
        ? progressToShare(circle, member.id, reading, juzs?.juzs ?? [], day)
        : null,
    [circle, day, juzs, key, member, reading],
  );

  const recordCircleReading = useCallback(
    (verseIds: number[], portions: ReadingPortion[]) => {
      if (!key) return;
      const update = demo ? setDemoReading : setSavedReading;
      const day = new Date().toISOString().slice(0, 10);
      update((previous) => {
        const current = previous[key];
        if (!current && !verseIds.length) return previous;
        const updated = recordReading(current ?? {}, day, verseIds, portions);
        return updated === current ? previous : { ...previous, [key]: updated };
      });
    },
    [demo, key],
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedReading));
    } catch {}
  }, [savedReading]);

  useEffect(() => {
    if (!payload) return;
    if (demo) {
      setDemoSquad((current) => {
        if (
          !current ||
          !current.members.some(({ id }) => id === payload.memberId)
        )
          return current;
        if (payload.portions) {
          const portions = (current.portions ?? []).map((portion) => {
            const report = payload.portions?.find(
              ({ juzNumber }) => juzNumber === portion.juzNumber,
            );
            const verseCount = juzs?.juzs.find(
              ({ juzNumber }) => juzNumber === portion.juzNumber,
            )?.versesCount;
            if (
              !report ||
              !verseCount ||
              portion.memberId !== payload.memberId ||
              portion.completedById !== null
            )
              return portion;
            return {
              ...portion,
              verseCount,
              versesRead: report.versesRead,
              completedById:
                report.versesRead >= verseCount ? payload.memberId : null,
            };
          });
          const completedUnits = portions.filter(
            ({ completedById }) => completedById !== null,
          ).length;
          return {
            ...current,
            portions,
            completedUnits,
            khatamPercent: (completedUnits / 30) * 100,
          };
        }
        const unitsRead = payload.unitsRead;
        if (unitsRead === undefined) return current;
        const target = circleGoal(current).target;
        const members = current.members.map((item) =>
          item.id !== payload.memberId
            ? item
            : {
                ...item,
                unitsReadToday: unitsRead,
                status:
                  unitsRead >= target
                    ? ("done" as const)
                    : ("pending" as const),
              },
        );
        const targetUnits = members.length * target;
        const completedUnits = members.reduce(
          (total, item) => total + Math.min(target, item.unitsReadToday ?? 0),
          0,
        );
        return {
          ...current,
          members,
          targetUnits,
          completedUnits,
          progressDay: payload.day,
          khatamPercent: targetUnits ? (completedUnits / targetUnits) * 100 : 0,
        };
      });
      return;
    }

    const controller = new AbortController();
    const queryKey = getGetSquadQueryKey(squadCode);
    let timer: number;
    async function send() {
      if (!payload || controller.signal.aborted) return;
      try {
        const updated = await syncCircleProgress(
          squadCode,
          { ...payload, readerKey: circleReaderKey },
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        await queryClient.cancelQueries({ queryKey });
        if (!controller.signal.aborted)
          queryClient.setQueryData(queryKey, updated);
      } catch (error) {
        if (controller.signal.aborted) return;
        const status =
          error instanceof Error && "status" in error
            ? Number(error.status)
            : 0;
        if (!status || status === 429 || status >= 500)
          timer = window.setTimeout(send, status === 429 ? 60_000 : 15_000);
      }
    }
    timer = window.setTimeout(send, 1_000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [
    circleReaderKey,
    demo,
    juzs,
    payload,
    queryClient,
    setDemoSquad,
    squadCode,
  ]);

  return {
    recordCircleReading,
    resetDemoCircleReading: () => setDemoReading({}),
  };
}
