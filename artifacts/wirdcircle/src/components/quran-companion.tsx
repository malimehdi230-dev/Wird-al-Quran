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
import { cn } from "@/lib/utils";
import type { ReaderMode } from "@/lib/wird-goal";

export interface CompanionPassage {
  mode: ReaderMode;
  number: number;
  label: string;
  focus?: string;
}

interface Citation {
  verseKey: string;
  chapterId: number;
  textUthmani: string;
  translation: string;
  translationName: string;
}

interface Reply {
  kind: "answer" | "redirect" | "clarify";
  text: string;
  citations: Citation[];
  tafsir?: { text: string; source: string; verseKey: string };
}

interface Exchange {
  id: number;
  question: string;
  scope: CompanionPassage | null;
  reply?: Reply;
  error?: string;
}

const MAX_QUESTION = 360;
const STARTERS = {
  focused: ["Explain this ayah", "Show me the translation of this ayah"],
  passage: ["What is this passage about?", "Which ayat talk about guidance?"],
  salahRecitation: ["What is this Surah about?", "Explain ayah 1"],
  salahPrayer: [
    "What does the Quran say about wudu?",
    "What does the Quran say about khushu?",
    "What does the Quran say about prayer times?",
  ],
  all: [
    "What does the Quran say about patience?",
    "Explain 2:255",
    "How many Surahs are in the Quran?",
  ],
};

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
      <div aria-label="Ayah references" className="flex flex-wrap gap-1.5">
        {reply.citations.map((citation) => (
          <button
            key={citation.verseKey}
            type="button"
            onClick={() => onCitation(citation)}
            aria-label={`Jump to ayah ${citation.verseKey}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-primary/20 bg-card px-3 font-mono text-xs font-semibold text-primary hover:bg-muted"
          >
            {citation.verseKey}{" "}
            <ArrowRight className="size-3" aria-hidden="true" />
          </button>
        ))}
      </div>
      <details className="group rounded-xl border border-border bg-card text-foreground">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
          <BookOpen className="size-4" aria-hidden="true" />
          {reply.citations.length === 1
            ? "Read the ayah"
            : `Read ${reply.citations.length} cited ayat`}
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
      {reply.tafsir && (
        <details className="rounded-xl border border-border bg-card px-3">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-primary">
            {reply.tafsir.source} · {reply.tafsir.verseKey}
          </summary>
          <p className="pb-3 text-sm leading-relaxed">{reply.tafsir.text}</p>
        </details>
      )}
    </div>
  );
}

export function QuranCompanion({
  passage,
  source,
  onClose,
  onCitation,
}: {
  passage: CompanionPassage;
  source: "read" | "salah";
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
  const isSalah = source === "salah";
  const title = isSalah ? "Salah Companion" : "Quran Companion";
  const broaderScopeLabel = isSalah
    ? "Prayer in the Quran"
    : "Across the Quran";
  const currentScopeLabel = passage.focus
    ? "This ayah"
    : isSalah
      ? "This Surah"
      : "This passage";
  const scope = acrossQuran ? null : passage;
  const wait = Math.max(0, Math.ceil((cooldownUntil - now) / 1_000));
  const starterKey = acrossQuran
    ? isSalah
      ? "salahPrayer"
      : "all"
    : passage.focus
      ? "focused"
      : isSalah
        ? "salahRecitation"
        : "passage";
  const disabled = pending || wait > 0;

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!wait) return;
    const tick = window.setTimeout(() => setNow(Date.now()), 1_000);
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

  async function ask(question: string, questionScope: CompanionPassage | null) {
    const input = question.trim();
    if (
      request.current ||
      wait ||
      input.length < 2 ||
      input.length > MAX_QUESTION
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    const id = ++nextId.current;
    setExchanges((items) => [
      ...items.slice(-11),
      { id, question: input, scope: questionScope },
    ]);
    setDraft("");
    setPending(true);
    function resolve(result: Pick<Exchange, "reply" | "error">) {
      setExchanges((items) =>
        items.map((item) => (item.id === id ? { ...item, ...result } : item)),
      );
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
          experience: source,
          scope: questionScope && {
            mode: questionScope.mode,
            number: questionScope.number,
            focus: questionScope.focus,
          },
        }),
      });
      if (response.status === 429) {
        const retry = Number(response.headers.get("Retry-After"));
        const current = Date.now();
        setNow(current);
        setCooldownUntil(
          current +
            (Number.isFinite(retry) && retry > 0
              ? Math.min(retry, 86_400)
              : 60) *
              1_000,
        );
        resolve({
          error:
            "The message limit has been reached. Your question is here when you’re ready to retry.",
        });
        return;
      }
      const data = (await response.json()) as Reply | { error: string };
      if (!response.ok || !("citations" in data)) {
        resolve({
          error:
            "error" in data
              ? data.error
              : "The companion couldn’t answer right now.",
        });
        return;
      }
      resolve({ reply: data });
    } catch {
      if (!controller.signal.aborted)
        resolve({
          error:
            "The connection was interrupted. Try sending your question again.",
        });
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
      title={title}
      titleClassName="text-[1.45rem] sm:text-3xl"
      description={
        isSalah
          ? "Quranic guidance on prayer and recitation."
          : "Answers with ayah references."
      }
      tall
      testId={`quran-companion-${source}`}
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
              {across ? broaderScopeLabel : currentScopeLabel}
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
        aria-label={title + " conversation"}
        className="relative min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-background/55 p-4 sm:p-5"
      >
        {!exchanges.length && (
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <BookOpenText
              className="mb-2 size-6 text-primary"
              aria-hidden="true"
            />
            <p className="font-display text-2xl leading-tight">
              {isSalah
                ? acrossQuran
                  ? "Explore prayer in the Quran"
                  : "Understand what you recite"
                : acrossQuran
                  ? "What would you like to explore?"
                  : passage.focus
                    ? "Take a closer look"
                    : "Read with understanding"}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {isSalah
                ? acrossQuran
                  ? "Ask about prayer, wudu, or qiblah."
                  : "Explore the meaning of the Surah you recite in Salah."
                : "Ask for an ayah, a translation, or a theme to explore."}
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
                {exchange.scope?.label ?? broaderScopeLabel}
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
                  <p>{exchange.reply.text}</p>
                  <Sources reply={exchange.reply} onCitation={onCitation} />
                </>
              ) : exchange.error ? (
                <>
                  <p>{exchange.error}</p>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => void ask(exchange.question, exchange.scope)}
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
            {isSalah ? "Ask a Salah question" : "Ask a Quran question"}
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
              isSalah
                ? acrossQuran
                  ? "Ask about prayer…"
                  : "Ask about this Surah…"
                : acrossQuran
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
            ? wait > 60
              ? `Try again in about ${Math.ceil(wait / 60)} min.`
              : `Try again in ${wait}s.`
            : "Quran sources provided by Quran Foundation."}
        </p>
      </form>
    </AppSheet>
  );
}
