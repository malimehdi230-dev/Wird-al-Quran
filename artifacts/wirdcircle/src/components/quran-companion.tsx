import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  BookOpenText,
  Compass,
  LoaderCircle,
} from "lucide-react";
import { AppSheet } from "@/components/app-sheet";
import type { QuranVerse } from "@workspace/api-client-react";
import {
  answerDemoQuestion,
  type CompanionCitation as Citation,
  type CompanionPassage,
  type CompanionReply as Reply,
  type CompanionScope as Scope,
  type TafsirExcerpt,
} from "@/lib/demo-companion";
import { cn } from "@/lib/utils";

interface Exchange {
  id: number;
  question: string;
  scope: CompanionPassage | null;
  context: Scope | null;
  reply?: Reply;
  error?: string;
}

const MAX_QUESTION = 360;
let demoLookupPausedUntil = 0;
const STARTERS = {
  focused: ["Show tafsir of this ayah", "Show me the translation of this ayah", "How do I pronounce this ayah?"],
  passage: ["What is this passage about?", "Show tafsir of this passage"],
  all: [
    "What does the Quran say about patience?",
    "Explain 2:255",
    "How many Surahs are in the Quran?",
  ],
};

function sameScope(a: Scope | null, b: Scope | null) {
  return (
    a?.mode === b?.mode && a?.number === b?.number && a?.focus === b?.focus
  );
}

