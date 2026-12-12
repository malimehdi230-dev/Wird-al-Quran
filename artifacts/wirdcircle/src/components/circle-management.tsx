import { useEffect, useRef, useState } from "react";
import { LogOut, Trash2, UserMinus } from "lucide-react";
import type { SquadDetail } from "@workspace/api-client-react";
import { AppSheet } from "@/components/app-sheet";

type Member = SquadDetail["members"][number];
export type CircleAction =
  { action: "leave" | "delete" } | { action: "remove"; targetMemberId: number };

type Selection = CircleAction & {
  title: string;
  description: string;
  button: string;
};

const row =
  "flex min-h-12 w-full items-center gap-3 rounded-xl border border-border bg-background px-3 text-left text-sm font-semibold text-destructive hover:bg-destructive/5 focus-visible:outline-2 focus-visible:outline-ring";

export function CircleManagement({
  circle,
  member,
  demo,
  onClose,
  onAction,
}: {
  circle: SquadDetail;
  member: Member;
  demo: boolean;
  onClose: () => void;
  onAction: (action: CircleAction) => Promise<void>;
}) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const cancel = useRef<HTMLButtonElement>(null);
  const others = circle.members.filter(({ id }) => id !== member.id);
  const nextHost = others.find((other) => demo || other.deviceLinked);
  const canManage = demo || member.deviceLinked;
  const assignmentNotice =
    circle.goalMode === "khatam"
      ? " Unfinished Paras become available again. Completed Paras still count."
      : "";

  useEffect(() => {
    if (selection) cancel.current?.focus();
  }, [selection]);

  function choose(next: Selection) {
    setError("");
    setSelection(next);
  }

  async function confirm() {
    if (!selection || pending) return;
    setPending(true);
    setError("");
    try {
      await onAction(selection);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Couldn’t update this Circle. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <AppSheet
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
      title={selection?.title ?? "Circle settings"}
      description={selection?.description ?? circle.name}
      testId="circle-settings"
    >
      <div className="space-y-4 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
        {selection ? (
          <>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                ref={cancel}
                type="button"
                disabled={pending}
                onClick={() => setSelection(null)}
                className="min-h-11 rounded-xl border border-border px-2 text-sm font-semibold hover:bg-muted disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => void confirm()}
                className="min-h-11 rounded-xl bg-destructive px-2 text-sm font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
              >
                {pending ? "Saving…" : selection.button}
              </button>
            </div>
          </>
        ) : !canManage ? (
          <p className="text-sm text-muted-foreground">
            This older membership was created without a device key. Circle
            management is available for memberships linked to a device.
          </p>
        ) : (
          <>
            {member.isHost && !!others.length && (
              <section aria-labelledby="circle-settings-members">
                <h3
                  id="circle-settings-members"
                  className="text-sm font-semibold"
                >
                  Manage members
                </h3>
                <ul className="mt-2 divide-y divide-border rounded-xl border border-border bg-background px-3">
                  {others.map((other) => (
                    <li
                      key={other.id}
                      className="flex items-center justify-between gap-2 py-1.5"
                    >
                      <span className="min-w-0 break-words text-sm font-medium">
                        {other.name}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${other.name}`}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-destructive hover:bg-destructive/5"
                        onClick={() =>
                          choose({
                            action: "remove",
                            targetMemberId: other.id,
                            title: `Remove ${other.name}?`,
                            description: `${other.name} will leave ${circle.name}.${assignmentNotice}`,
                            button: "Remove member",
                          })
                        }
                      >
                        <UserMinus className="size-4" aria-hidden="true" />
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <div className="space-y-2">
              {(!member.isHost || nextHost) && (
                <button
                  type="button"
                  className={row}
                  onClick={() =>
                    choose({
                      action: "leave",
                      title: "Leave this Circle?",
                      description: `You’ll leave ${circle.name}.${member.isHost && nextHost ? ` ${nextHost.name} will become the host.` : ""}${assignmentNotice}`,
                      button: "Leave Circle",
                    })
                  }
                >
                  <LogOut className="size-4" aria-hidden="true" /> Leave Circle
                </button>
              )}
              {member.isHost && (
                <button
                  type="button"
                  className={row}
                  onClick={() =>
                    choose({
                      action: "delete",
                      title: "Delete this Circle?",
                      description: `This permanently deletes ${circle.name} and its shared progress for every member.`,
                      button: "Delete Circle",
                    })
                  }
                >
                  <Trash2 className="size-4" aria-hidden="true" /> Delete Circle
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </AppSheet>
  );
}
