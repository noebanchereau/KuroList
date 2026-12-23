import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, Search, Star, X } from 'lucide-react';
import { searchAnime } from '../services/anilist';
import { useAnime } from '../context/AnimeContext';
import { formatSeasonsSummary, getPreferredTitle } from '../utils/rating';
import AnimePoster from './AnimePoster';
import { SearchSkeletonRows } from './Skeletons';

export default function SearchBar({ autoFocus = false, onSelectComplete, mobileOverlay = false }) {
  const { openAnimeModal, animeByIdMap } = useAnime();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  // Close dropdown on click outside (desktop)
  useEffect(() => {
    if (mobileOverlay) return;
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [mobileOverlay]);

  // Debounced AniList real-time search
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setError('');
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');
    setOpen(true);

    const timer = setTimeout(async () => {
      try {
        const items = await searchAnime(trimmed, { perPage: 8, signal: controller.signal });
        setResults(items);
        setLoading(false);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError('Erreur réseau AniList');
        setLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSelect = (anime) => {
    openAnimeModal(anime);
    setOpen(false);
    setQuery('');
    setResults([]);
    onSelectComplete?.();
  };

  const showDropdown = (open || mobileOverlay) && query.trim().length >= 2;

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (query.trim().length >= 2) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              onSelectComplete?.();
            }
          }}
          placeholder="Rechercher un animé (ex: Frieren, Naruto…)"
          className="w-full rounded-2xl border border-white/[0.1] bg-white/[0.045] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-400 backdrop-blur-xl transition focus:border-neon-violet/60 focus:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-neon-violet/20"
        />
        {loading ? (
          <Loader2 className="absolute right-3.5 h-4 w-4 animate-spin text-neon-violet" />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              inputRef.current?.focus();
            }}
            aria-label="Effacer la recherche"
            className="absolute right-2.5 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      <AnimatePresence>
        {showDropdown && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.99 }}
            transition={{ duration: 0.16 }}
            className={`${
              mobileOverlay
                ? 'mt-3 max-h-[68vh]'
                : 'absolute left-0 right-0 top-full mt-2 max-h-[420px] shadow-2xl'
            } z-[90] overflow-y-auto rounded-2xl border border-white/[0.12] bg-night-900/95 backdrop-blur-2xl`}
          >
            {loading && results.length === 0 ? (
              <SearchSkeletonRows count={4} />
            ) : error ? (
              <div className="p-5 text-center text-sm text-rose-300">{error}</div>
            ) : results.length === 0 ? (
              <div className="p-5 text-center text-sm text-slate-400">
                Aucun animé trouvé pour « {query} ».
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.05] p-1.5">
                {results.map((anime) => {
                  const title = getPreferredTitle(anime.title);
                  const inList = animeByIdMap.has(anime.id);
                  return (
                    <li key={anime.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(anime)}
                        className="group flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/[0.07]"
                      >
                        <AnimePoster
                          coverImage={anime.coverImage}
                          title={title}
                          size="medium"
                          className="w-11 shrink-0 rounded-lg border border-white/10"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white group-hover:text-purple-200 transition">
                            {title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            {anime.seasonYear && <span>{anime.seasonYear}</span>}
                            <span className="text-cyan-200/90 font-medium">
                              • {formatSeasonsSummary(anime)}
                            </span>
                            {anime.averageScore && (
                              <span className="inline-flex items-center gap-0.5 text-amber-300">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                {(anime.averageScore / 20).toFixed(1)}
                              </span>
                            )}
                          </div>
                        </div>
                        {inList && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                            <Check className="h-2.5 w-2.5" />
                            Dans ma liste
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
