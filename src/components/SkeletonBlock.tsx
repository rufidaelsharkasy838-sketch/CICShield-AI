interface SkeletonBlockProps {
  className?: string;
  rows?: number;
}

export function SkeletonBlock({ className = 'h-48 w-full', rows }: SkeletonBlockProps) {
  if (rows && rows > 0) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading content">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-10 w-full rounded-lg bg-[#1F1A26] animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className={`rounded-lg bg-[#1F1A26] animate-pulse ${className}`}
    />
  );
}
