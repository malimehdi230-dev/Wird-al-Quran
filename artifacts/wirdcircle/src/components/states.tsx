import { RotateCcw } from "lucide-react";

export function VerseSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-4" data-testid="status-loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="hairline rounded-xl bg-card p-6 space-y-4">
          <div className="paper-skel h-3 w-16" />
          <div className="flex justify-end"><div className="paper-skel h-8 w-4/5" /></div>
          <div className="paper-skel h-3 w-full" />
          <div className="paper-skel h-3 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <div className="hairline rounded-xl bg-card p-8 text-center" data-testid="status-error">
      <p className="font-display text-2xl">The page didn't open.</p>
      <p className="mt-2 text-sm text-muted-foreground">{message ?? "We couldn't reach the Quran text just now."}</p>
      <button
        onClick={onRetry}
        data-testid="button-retry"
        className="ease-quiet mt-5 inline-flex items-center gap-2 rounded-full hairline px-4 py-2 text-sm hover:bg-muted"
      >
        <RotateCcw className="h-4 w-4" strokeWidth={1.5} /> Try again
      </button>
    </div>
  );
}
