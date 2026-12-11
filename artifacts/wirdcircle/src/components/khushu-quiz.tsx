import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Clock, RotateCcw, Share2, Volume2, X } from "lucide-react";
import type { QuranVerse, QuranWord } from "@workspace/api-client-react";
import {
  FALLBACK_MEANING_DISTRACTORS,
  makeWordKey,
} from "@/lib/salah-deck";
import { cn } from "@/lib/utils";

interface QuizQuestion {
  wordKey: string;
  word: QuranWord;
  verseKey: string;
  audioUrl: string | null;
  correctMeaning: string;
  options: string[];
}

interface KhushuQuizProps {
  chapterId: number;
  surahName: string;
  verses: QuranVerse[];
  masteredSet: Set<string>;
  onMarkMastered: (wordKey: string) => void;
  onExit: () => void;
  onPlayAudio: (key: string, url: string | null) => void;
  surahMasteryPercent: number;
  onShareMilestone?: () => void;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuizQuestions(
  chapterId: number,
  verses: QuranVerse[],
  masteredSet: Set<string>,
): QuizQuestion[] {
  const flatWords: Array<{
    wordKey: string;
    word: QuranWord;
    verseKey: string;
    audioUrl: string | null;
    meaning: string;
  }> = [];

  let idx = 0;
  for (const v of verses) {
    const words = v.words.filter((w) => w.charTypeName === "word");
    for (const w of words) {
      const meaning = w.translation?.trim() ?? "";
      if (meaning.length > 0) {
        flatWords.push({
          wordKey: makeWordKey(chapterId, idx),
          word: w,
          verseKey: v.verseKey,
          audioUrl: w.audioUrl ?? v.audioUrl,
          meaning,
        });
      }
      idx++;
    }
  }

  // Prioritize unmastered words so every correct answer visibly raises Salah Understanding %
  const unmastered = shuffleArray(
    flatWords.filter((item) => !masteredSet.has(item.wordKey)),
  );
  const mastered = shuffleArray(
    flatWords.filter((item) => masteredSet.has(item.wordKey)),
  );

  // Avoid duplicate Arabic words in the same 5-question round
  const picked: typeof flatWords = [];
  const seenText = new Set<string>();
  for (const item of [...unmastered, ...mastered]) {
    if (picked.length >= 5) break;
    if (seenText.has(item.word.textUthmani)) continue;
    seenText.add(item.word.textUthmani);
    picked.push(item);
  }

  const allMeanings = Array.from(
    new Set([
      ...flatWords.map((f) => f.meaning),
      ...FALLBACK_MEANING_DISTRACTORS,
    ]),
  );

  return picked.map((item) => {
    const distractors = shuffleArray(
      allMeanings.filter(
        (m) => m.toLowerCase() !== item.meaning.toLowerCase(),
      ),
    ).slice(0, 3);

    return {
      wordKey: item.wordKey,
      word: item.word,
      verseKey: item.verseKey,
      audioUrl: item.audioUrl,
      correctMeaning: item.meaning,
      options: shuffleArray([item.meaning, ...distractors]),
    };
  });
}

export function KhushuQuiz({
  chapterId,
  surahName,
  verses,
  masteredSet,
  onMarkMastered,
  onExit,
  onPlayAudio,
  surahMasteryPercent,
  onShareMilestone,
}: KhushuQuizProps) {
  const [roundSeed, setRoundSeed] = useState(0);
  const [startingPercent] = useState(surahMasteryPercent);

  const questions = useMemo(
    () => buildQuizQuestions(chapterId, verses, masteredSet),
    // Freeze question set per round so marking mastered doesn't reshuffle mid-quiz
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapterId, verses, roundSeed],
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setFinished(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, roundSeed]);

  const currentQ = questions[currentIdx];

