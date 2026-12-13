import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Link2,
  Settings2,
  Share2,
  Users,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetSquadQueryKey,
  useCheckInSquadMember,
  useCoverFriendRuku,
  useCreateSquad,
  useGetSquad,
  useJoinSquad,
  useManageCircle,
  useUpdateCirclePortion,
  type CirclePortionInput,
  type SquadDetail,
} from "@workspace/api-client-react";
import { AppSheet } from "@/components/app-sheet";
import {
  CircleManagement,
  type CircleAction,
} from "@/components/circle-management";
import { CircleMembers } from "@/components/circle-members";
import { GoalPicker } from "@/components/goal-picker";
import { JudgeTour } from "@/components/judge-tour";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StoryCardModal } from "@/components/story-card-modal";
import { useAppState } from "@/lib/app-state";
import { circleGoal, circleProgress } from "@/lib/circle-progress";
import { JUZ_NAMES } from "@/lib/quran-navigation";
import { cn } from "@/lib/utils";
import { goalLabel, type WirdGoal } from "@/lib/wird-goal";

const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-primary/60";
const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-45";
const quietButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:bg-muted disabled:opacity-45";
const panel = "rounded-2xl border border-border bg-card p-3.5";
const appendMember = (
  members: SquadDetail["members"],
  name: string,
  host = false,
  portions: SquadDetail["portions"] = [],
) => [
  ...members,
  {
    id:
      Math.max(
        0,
        ...members.map(({ id }) => id),
        ...(portions ?? []).flatMap(({ memberId, completedById }) => [
          memberId,
          completedById ?? 0,
        ]),
      ) + 1,
    name,
    initials: name.slice(0, 2).toUpperCase(),
    status: "pending" as const,
    coveredBy: null,
    completedTodayAt: null,
    rukusReadToday: 0,
    isHost: host,
  },
];

