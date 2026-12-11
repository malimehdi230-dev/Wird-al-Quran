import { useEffect, useState } from "react";
import {
  Check,
  Circle,
  Copy,
  HandHelping,
  PauseCircle,
  UserPlus,
  Users,
} from "lucide-react";
import {
  useCreateSquad,
  useGetSquad,
  useJoinSquad,
  useCoverFriendRuku,
  getGetSquadQueryKey,
  type SquadDetail,
  type SquadMember,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppState } from "@/lib/app-state";
import { cn } from "@/lib/utils";

const INITIAL_DEMO_SQUAD: SquadDetail = {
  id: 0,
  code: "NOOR24",
  name: "Fajr Circle",
  streakDays: 6,
  completedRukus: 134,
  totalRukus: 556,
  khatamPercent: 24.1,
  members: [
    {
      id: 1,
      name: "Ali",
      initials: "AL",
      status: "done",
      coveredBy: null,
      completedTodayAt: "6:40 am",
      rukusReadToday: 2,
      isHost: true,
    },
    {
      id: 2,
      name: "Hamza",
      initials: "HM",
      status: "done",
      coveredBy: null,
      completedTodayAt: "7:12 am",
      rukusReadToday: 2,
      isHost: false,
    },
    {
      id: 3,
      name: "Zainab",
      initials: "ZN",
      status: "done",
      coveredBy: null,
      completedTodayAt: "8:05 am",
      rukusReadToday: 2,
      isHost: false,
    },
    {
      id: 4,
      name: "Omar",
      initials: "OM",
      status: "pending",
      coveredBy: null,
      completedTodayAt: null,
      rukusReadToday: 0,
      isHost: false,
    },
  ],
};

function KhatamRing({ percent }: { percent: number }) {
  const clamped = Math.min(100, Math.max(0, percent));
  const size = 84;
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-[84px] w-[84px] shrink-0 items-center justify-center">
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
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="ease-quiet text-primary"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl leading-none text-foreground" data-testid="text-khatam-percent">
          {Math.round(clamped)}%
        </span>
      </div>
    </div>
  );
}

interface SquadKhatamProps {
  paused: boolean;
  onCoverActivated?: (memberName: string) => void;
  onActiveSquadChange?: (info: { code: string; memberId: number | null; memberName: string } | null) => void;
}

