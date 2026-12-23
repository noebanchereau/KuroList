import React, { useState } from 'react';
import { Film } from 'lucide-react';

/**
 * Consistent poster (pp) component ensuring every anime across the entire app
 * displays a crisp cover image with smooth skeleton fade-in and clean fallback.
 */
export default function AnimePoster({
  coverImage,
  title = 'Animé',
  className = '',
  imgClassName = '',
  size = 'large',
}) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const src =
    size === 'medium'
      ? coverImage?.medium || coverImage?.large || coverImage?.extraLarge
      : coverImage?.extraLarge || coverImage?.large || coverImage?.medium;

  const fallbackBg = coverImage?.color || '#4C1D95';

  return (
    <div
      className={`relative aspect-[2/3] overflow-hidden rounded-xl bg-night-800 ${className}`}
      style={{ backgroundColor: errored ? undefined : `${fallbackBg}22` }}
    >
      {!loaded && !errored && src && (
        <div className="absolute inset-0 skeleton-shimmer" aria-hidden="true" />
      )}

      {src && !errored ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={`h-full w-full object-cover transition-all duration-500 ${
            loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
          } ${imgClassName}`}
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center"
          style={{
            background: `linear-gradient(135deg, ${fallbackBg}55 0%, #0E1228 100%)`,
          }}
        >
          <Film className="h-7 w-7 text-white/60" />
          <span className="line-clamp-3 text-[11px] font-semibold text-white/80">{title}</span>
        </div>
      )}
    </div>
  );
}
