import { useCallback, useEffect, useRef, useState } from "react";

/** Single shared audio channel: only one clip plays at a time. */
export function useAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlayingKey(null);
  }, []);

  const toggle = useCallback((key: string, url: string | null | undefined) => {
    if (!url) return;
    if (audioRef.current && playingKey === key) {
      stop();
      return;
    }
    audioRef.current?.pause();
    const a = new Audio(url);
    audioRef.current = a;
    setPlayingKey(key);
    a.onended = () => {
      if (audioRef.current === a) setPlayingKey(null);
    };
    a.onerror = () => {
      if (audioRef.current === a) setPlayingKey(null);
    };
    a.play().catch(() => setPlayingKey(null));
  }, [playingKey, stop]);

  useEffect(() => () => audioRef.current?.pause(), []);

  return { playingKey, toggle, stop };
}