export function SquadKhatam({
  paused,
  onCoverActivated,
  onActiveSquadChange,
}: SquadKhatamProps) {
  const { demo } = useAppState();
  const queryClient = useQueryClient();

  const [demoSquad, setDemoSquad] = useState<SquadDetail>(INITIAL_DEMO_SQUAD);
  const [squadCode, setSquadCode] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    const urlCode = new URLSearchParams(window.location.search).get("squad");
    if (urlCode) return urlCode.trim().toUpperCase();
    return localStorage.getItem("wc-squad-code") ?? "";
  });
  const [myName, setMyName] = useState<string>(() =>
    typeof window !== "undefined" ? localStorage.getItem("wc-member-name") ?? "" : "",
  );
  const [formMode, setFormMode] = useState<"idle" | "create" | "join">("idle");
  const [squadNameInput, setSquadNameInput] = useState("");
  const [memberNameInput, setMemberNameInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const liveSquadQ = useGetSquad(squadCode, {
    query: {
      enabled: !demo && squadCode.length >= 4,
      queryKey: getGetSquadQueryKey(squadCode),
      retry: false,
    },
  });

  const createSquad = useCreateSquad();
  const joinSquad = useJoinSquad();
  const coverRuku = useCoverFriendRuku();

  useEffect(() => {
    if (demo) {
      setDemoSquad(INITIAL_DEMO_SQUAD);
    }
  }, [demo]);

  useEffect(() => {
    if (typeof window === "undefined" || demo) return;
    const url = new URL(window.location.href);
    if (squadCode) {
      url.searchParams.set("squad", squadCode);
      localStorage.setItem("wc-squad-code", squadCode);
    } else {
      url.searchParams.delete("squad");
      localStorage.removeItem("wc-squad-code");
    }
    window.history.replaceState({}, "", url.toString());
  }, [squadCode, demo]);

  const activeSquad: SquadDetail | null = demo
    ? demoSquad
    : liveSquadQ.data ?? null;

  useEffect(() => {
    if (!onActiveSquadChange) return;
    if (demo || !activeSquad) {
      onActiveSquadChange(null);
      return;
    }
    const me =
      activeSquad.members.find(
        (m) => m.name.toLowerCase() === myName.trim().toLowerCase(),
      ) ?? activeSquad.members[0];
    onActiveSquadChange({
      code: activeSquad.code,
      memberId: me?.id ?? null,
      memberName: me?.name ?? myName,
    });
  }, [demo, activeSquad, myName, onActiveSquadChange]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!squadNameInput.trim() || !memberNameInput.trim()) {
      setFormError("Enter a circle name and your first name.");
      return;
    }
    try {
      const created = await createSquad.mutateAsync({
        data: {
          squadName: squadNameInput.trim(),
          memberName: memberNameInput.trim(),
        },
      });
      setMyName(memberNameInput.trim());
      localStorage.setItem("wc-member-name", memberNameInput.trim());
      setSquadCode(created.code);
      queryClient.setQueryData(getGetSquadQueryKey(created.code), created);
      setFormMode("idle");
      setSquadNameInput("");
      setMemberNameInput("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create circle.");
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanedCode = codeInput.trim().toUpperCase();
    if (cleanedCode.length < 4 || !memberNameInput.trim()) {
      setFormError("Enter a valid circle code and your first name.");
      return;
    }
    try {
      const joined = await joinSquad.mutateAsync({
        code: cleanedCode,
        data: { memberName: memberNameInput.trim() },
      });
      setMyName(memberNameInput.trim());
      localStorage.setItem("wc-member-name", memberNameInput.trim());
      setSquadCode(joined.code);
      queryClient.setQueryData(getGetSquadQueryKey(joined.code), joined);
      setFormMode("idle");
      setCodeInput("");
      setMemberNameInput("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not join circle.");
    }
  };

  const handleCoverFriend = async (member: SquadMember) => {
    if (demo) {
      setDemoSquad((prev) => {
        const alreadyCovered = prev.members.find((m) => m.id === member.id)?.status !== "pending";
        if (alreadyCovered) return prev;
        const nextRukus = Math.min(prev.totalRukus, prev.completedRukus + 1);
        const nextPercent = Math.round((nextRukus / prev.totalRukus) * 1000) / 10;
        const updatedMembers = prev.members.map((m) =>
          m.id === member.id
            ? {
                ...m,
                status: "covered" as const,
                coveredBy: "Ali",
                completedTodayAt: "Just now",
              }
            : m,
        );
        const allAccountedFor = updatedMembers.every((m) => m.status !== "pending");
        return {
          ...prev,
          completedRukus: nextRukus,
          khatamPercent: nextPercent,
          streakDays: allAccountedFor ? prev.streakDays + 1 : prev.streakDays,
          members: updatedMembers,
        };
      });
      onCoverActivated?.(member.name);
      return;
    }

    if (!activeSquad) return;
    const coverer = myName.trim() || activeSquad.members[0]?.name || "Teammate";
    const updated = await coverRuku.mutateAsync({
      code: activeSquad.code,
      data: {
        targetMemberId: member.id,
        coveredByName: coverer,
      },
    });
    queryClient.setQueryData(getGetSquadQueryKey(activeSquad.code), updated);
    onCoverActivated?.(member.name);
  };

  const handleCopyShare = () => {
    if (!activeSquad || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("squad", activeSquad.code);
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!activeSquad) {
    return (
      <section
        className="rounded-xl border border-dashed border-border bg-card/50 p-6 sm:p-8"
        data-testid="section-squad-empty"
      >
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Khatam Circle · 2–30 Members
        </p>
        <h2 className="font-display mt-2 text-3xl">
          Read alone, or finish a Khatam together.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Create a private group for friends or family, share a join code, and track a shared Quran goal. Cover a member's Ruku when their day gets busy.
        </p>

        {formMode === "idle" ? (
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              onClick={() => {
                setFormError(null);
                setFormMode("create");
              }}
              data-testid="button-open-create-squad"
              className="ease-quiet inline-flex items-center gap-2 rounded-full border border-primary bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-90"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.5} />
              Create a Khatam Circle
            </button>
            <button
              onClick={() => {
                setFormError(null);
                setFormMode("join");
              }}
              data-testid="button-open-join-squad"
              className="ease-quiet inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground hover:border-primary/40"
            >
              <Users className="h-4 w-4" strokeWidth={1.5} />
              Join with code
            </button>
          </div>
        ) : formMode === "create" ? (
          <form onSubmit={handleCreate} className="mt-5 space-y-3" data-testid="form-create-squad">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                maxLength={32}
                placeholder="Circle name (e.g. Fajr Circle)"
                value={squadNameInput}
                onChange={(e) => setSquadNameInput(e.target.value.replace(/<[^>]*>/g, "").slice(0, 32))}
                data-testid="input-squad-name"
                className="h-10 rounded-lg border border-border bg-card px-3.5 text-sm outline-none focus:border-primary"
              />
              <input
                type="text"
                maxLength={24}
                placeholder="Your first name"
                value={memberNameInput}
                onChange={(e) => setMemberNameInput(e.target.value.replace(/<[^>]*>/g, "").slice(0, 24))}
                data-testid="input-member-name"
                className="h-10 rounded-lg border border-border bg-card px-3.5 text-sm outline-none focus:border-primary"
              />
            </div>
            {formError && <p className="text-xs text-destructive">{formError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={createSquad.isPending}
                data-testid="button-submit-create-squad"
                className="ease-quiet rounded-full border border-primary bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
              >
                {createSquad.isPending ? "Creating..." : "Create circle"}
              </button>
              <button
                type="button"
                onClick={() => setFormMode("idle")}
                className="ease-quiet rounded-full border border-border px-4 py-2 text-sm text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="mt-5 space-y-3" data-testid="form-join-squad">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                maxLength={10}
                placeholder="Share code (e.g. NOOR24)"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))}
                data-testid="input-join-code"
                className="h-10 rounded-lg border border-border bg-card px-3.5 font-mono text-sm uppercase tracking-wider outline-none focus:border-primary"
              />
              <input
                type="text"
                maxLength={24}
                placeholder="Your first name"
                value={memberNameInput}
                onChange={(e) => setMemberNameInput(e.target.value.replace(/<[^>]*>/g, "").slice(0, 24))}
                data-testid="input-join-member-name"
                className="h-10 rounded-lg border border-border bg-card px-3.5 text-sm outline-none focus:border-primary"
              />
            </div>
            {formError && <p className="text-xs text-destructive">{formError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={joinSquad.isPending}
                data-testid="button-submit-join-squad"
                className="ease-quiet rounded-full border border-primary bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
              >
                {joinSquad.isPending ? "Joining..." : "Join circle"}
              </button>
              <button
                type="button"
                onClick={() => setFormMode("idle")}
                className="ease-quiet rounded-full border border-border px-4 py-2 text-sm text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    );
  }

  return (
    <section
      className="rise rounded-xl border border-border bg-card"
      data-testid="section-squad"
    >
      <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-center gap-5">
          <KhatamRing percent={activeSquad.khatamPercent} />
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Khatam Circle · {activeSquad.name}
            </p>
            <h2 className="font-display mt-1 text-2xl sm:text-3xl" data-testid="text-khatam-heading">
              Khatam Circle: {Math.round(activeSquad.khatamPercent)}% Complete
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {activeSquad.completedRukus} of {activeSquad.totalRukus} Rukus read together
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end">
          <div className="text-left sm:text-right">
            <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              {paused ? "Streak frozen" : "Circle streak"}
            </p>
            <p className="font-display text-2xl leading-tight" data-testid="text-streak">
              {activeSquad.streakDays} days
            </p>
          </div>
          <button
            onClick={handleCopyShare}
            data-testid="button-copy-squad-code"
            className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                Link copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                Code: <span className="font-mono text-foreground">{activeSquad.code}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <ul className="border-t border-border">
        {activeSquad.members.map((m) => {
          const isPending = m.status === "pending";
          const isDone = m.status === "done";
          const isCovered = m.status === "covered";
          const isPaused = m.status === "paused";

          return (
            <li
              key={m.id}
              className="flex flex-wrap items-center gap-3 border-b border-border px-6 py-3.5 last:border-0 sm:px-8"
              data-testid={`row-squad-${m.name.toLowerCase()}`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted/60 text-xs font-medium">
                {m.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{m.name}</p>
                <p className="text-xs text-muted-foreground">
                  {isDone && `Read today${m.completedTodayAt ? ` · ${m.completedTodayAt}` : ""}`}
                  {isCovered && `Ruku covered by ${m.coveredBy ?? "teammate"}`}
                  {isPaused && "Excused / travel pause"}
                  {isPending && "Has not read yet today"}
                </p>
              </div>

              {isPending ? (
                <button
                  onClick={() => handleCoverFriend(m)}
                  disabled={coverRuku.isPending}
                  data-testid={`button-cover-${m.name.toLowerCase()}`}
                  className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/15 disabled:opacity-50"
                >
                  <HandHelping className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Cover {m.name}'s Ruku
                </button>
              ) : isDone || isCovered ? (
                <span className="inline-flex items-center gap-1 text-xs text-primary">
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  {isCovered ? "Covered" : "Done"}
                </span>
              ) : isPaused ? (
                <span className="inline-flex items-center gap-1 text-xs text-accent">
                  <PauseCircle className="h-4 w-4" strokeWidth={1.5} />
                  Paused
                </span>
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground/40" strokeWidth={1.5} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
