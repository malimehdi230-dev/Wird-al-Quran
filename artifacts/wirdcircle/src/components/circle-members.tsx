import { useState } from "react";
import { RefreshCw } from "lucide-react";
import type { SquadDetail } from "@workspace/api-client-react";
import { circleGoal } from "@/lib/circle-progress";
import { GOAL_UNITS } from "@/lib/wird-goal";
import { cn } from "@/lib/utils";

export function CircleMembers({
  circle,
  memberId,
  refreshing,
  onRefresh,
  onCover,
  pending,
}: {
  circle: SquadDetail;
  memberId?: number;
  refreshing: boolean;
  onRefresh?: () => void;
  onCover: (id: number) => void;
  pending: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const khatam = circle.goalMode === "khatam";
  const goal = circleGoal(circle);
  const unitLabel =
    GOAL_UNITS[goal.unit][
      goal.target === 1 ? "singular" : "plural"
    ].toLowerCase();
  const members = [...circle.members].sort(
    (a, b) => Number(b.id === memberId) - Number(a.id === memberId),
  );
  const names = new Map(members.map(({ id, name }) => [id, name]));
  const portions = circle.portions ?? [];
  const visible = showAll ? members : members.slice(0, 5);

  return (
    <section
      aria-labelledby="circle-member-progress"
      className="rounded-2xl border border-border bg-card p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="circle-member-progress"
          data-tour-target="circle-members"
          className="font-display text-2xl"
        >
          Member progress
        </h2>
        {onRefresh && (
          <button
            type="button"
            aria-label="Refresh member progress"
            onClick={onRefresh}
            disabled={refreshing}
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-border text-primary hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw
              className={cn(
                "size-4",
                refreshing && "animate-spin motion-reduce:animate-none",
              )}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
      <ul className="mt-2 divide-y divide-border">
        {visible.map((member) => {
          const assigned = portions.filter(
            (portion) => portion.memberId === member.id,
          );
          const finished = assigned.filter(
            (portion) => portion.completedById !== null,
          ).length;
          const covered = portions.filter(
            (portion) =>
              portion.completedById === member.id &&
              portion.memberId !== member.id,
          );
          const units = Math.min(
            goal.target,
            Math.max(member.unitsReadToday ?? 0, member.rukusReadToday),
          );
          const dailyComplete =
            member.status === "done" || member.status === "covered";
          const dailyStatus =
            member.status === "covered"
              ? member.coveredBy
                ? "Covered by " + member.coveredBy
                : "Covered"
              : member.status === "done" && units < goal.target
                ? "Complete"
                : `${units} / ${goal.target} ${unitLabel}${member.status === "paused" ? " · Paused" : ""}`;
          return (
            <li key={member.id} className="flex gap-3 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/8 text-xs font-bold text-primary">
                {member.initials}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                  <p className="min-w-0 break-words text-sm font-semibold">
                    {member.name}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      {member.id === memberId
                        ? " · You"
                        : member.isHost
                          ? " · Host"
                          : ""}
                    </span>
                  </p>
                  <p className="text-xs font-semibold text-primary">
                    {khatam
                      ? assigned.length
                        ? `${finished} / ${assigned.length} assigned Paras complete`
                        : "No Paras assigned"
                      : dailyStatus}
                  </p>
                </div>
                {khatam ? (
                  <>
                    {!!assigned.length && (
                      <ul
                        aria-label={member.name + "’s Para assignments"}
                        className="mt-2 space-y-1.5"
                      >
                        {assigned.map(
                          ({
                            juzNumber,
                            completedById,
                            versesRead,
                            verseCount,
                          }) => (
                            <li
                              key={juzNumber}
                              className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs"
                            >
                              <span className="shrink-0 font-semibold">
                                Para {juzNumber}
                              </span>
                              <span className="break-words text-right text-muted-foreground tabular-nums">
                                {completedById !== null
                                  ? completedById === member.id
                                    ? "Complete"
                                    : "Covered by " +
                                      (names.get(completedById) ??
                                        "a former member")
                                  : versesRead && verseCount
                                    ? `${versesRead} / ${verseCount} ayat read`
                                    : "Not started"}
                              </span>
                            </li>
                          ),
                        )}
                      </ul>
                    )}
                    {!!covered.length && (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {covered.length === 1
                          ? "Covered Para "
                          : "Covered Paras "}
                        {covered.map(({ juzNumber }) => juzNumber).join(", ")}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <div
                      role="progressbar"
                      aria-label={member.name + "’s daily reading"}
                      aria-valuemax={goal.target}
                      aria-valuenow={dailyComplete ? goal.target : units}
                      aria-valuetext={dailyStatus}
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-primary/75"
                        style={{
                          width: dailyComplete
                            ? "100%"
                            : (units / goal.target) * 100 + "%",
                        }}
                      />
                    </div>
                    {memberId !== undefined &&
                      member.id !== memberId &&
                      member.status !== "done" &&
                      member.status !== "covered" && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => onCover(member.id)}
                          aria-label={"Cover " + member.name + "’s portion"}
                          className="mt-2 inline-flex min-h-10 items-center rounded-lg border border-border px-2.5 text-xs font-semibold hover:bg-muted disabled:opacity-45"
                        >
                          Cover portion
                        </button>
                      )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {members.length > 5 && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
          className="min-h-11 text-sm font-semibold text-primary hover:underline"
        >
          {showAll
            ? "Show fewer members"
            : `Show all ${members.length} members`}
        </button>
      )}
    </section>
  );
}
