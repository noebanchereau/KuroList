import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  Flame,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
  Tv,
  Users,
} from 'lucide-react';
import { useAnime } from '../context/AnimeContext';
import { useAuth } from '../context/AuthContext';
import { fetchWeeklyTrending } from '../services/anilist';
import {
  detectAnimeAlerts,
  formatCompactNumber,
  formatCountdown,
  formatScore,
  formatSeasonsSummary,
  getLanguageMeta,
  getPreferredTitle,
} from '../utils/rating';
import AnimePoster from '../components/AnimePoster';
import NewsBadge from '../components/NewsBadge';
import { CardSkeletonGrid, PosterGridSkeleton } from '../components/Skeletons';

const NEWS_SORT_OPTIONS = [
  { id: 'anticipated', label: 'Plus attendues' },
  { id: 'urgency', label: 'Sorties' },
  { id: 'rating', label: 'Ma note' },
];

export default function HomePage({ onNavigate }) {
  const {
    animeList,
    animeByIdMap,
    settings,
    allAlerts,
    isRefreshing,
    isInitializing,
    incrementEpisode,
    markAsCompleted,
    openAnimeModal,
    refreshMetadata,
  } = useAnime();
  const { user } = useAuth();

  const [newsSort, setNewsSort] = useState('anticipated'); // 'anticipated' | 'urgency' | 'rating'
  const [trendingMode, setTrendingMode] = useState('all'); // 'all' | 'airing'
  const [weeklyTop, setWeeklyTop] = useState([]);
  const [weeklyLoading, setWeeklyLoading] = useState(true);
  const [weeklyError, setWeeklyError] = useState('');
  const [weeklyRetryTick, setWeeklyRetryTick] = useState(0);

  // Fetch this week's most watched / trending anime from AniList
  useEffect(() => {
    let cancelled = false;
    setWeeklyLoading(true);
    setWeeklyError('');

    fetchWeeklyTrending({ airingOnly: trendingMode === 'airing', perPage: 10 })
      .then((items) => {
        if (!cancelled) setWeeklyTop(items);
      })
      .catch(() => {
        if (!cancelled) setWeeklyError('Impossible de charger le top de la semaine depuis AniList.');
      })
      .finally(() => {
        if (!cancelled) setWeeklyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [trendingMode, weeklyRetryTick]);

  const watchingList = useMemo(
    () => animeList.filter((a) => a.status === 'watching'),
    [animeList]
  );

  const sortedAlerts = useMemo(() => {
    const list = [...allAlerts];
    if (newsSort === 'urgency') {
      return list.sort((a, b) => {
        if (b.priority !== a.priority) return b.priority - a.priority;
        return (b.anticipationScore || 0) - (a.anticipationScore || 0);
      });
    }
    if (newsSort === 'rating') {
      return list.sort((a, b) => {
        const ra = typeof a.personalScore === 'number' ? a.personalScore : -1;
        const rb = typeof b.personalScore === 'number' ? b.personalScore : -1;
        if (rb !== ra) return rb - ra;
        return (b.anticipationScore || 0) - (a.anticipationScore || 0);
      });
    }
    // Default: Plus attendues (anticipationScore desc)
    return list.sort((a, b) => {
      const diff = (b.anticipationScore || 0) - (a.anticipationScore || 0);
      if (diff !== 0) return diff;
      return b.priority - a.priority;
    });
  }, [allAlerts, newsSort]);

  const totalEpisodesWatched = useMemo(
    () =>
      animeList.reduce((sum, item) => {
        if (item.status === 'completed' && item.episodes) {
          return sum + Math.max(item.episodes, item.currentEpisode || 0);
        }
        return sum + (item.currentEpisode || 0);
      }, 0),
    [animeList]
  );

  const waitingVfCount = useMemo(
    () => animeList.filter((a) => a.language === 'Attente VF').length,
    [animeList]
  );

  const getRankBadgeStyle = (rank) => {
    if (rank === 1) return 'border-amber-400/50 bg-amber-500/20 text-amber-200';
    if (rank === 2) return 'border-slate-300/40 bg-slate-300/15 text-slate-100';
    if (rank === 3) return 'border-orange-400/45 bg-orange-500/20 text-orange-200';
    return 'border-white/15 bg-night-950/80 text-slate-300';
  };

  return (
    <div className="space-y-9 pb-10">
      {/* Subtle Hero Header */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-gradient-to-br from-indigo-950/75 via-night-900/80 to-cyan-950/50 p-6 sm:p-8 backdrop-blur-xl"
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-neon-violet/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-52 rounded-full bg-neon-cyan/15 blur-3xl" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/30 bg-neon-violet/15 px-3 py-1 text-[11px] font-semibold text-purple-200">
              <Sparkles className="h-3 w-3" />
              <span>Ton QG animé en temps réel</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
              {user ? (
                <>
                  Bon retour, <span className="text-gradient">{user.name}</span>
                </>
              ) : (
                <>
                  Bienvenue sur <span className="text-gradient">KuroList</span>
                </>
              )}
            </h1>
            <p className="max-w-xl text-sm text-slate-300">
              Suis tes épisodes, note tes coups de cœur sur 5 et ne rate aucune nouvelle saison grâce à AniList.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <div className="rounded-2xl border border-white/[0.09] bg-white/[0.04] px-4 py-2.5 backdrop-blur-md">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                En cours
              </span>
              <span className="font-display text-xl font-bold text-emerald-300">
                {watchingList.length}
              </span>
            </div>
            <div className="rounded-2xl border border-white/[0.09] bg-white/[0.04] px-4 py-2.5 backdrop-blur-md">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Épisodes vus
              </span>
              <span className="font-display text-xl font-bold text-purple-300">
                {totalEpisodesWatched}
              </span>
            </div>
            <div className="rounded-2xl border border-white/[0.09] bg-white/[0.04] px-4 py-2.5 backdrop-blur-md">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Alertes
              </span>
              <span className="font-display text-xl font-bold text-cyan-300">
                {allAlerts.length}
              </span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* SECTION 1: En cours de visionnage */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
              <Play className="h-4 w-4 fill-emerald-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                En cours de visionnage
              </h2>
            </div>
          </div>

          {watchingList.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('list')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-purple-300 hover:text-white transition"
            >
              <span>Tout voir</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {isInitializing ? (
          <CardSkeletonGrid count={3} />
        ) : watchingList.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-slate-400">
              <Tv className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-white">
                Aucun animé en cours pour le moment
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Utilise la barre de recherche en haut pour ajouter ton premier animé depuis AniList, ou explore le Classement Mondial.
              </p>
            </div>
            {animeList.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('ranking')}
                className="btn-primary mt-1 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Explorer le Classement Mondial</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {watchingList.map((anime, index) => {
              const title = getPreferredTitle(anime.title);
              const langMeta = getLanguageMeta(anime.language);
              const maxEp = anime.episodes;
              const currentEp = anime.currentEpisode || 0;
              const percent = maxEp ? Math.min(100, Math.round((currentEp / maxEp) * 100)) : 0;
              const isAtMax = Boolean(maxEp && currentEp >= maxEp);
              const alerts = detectAnimeAlerts(anime, settings, animeByIdMap);

              return (
                <motion.article
                  key={anime.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: index * 0.04 }}
                  className="glass-card-hover group flex gap-3.5 p-3.5"
                >
                  {/* Poster (pp) */}
                  <button
                    type="button"
                    onClick={() => openAnimeModal(anime)}
                    className="shrink-0 focus:outline-none"
                  >
                    <AnimePoster
                      coverImage={anime.coverImage}
                      title={title}
                      className="w-[88px] rounded-xl border border-white/10 transition group-hover:scale-[1.03]"
                    />
                  </button>

                  {/* Info + Quick +1 */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => openAnimeModal(anime)}
                        className="block w-full text-left focus:outline-none"
                      >
                        <h3 className="line-clamp-2 font-display text-sm font-bold leading-snug text-white group-hover:text-purple-200 transition">
                          {title}
                        </h3>
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${langMeta.color}`}
                        >
                          {langMeta.label}
                        </span>
                        <span className="text-[11px] font-medium text-slate-300">
                          S{anime.currentSeason || 1} · Ép. {currentEp}
                          {maxEp ? ` / ${maxEp}` : ''}
                        </span>
                      </div>

                      {anime.seasonsInfo && (
                        <p className="text-[10px] font-medium text-cyan-200/85">
                          Total : {formatSeasonsSummary(anime)}
                        </p>
                      )}

                      {alerts[0] && (
                        <div className="pt-0.5">
                          <NewsBadge alert={alerts[0]} compact />
                        </div>
                      )}
                    </div>

                    <div className="mt-3 space-y-2">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <motion.div
                          initial={false}
                          animate={{ width: `${maxEp ? percent : Math.min(100, currentEp * 6)}%` }}
                          transition={{ duration: 0.3 }}
                          className="h-full rounded-full bg-gradient-to-r from-neon-violet to-neon-cyan"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium text-slate-400">
                          {maxEp ? `${percent}% vu` : 'Série en cours'}
                        </span>

                        {isAtMax ? (
                          <button
                            type="button"
                            onClick={() => markAsCompleted(anime.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-purple-400/40 bg-purple-500/20 px-2.5 py-1.5 text-[11px] font-bold text-purple-100 hover:bg-purple-500/35 transition active:scale-95"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Terminer</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => incrementEpisode(anime.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/35 transition active:scale-95"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>+1 ép.</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: Actualités & Sorties (triées par les plus attendues) */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
              <BellRing className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                Actualités & Sorties
              </h2>
              <p className="text-[11px] text-slate-400">
                {waitingVfCount > 0 && !settings.notifyVostfrForWaitingVf
                  ? `${waitingVfCount} animé(s) en « Attente VF » silencieux • Classées par attente.`
                  : 'Triées par niveau d’attente parmi les animés de ta liste.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sortedAlerts.length > 1 && (
              <div className="inline-flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5">
                {NEWS_SORT_OPTIONS.map((opt) => {
                  const active = newsSort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewsSort(opt.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-neon-violet/25 text-purple-100 border border-purple-400/35'
                          : 'text-slate-400 hover:text-white border border-transparent'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => refreshMetadata({ silent: false })}
              disabled={isRefreshing || animeList.length === 0}
              className="btn-ghost text-xs py-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
          </div>
        </div>

        {isInitializing ? (
          <CardSkeletonGrid count={3} />
        ) : sortedAlerts.length === 0 ? (
          <div className="glass-card p-8 text-center">
            <p className="text-sm font-medium text-slate-300">
              Aucune nouvelle sortie ou saison détectée pour les animés de ta liste.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Les prochains épisodes et suites apparaissent automatiquement ici dès qu’AniList les annonce.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {sortedAlerts.map((alert, idx) => {
              const rank = idx + 1;
              const sourceAnime = alert.anime;
              const targetTitle = alert.sequel
                ? getPreferredTitle(alert.sequel.title)
                : getPreferredTitle(sourceAnime?.title);
              const cover = alert.sequel?.coverImage || sourceAnime?.coverImage;

              return (
                <motion.button
                  key={alert.id}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  onClick={() => openAnimeModal(alert.sequelId || alert.animeId)}
                  className="glass-card-hover group relative flex w-full items-start gap-3.5 p-3.5 text-left"
                >
                  <div className="relative shrink-0">
                    <AnimePoster
                      coverImage={cover}
                      title={targetTitle}
                      className="w-16 rounded-xl border border-white/10 transition group-hover:scale-[1.03]"
                    />
                    <span
                      className={`absolute -left-1.5 -top-1.5 inline-flex h-6 min-w-[24px] items-center justify-center rounded-lg border px-1 font-display text-[10px] font-extrabold backdrop-blur-md ${getRankBadgeStyle(rank)}`}
                    >
                      #{rank}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <NewsBadge alert={alert} />
                    <h3 className="line-clamp-1 font-display text-sm font-bold text-white group-hover:text-purple-200 transition">
                      {getPreferredTitle(sourceAnime?.title)}
                    </h3>
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {alert.detail}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] font-semibold">
                      {alert.members > 0 && (
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <Users className="h-3 w-3 text-cyan-300" />
                          {formatCompactNumber(alert.members)} fans
                        </span>
                      )}
                      {alert.trending > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-orange-300">
                          <Flame className="h-3 w-3 fill-orange-400/30" />
                          +{alert.trending}
                        </span>
                      )}
                      {typeof alert.personalScore === 'number' && (
                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {formatScore(alert.personalScore)}/5
                        </span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: Top de la semaine — Les plus regardés */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-orange-400/35 bg-orange-500/15 text-orange-300">
              <Flame className="h-4 w-4 fill-orange-400/25" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                Top de la semaine
              </h2>
              <p className="text-[11px] text-slate-400">
                Les animés les plus regardés et en tendance sur AniList.
              </p>
            </div>
          </div>

          <div className="inline-flex self-start rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5">
            {[
              { id: 'all', label: 'Les plus regardés' },
              { id: 'airing', label: 'En diffusion' },
            ].map((opt) => {
              const active = trendingMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTrendingMode(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'border border-orange-400/40 bg-orange-500/20 text-orange-100'
                      : 'border border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {weeklyLoading ? (
          <PosterGridSkeleton count={10} />
        ) : weeklyError ? (
          <div className="glass-card flex flex-col items-center gap-3 p-8 text-center">
            <p className="text-sm text-rose-300">{weeklyError}</p>
            <button
              type="button"
              onClick={() => setWeeklyRetryTick((t) => t + 1)}
              className="btn-ghost text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Réessayer</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {weeklyTop.map((anime, idx) => {
              const rank = idx + 1;
              const title = getPreferredTitle(anime.title);
              const inList = animeByIdMap.has(anime.id);
              const nextEp = anime.nextAiringEpisode;

              return (
                <motion.button
                  key={anime.id}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: Math.min(idx * 0.03, 0.25) }}
                  onClick={() => openAnimeModal(anime)}
                  className="glass-card-hover group flex flex-col overflow-hidden p-2.5 text-left"
                >
                  <div className="relative">
                    <AnimePoster
                      coverImage={anime.coverImage}
                      title={title}
                      className="w-full rounded-xl border border-white/10 transition group-hover:scale-[1.02]"
                    />

                    {/* Rank badge */}
                    <span
                      className={`absolute left-2 top-2 inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg border px-1.5 font-display text-xs font-extrabold backdrop-blur-md ${getRankBadgeStyle(rank)}`}
                    >
                      #{rank}
                    </span>

                    {/* Score badge */}
                    {anime.averageScore && (
                      <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-lg border border-amber-400/35 bg-night-950/85 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-md">
                        <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                        {(anime.averageScore / 20).toFixed(1)}
                      </span>
                    )}

                    {/* Already in user list badge */}
                    {inList && (
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/25 px-2 py-0.5 text-[9px] font-bold text-emerald-100 backdrop-blur-md">
                        <Check className="h-2.5 w-2.5" />
                        Suivi
                      </span>
                    )}

                    {/* Next episode pill when airing */}
                    {nextEp?.episode && (
                      <span className="absolute bottom-2 right-2 rounded-full border border-cyan-400/35 bg-night-950/85 px-2 py-0.5 text-[9px] font-bold text-cyan-200 backdrop-blur-md">
                        Ép. {nextEp.episode} {formatCountdown(nextEp.timeUntilAiring)}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-1 flex-col justify-between px-0.5">
                    <h3 className="line-clamp-2 font-display text-xs font-bold leading-snug text-white group-hover:text-purple-200 transition sm:text-sm">
                      {title}
                    </h3>
                    <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px] text-slate-400">
                      <span className="inline-flex items-center gap-0.5 font-semibold text-orange-300">
                        <Flame className="h-3 w-3 fill-orange-400/25" />
                        {anime.trending || 0}
                      </span>
                      <span className="truncate font-medium text-slate-400">
                        {formatCompactNumber(anime.popularity)} fans
                      </span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
