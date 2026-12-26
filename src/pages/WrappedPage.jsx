import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Loader2,
  Scale,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { useAnime } from '../context/AnimeContext';
import { useAuth } from '../context/AuthContext';
import { computeWrappedStats, formatScore, getPreferredTitle } from '../utils/rating';
import { generateWrappedStoryImage } from '../utils/wrappedCanvas';
import AnimePoster from '../components/AnimePoster';

const TOTAL_SLIDES = 6;

const SLIDE_BG = [
  'from-indigo-950 via-night-950 to-purple-950',
  'from-purple-950 via-night-950 to-amber-950/60',
  'from-cyan-950/90 via-night-950 to-indigo-950',
  'from-fuchsia-950/80 via-night-950 to-violet-950',
  'from-emerald-950/70 via-night-950 to-cyan-950/80',
  'from-indigo-950 via-night-950 to-cyan-950',
];

export default function WrappedPage({ onClose }) {
  const { animeList, showToast } = useAnime();
  const { user } = useAuth();

  const stats = useMemo(() => computeWrappedStats(animeList), [animeList]);
  const [slide, setSlide] = useState(0);
  const [direction, setDirection] = useState(1);
  const [downloading, setDownloading] = useState(false);

  const touchStartX = useRef(null);

  const goTo = useCallback((nextIdx) => {
    setSlide((prev) => {
      const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, nextIdx));
      if (clamped === prev) return prev;
      setDirection(clamped > prev ? 1 : -1);
      return clamped;
    });
  }, []);

  const nextSlide = useCallback(() => goTo(slide + 1), [goTo, slide]);
  const prevSlide = useCallback(() => goTo(slide - 1), [goTo, slide]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft') {
        prevSlide();
      } else if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nextSlide, prevSlide, onClose]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
    touchStartX.current = null;
  };

  const handleDownloadStory = async () => {
    setDownloading(true);
    try {
      const dataUrl = await generateWrappedStoryImage(stats, user?.name || 'KuroList Fan');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `kurolist-wrapped-${new Date().getFullYear()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('Carte Story 9:16 téléchargée !', 'success');
    } catch {
      showToast('Impossible de générer l’image.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const variants = {
    enter: (dir) => ({ opacity: 0, x: dir > 0 ? 60 : -60, scale: 0.96 }),
    center: { opacity: 1, x: 0, scale: 1 },
    exit: (dir) => ({ opacity: 0, x: dir > 0 ? -60 : 60, scale: 0.96 }),
  };

  const userName = user?.name || 'Otaku';
  const year = new Date().getFullYear();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`theme-keep-dark fixed inset-0 z-[100] flex flex-col overflow-hidden bg-gradient-to-br ${SLIDE_BG[slide]} text-white select-none`}
    >
      {/* Ambient glows */}
      <div className="pointer-events-none absolute -left-24 top-1/4 h-80 w-80 rounded-full bg-neon-violet/25 blur-[110px] animate-float-slow" />
      <div className="pointer-events-none absolute -right-24 bottom-1/4 h-80 w-80 rounded-full bg-neon-cyan/20 blur-[110px] animate-float-slow" />

      {/* Top Story Progress Bars + Close */}
      <div className="relative z-20 mx-auto w-full max-w-2xl px-4 pt-5 pt-safe">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => goTo(idx)}
              aria-label={`Aller à la diapositive ${idx + 1}`}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20 transition"
            >
              <motion.div
                initial={false}
                animate={{ width: idx <= slide ? '100%' : '0%' }}
                transition={{ duration: 0.35 }}
                className="h-full rounded-full bg-gradient-to-r from-purple-300 to-cyan-300"
              />
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-purple-300" />
            <span>Anime Wrapped {year}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Quitter Wrapped"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md hover:bg-white/20 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Slide Area */}
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 items-center justify-center overflow-y-auto px-5 py-4">
        <motion.div
          key={slide}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="w-full"
        >
            {/* SLIDE 1: Volume total */}
            {slide === 0 && (
              <div className="flex flex-col items-center text-center space-y-6">
                <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-purple-400/35 bg-neon-violet/20 shadow-glow">
                  <Clock className="h-8 w-8 text-purple-200" />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-purple-300">
                    Ton volume total
                  </p>
                  <h2 className="font-display text-4xl font-extrabold sm:text-6xl">
                    <span className="text-gradient">{stats.totalEpisodes}</span>
                    <span className="block text-2xl text-white sm:text-3xl mt-1">
                      épisodes visionnés
                    </span>
                  </h2>
                </div>

                <div className="grid w-full max-w-md grid-cols-2 gap-3.5 pt-2">
                  <div className="glass-card p-5 text-center">
                    <span className="block font-display text-3xl font-extrabold text-cyan-300">
                      {stats.totalHours}h
                    </span>
                    <span className="mt-1 block text-xs text-slate-300">
                      estimées (24 min/ép)
                    </span>
                  </div>
                  <div className="glass-card p-5 text-center">
                    <span className="block font-display text-3xl font-extrabold text-emerald-300">
                      {stats.totalDays} j
                    </span>
                    <span className="mt-1 block text-xs text-slate-300">
                      cumulés devant l’écran
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-300">
                  {stats.completedCount} série(s) terminée(s) et {stats.watchingCount} en cours sur {stats.totalAnime} animé(s) suivi(s).
                </p>
              </div>
            )}

            {/* SLIDE 2: Mon Top 5 personnel */}
            {slide === 1 && (
              <div className="space-y-5 text-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
                    Panthéon personnel
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-extrabold text-white sm:text-4xl">
                    Ton Top 5 d’exception
                  </h2>
                </div>

                {stats.top5.length === 0 ? (
                  <div className="glass-card p-8 text-sm text-slate-300">
                    Note au moins un animé sur 5 pour révéler ton Top 5 personnel !
                  </div>
                ) : (
                  <div className="space-y-2.5 text-left">
                    {stats.top5.map((anime, idx) => (
                      <motion.div
                        key={anime.groupKey || anime.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.08 }}
                        className={`flex items-center gap-3.5 rounded-2xl border p-2.5 backdrop-blur-xl ${
                          idx === 0
                            ? 'border-amber-400/45 bg-amber-500/15 shadow-lg'
                            : 'border-white/10 bg-white/[0.05]'
                        }`}
                      >
                        <span
                          className={`w-8 text-center font-display text-xl font-extrabold ${
                            idx === 0 ? 'text-amber-300' : idx === 1 ? 'text-slate-200' : idx === 2 ? 'text-orange-300' : 'text-slate-400'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <AnimePoster
                          coverImage={anime.coverImage}
                          title={getPreferredTitle(anime.title)}
                          className="w-12 shrink-0 rounded-xl border border-white/15 sm:w-14"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate font-display text-sm font-bold text-white sm:text-base">
                            {getPreferredTitle(anime.title)}
                          </h3>
                          <p className="text-[11px] text-slate-300">
                            {anime.language || 'VOSTFR'}
                            {anime.releasedSeasonsTotal > 1 ? ` • ${anime.completedSeasonsCount}/${anime.releasedSeasonsTotal} sais.` : ''}
                            {typeof anime.watchedEpisodes === 'number' ? ` • ${anime.watchedEpisodes} ép.` : ''}
                          </p>
                        </div>
                        <div className="inline-flex items-center gap-1 rounded-xl bg-black/30 px-2.5 py-1 font-display text-sm font-extrabold text-amber-300">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span>{formatScore(anime.globalScore)}</span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SLIDE 3: Profil de spectateur */}
            {slide === 2 && (
              <div className="space-y-6 text-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">
                    ADN de spectateur
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-extrabold text-white sm:text-4xl">
                    Ce qui te fait vibrer
                  </h2>
                </div>

                {stats.favoriteCriterion ? (
                  <div className="glass-card p-6 border-cyan-400/25">
                    <span className="text-xs uppercase tracking-wider text-slate-400">
                      Ton critère le mieux noté
                    </span>
                    <p className="mt-2 font-display text-3xl font-extrabold text-cyan-300">
                      {stats.favoriteCriterion.label}
                    </p>
                    <p className="mt-1 text-sm text-slate-200">
                      Moyenne de <strong>{formatScore(stats.favoriteCriterion.average)}/5</strong> sur {stats.favoriteCriterion.count} animé(s)
                    </p>
                    {stats.topPacing && (
                      <p className="mt-3 inline-block rounded-full border border-purple-400/35 bg-purple-500/15 px-3 py-1 text-xs font-semibold text-purple-200">
                        Rythme favori : {stats.topPacing}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="glass-card p-6 text-sm text-slate-300">
                    Note quelques critères détaillés pour découvrir ton profil de spectateur.
                  </div>
                )}

                {/* VF vs VOSTFR bar */}
                <div className="glass-card p-5 space-y-3 text-left">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-cyan-300">VF ({stats.languageStats.pureVfPercent}%)</span>
                    <span className="text-violet-300">VOSTFR ({stats.languageStats.pureVostfrPercent}%)</span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-sky-400 transition-all duration-700"
                      style={{ width: `${stats.languageStats.pureVfPercent}%` }}
                    />
                    <div
                      className="h-full bg-gradient-to-r from-violet-500 to-purple-400 transition-all duration-700"
                      style={{ width: `${stats.languageStats.pureVostfrPercent}%` }}
                    />
                    <div className="h-full flex-1 bg-emerald-400/50" />
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {stats.languageStats.bothCount} animé(s) en VF & VOSTFR • {stats.languageStats.waitingVfCount} en Attente VF
                  </p>
                </div>
              </div>
            )}

            {/* SLIDE 4: Top 3 Genres */}
            {slide === 3 && (
              <div className="space-y-6 text-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-fuchsia-300">
                    Univers favoris
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-extrabold text-white sm:text-4xl">
                    Tes 3 genres dominants
                  </h2>
                </div>

                {stats.topGenres.length === 0 ? (
                  <div className="glass-card p-8 text-sm text-slate-300">
                    Ajoute des animés à ta liste pour analyser tes genres préférés.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {stats.topGenres.map((genre, idx) => {
                      const colors = [
                        'from-purple-500 to-pink-500',
                        'from-cyan-400 to-indigo-500',
                        'from-amber-400 to-rose-500',
                      ];
                      return (
                        <div key={genre.name} className="glass-card p-5 text-left space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className="font-display text-2xl font-extrabold text-white/40">
                                0{idx + 1}
                              </span>
                              <span className="font-display text-xl font-bold text-white">
                                {genre.name}
                              </span>
                            </div>
                            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-200">
                              {genre.count} animé{genre.count > 1 ? 's' : ''}
                            </span>
                          </div>
                          <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(100, Math.max(20, genre.percent))}%` }}
                              transition={{ duration: 0.7, delay: idx * 0.12 }}
                              className={`h-full rounded-full bg-gradient-to-r ${colors[idx]}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SLIDE 5: Versus Mondial */}
            {slide === 4 && (
              <div className="space-y-6 text-center">
                <div className="flex flex-col items-center gap-2">
                  <Scale className="h-8 w-8 text-emerald-300" />
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-300">
                    Versus Mondial
                  </p>
                  <h2 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
                    {stats.versus?.kind === 'crush'
                      ? 'Ton plus gros coup de cœur'
                      : 'Ton opinion la plus tranchée'}
                  </h2>
                </div>

                {!stats.versus ? (
                  <div className="glass-card p-8 text-sm text-slate-300">
                    Note des animés possédant un score AniList pour débloquer ton Versus Mondial.
                  </div>
                ) : (
                  <div className="glass-card p-6 space-y-5">
                    <div className="flex flex-col items-center gap-4 sm:flex-row sm:text-left">
                      <AnimePoster
                        coverImage={stats.versus.anime.coverImage}
                        title={getPreferredTitle(stats.versus.anime.title)}
                        className="w-32 shrink-0 rounded-2xl border border-white/15 shadow-2xl"
                      />
                      <div className="space-y-3 flex-1">
                        <h3 className="font-display text-2xl font-bold text-white">
                          {getPreferredTitle(stats.versus.anime.title)}
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-2xl border border-purple-400/30 bg-neon-violet/15 p-3 text-center">
                            <span className="block text-[10px] font-bold uppercase text-purple-200">
                              Ta note
                            </span>
                            <span className="font-display text-2xl font-extrabold text-white">
                              {formatScore(stats.versus.personalScore)}/5
                            </span>
                          </div>
                          <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/15 p-3 text-center">
                            <span className="block text-[10px] font-bold uppercase text-cyan-200">
                              Monde
                            </span>
                            <span className="font-display text-2xl font-extrabold text-white">
                              {formatScore(stats.versus.worldScore)}/5
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-300">
                          Écart de{' '}
                          <strong className="text-emerald-300">
                            {stats.versus.diff >= 0 ? '+' : ''}
                            {formatScore(stats.versus.diff)} pt
                          </strong>{' '}
                          par rapport à la communauté mondiale AniList !
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SLIDE 6: Story 9:16 Summary Card + Download PNG */}
            {slide === 5 && (
              <div className="flex flex-col items-center gap-5">
                {/* Preview Card 9:16 */}
                <div className="relative w-full max-w-[310px] aspect-[9/16] overflow-hidden rounded-[2rem] border border-white/20 bg-gradient-to-br from-[#16103A] via-[#070917] to-[#06243A] p-5 shadow-2xl flex flex-col justify-between">
                  <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-neon-violet/35 blur-3xl" />
                  <div className="pointer-events-none absolute -bottom-10 -right-10 h-40 w-40 rounded-full bg-neon-cyan/30 blur-3xl" />

                  <div className="relative space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold tracking-widest uppercase">
                      <span className="text-purple-300">KuroList</span>
                      <span className="text-slate-400">Wrapped {year}</span>
                    </div>
                    <h3 className="font-display text-2xl font-extrabold leading-tight text-gradient pt-2">
                      {userName}
                    </h3>
                    <p className="text-[11px] text-slate-300">Récapitulatif animé</p>
                  </div>

                  <div className="relative grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5">
                      <span className="block text-[9px] font-bold text-slate-400">ÉPISODES</span>
                      <span className="font-display text-xl font-extrabold text-purple-300">
                        {stats.totalEpisodes}
                      </span>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5">
                      <span className="block text-[9px] font-bold text-slate-400">HEURES</span>
                      <span className="font-display text-xl font-extrabold text-cyan-300">
                        {stats.totalHours}h
                      </span>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5">
                      <span className="block text-[9px] font-bold text-slate-400">ANIMÉS</span>
                      <span className="font-display text-xl font-extrabold text-emerald-300">
                        {stats.totalAnime}
                      </span>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5">
                      <span className="block text-[9px] font-bold text-slate-400">MOYENNE</span>
                      <span className="font-display text-xl font-extrabold text-amber-300">
                        {stats.overallAvg ? `${formatScore(stats.overallAvg)}/5` : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="relative space-y-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      <Trophy className="h-3 w-3" />
                      <span>Mon Top 3</span>
                    </div>
                    <div className="space-y-1.5">
                      {stats.top5.slice(0, 3).map((a, idx) => (
                        <div
                          key={a.groupKey || a.id}
                          className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] p-1.5"
                        >
                          <span className="w-5 text-center font-display text-xs font-extrabold text-amber-300">
                            #{idx + 1}
                          </span>
                          <AnimePoster
                            coverImage={a.coverImage}
                            title={getPreferredTitle(a.title)}
                            size="medium"
                            className="w-7 shrink-0 rounded-md"
                          />
                          <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-white">
                            {getPreferredTitle(a.title)}
                          </span>
                          <span className="text-[10px] font-bold text-amber-300 pr-1">
                            {formatScore(a.globalScore)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="relative space-y-1.5 border-t border-white/10 pt-2.5">
                    <div className="flex flex-wrap gap-1">
                      {stats.topGenres.map((g) => (
                        <span
                          key={g.name}
                          className="rounded-md border border-purple-400/30 bg-neon-violet/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-200"
                        >
                          {g.name}
                        </span>
                      ))}
                    </div>
                    <p className="text-[9px] text-slate-400">
                      {stats.languageStats.pureVfPercent}% VF · {stats.languageStats.pureVostfrPercent}% VOSTFR
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadStory}
                  disabled={downloading}
                  className="btn-primary px-6 py-3 text-sm shadow-glow"
                >
                  {downloading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>Télécharger en image Story (9:16)</span>
                </button>
              </div>
            )}
        </motion.div>
      </div>

      {/* Bottom Controls */}
      <div className="relative z-20 mx-auto flex w-full max-w-2xl items-center justify-between px-5 pb-6 pb-safe">
        <button
          type="button"
          onClick={prevSlide}
          disabled={slide === 0}
          className="btn-ghost rounded-full px-4 py-2.5 text-xs disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Précédent</span>
        </button>

        <span className="font-display text-xs font-bold text-slate-400">
          {slide + 1} / {TOTAL_SLIDES}
        </span>

        {slide < TOTAL_SLIDES - 1 ? (
          <button type="button" onClick={nextSlide} className="btn-primary rounded-full px-5 py-2.5 text-xs">
            <span>Suivant</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" onClick={onClose} className="btn-ghost rounded-full px-5 py-2.5 text-xs">
            <span>Terminer</span>
          </button>
        )}
      </div>
    </motion.div>
  );
}
