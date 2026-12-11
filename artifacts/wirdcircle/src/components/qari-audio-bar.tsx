import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";
import type { QuranVerse } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

interface QariAudioBarProps {
  verses: QuranVerse[];
  label: string;
  onPlay?: () => void;
  pauseSignal?: string | null;
}

export function QariAudioBar({ verses, label, onPlay, pauseSignal }: QariAudioBarProps) {
  const playableVerses = verses.filter((v) => Boolean(v.audioUrl));
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  const passageSignature = playableVerses.map((v) => v.verseKey).join(",");

  useEffect(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setIsPlaying(false);
    setCurrentIndex(0);
    setProgress(0);
  }, [passageSignature]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!pauseSignal) return;
    audioRef.current?.pause();
    setIsPlaying(false);
  }, [pauseSignal]);

  const playAt = (index: number) => {
    const verse = playableVerses[index];
    if (!verse?.audioUrl) {
      setIsPlaying(false);
      return;
    }

    audioRef.current?.pause();
    const audio = new Audio(verse.audioUrl);
    audioRef.current = audio;
    setCurrentIndex(index);

    audio.ontimeupdate = () => {
      const verseProgress =
        audio.duration && Number.isFinite(audio.duration)
          ? audio.currentTime / audio.duration
          : 0;
      const overall =
        ((index + verseProgress) / Math.max(1, playableVerses.length)) * 100;
      setProgress(Math.min(100, overall));
    };

    audio.onended = () => {
      if (index + 1 < playableVerses.length) {
        playAt(index + 1);
      } else {
        setIsPlaying(false);
        setProgress(100);
        setCurrentIndex(0);
      }
    };

    audio.onerror = () => {
      setIsPlaying(false);
    };

    setIsPlaying(true);
    audio.play().catch(() => setIsPlaying(false));
  };

  const handleToggle = () => {
    if (playableVerses.length === 0) return;

    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }

    onPlay?.();
    if (audioRef.current && audioRef.current.paused && audioRef.current.currentTime > 0) {
      setIsPlaying(true);
      audioRef.current.play().catch(() => setIsPlaying(false));
      return;
    }

    playAt(currentIndex);
  };

  if (playableVerses.length === 0) return null;

  const activeVerse = playableVerses[currentIndex] ?? playableVerses[0];

  return (
    <div
      className="rounded-xl border border-border bg-card p-2.5 sm:px-4"
      data-testid="bar-qari-audio"
    >
      <div className="flex items-center gap-3">
        <button
          onClick={handleToggle}
          data-testid="button-qari-play"
          aria-label={isPlaying ? "Pause recitation" : "Play recitation"}
          className={cn(
            "ease-quiet flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
            isPlaying
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-foreground hover:border-primary/40",
          )}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Play className="h-4 w-4 translate-x-[1px]" strokeWidth={1.5} />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium text-foreground">
              Mishary Rashid Alafasy
              <span className="ml-2 font-normal text-muted-foreground">
                · {label}
              </span>
            </span>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
              {isPlaying ? `Verse ${activeVerse.verseKey}` : `${playableVerses.length} verses`}
            </span>
          </div>
          <div className="mt-2 h-[2px] w-full overflow-hidden rounded-full bg-muted">
            <div
              className="ease-quiet h-full bg-primary"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <Volume2 className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" strokeWidth={1.5} />
      </div>
    </div>
  );
}