export function SquadScreen() {
  const {
    demo,
    demoSquad,
    setDemoSquad,
    demoMemberName,
    setDemoMemberName,
    squadCode,
    setSquadCode,
    memberCircleCode,
    circleMemberId,
    circleReaderKey,
    myName,
    setCircleMember,
    profileName,
    goal,
    openReader,
    completedParas,
    readingLog,
    todayKey,
    startTour,
    closeTour,
    tour,
  } = useAppState();
  const queryClient = useQueryClient();
  const queryKey = getGetSquadQueryKey(squadCode);
  const live = useGetSquad(squadCode, {
    query: {
      queryKey,
      enabled: !demo && !!squadCode,
      retry: false,
      refetchInterval: 12_000,
    },
  });
  const create = useCreateSquad();
  const join = useJoinSquad();
  const portion = useUpdateCirclePortion();
  const checkIn = useCheckInSquadMember();
  const cover = useCoverFriendRuku();
  const manage = useManageCircle();
  const [form, setForm] = useState<"create" | "join" | null>(null);
  const formGuide =
    form === "create"
      ? "circle-create"
      : form === "join"
        ? "circle-join"
        : null;
  useEffect(() => {
    if (demo && formGuide) startTour(formGuide);
  }, [demo, formGuide, startTour]);
  const [circleName, setCircleName] = useState("");
  const [displayName, setDisplayName] = useState(myName);
  const [joinCode, setJoinCode] = useState(squadCode);
  const [mode, setMode] = useState<"khatam" | "shared">("khatam");
  const [sharedGoal, setSharedGoal] = useState<WirdGoal>(goal);
  const [selectedPara, setSelectedPara] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [managementOpen, setManagementOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const deleted = !demo && live.error?.status === 404;
  const circle = demo ? demoSquad : deleted ? undefined : live.data;
  const me =
    demo || memberCircleCode === squadCode
      ? circle?.members.find(({ id, name }) =>
          demo || circleMemberId === undefined
            ? name.toLowerCase() ===
              (demo ? demoMemberName : myName).toLowerCase()
            : id === circleMemberId,
        )
      : undefined;
  const progress = circle && circleProgress(circle);
  const effectiveGoal = circle ? circleGoal(circle) : sharedGoal;
  const readToday = readingLog[todayKey]?.[effectiveGoal.unit]?.length ?? 0;
  const khatam = circle?.goalMode === "khatam";
  const claimed = circle?.portions ?? [];
  const nextPara =
    me &&
    claimed
      .filter(
        (value) => value.memberId === me.id && value.completedById === null,
      )
      .sort(
        (a, b) =>
          (b.versesRead ?? 0) - (a.versesRead ?? 0) ||
          a.juzNumber - b.juzNumber,
      )[0];
  const unclaimed = Array.from({ length: 30 }, (_, index) => index + 1).filter(
    (number) => !claimed.some(({ juzNumber }) => juzNumber === number),
  );
  const pending =
    create.isPending ||
    join.isPending ||
    portion.isPending ||
    checkIn.isPending ||
    cover.isPending;

  const saveCircle = (updated: SquadDetail) => {
    queryClient.setQueryData(getGetSquadQueryKey(updated.code), updated);
  };
  const openForm = (type: "create" | "join") => {
    setJoinCode(demo ? (circle?.code ?? "") : squadCode);
    setDisplayName(
      demo ? demoMemberName : (myName || profileName).slice(0, 24),
    );
    setError("");
    setForm(type);
  };
  const handleError = (cause: unknown) =>
    setError(
      cause instanceof Error
        ? cause.message
        : "Couldn’t update the Circle. Please try again.",
    );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const name = displayName
      .replace(/<[^>]*>/g, "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    try {
      if (demo) {
        if (form === "join" && (!circle || joinCode !== circle.code)) {
          throw new Error(
            "Use the sample Circle code or create a demo Circle.",
          );
        }
        setDemoMemberName(name);
        if (form === "create") {
          setDemoSquad({
            id: 0,
            name: circleName.trim(),
            code: "DEMO30",
            streakDays: 0,
            completedRukus: 0,
            totalRukus: 556,
            goalMode: mode,
            goal: mode === "shared" ? sharedGoal : { unit: "para", target: 30 },
            portions: [],
            members: appendMember([], name, true),
            completedUnits: 0,
            targetUnits: mode === "shared" ? sharedGoal.target : 30,
            khatamPercent: 0,
          });
        } else if (
          !circle?.members.some(
            (member) => member.name.toLowerCase() === name.toLowerCase(),
          )
        ) {
          setDemoSquad(
            (previous) =>
              previous && {
                ...previous,
                members: appendMember(
                  previous.members,
                  name,
                  false,
                  previous.portions,
                ),
              },
          );
        }
      } else {
        const updated =
          form === "create"
            ? await create.mutateAsync({
                data: {
                  squadName: circleName.trim(),
                  memberName: name,
                  readerKey: circleReaderKey,
                  goalMode: mode,
                  goal: mode === "shared" ? sharedGoal : undefined,
                },
              })
            : await join.mutateAsync({
                code: joinCode,
                data: { memberName: name, readerKey: circleReaderKey },
              });
        const viewer = updated.members.find(
          ({ id }) => id === updated.viewerMemberId,
        );
        setCircleMember(updated.code, viewer?.name ?? name, viewer?.id);
        setSquadCode(updated.code);
        saveCircle(updated);
      }
      setForm(null);
    } catch (cause) {
      handleError(cause);
    }
  }

  async function manageCircle(action: CircleAction) {
    if (!circle || !me) return;
    const departingId =
      action.action === "remove" ? action.targetMemberId : me.id;
    if (demo) {
      if (action.action === "delete") {
        setDemoSquad(null);
      } else {
        const members = circle.members.filter(({ id }) => id !== departingId);
        if (me.isHost && action.action === "leave" && members[0]) {
          members[0] = { ...members[0], isHost: true };
        }
        const portions = claimed.filter(
          ({ memberId, completedById }) =>
            memberId !== departingId || completedById !== null,
        );
        const targetUnits = khatam ? 30 : members.length * effectiveGoal.target;
        const completedUnits = khatam
          ? portions.filter(({ completedById }) => completedById !== null)
              .length
          : members.reduce(
              (total, member) =>
                total +
                Math.min(member.unitsReadToday ?? 0, effectiveGoal.target),
              0,
            );
        setDemoSquad({
          ...circle,
          members,
          portions,
          completedUnits,
          targetUnits,
          khatamPercent: targetUnits
            ? Math.round((100 * completedUnits) / targetUnits)
            : 0,
        });
      }
      if (action.action !== "remove") setDemoMemberName("");
    } else {
      const result = await manage.mutateAsync({
        code: circle.code,
        data: {
          memberId: me.id,
          readerKey: circleReaderKey,
          action: action.action,
          ...(action.action === "remove"
            ? { targetMemberId: departingId }
            : {}),
        },
      });
      await queryClient.cancelQueries({ queryKey });
      if (result.circle) {
        saveCircle(result.circle);
      } else {
        if (action.action === "delete")
          queryClient.removeQueries({ queryKey, exact: true });
        setCircleMember("", "");
        setSquadCode("");
      }
    }
    setSelectedPara("");
    setError("");
    setMessage(
      action.action === "delete"
        ? "Circle deleted."
        : action.action === "leave"
          ? "You left the Circle."
          : "Member removed from the Circle.",
    );
  }

  function openPara(number: number) {
    openReader("para", number);
    window.scrollTo({ top: 0 });
  }

  async function changePortion(
    juzNumber: number,
    action: CirclePortionInput["action"],
  ) {
    if (!circle || !me) return;
    setError("");
    try {
      if (demo) {
        const existing = claimed.find((value) => value.juzNumber === juzNumber);
        const portions =
          action === "claim" && !existing
            ? [...claimed, { juzNumber, memberId: me.id, completedById: null }]
            : claimed.map((value) =>
                value.juzNumber === juzNumber && action !== "claim"
                  ? { ...value, completedById: me.id }
                  : value,
              );
        const completedUnits = portions.filter(
          (value) => value.completedById !== null,
        ).length;
        setDemoSquad({
          ...circle,
          portions,
          completedUnits,
          khatamPercent: Math.round((completedUnits / 30) * 1000) / 10,
        });
      } else {
        saveCircle(
          await portion.mutateAsync({
            code: circle.code,
            data: {
              juzNumber,
              memberId: me.id,
              action,
              readerKey: circleReaderKey,
            },
          }),
        );
      }
      setSelectedPara("");
    } catch (cause) {
      handleError(cause);
    }
  }

  async function logReading(targetId?: number) {
    if (!circle || !me) return;
    setError("");
    try {
      if (demo) {
        const id = targetId ?? me.id;
        const count = targetId
          ? effectiveGoal.target
          : Math.min(readToday, effectiveGoal.target);
        const members = circle.members.map((member) =>
          member.id === id
            ? {
                ...member,
                unitsReadToday: count,
                status: targetId
                  ? ("covered" as const)
                  : count >= effectiveGoal.target
                    ? ("done" as const)
                    : ("pending" as const),
                coveredBy: targetId ? me.name : null,
              }
            : member,
        );
        const completedUnits = members.reduce(
          (total, member) => total + (member.unitsReadToday ?? 0),
          0,
        );
        const targetUnits = members.length * effectiveGoal.target;
        setDemoSquad({
          ...circle,
          members,
          completedUnits,
          targetUnits,
          khatamPercent: Math.round((completedUnits / targetUnits) * 100),
        });
      } else {
        const updated = targetId
          ? await cover.mutateAsync({
              code: circle.code,
              data: {
                targetMemberId: targetId,
                coveredByName: me.name,
                covererId: me.id,
                readerKey: circleReaderKey,
              },
            })
          : await checkIn.mutateAsync({
              code: circle.code,
              data: {
                memberId: me.id,
                readerKey: circleReaderKey,
                unitsRead: Math.min(readToday, effectiveGoal.target),
                status: readToday >= effectiveGoal.target ? "done" : "pending",
                rukusDelta:
                  circle.goalMode === "legacy" || !circle.goalMode
                    ? Math.min(readToday, 5)
                    : undefined,
              },
            });
        saveCircle(updated);
      }
      setMessage(
        targetId ? "Portion covered." : "Reading logged for your Circle.",
      );
    } catch (cause) {
      handleError(cause);
    }
  }

  async function copyInvite() {
    if (!circle) return;
    setError("");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("squad", circle.code);
      url.searchParams.set("tab", "circle");
      await navigator.clipboard.writeText(url.toString());
      setMessage("Invite link copied.");
    } catch {
      setError("Copy the join code shown on the card to invite someone.");
    }
  }

  const memberProgress = circle && (
    <CircleMembers
      key={circle.code}
      circle={circle}
      memberId={me?.id}
      refreshing={live.isFetching}
      onRefresh={
        demo
          ? undefined
          : () => {
              void live.refetch();
            }
      }
      onCover={(memberId) => {
        void logReading(memberId);
      }}
      pending={pending}
    />
  );

  return (
    <div className="space-y-3.5">
      {!circle || !progress ? (
        <section className={cn(panel, "p-4 sm:p-5")}>
          <span className="grid size-11 place-items-center rounded-xl bg-primary/8 text-primary">
            <Users className="size-5" />
          </span>
          <h1 className="font-display mt-3 text-4xl leading-none">
            Khatam Circle
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Make a private Circle for 2–30+ friends or family. Share a join
            code, split Paras or a daily goal, and cover each other’s portions
            when someone is busy.
          </p>
          {live.isFetching && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              Loading Circle…
            </p>
          )}
          {!demo && live.isError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {deleted
                ? "This Circle is no longer available."
                : "Couldn’t open that Circle. Check the join code and try again."}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openForm("create")}
              data-tour-target="circle-open-create"
              className={primaryButton}
            >
              Create Circle <ArrowRight className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => openForm("join")}
              data-tour-target="circle-open-join"
              className={quietButton}
            >
              Join with a code
            </button>
          </div>
        </section>
      ) : (
        <>
          <section
            data-tour-target="circle-progress"
            className="rounded-3xl border border-wird-cover bg-wird-cover p-4 text-cover-ink sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-cover-ink/75">
                  {khatam
                    ? "Complete Khatam"
                    : circle.goalMode === "shared"
                      ? "Shared daily goal"
                      : "Khatam Circle"}
                </p>
                <h1 className="font-display mt-1 break-words text-4xl leading-tight">
                  {circle.name}
                </h1>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {me && (
                  <button
                    type="button"
                    onClick={() => setManagementOpen(true)}
                    aria-label="Circle settings"
                    data-tour-target="circle-settings"
                    className="flex min-h-11 items-center gap-1.5 rounded-xl border border-white/25 px-2.5 text-xs font-semibold hover:bg-white/10"
                  >
                    <Settings2 className="size-4" aria-hidden="true" /> Settings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  aria-label="Share Circle card"
                  className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/25 hover:bg-white/10"
                >
                  <Share2 className="size-4" />
                </button>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between gap-2">
              <div>
                <p className="text-2xl font-bold leading-none tabular-nums">
                  {progress.percent}%
                </p>
                <p className="mt-1 text-sm text-cover-ink/85">
                  {progress.completed} / {progress.target}{" "}
                  {progress.unit.toLowerCase()}{" "}
                  {khatam ? "complete" : "read together"}
                </p>
              </div>
              <span className="text-xs text-cover-ink/85">
                {circle.members.length}{" "}
                {circle.members.length === 1 ? "member" : "members"}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Circle progress"
              aria-valuenow={progress.percent}
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20"
            >
              <div
                className="h-full rounded-full bg-wird-gold"
                style={{ width: progress.percent + "%" }}
              />
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="rounded-lg border border-white/25 px-3 py-2 font-mono text-xs tracking-widest">
                {circle.code}
              </span>
              {me ? (
                <button
                  type="button"
                  onClick={copyInvite}
                  data-tour-target="circle-invite"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-wird-gold px-3 text-xs font-bold text-wird-gold-ink hover:bg-wird-gold/90"
                >
                  <Link2 className="size-4" /> Copy invite
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openForm("join")}
                  className="min-h-10 rounded-lg bg-wird-gold px-3 text-xs font-bold text-wird-gold-ink"
                >
                  Join Circle
                </button>
              )}
            </div>
          </section>
          {!demo &&
            !me &&
            memberCircleCode === squadCode &&
            !!circleMemberId && (
              <p
                role="status"
                className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground"
              >
                You’re no longer a member of this Circle.
              </p>
            )}
          {nextPara && (
            <button
              type="button"
              onClick={() => openPara(nextPara.juzNumber)}
              className={cn(quietButton, "w-full justify-start px-4")}
            >
              <BookOpen className="size-4 text-primary" aria-hidden="true" />
              {nextPara.versesRead ? "Continue" : "Open"} your Para{" "}
              {nextPara.juzNumber}
              <ChevronRight
                className="ml-auto size-4 text-muted-foreground"
                aria-hidden="true"
              />
            </button>
          )}
          {khatam && memberProgress}
          {khatam ? (
            <section className={panel}>
              <h2
                data-tour-target="circle-assignments"
                className="font-display text-2xl"
              >
                Para assignments
              </h2>
              {me && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Mark ayat as read in your assigned Paras to share your
                  progress with the Circle.
                </p>
              )}
              {me && unclaimed.length > 0 && (
                <div className="mt-3 flex gap-2">
                  <Select value={selectedPara} onValueChange={setSelectedPara}>
                    <SelectTrigger
                      aria-label="Unclaimed Para"
                      className="h-11 min-w-0 flex-1 rounded-xl bg-background shadow-none"
                    >
                      <SelectValue placeholder="Choose an unclaimed Para" />
                    </SelectTrigger>
                    <SelectContent className="max-h-56">
                      {unclaimed.map((number) => (
                        <SelectItem key={number} value={String(number)}>
                          Para {number} · {JUZ_NAMES[number - 1]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <button
                    type="button"
                    disabled={!selectedPara || pending}
                    onClick={() => changePortion(Number(selectedPara), "claim")}
                    className={primaryButton}
                  >
                    Claim
                  </button>
                </div>
              )}
              {claimed.length === 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  No Paras claimed yet.
                </p>
              )}
              <ul className="mt-2 divide-y divide-border">
                {[...claimed]
                  .sort((a, b) => a.juzNumber - b.juzNumber)
                  .map((value) => {
                    const owner = circle.members.find(
                      ({ id }) => id === value.memberId,
                    );
                    const reader = circle.members.find(
                      ({ id }) => id === value.completedById,
                    );
                    const isMine = me?.id === value.memberId;
                    const completed = value.completedById !== null;
                    const label = reader
                      ? reader.id === value.memberId
                        ? "Complete"
                        : "Covered by " + reader.name
                      : completed
                        ? "Completed by a former member"
                        : isMine
                          ? "Your portion"
                          : (owner?.name ?? "Claimed");
                    const readingProgress =
                      !completed && value.versesRead && value.verseCount
                        ? ` · ${value.versesRead} / ${value.verseCount} ayat read`
                        : "";
                    return (
                      <li
                        key={value.juzNumber}
                        className="flex flex-wrap items-center gap-x-2 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => openPara(value.juzNumber)}
                          className="group flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-left hover:text-primary"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/8 text-xs font-bold text-primary">
                            {completed ? (
                              <Check className="size-4" />
                            ) : (
                              value.juzNumber
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">
                              Para {value.juzNumber} ·{" "}
                              {JUZ_NAMES[value.juzNumber - 1]}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {label}
                              {readingProgress}
                            </span>
                          </span>
                          <ChevronRight className="ml-auto size-4 shrink-0" />
                        </button>
                        {me &&
                          !completed &&
                          completedParas.includes(value.juzNumber) && (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                changePortion(
                                  value.juzNumber,
                                  isMine ? "complete" : "cover",
                                )
                              }
                              className={quietButton}
                            >
                              {isMine ? "Log completion" : "Cover portion"}
                            </button>
                          )}
                      </li>
                    );
                  })}
              </ul>
            </section>
          ) : (
            <section className={panel}>
              <h2
                data-tour-target="circle-shared-goal"
                className="font-display text-2xl"
              >
                Today’s shared reading
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {goalLabel(effectiveGoal)} per member
              </p>
              {circle.goalMode === "shared" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Reading you mark in the reader updates your Circle
                  automatically.
                </p>
              )}
              {me && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={quietButton}
                    onClick={() => {
                      openReader(
                        effectiveGoal.unit === "ayah"
                          ? "surah"
                          : effectiveGoal.unit,
                      );
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    <BookOpen className="size-4" /> Open reader
                  </button>
                  <button
                    type="button"
                    className={primaryButton}
                    disabled={
                      pending ||
                      !readToday ||
                      me.status === "done" ||
                      me.status === "covered" ||
                      readToday <= (me.unitsReadToday ?? 0)
                    }
                    onClick={() => logReading()}
                  >
                    Log reading ({readToday})
                  </button>
                </div>
              )}
            </section>
          )}
          {!khatam && memberProgress}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={quietButton}
              onClick={() => openForm("create")}
            >
              Create another Circle
            </button>
            <button
              type="button"
              className={quietButton}
              onClick={() => openForm("join")}
            >
              Join with a code
            </button>
          </div>
        </>
      )}
      {message && (
        <p role="status" className="text-sm text-primary">
          {message}
        </p>
      )}
      {error && !form && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {managementOpen && circle && me && (
        <CircleManagement
          circle={circle}
          member={me}
          demo={demo}
          onClose={() => setManagementOpen(false)}
          onAction={manageCircle}
        />
      )}
      <AppSheet
        open={!!form}
        onOpenChange={(open) => {
          if (!open) {
            if (formGuide && tour === formGuide) closeTour();
            setForm(null);
          }
        }}
        title={form === "join" ? "Join a Circle" : "Create a Circle"}
      >
        <form
          onSubmit={submit}
          className="space-y-3.5 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5"
        >
          <label className="block text-sm font-semibold">
            {form === "create" ? "Circle name" : "Join code"}
            {form === "create" ? (
              <input
                required
                minLength={2}
                maxLength={32}
                value={circleName}
                onChange={(event) => setCircleName(event.target.value)}
                data-tour-target="circle-create-name"
                className={cn(inputClass, "mt-1")}
                placeholder="Fajr Circle"
              />
            ) : (
              <input
                required
                minLength={6}
                maxLength={10}
                value={joinCode}
                onChange={(event) =>
                  setJoinCode(
                    event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                  )
                }
                data-tour-target="circle-join-code"
                className={cn(inputClass, "mt-1 font-mono")}
                placeholder="Enter the shared code"
              />
            )}
          </label>
          <label className="block text-sm font-semibold">
            Your display name
            <input
              required
              maxLength={24}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              data-tour-target="circle-join-name"
              className={cn(inputClass, "mt-1")}
              autoComplete="nickname"
            />
          </label>
          <p className="text-xs text-muted-foreground">
            People with the Circle invite can see your display name and Circle
            reading totals.
          </p>
          {form === "create" && (
            <div className="space-y-2">
              <label
                htmlFor="circle-goal-mode"
                className="block text-sm font-semibold"
              >
                Circle goal mode
              </label>
              <Select
                value={mode}
                onValueChange={(value: "khatam" | "shared") => setMode(value)}
              >
                <SelectTrigger
                  id="circle-goal-mode"
                  data-tour-target="circle-create-mode"
                  className="h-11 rounded-xl border-border bg-background shadow-none"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[60] rounded-xl bg-card">
                  <SelectItem value="khatam">
                    Complete Khatam (30 Paras)
                  </SelectItem>
                  <SelectItem value="shared">Shared Daily Goal</SelectItem>
                </SelectContent>
              </Select>
              {mode === "shared" ? (
                <GoalPicker
                  value={sharedGoal}
                  onChange={setSharedGoal}
                  includeThreePages
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  Members claim Paras and read them together toward one Khatam.
                </p>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            data-tour-target={
              form === "create" ? "circle-create-submit" : "circle-join-submit"
            }
            className={cn(primaryButton, "w-full")}
          >
            {form === "create" ? "Create Circle" : "Join Circle"}
          </button>
        </form>
        {formGuide && tour === formGuide && <JudgeTour />}
      </AppSheet>
      {tour === "squad" && <JudgeTour circleMode={circle ? circle.goalMode ?? "legacy" : undefined} />}
      <StoryCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        payload={{ kind: "circle" }}
      />
    </div>
  );
}