  const handleSelectOption = (option: string) => {
    if (selectedOption !== null || !currentQ) return;
    setSelectedOption(option);
    const isCorrect = option === currentQ.correctMeaning;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      onMarkMastered(currentQ.wordKey);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
    }
  };

  const handleRestart = () => {
    setRoundSeed((r) => r + 1);
    setCurrentIdx(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setSecondsLeft(60);
    setFinished(false);
  };

  if (questions.length === 0) {
    return (
      <section className="rounded-xl border border-border bg-card p-6 text-center sm:p-8">
        <p className="text-sm text-muted-foreground">
          No quiz words available for this Surah yet.
        </p>
        <button
          onClick={onExit}
          className="ease-quiet mt-4 rounded-full border border-border px-4 py-2 text-xs hover:border-primary/40"
        >
          Back to Tap-to-Learn
        </button>
      </section>
    );
  }

  if (finished) {
    const gained = Math.max(0, surahMasteryPercent - startingPercent);
    return (
      <section
        className="rise rounded-xl border border-border bg-card p-6 sm:p-8"
        data-testid="card-quiz-summary"
      >
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Khushu Drill Complete · {surahName}
        </p>
        <h2 className="font-display mt-2 text-3xl sm:text-4xl">
          {correctCount} of {questions.length} words recalled with presence.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          You now understand{" "}
          <span className="font-medium text-foreground">
            {surahMasteryPercent}% of Surah {surahName}
          </span>{" "}
          in Salah
          {gained > 0 ? ` (+${gained}% from this session).` : "."}
        </p>

        <div className="mt-6 flex flex-wrap gap-2.5">
          {onShareMilestone && (
            <button
              onClick={onShareMilestone}
              data-testid="button-quiz-share-milestone"
              className="ease-quiet inline-flex items-center gap-2 rounded-full border border-accent/50 bg-accent/10 px-4 py-2 text-sm text-accent hover:bg-accent/15"
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Share Milestone Card
            </button>
          )}
          <button
            onClick={handleRestart}
            data-testid="button-quiz-again"
            className="ease-quiet inline-flex items-center gap-2 rounded-full border border-primary bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-95"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            Practice 5 more words
          </button>
          <button
            onClick={onExit}
            data-testid="button-quiz-exit"
            className="ease-quiet rounded-full border border-border px-4 py-2 text-sm text-foreground hover:border-primary/40"
          >
            Return to Tap-to-Learn
          </button>
        </div>
      </section>
    );
  }

  const formattedTime = `0:${String(secondsLeft).padStart(2, "0")}`;
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === currentQ.correctMeaning;

  return (
    <section
      className="rise rounded-xl border border-border bg-card p-6 sm:p-8"
      data-testid="section-khushu-quiz"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Question {currentIdx + 1} of {questions.length} · {surahName}
        </span>
        <span
          className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground"
          data-testid="text-quiz-timer"
        >
          <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
          {formattedTime}
        </span>
      </div>

      {/* Subtle hairline progress bar */}
      <div className="mt-3 h-[2px] w-full overflow-hidden rounded-full bg-muted">
        <div
          className="ease-quiet h-full bg-primary"
          style={{
            width: `${((currentIdx + (isAnswered ? 1 : 0)) / questions.length) * 100}%`,
          }}
        />
      </div>

      {/* Prompt Word */}
      <div className="my-8 text-center">
        <p className="text-xs text-muted-foreground">
          Ayah {currentQ.verseKey} · What does this word mean in Salah?
        </p>
        <p
          dir="rtl"
          lang="ar"
          translate="no"
          data-testid="text-quiz-word"
          className="font-quran mt-4 text-4xl leading-relaxed text-foreground sm:text-5xl"
        >
          {currentQ.word.textUthmani}
        </p>
        {currentQ.audioUrl && (
          <button
            type="button"
            onClick={() =>
              onPlayAudio(`qw-${currentQ.word.id}`, currentQ.audioUrl)
            }
            data-testid="button-quiz-audio"
            className="ease-quiet mt-2 inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
          >
            <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            Hear word
          </button>
        )}
      </div>

      {/* 4 Multiple Choice Options */}
      <div className="grid gap-2.5 sm:grid-cols-2" translate="no">
        {currentQ.options.map((option, idx) => {
          const isThisSelected = selectedOption === option;
          const isThisCorrect = option === currentQ.correctMeaning;

          let stateStyle =
            "border-border bg-background/60 text-foreground hover:border-primary/40";
          if (isAnswered) {
            if (isThisCorrect) {
              stateStyle = "border-primary bg-primary/10 text-foreground";
            } else if (isThisSelected) {
              stateStyle = "border-accent bg-accent/10 text-foreground";
            } else {
              stateStyle = "border-border bg-background/40 text-muted-foreground opacity-60";
            }
          }

          return (
            <button
              key={option}
              type="button"
              disabled={isAnswered}
              onClick={() => handleSelectOption(option)}
              data-testid={`button-quiz-option-${idx}`}
              className={cn(
                "ease-quiet flex items-center justify-between gap-2 rounded-lg border px-4 py-3.5 text-left text-sm font-medium",
                stateStyle,
              )}
            >
              <span>{option}</span>
              {isAnswered && isThisCorrect && (
                <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.5} />
              )}
              {isAnswered && isThisSelected && !isThisCorrect && (
                <X className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
              )}
            </button>
          );
        })}
      </div>

      {/* Calm Immediate Feedback + Next Button */}
      {isAnswered && (
        <div
          className="rise mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
          data-testid="box-quiz-feedback"
        >
          <div className="text-sm">
            <p className={cn("font-medium", isCorrect ? "text-primary" : "text-accent")}>
              {isCorrect
                ? "Recalled — added to your Salah understanding."
                : `Meaning: ${currentQ.correctMeaning}`}
            </p>
            {currentQ.word.transliteration && (
              <p className="text-xs italic text-muted-foreground">
                Pronunciation: {currentQ.word.transliteration}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleNext}
            data-testid="button-quiz-next"
            className="ease-quiet inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-95"
          >
            {currentIdx + 1 >= questions.length ? "See summary" : "Next word"}
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}
    </section>
  );
}