function Sources({
  reply,
  onCitation,
}: {
  reply: Reply;
  onCitation: (citation: Citation) => void;
}) {
  if (!reply.citations.length) return null;
  return (
    <div className="mt-3 space-y-2">
      <details className="group rounded-xl border border-border bg-card text-foreground">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
          <BookOpen className="size-4" aria-hidden="true" />
          {reply.citations.length === 1
            ? `Ayah ${reply.citations[0].verseKey}`
            : `Ayah references (${reply.citations.length})`}
          <ArrowRight
            className="ml-auto size-4 transition-transform group-open:rotate-90"
            aria-hidden="true"
          />
        </summary>
        <div className="divide-y divide-border border-t border-border">
          {reply.citations.map((citation) => (
            <div key={citation.verseKey} className="px-3 pb-3">
              <button
                type="button"
                onClick={() => onCitation(citation)}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                aria-label={`Open ayah ${citation.verseKey} in Read`}
              >
                {citation.verseKey}{" "}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
              {citation.textUthmani && (
                <p
                  lang="ar"
                  dir="rtl"
                  translate="no"
                  className="font-quran text-[1.4rem] leading-[1.85]"
                >
                  {citation.textUthmani}
                </p>
              )}
              {citation.translation && (
                <>
                  <p className="mt-2 text-sm leading-relaxed">
                    {citation.translation}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {citation.translationName}
                  </p>
                </>
              )}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

function Commentary({ entries }: { entries: TafsirExcerpt[] }) {
  if (!entries.length) return null;
  return (
    <div className="mt-3 space-y-2">
      {entries.map((entry, index) => (
        <details
          key={entry.verseKey}
          open={index === 0}
          className="group rounded-xl border border-primary/15 bg-primary/5"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
            <BookOpenText className="size-4 shrink-0" aria-hidden="true" />
            {entry.source} · {entry.verseKey}
            <ArrowRight
              className="ml-auto size-4 shrink-0 transition-transform group-open:rotate-90"
              aria-hidden="true"
            />
          </summary>
          <p
            dir="auto"
            lang={entry.lang}
            className="whitespace-pre-line break-words border-t border-primary/10 px-3 py-3 leading-relaxed"
          >
            {entry.text}
          </p>
          <a
            href={entry.sourceUrl ?? `https://quran.com/${encodeURIComponent(entry.verseKey)}/tafsirs/en-tafisr-ibn-kathir`}
            target="_blank"
            rel="noreferrer"
            className="ml-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            {entry.sourceUrl ? "Open tafsir source" : "Read full tafsir"}{" "}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
        </details>
      ))}
    </div>
  );
}

export function QuranCompanion({
  passage,
  demoVerses,
  onClose,
  onCitation,
}: {
  passage: CompanionPassage;
  demoVerses?: readonly QuranVerse[];
  onClose: () => void;
  onCitation: (citation: Citation) => void;
}) {
  const [acrossQuran, setAcrossQuran] = useState(false);
  const [draft, setDraft] = useState("");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [pending, setPending] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  const request = useRef<AbortController | null>(null);
  const nextId = useRef(0);
  const scroll = useRef<HTMLDivElement>(null);
  const lastExchange = useRef<HTMLDivElement>(null);
  const currentScopeLabel = passage.focus ? "This ayah" : "This passage";
  const scope = acrossQuran ? null : passage;
  const wait = Math.max(0, Math.ceil((cooldownUntil - now) / 1_000));
  const starterKey = acrossQuran
    ? "all"
    : passage.focus
      ? "focused"
      : "passage";
  const disabled = pending || wait > 0;

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!wait) return;
    const tick = window.setTimeout(
      () => setNow(Date.now()),
      wait > 60 ? Math.min(60, wait - 60) * 1_000 : 1_000,
    );
    return () => window.clearTimeout(tick);
  }, [now, wait]);

  const lastId = exchanges.at(-1)?.id;
  useEffect(() => {
    if (lastId && scroll.current && lastExchange.current) {
      scroll.current.scrollTo({
        top: Math.max(0, lastExchange.current.offsetTop - 12),
      });
    }
  }, [lastId]);

  async function ask(
    question: string,
    questionScope: CompanionPassage | null,
    context = [...exchanges]
      .reverse()
      .find(
        (item) => sameScope(item.scope, questionScope) && item.reply?.subject,
      )?.reply?.subject ?? null,
  ) {
    const input = question.trim();
    if (
      request.current ||
      wait ||
      input.length < 2 ||
      input.length > MAX_QUESTION
    )
      return;
    const id = ++nextId.current;
    const demoReply = demoVerses
      ? answerDemoQuestion(input, questionScope, context, demoVerses)
      : undefined;
    setExchanges((items) => [
      ...items.slice(-11),
      { id, question: input, scope: questionScope, context, reply: demoReply },
    ]);
    setDraft("");
    if (
      demoReply &&
      (demoReply.catalogAnswer || Date.now() < demoLookupPausedUntil)
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    function resolve(result: Pick<Exchange, "reply" | "error">) {
      setExchanges((items) =>
        items.map((item) => (item.id === id ? { ...item, ...result } : item)),
      );
    }
    function settle(error?: string) {
      if (demoReply) {
        resolve({ reply: demoReply });
      } else {
        resolve({
          error: error ?? "The companion couldn’t answer right now.",
        });
      }
    }

    try {
      const response = await fetch("/api/companion/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(32_000),
        ]),
        body: JSON.stringify({
          question: input,
          context: context ?? undefined,
          demo: demoVerses ? true : undefined,
          scope: questionScope && {
            mode: questionScope.mode,
            number: questionScope.number,
            focus: questionScope.focus,
          },
        }),
      });
      if (response.status === 429) {
        const limit = (await response.json().catch(() => ({}))) as {
          error?: string;
          retryAfter?: number;
        };
        const retry = Number(
          response.headers.get("Retry-After") ?? limit.retryAfter,
        );
        const current = Date.now();
        const retryAt =
          current +
          (Number.isFinite(retry) && retry > 0 ? Math.min(retry, 86_400) : 60) *
            1_000;
        if (demoReply) {
          demoLookupPausedUntil = retryAt;
          return;
        }
        setNow(current);
        setCooldownUntil(retryAt);
        settle(limit.error || "The Companion has reached its message limit.");
        return;
      }
      const data = (await response.json()) as Reply | { error: string };
      if (!response.ok || !("citations" in data)) {
        settle(
          "error" in data
            ? data.error
            : "The companion couldn’t answer right now.",
        );
        return;
      }
      resolve({
        reply:
          demoReply?.kind === "answer" && data.kind !== "answer"
            ? demoReply
            : data,
      });
    } catch {
      if (!controller.signal.aborted)
        settle(
          "The connection was interrupted. Try sending your question again.",
        );
    } finally {
      if (!controller.signal.aborted) setPending(false);
      request.current = null;
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(draft, scope);
  }

  return (
    <AppSheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Quran Companion"
      titleClassName="text-[1.45rem] sm:text-3xl"
      description={
        demoVerses
          ? "Explore sample answers and the passage open in your reader."
          : "Ask about a Surah, a passage, or the Quran."
      }
      tall
      testId="quran-companion-read"
      width="max-w-[36rem]"
    >
      <div className="shrink-0 border-b border-border bg-background px-4 py-3 sm:px-5">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Question scope"
        >
          {[false, true].map((across) => (
            <button
              key={String(across)}
              type="button"
              aria-pressed={acrossQuran === across}
              onClick={() => setAcrossQuran(across)}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold",
                acrossQuran === across
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {across ? (
                <Compass className="size-3.5" aria-hidden="true" />
              ) : (
                <BookOpen className="size-3.5" aria-hidden="true" />
              )}
              {across ? "Across the Quran" : currentScopeLabel}
            </button>
          ))}
        </div>
        {!acrossQuran && (
          <p className="mt-2 break-words text-xs text-muted-foreground">
            {passage.label}
          </p>
        )}
      </div>

      <div
        ref={scroll}
        role="log"
        aria-label="Quran Companion conversation"
        className="relative min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-background/55 p-4 sm:p-5"
      >
        {!exchanges.length && (
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <BookOpenText
              className="mb-2 size-6 text-primary"
              aria-hidden="true"
            />
            <p className="font-display text-2xl leading-tight">
              {acrossQuran
                ? "What would you like to explore?"
                : passage.focus
                  ? "Take a closer look"
                  : "Read with understanding"}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Ask about a Surah, read tafsir, or explore a Quranic theme.
            </p>
            <div className="mt-4 space-y-2">
              {STARTERS[starterKey].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  disabled={disabled}
                  onClick={() => void ask(starter, scope)}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-left text-sm hover:border-primary/40 disabled:opacity-50"
                >
                  {starter}{" "}
                  <ArrowRight
                    className="size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
        {exchanges.map((exchange, index) => (
          <div
            key={exchange.id}
            ref={index === exchanges.length - 1 ? lastExchange : undefined}
            className="space-y-2.5"
          >
            <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-primary-foreground">
              <p className="text-[11px] font-medium text-primary-foreground/80">
                {exchange.scope?.label ?? "Across the Quran"}
              </p>
              <p
                dir="auto"
                className="mt-0.5 break-words text-sm leading-relaxed"
              >
                {exchange.question}
              </p>
            </div>
            <div className="mr-auto w-fit max-w-[96%] rounded-2xl rounded-bl-md border border-border bg-card px-3.5 py-3 text-sm leading-relaxed">
              {exchange.reply ? (
                <>
                  <p dir="auto" className="whitespace-pre-line">{exchange.reply.text}</p>
                  {exchange.reply.source && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {exchange.reply.source}
                    </p>
                  )}
                  <Commentary
                    entries={
                      exchange.reply.commentary?.length
                        ? exchange.reply.commentary
                        : exchange.reply.tafsir
                          ? [exchange.reply.tafsir]
                          : []
                    }
                  />
                  <Sources reply={exchange.reply} onCitation={onCitation} />
                </>
              ) : exchange.error ? (
                <>
                  <p>{exchange.error}</p>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      void ask(
                        exchange.question,
                        exchange.scope,
                        exchange.context,
                      )
                    }
                    className="mt-1 min-h-10 font-semibold text-primary hover:underline disabled:opacity-50"
                  >
                    Retry question
                  </button>
                </>
              ) : (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <LoaderCircle
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Looking up Quran sources…
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={submit}
        className="shrink-0 border-t border-border bg-card px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-5"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-border bg-background p-1.5 focus-within:border-primary/60">
          <label htmlFor="companion-message" className="sr-only">
            Ask a Quran question
          </label>
          <textarea
            data-sheet-focus
            id="companion-message"
            dir="auto"
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            maxLength={MAX_QUESTION}
            placeholder={
              acrossQuran
                ? "Ask about the Quran…"
                : passage.focus
                  ? "Ask about this ayah…"
                  : "Ask about this passage…"
            }
            className="field-sizing-content min-h-10 max-h-28 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-2 py-2 text-base leading-6 outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            aria-label="Send question"
            disabled={disabled || draft.trim().length < 2}
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
          >
            <ArrowUp className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 px-1 text-xs text-muted-foreground">
          {wait > 0
            ? wait >= 3_600
              ? `Try again ${new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(cooldownUntil)}.`
              : wait > 60
                ? `Try again in about ${Math.ceil(wait / 60)} min.`
                : `Try again in ${wait}s.`
            : demoVerses
              ? "Judge Demo Mode · Sample Companion answers"
              : "Quran sources provided by Quran Foundation."}
        </p>
      </form>
    </AppSheet>
  );
}
