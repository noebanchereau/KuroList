import React from 'react';

export function CardSkeletonGrid({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-card flex gap-4 p-3.5">
          <div className="aspect-[2/3] w-20 shrink-0 rounded-xl skeleton-shimmer" />
          <div className="flex flex-1 flex-col justify-between py-1">
            <div className="space-y-2">
              <div className="h-4 w-4/5 rounded-md skeleton-shimmer" />
              <div className="h-3 w-2/5 rounded-md skeleton-shimmer" />
            </div>
            <div className="space-y-2">
              <div className="h-2 w-full rounded-full skeleton-shimmer" />
              <div className="h-8 w-24 rounded-lg skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function RankingSkeletonList({ count = 8 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-card flex items-center gap-4 p-3.5">
          <div className="h-9 w-9 shrink-0 rounded-xl skeleton-shimmer" />
          <div className="aspect-[2/3] w-14 shrink-0 rounded-lg skeleton-shimmer" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-3/5 rounded-md skeleton-shimmer" />
            <div className="h-3 w-2/5 rounded-md skeleton-shimmer" />
          </div>
          <div className="h-7 w-16 shrink-0 rounded-full skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function SearchSkeletonRows({ count = 4 }) {
  return (
    <div className="space-y-1 p-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl p-2">
          <div className="aspect-[2/3] w-10 shrink-0 rounded-lg skeleton-shimmer" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 w-3/4 rounded skeleton-shimmer" />
            <div className="h-3 w-1/3 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PosterGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-card overflow-hidden p-2.5">
          <div className="aspect-[2/3] w-full rounded-xl skeleton-shimmer" />
          <div className="mt-3 space-y-2 px-0.5">
            <div className="h-4 w-4/5 rounded skeleton-shimmer" />
            <div className="h-3 w-1/2 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
