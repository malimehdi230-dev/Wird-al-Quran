import { useId } from "react";
import { Minus, Plus } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GOAL_PRESETS,
  GOAL_UNITS,
  goalLabel,
  type GoalUnit,
  type WirdGoal,
} from "@/lib/wird-goal";

export function GoalPicker({
  value,
  onChange,
  includeThreePages = false,
}: {
  value: WirdGoal;
  onChange: (goal: WirdGoal) => void;
  includeThreePages?: boolean;
}) {
  const presetId = useId();
  const unitId = useId();
  const presets = includeThreePages
    ? [
        ...GOAL_PRESETS.slice(0, 3),
        {
          presetId: "page-3",
          unit: "page",
          target: 3,
          hint: "A steady Mushaf rhythm",
        } as const,
        ...GOAL_PRESETS.slice(3),
      ]
    : GOAL_PRESETS;
  const selected = presets.find((preset) => preset.presetId === value.presetId);
  const limit = GOAL_UNITS[value.unit].max;

  return (
    <div className="space-y-2.5">
      <label htmlFor={presetId} className="block text-sm font-semibold">
        Choose a daily reading goal
      </label>
      <Select
        value={selected?.presetId ?? "custom"}
        onValueChange={(id) => {
          const preset = presets.find((option) => option.presetId === id);
          onChange(
            preset
              ? {
                  unit: preset.unit,
                  target: preset.target,
                  presetId: preset.presetId,
                }
              : { unit: value.unit, target: value.target },
          );
        }}
      >
        <SelectTrigger
          id={presetId}
          data-testid="select-goal-preset"
          className="h-11 rounded-xl border-border bg-background shadow-none"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="z-[60] max-h-[min(19rem,var(--radix-select-content-available-height))] rounded-xl border-border bg-card">
          {presets.map((option) => (
            <SelectItem key={option.presetId} value={option.presetId}>
              {"label" in option ? option.label : goalLabel(option)}
            </SelectItem>
          ))}
          <SelectItem value="custom">Custom Goal…</SelectItem>
        </SelectContent>
      </Select>
      {selected && (
        <p className="text-xs text-muted-foreground">{selected.hint}</p>
      )}
      {!selected && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-xl border border-border bg-background p-3">
          <div>
            <label
              htmlFor={unitId}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              What to read
            </label>
            <Select
              value={value.unit}
              onValueChange={(unit: GoalUnit) =>
                onChange({
                  unit,
                  target: Math.min(value.target, GOAL_UNITS[unit].max),
                })
              }
            >
              <SelectTrigger
                id={unitId}
                className="h-10 rounded-lg bg-card shadow-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[60] rounded-xl bg-card">
                {Object.entries(GOAL_UNITS).map(([unit, label]) => (
                  <SelectItem key={unit} value={unit}>
                    {unit === "para" ? "Paras (Juz)" : label.plural}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">
              How many per day
            </div>
            <div className="flex items-center rounded-lg border border-border bg-card">
              <button
                type="button"
                aria-label="Decrease daily target"
                disabled={value.target <= 1}
                onClick={() =>
                  onChange({ unit: value.unit, target: value.target - 1 })
                }
                className="grid size-10 place-items-center hover:bg-muted disabled:opacity-30"
              >
                <Minus className="size-4" />
              </button>
              <output
                aria-label="Daily target"
                className="min-w-8 text-center text-sm font-semibold tabular-nums"
              >
                {value.target}
              </output>
              <button
                type="button"
                aria-label="Increase daily target"
                disabled={value.target >= limit}
                onClick={() =>
                  onChange({ unit: value.unit, target: value.target + 1 })
                }
                className="grid size-10 place-items-center hover:bg-muted disabled:opacity-30"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
