import { BookOpen } from "lucide-react";
import { ErrorState } from "@/components/states";
import {
  useGetSurahContext,
  getGetSurahContextQueryKey,
} from "@workspace/api-client-react";

interface SurahContextCardProps {
  chapterId: number;
}

export function SurahContextCard({ chapterId }: SurahContextCardProps) {
  const query = useGetSurahContext(chapterId, {
    query: {
      enabled: chapterId >= 1 && chapterId <= 114,
      queryKey: getGetSurahContextQueryKey(chapterId),
    },
  });

  if (query.isLoading) {
    return (
      <section
        className="rounded-xl border border-border bg-card p-4 sm:p-6"
        data-testid="card-surah-context-loading"
      >
        <div className="shimmer h-3 w-36 rounded" />
        <div className="shimmer mt-4 h-7 w-2/3 rounded" />
        <div className="shimmer mt-4 h-16 w-full rounded" />
      </section>
    );
  }

  if (query.isError || !query.data) {
    return <ErrorState message="Surah context couldn’t load." onRetry={() => void query.refetch()} />;
  }

  const ctx = query.data;

  return (
    <section
      className="rise rounded-xl border border-border bg-card p-4 sm:p-6"
      data-testid="card-surah-context"
    >
      <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-accent">
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            {ctx.revelationPlace}
          </p>
          <h3 className="font-display mt-2 text-2xl text-foreground">
            {ctx.surahName}: {ctx.keyTheme}
          </h3>
        </div>
        <span
          dir="rtl"
          translate="no"
          className="font-quran shrink-0 text-3xl text-primary"
        >
          {ctx.surahNameArabic}
        </span>
      </div>

      <p className="mt-5 text-[15px] leading-relaxed text-foreground/85">
        {ctx.historicalContext}
      </p>

      <div className="mt-5 border-l-2 border-accent pl-4">
        <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
          30-second reflection
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-foreground">
          {ctx.reflectionPrompt}
        </p>
      </div>

      <p className="mt-5 text-xs text-muted-foreground">
        Source: {ctx.source}
      </p>
    </section>
  );
}
