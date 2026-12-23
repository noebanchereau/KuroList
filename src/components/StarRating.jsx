import React, { useState } from 'react';
import { Star } from 'lucide-react';

/**
 * Interactive half-star rating selector (0.5 to 5.0).
 * Supports click on left/right half of each star, hover preview, and disabled/skipped state.
 */
export default function StarRating({ value, onChange, disabled = false, size = 'md' }) {
  const [hoverValue, setHoverValue] = useState(null);
  const displayValue = hoverValue !== null ? hoverValue : value || 0;

  const iconClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-7 w-7' : 'h-6 w-6';

  const handleSelect = (newVal) => {
    if (disabled || !onChange) return;
    onChange(newVal);
  };

  return (
    <div
      className={`inline-flex items-center gap-1 select-none ${disabled ? 'opacity-35 pointer-events-none' : ''}`}
      onMouseLeave={() => setHoverValue(null)}
      role="radiogroup"
      aria-label="Note sur 5 étoiles"
    >
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const fillPercent =
          displayValue >= starIndex
            ? 100
            : displayValue >= starIndex - 0.5
              ? 50
              : 0;

        return (
          <div
            key={starIndex}
            className="relative cursor-pointer transition-transform duration-150 hover:scale-110"
          >
            {/* Base empty star */}
            <Star className={`${iconClass} text-white/15`} strokeWidth={1.75} />

            {/* Filled overlay (50% or 100%) */}
            {fillPercent > 0 && (
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{ width: `${fillPercent}%` }}
              >
                <Star
                  className={`${iconClass} text-amber-400 fill-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]`}
                  strokeWidth={1.75}
                />
              </div>
            )}

            {/* Left half hitbox (starIndex - 0.5) */}
            <button
              type="button"
              aria-label={`${starIndex - 0.5} étoiles`}
              onMouseEnter={() => setHoverValue(starIndex - 0.5)}
              onClick={() => handleSelect(starIndex - 0.5)}
              className="absolute inset-y-0 left-0 w-1/2 z-10 focus:outline-none"
            />
            {/* Right half hitbox (starIndex) */}
            <button
              type="button"
              aria-label={`${starIndex} étoiles`}
              onMouseEnter={() => setHoverValue(starIndex)}
              onClick={() => handleSelect(starIndex)}
              className="absolute inset-y-0 right-0 w-1/2 z-10 focus:outline-none"
            />
          </div>
        );
      })}
    </div>
  );
}
