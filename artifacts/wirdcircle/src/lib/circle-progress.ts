import type { SquadDetail } from "@workspace/api-client-react";
import { GOAL_UNITS, type WirdGoal } from "./wird-goal";

export function circleGoal(circle: SquadDetail): WirdGoal {
  return circle.goal ?? { unit: "ruku", target: 2 };
}

export function circleProgress(circle: SquadDetail) {
  const completed = circle.completedUnits ?? circle.completedRukus;
  const target = circle.targetUnits ?? circle.totalRukus;
  const percent =
    target > 0 && completed >= target
      ? 100
      : target > 0
        ? Math.min(99.9, Math.round((completed / target) * 1000) / 10)
        : 0;
  return {
    completed,
    target,
    unit: GOAL_UNITS[circleGoal(circle).unit].plural,
    percent,
  };
}
