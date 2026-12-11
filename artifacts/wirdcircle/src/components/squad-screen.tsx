import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  HandHelping,
  PauseCircle,
  Plus,
  Share2,
  UserPlus,
  X,
} from "lucide-react";
import {
  useCreateSquad,
  useGetSquad,
  useJoinSquad,
  useCoverFriendRuku,
  getGetSquadQueryKey,
  type SquadMember,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppState } from "@/lib/app-state";
import { StoryCardModal } from "@/components/story-card-modal";
import { cn } from "@/lib/utils";

function CenterpieceKhatamRing({ percent }: { percent: number }) {
  const clamped = Math.min(100, Math.max(0, percent));
  const size = 152;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative flex h-[152px] w-[152px] items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
          aria-label={`Khatam Circle ${Math.round(clamped)} percent complete`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="ease-quiet text-primary"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
            className="font-display text-3xl leading-none text-foreground"
          data-testid="text-khatam-percent"
        >
          {Math.round(clamped)}%
        </span>
        <span className="mt-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Complete
        </span>
      </div>
    </div>
  );
}

export function SquadScreen() {
  const {
    demo,
    paused,
    demoSquad,
    coverDemoFriend,
    addDemoMember,
    squadCode,
    setSquadCode,
    myName,
    setMyName,
  } = useAppState();
  const queryClient = useQueryClient();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"create" | "join">("create");
  const [squadNameInput, setSquadNameInput] = useState("");
  const [memberNameInput, setMemberNameInput] = useState(myName);
  const [codeInput, setCodeInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [coverBanner, setCoverBanner] = useState<string | null>(null);
  const [addingMember, setAddingMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [addMemberError, setAddMemberError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  const liveSquadQ = useGetSquad(squadCode, {
    query: {
      enabled: !demo && squadCode.length >= 6,
      queryKey: getGetSquadQueryKey(squadCode),
      retry: false,
    },
  });

  const createSquad = useCreateSquad();
  const joinSquad = useJoinSquad();
  const coverRuku = useCoverFriendRuku();

  const activeSquad = demo ? demoSquad : liveSquadQ.data ?? null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const sName = squadNameInput.replace(/<[^>]*>/g, "").trim().slice(0, 32);
    const mName = memberNameInput.replace(/<[^>]*>/g, "").trim().slice(0, 24);
    if (sName.length < 2 || mName.length < 1) {
      setFormError("Enter a circle name (2–32 chars) and your first name.");
      return;
    }
    try {
      const created = await createSquad.mutateAsync({
        data: { squadName: sName, memberName: mName },
      });
      setMyName(mName);
      localStorage.setItem("wc-member-name", mName);
      setSquadCode(created.code);
      queryClient.setQueryData(getGetSquadQueryKey(created.code), created);
      setDrawerOpen(false);
      setSquadNameInput("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create circle.");
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanedCode = codeInput.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    const mName = memberNameInput.replace(/<[^>]*>/g, "").trim().slice(0, 24);
    if (cleanedCode.length < 6 || mName.length < 1) {
      setFormError("Enter a 6–10 character circle code and your first name.");
      return;
    }
    try {
      const joined = await joinSquad.mutateAsync({
        code: cleanedCode,
        data: { memberName: mName },
      });
      setMyName(mName);
      localStorage.setItem("wc-member-name", mName);
      setSquadCode(joined.code);
      queryClient.setQueryData(getGetSquadQueryKey(joined.code), joined);
      setDrawerOpen(false);
      setCodeInput("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not join circle.");
    }
  };

  const handleCover = async (member: SquadMember) => {
    if (demo) {
      coverDemoFriend(member.id);
      setCoverBanner(
        `Covered ${member.name}'s Ruku — your circle's streak stays alive.`,
      );
      return;
    }
    if (!activeSquad) return;
    const coverer = myName.trim() || activeSquad.members[0]?.name || "Teammate";
    const updated = await coverRuku.mutateAsync({
      code: activeSquad.code,
      data: { targetMemberId: member.id, coveredByName: coverer },
    });
    queryClient.setQueryData(getGetSquadQueryKey(activeSquad.code), updated);
    setCoverBanner(
      `Covered ${member.name}'s Ruku — your circle's streak stays alive.`,
    );
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddMemberError(null);
    const clean = newMemberName.replace(/<[^>]*>/g, "").trim().slice(0, 24);
    if (!clean) {
      setAddMemberError("Enter a member name.");
      return;
    }
    if (demo) {
      addDemoMember(clean);
      setNewMemberName("");
      setAddingMember(false);
      return;
    }
    if (!activeSquad) return;
    try {
      const updated = await joinSquad.mutateAsync({
        code: activeSquad.code,
        data: { memberName: clean },
      });
      queryClient.setQueryData(getGetSquadQueryKey(activeSquad.code), updated);
      setNewMemberName("");
      setAddingMember(false);
    } catch (err) {
      setAddMemberError(
        err instanceof Error ? err.message : "Could not add member.",
      );
    }
  };

  const handleCopyCode = () => {
    if (!activeSquad || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("squad", activeSquad.code);
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const renderCreateJoinCard = (isModal = false) => (
    <div
      className={cn(
        "rounded-2xl border border-black/8 bg-card p-4 dark:border-white/10 sm:p-6",
        isModal && "w-full max-w-md",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Khatam Circle · 2–30 Members
          </p>
          <h2 className="font-display mt-1 text-2xl">
            {drawerTab === "create" ? "Start a Khatam Circle" : "Join with a code"}
          </h2>
        </div>
        {isModal && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-black/8 dark:border-white/10"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 rounded-xl border border-black/8 p-0.5 text-xs dark:border-white/10">
        {(["create", "join"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setFormError(null);
              setDrawerTab(t);
            }}
            data-testid={`button-squad-tab-${t}`}
            className={cn(
              "ease-quiet rounded-lg py-2 font-medium capitalize",
              drawerTab === t
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t === "create" ? "Create Circle" : "Join Circle"}
          </button>
        ))}
      </div>

      {drawerTab === "create" ? (
        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <input
            type="text"
            maxLength={32}
            placeholder="Circle name (e.g. Fajr Circle)"
            value={squadNameInput}
            onChange={(e) =>
              setSquadNameInput(e.target.value.replace(/<[^>]*>/g, "").slice(0, 32))
            }
            data-testid="input-squad-name"
            className="h-10 w-full rounded-xl border border-black/10 bg-background px-3.5 text-sm outline-none focus:border-primary dark:border-white/15"
          />
          <input
            type="text"
            maxLength={24}
            placeholder="Your first name"
            value={memberNameInput}
            onChange={(e) =>
              setMemberNameInput(e.target.value.replace(/<[^>]*>/g, "").slice(0, 24))
            }
            data-testid="input-member-name"
            className="h-10 w-full rounded-xl border border-black/10 bg-background px-3.5 text-sm outline-none focus:border-primary dark:border-white/15"
          />
          {formError && <p className="text-xs text-destructive">{formError}</p>}
          <button
            type="submit"
            disabled={createSquad.isPending}
            data-testid="button-submit-create-squad"
            className="ease-quiet w-full rounded-full bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
          >
            {createSquad.isPending ? "Creating..." : "Create Khatam Circle"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleJoin} className="mt-4 space-y-3">
          <input
            type="text"
            maxLength={10}
            placeholder="Share code (e.g. NOOR24)"
            value={codeInput}
            onChange={(e) =>
              setCodeInput(
                e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
              )
            }
            data-testid="input-join-code"
            className="h-10 w-full rounded-xl border border-black/10 bg-background px-3.5 font-mono text-sm uppercase tracking-wider outline-none focus:border-primary dark:border-white/15"
          />
          <input
            type="text"
            maxLength={24}
            placeholder="Your first name"
            value={memberNameInput}
            onChange={(e) =>
              setMemberNameInput(e.target.value.replace(/<[^>]*>/g, "").slice(0, 24))
            }
            data-testid="input-join-member-name"
            className="h-10 w-full rounded-xl border border-black/10 bg-background px-3.5 text-sm outline-none focus:border-primary dark:border-white/15"
          />
          {formError && <p className="text-xs text-destructive">{formError}</p>}
          <button
            type="submit"
            disabled={joinSquad.isPending}
            data-testid="button-submit-join-squad"
            className="ease-quiet w-full rounded-full bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
          >
            {joinSquad.isPending ? "Joining..." : "Join circle"}
          </button>
        </form>
      )}
    </div>
  );

  if (!activeSquad) {
    return (
      <div className="rise space-y-5" data-testid="screen-squad-empty">
        <div className="px-1">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Khatam Circle · 2–30 Members
          </p>
          <h1 className="font-display mt-1 text-2xl sm:text-3xl">
            Finish a Khatam together.
          </h1>
          <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-muted-foreground">
            Create a private group for friends or family, share a join code, and track your collective Quran goal. Step in to cover a member's Ruku when their day gets busy.
          </p>
        </div>
        {renderCreateJoinCard(false)}
      </div>
    );
  }

  return (
    <div className="rise space-y-5" data-testid="screen-squad">
      {/* Centerpiece SVG Progress Ring Card */}
      <section className="rounded-2xl border border-black/8 bg-card p-4 dark:border-white/10 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            {activeSquad.name} · {paused ? "Streak frozen" : `${activeSquad.streakDays}-day streak`}
          </p>
          {!demo && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              data-testid="button-new-circle"
              className="ease-quiet inline-flex items-center gap-1 rounded-full border border-black/8 px-3 py-1 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground dark:border-white/10"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              New Circle
            </button>
          )}
        </div>

        <div className="mt-6 flex flex-col items-center text-center">
          <CenterpieceKhatamRing percent={activeSquad.khatamPercent} />
          <h1
            className="font-display mt-5 text-2xl sm:text-3xl"
            data-testid="text-khatam-heading"
          >
            Khatam Circle · {Math.round(activeSquad.khatamPercent)}% Complete
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {activeSquad.completedRukus} of {activeSquad.totalRukus} Rukus read together
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              data-testid="button-copy-squad-code"
              className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-black/8 bg-background px-3.5 py-1.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground dark:border-white/10"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                  Invite link copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Share code:{" "}
                  <span className="font-mono font-medium text-foreground">
                    {activeSquad.code}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              data-testid="button-squad-share-milestone"
              className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3.5 py-1.5 text-xs font-medium text-accent hover:bg-accent/15"
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Share Milestone
            </button>
          </div>
        </div>
      </section>

      {coverBanner && (
        <div
          className="rise flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-card px-5 py-3.5 text-sm"
          data-testid="banner-cover-notice"
        >
          <span>{coverBanner}</span>
          <button
            type="button"
            onClick={() => setCoverBanner(null)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Member Cards */}
      <section className="space-y-2.5" data-testid="list-squad-members">
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Circle Members ({activeSquad.members.length} of 30 max)
          </p>
          {activeSquad.members.length < 30 && (
            <button
              type="button"
              onClick={() => {
                setAddMemberError(null);
                setAddingMember((v) => !v);
              }}
              data-testid="button-toggle-add-member"
              className="ease-quiet inline-flex items-center gap-1 rounded-full border border-black/8 bg-card px-3 py-1 text-xs font-medium text-foreground hover:border-primary/40 dark:border-white/10"
            >
              <UserPlus className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              Add Member
            </button>
          )}
        </div>

        {addingMember && (
          <form
            onSubmit={handleAddMember}
            data-testid="form-add-member"
            className="rise flex flex-wrap items-center gap-2 rounded-2xl border border-primary/30 bg-card p-3.5"
          >
            <input
              type="text"
              maxLength={24}
              placeholder="Friend or family member's name"
              value={newMemberName}
              onChange={(e) =>
                setNewMemberName(
                  e.target.value.replace(/<[^>]*>/g, "").slice(0, 24),
                )
              }
              data-testid="input-add-member-name"
              className="h-9 min-w-[160px] flex-1 rounded-xl border border-black/10 bg-background px-3 text-sm outline-none focus:border-primary dark:border-white/15"
            />
            <button
              type="submit"
              disabled={joinSquad.isPending}
              data-testid="button-submit-add-member"
              className="ease-quiet h-9 rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
            >
              {joinSquad.isPending ? "Adding..." : "Add"}
            </button>
            {addMemberError && (
              <p className="w-full text-xs text-destructive">{addMemberError}</p>
            )}
          </form>
        )}
        {activeSquad.members.map((m) => {
          const isPending = m.status === "pending";
          const isDone = m.status === "done";
          const isCovered = m.status === "covered";
          const isPaused = m.status === "paused";

          return (
            <div
              key={m.id}
              data-testid={`row-squad-${m.name.toLowerCase()}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/8 bg-card px-4 py-3.5 dark:border-white/10 sm:px-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/8 bg-muted/60 text-xs font-medium dark:border-white/10">
                  {m.initials}
                </span>
                <div>
                  <p className="text-sm font-medium text-foreground">{m.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {isDone &&
                      `Read today${m.completedTodayAt ? ` · ${m.completedTodayAt}` : ""}`}
                    {isCovered && `Covered by ${m.coveredBy ?? "teammate"}`}
                    {isPaused && "Excused / travel pause"}
                    {isPending && "Has not read yet today"}
                  </p>
                </div>
              </div>

              {isPending ? (
                <button
                  type="button"
                  onClick={() => handleCover(m)}
                  disabled={coverRuku.isPending}
                  data-testid={`button-cover-${m.name.toLowerCase()}`}
                  className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-3.5 py-1.5 text-xs font-medium text-accent hover:bg-accent/15 disabled:opacity-50"
                >
                  <HandHelping className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Cover Ruku
                </button>
              ) : isDone || isCovered ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/8 px-3 py-1 text-xs font-medium text-primary">
                  <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {isCovered ? "Covered" : "Done"}
                </span>
              ) : isPaused ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs text-accent">
                  <PauseCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Paused
                </span>
              ) : null}
            </div>
          );
        })}
      </section>

      {/* Create / Join Drawer Modal */}
      {drawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={drawerTab === "create" ? "Create Khatam Circle" : "Join Khatam Circle"}
            data-testid="modal-circle-create-join"
            onClick={() => setDrawerOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto"
            >
              {renderCreateJoinCard(true)}
            </div>
          </div>,
          document.body,
        )}

      <StoryCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        payload={{ kind: "circle" }}
      />
    </div>
  );
}
