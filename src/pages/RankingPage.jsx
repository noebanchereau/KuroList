import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Globe2, Star, Trophy, Award } from 'lucide-react';
import { useAnime } from '../context/AnimeContext';
import { fetchGlobalRanking } from '../services/anilist';
import {
  calculateGlobalRating,
  formatScore,
  formatSeasonsSummary,
  getPreferredTitle,
  groupAnimeByFranchise,
  translateGenre,
} from '../utils/rating';
import AnimePoster from '../components/AnimePoster';
import { RankingSkeletonList } from '../components/Skeletons';

const PERSONAL_SORT_OPTIONS = [
  { id: 'global', label: 'Note globale' },
  { id: 'story', label: 'Meilleure écriture' },
  { id: 'animation', label: 'Meilleure animation' },
  { id: 'ost', label: 'Meilleure OST' },
  { id: 'characters', label: 'Meilleurs personnages' },
];

export default function RankingPage() {
  const { animeList, animeByIdMap, settings, openAnimeModal } = useAnime();

  const [mode, setMode] = useState('personal'); // 'personal' | 'global'
  const [sortCriterion, setSortCriterion] = useState('global');
  const [genreFilter, setGenreFilter] = useState('all');

  const [globalSort, setGlobalSort] = useState('POPULARITY_DESC'); // 'POPULARITY_DESC' | 'SCORE_DESC'
  const [globalList, setGlobalList] = useState([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');

  // Fetch AniList Global Ranking when toggled to global mode
  useEffect(() => {
    if (mode !== 'global') return;
    let cancelled = false;
    setGlobalLoading(true);
    setGlobalError('');

    fetchGlobalRanking(globalSort, { perPage: 30 })
      .then((items) => {
        if (!cancelled) setGlobalList(items);
      })
      .catch(() => {
        if (!cancelled) setGlobalError('Impossible de récupérer le classement mondial AniList.');
      })
      .finally(() => {
        if (!cancelled) setGlobalLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, globalSort]);

  const availableGenres = useMemo(() => {
    const set = new Set();
    animeList.forEach((a) => (a.genres || []).forEach((g) => set.add(g)));
    return [...set].sort((a, b) => translateGenre(a).localeCompare(translateGenre(b)));
  }, [animeList]);

  const groupedFranchises = useMemo(
    () => groupAnimeByFranchise(animeList, settings),
    [animeList, settings]
  );

  const rankedPersonal = useMemo(() => {
    return groupedFranchises
      .filter((g) => (genreFilter === 'all' ? true : (g.genres || []).includes(genreFilter)))
      .map((g) => {
        const activeScore =
          sortCriterion === 'global'
            ? g.globalScore
            : g.criteriaAverages?.[sortCriterion] ?? null;
        return { ...g, activeScore };
      })
      .filter((g) => typeof g.activeScore === 'number')
      .sort((a, b) => {
        if (b.activeScore !== a.activeScore) return b.activeScore - a.activeScore;
        return (b.globalScore || 0) - (a.globalScore || 0);
      });
  }, [groupedFranchises, sortCriterion, genreFilter]);

  const getRankBadgeStyle = (rank) => {
    if (rank === 1) return 'border-amber-400/50 bg-amber-500/20 text-amber-300';
    if (rank === 2) return 'border-slate-300/40 bg-slate-300/15 text-slate-200';
    if (rank === 3) return 'border-orange-400/40 bg-orange-500/15 text-orange-300';
    return 'border-white/10 bg-white/[0.04] text-slate-400';
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header + Main Toggle */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Classement <span className="text-gradient">& Top</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Compare tes coups de cœur personnels avec le Top Mondial d’AniList.
          </p>
        </div>

        {/* Toggle Pill */}
        <div className="inline-flex self-start rounded-2xl border border-white/[0.1] bg-white/[0.04] p-1 backdrop-blur-xl">
          {[
            { id: 'personal', label: 'Mon Classement', Icon: Trophy },
            { id: 'global', label: 'Classement Mondial', Icon: Globe2 },
          ].map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                  active ? 'theme-keep-dark text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="ranking-mode-pill"
                    className="absolute inset-0 rounded-xl shadow-glow-sm"
                    style={{
                      backgroundImage: 'linear-gradient(135deg, var(--accent-1), var(--accent-2))',
                    }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* PERSONAL RANKING */}
      {mode === 'personal' ? (
        <div className="space-y-4">
          {/* Sub-filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {PERSONAL_SORT_OPTIONS.map((opt) => {
                const active = sortCriterion === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortCriterion(opt.id)}
                    className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-neon-violet/50 bg-neon-violet/20 text-purple-100'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {availableGenres.length > 0 && (
              <select
                value={genreFilter}
                onChange={(e) => setGenreFilter(e.target.value)}
                aria-label="Filtrer par genre"
                className="rounded-xl border border-white/[0.1] bg-night-900 px-3 py-2 text-xs font-medium text-slate-200 focus:border-neon-violet/60 focus:outline-none"
              >
                <option value="all">Tous les genres</option>
                {availableGenres.map((g) => (
                  <option key={g} value={g}>
                    {translateGenre(g)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {rankedPersonal.length === 0 ? (
            <div className="glass-card p-10 text-center">
              <Award className="mx-auto mb-2 h-8 w-8 text-slate-500" />
              <p className="font-display text-base font-bold text-white">
                Aucun animé noté pour ce critère
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Ouvre un animé « En cours » ou « Terminé » pour lui attribuer des notes sur 5.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {rankedPersonal.map((anime, index) => {
                const rank = index + 1;
                const title = getPreferredTitle(anime.title);
                return (
                  <motion.button
                    key={anime.groupKey}
                    type="button"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.25) }}
                    onClick={() => openAnimeModal(anime.targetEntry)}
                    className="glass-card-hover flex w-full items-center gap-3.5 p-3 text-left sm:gap-4 sm:p-3.5"
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-display text-sm font-extrabold ${getRankBadgeStyle(rank)}`}
                    >
                      #{rank}
                    </div>

                    <AnimePoster
                      coverImage={anime.coverImage}
                      title={title}
                      size="medium"
                      className="w-12 shrink-0 rounded-lg border border-white/10 sm:w-14"
                    />

                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-sm font-bold text-white sm:text-base">
                        {title}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                        <span>{anime.language || 'VOSTFR'}</span>
                        <span className="text-cyan-200/85">• {formatSeasonsSummary(anime, { compact: true })}</span>
                        {anime.genres?.slice(0, 2).map((g) => (
                          <span
                            key={g}
                            className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            {translateGenre(g)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="inline-flex items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-1 font-display text-sm font-extrabold text-amber-300">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>{formatScore(anime.activeScore)}/5</span>
                      </div>
                      {sortCriterion !== 'global' && anime.globalScore !== null && (
                        <p className="mt-1 text-[10px] text-slate-400">
                          Globale : {formatScore(anime.globalScore)}/5
                        </p>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* GLOBAL ANILIST RANKING */
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {[
              { id: 'POPULARITY_DESC', label: 'Top Populaires', Icon: Flame },
              { id: 'SCORE_DESC', label: 'Mieux notés', Icon: Star },
            ].map(({ id, label, Icon }) => {
              const active = globalSort === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGlobalSort(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {globalLoading ? (
            <RankingSkeletonList count={10} />
          ) : globalError ? (
            <div className="glass-card p-10 text-center text-sm text-rose-300">{globalError}</div>
          ) : (
            <div className="space-y-2.5">
              {globalList.map((anime, index) => {
                const rank = index + 1;
                const title = getPreferredTitle(anime.title);
                const myEntry = animeByIdMap.get(anime.id);
                const myScore = myEntry ? calculateGlobalRating(myEntry.ratings) : null;

                return (
                  <motion.button
                    key={anime.id}
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.25) }}
                    onClick={() => openAnimeModal(anime)}
                    className="glass-card-hover flex w-full items-center gap-3.5 p-3 text-left sm:gap-4 sm:p-3.5"
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-display text-sm font-extrabold ${getRankBadgeStyle(rank)}`}
                    >
                      #{rank}
                    </div>

                    <AnimePoster
                      coverImage={anime.coverImage}
                      title={title}
                      size="medium"
                      className="w-12 shrink-0 rounded-lg border border-white/10 sm:w-14"
                    />

                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="truncate font-display text-sm font-bold text-white sm:text-base">
                        {title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                        {anime.seasonYear && <span>{anime.seasonYear}</span>}
                        <span className="text-cyan-200/85">• {formatSeasonsSummary(anime, { compact: true })}</span>
                        {anime.genres?.slice(0, 2).map((g) => (
                          <span
                            key={g}
                            className="hidden rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300 sm:inline"
                          >
                            {translateGenre(g)}
                          </span>
                        ))}
                      </div>

                      {/* Comparative badge if in user's list */}
                      {myEntry && (
                        <div className="inline-flex items-center gap-1 rounded-full border border-neon-violet/40 bg-neon-violet/15 px-2.5 py-0.5 text-[10px] font-bold text-purple-200">
                          <span>
                            Toi : {myScore !== null ? `${formatScore(myScore)}/5` : 'Non noté'} | Monde : #{rank}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      {anime.averageScore && (
                        <div className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 font-display text-xs font-bold text-cyan-200 sm:text-sm">
                          <Star className="h-3.5 w-3.5 fill-cyan-300 text-cyan-300" />
                          <span>{(anime.averageScore / 20).toFixed(1)}/5</span>
                        </div>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
