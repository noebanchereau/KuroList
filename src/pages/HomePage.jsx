import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Tv,
} from 'lucide-react';
import { useAnime } from '../context/AnimeContext';
import { useAuth } from '../context/AuthContext';
import {
  detectAnimeAlerts,
  formatSeasonsSummary,
  getLanguageMeta,
  getPreferredTitle,
} from '../utils/rating';
import AnimePoster from '../components/AnimePoster';
import NewsBadge from '../components/NewsBadge';
import { CardSkeletonGrid } from '../components/Skeletons';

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

  const watchingList = useMemo(
    () => animeList.filter((a) => a.status === 'watching'),
    [animeList]
  );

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

      {/* SECTION 2: Actualités & Sorties */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
              <BellRing className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                Actualités & Sorties
              </h2>
              {waitingVfCount > 0 && !settings.notifyVostfrForWaitingVf && (
                <p className="text-[11px] text-amber-300/80">
                  {waitingVfCount} animé(s) en « Attente VF » silencieux tant que la VF n’est pas sortie.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => refreshMetadata({ silent: false })}
            disabled={isRefreshing || animeList.length === 0}
            className="btn-ghost text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Actualiser AniList</span>
          </button>
        </div>

        {isInitializing ? (
          <CardSkeletonGrid count={3} />
        ) : allAlerts.length === 0 ? (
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
            {allAlerts.map((alert, idx) => {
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
                  className="glass-card-hover group flex w-full items-start gap-3.5 p-3.5 text-left"
                >
                  <AnimePoster
                    coverImage={cover}
                    title={targetTitle}
                    className="w-16 shrink-0 rounded-xl border border-white/10 transition group-hover:scale-[1.03]"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <NewsBadge alert={alert} />
                    <h3 className="line-clamp-1 font-display text-sm font-bold text-white group-hover:text-purple-200 transition">
                      {getPreferredTitle(sourceAnime?.title)}
                    </h3>
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {alert.detail}
                    </p>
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
