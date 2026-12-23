import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BellOff,
  Check,
  Loader2,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useAnime } from '../context/AnimeContext';
import {
  LANGUAGE_OPTIONS,
  PACING_OPTIONS,
  RATING_CRITERIA,
  STATUS_OPTIONS,
  calculateGlobalRating,
  cleanDescription,
  createEmptyRatings,
  formatScore,
  formatSeasonsSummary,
  getPreferredTitle,
  translateGenre,
} from '../utils/rating';
import AnimePoster from './AnimePoster';
import StarRating from './StarRating';

export default function AnimeModal() {
  const {
    selectedAnime,
    modalOpen,
    modalLoading,
    closeAnimeModal,
    upsertAnime,
    completeWithPreviousSeasons,
    removeAnime,
    animeByIdMap,
    settings,
    openAnimeModal,
  } = useAnime();

  const existingEntry = selectedAnime ? animeByIdMap.get(selectedAnime.id) : null;

  const [status, setStatus] = useState('plan_to_watch');
  const [currentSeason, setCurrentSeason] = useState(1);
  const [currentEpisode, setCurrentEpisode] = useState(0);
  const [language, setLanguage] = useState(settings.defaultLanguage || 'VOSTFR');
  const [ratings, setRatings] = useState(createEmptyRatings());
  const [expandedSynopsis, setExpandedSynopsis] = useState(false);
  const [cascadePrompt, setCascadePrompt] = useState(null); // { previousSeasons, userFields }

  // Determine whether this specific season has NOT been released yet
  const isUnreleased = useMemo(() => {
    if (!selectedAnime) return false;
    if (selectedAnime.anilistStatus === 'NOT_YET_RELEASED') return true;
    const match = selectedAnime.seasonsInfo?.seasons?.find((s) => s.id === selectedAnime.id);
    return match?.status === 'NOT_YET_RELEASED';
  }, [selectedAnime]);

  // Sync form state whenever selectedAnime changes
  useEffect(() => {
    if (!selectedAnime) return;
    const source = animeByIdMap.get(selectedAnime.id) || selectedAnime;
    const unreleased =
      source.anilistStatus === 'NOT_YET_RELEASED' ||
      source.seasonsInfo?.seasons?.find((s) => s.id === source.id)?.status === 'NOT_YET_RELEASED';
    setStatus(unreleased ? 'plan_to_watch' : source.status || 'plan_to_watch');
    setCurrentSeason(source.currentSeason || 1);
    setCurrentEpisode(unreleased ? 0 : source.currentEpisode || 0);
    setLanguage(source.language || settings.defaultLanguage || 'VOSTFR');
    setRatings(
      source.ratings
        ? {
            story: source.ratings.story ?? null,
            animation: source.ratings.animation ?? null,
            ost: source.ratings.ost ?? null,
            characters: source.ratings.characters ?? null,
            pacing: source.ratings.pacing ?? null,
            skipped: {
              story: Boolean(source.ratings.skipped?.story),
              animation: Boolean(source.ratings.skipped?.animation),
              ost: Boolean(source.ratings.skipped?.ost),
              characters: Boolean(source.ratings.skipped?.characters),
              pacing: Boolean(source.ratings.skipped?.pacing),
            },
          }
        : createEmptyRatings()
    );
    setExpandedSynopsis(false);
    setCascadePrompt(null);
  }, [selectedAnime, animeByIdMap, settings.defaultLanguage]);

  // Close with Escape
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeAnimeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, closeAnimeModal]);

  const ratingsUnlocked = !isUnreleased && (status === 'watching' || status === 'completed');

  const globalScore = useMemo(() => calculateGlobalRating(ratings), [ratings]);

  const maxEpisodes = selectedAnime?.episodes || null;
  const progressPercent =
    maxEpisodes && maxEpisodes > 0
      ? Math.min(100, Math.round((currentEpisode / maxEpisodes) * 100))
      : 0;

  const handleCriterionScore = (key, val) => {
    setRatings((prev) => ({
      ...prev,
      [key]: val,
      skipped: { ...prev.skipped, [key]: false },
    }));
  };

  const handleToggleSkip = (key) => {
    setRatings((prev) => {
      const nextSkipped = !prev.skipped?.[key];
      return {
        ...prev,
        [key]: nextSkipped ? null : prev[key],
        skipped: { ...prev.skipped, [key]: nextSkipped },
      };
    });
  };

  const handleStatusChange = (newStatus) => {
    if (isUnreleased && newStatus !== 'plan_to_watch') return;
    setStatus(newStatus);
    if (newStatus === 'completed' && maxEpisodes) {
      setCurrentEpisode(maxEpisodes);
    }
  };

  // Detect earlier released seasons that are incomplete and/or unrated
  const getPreviousSeasonsCheck = (fields) => {
    const info = selectedAnime?.seasonsInfo;
    if (!info || !info.seasons?.length) {
      return { allPrevious: [], incompleteSeasons: [], unratedSeasons: [], hasCurrentRating: false };
    }
    const currSeasonNum = info.currentSeasonNumber || 1;
    if (currSeasonNum <= 1) {
      return { allPrevious: [], incompleteSeasons: [], unratedSeasons: [], hasCurrentRating: false };
    }
    const allPrevious = info.seasons.filter(
      (s) => s.number < currSeasonNum && s.status !== 'NOT_YET_RELEASED'
    );
    const incompleteSeasons = allPrevious.filter((s) => {
      const saved = animeByIdMap.get(s.id);
      return saved?.status !== 'completed';
    });
    const unratedSeasons = allPrevious.filter((s) => {
      const saved = animeByIdMap.get(s.id);
      return calculateGlobalRating(saved?.ratings) === null;
    });
    const hasCurrentRating = calculateGlobalRating(fields.ratings) !== null || (fields.ratings?.pacing && !fields.ratings?.skipped?.pacing);

    return { allPrevious, incompleteSeasons, unratedSeasons, hasCurrentRating };
  };

  const buildUserFields = (overrideStatus) => {
    const safeStatus = isUnreleased ? 'plan_to_watch' : overrideStatus || status;
    return {
      status: safeStatus,
      currentSeason:
        selectedAnime?.seasonsInfo?.currentSeasonNumber || Math.max(1, Number(currentSeason) || 1),
      currentEpisode: isUnreleased
        ? 0
        : safeStatus === 'completed' && maxEpisodes
          ? maxEpisodes
          : maxEpisodes && currentEpisode > maxEpisodes
            ? maxEpisodes
            : Math.max(0, Number(currentEpisode) || 0),
      language,
      ratings,
    };
  };

  const handleSave = () => {
    if (!selectedAnime) return;
    const fields = buildUserFields();

    if (fields.status === 'completed') {
      const check = getPreviousSeasonsCheck(fields);
      const shouldAskComplete = check.incompleteSeasons.length > 0;
      const shouldAskCopyRating = check.hasCurrentRating && check.unratedSeasons.length > 0;

      if (shouldAskComplete || shouldAskCopyRating) {
        setCascadePrompt({
          ...check,
          userFields: fields,
          currentScore: calculateGlobalRating(fields.ratings),
        });
        return;
      }
    }

    upsertAnime(selectedAnime, fields);
    closeAnimeModal();
  };

  const handleDelete = () => {
    if (!selectedAnime) return;
    removeAnime(selectedAnime.id);
    closeAnimeModal();
  };

  const title = getPreferredTitle(selectedAnime?.title);
  const fullSynopsis = cleanDescription(selectedAnime?.description, 0);
  const shortSynopsis = cleanDescription(selectedAnime?.description, 260);
  const hasMoreSynopsis = fullSynopsis.length > 260;

  return (
    <>
    <AnimatePresence>
      {modalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeAnimeModal}
          className="fixed inset-0 z-[95] flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-white/[0.12] bg-night-900 shadow-2xl sm:rounded-3xl"
          >
            {/* Close button */}
            <button
              type="button"
              onClick={closeAnimeModal}
              aria-label="Fermer"
              className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-night-950/75 text-slate-200 backdrop-blur-md transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {modalLoading ? (
              <div className="flex h-80 flex-col items-center justify-center gap-3 p-8 text-slate-300">
                <Loader2 className="h-8 w-8 animate-spin text-neon-violet" />
                <p className="text-sm font-medium">Chargement depuis AniList…</p>
              </div>
            ) : !selectedAnime ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Animé introuvable.
              </div>
            ) : (
              <>
                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto">
                  {/* Banner + Large Poster Header */}
                  <div className="relative px-5 pb-4 pt-6 sm:px-7 sm:pt-7">
                    {selectedAnime.bannerImage && (
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden">
                        <img
                          src={selectedAnime.bannerImage}
                          alt=""
                          className="h-full w-full object-cover opacity-30 blur-[1px]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-night-900/30 via-night-900/75 to-night-900" />
                      </div>
                    )}

                    <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end">
                      <AnimePoster
                        coverImage={selectedAnime.coverImage}
                        title={title}
                        className="mx-auto w-36 shrink-0 rounded-2xl border border-white/15 shadow-2xl sm:mx-0 sm:w-40"
                      />

                      <div className="flex-1 space-y-2.5 text-center sm:text-left">
                        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                          {selectedAnime.seasonYear && (
                            <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-xs font-medium text-slate-200">
                              {selectedAnime.seasonYear}
                            </span>
                          )}
                          <span className="rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-200">
                            {formatSeasonsSummary(selectedAnime)}
                          </span>
                          {selectedAnime.averageScore && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              Monde : {(selectedAnime.averageScore / 20).toFixed(1)}/5
                            </span>
                          )}
                        </div>

                        <h2 className="font-display text-2xl font-bold leading-tight text-white">
                          {title}
                        </h2>

                        {selectedAnime.title?.romaji && selectedAnime.title.romaji !== title && (
                          <p className="text-xs font-medium text-slate-400">
                            {selectedAnime.title.romaji}
                          </p>
                        )}

                        {/* Genres */}
                        <div className="flex flex-wrap justify-center gap-1.5 pt-0.5 sm:justify-start">
                          {(selectedAnime.genres || []).slice(0, 5).map((g) => (
                            <span
                              key={g}
                              className="rounded-lg border border-neon-violet/25 bg-neon-violet/10 px-2 py-0.5 text-[11px] font-medium text-purple-200"
                            >
                              {translateGenre(g)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Short Synopsis */}
                    <div className="relative mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3.5 text-xs leading-relaxed text-slate-300">
                      <p>{expandedSynopsis ? fullSynopsis : shortSynopsis}</p>
                      {hasMoreSynopsis && (
                        <button
                          type="button"
                          onClick={() => setExpandedSynopsis((prev) => !prev)}
                          className="mt-1.5 font-semibold text-purple-300 hover:text-white transition"
                        >
                          {expandedSynopsis ? 'Réduire' : 'Lire la suite'}
                        </button>
                      )}
                    </div>

                    {/* Exact Seasons & Episodes Breakdown */}
                    {selectedAnime.seasonsInfo && selectedAnime.seasonsInfo.seasons?.length > 0 && (
                      <div className="relative mt-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                            Détail des saisons & épisodes
                          </span>
                          <span className="text-[11px] font-semibold text-slate-300">
                            {formatSeasonsSummary(selectedAnime)}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {selectedAnime.seasonsInfo.seasons.map((s) => {
                            const isCurrent = s.id === selectedAnime.id;
                            const userSeason = animeByIdMap.get(s.id);
                            const isUserDone = userSeason?.status === 'completed';
                            const isUserWatching = userSeason?.status === 'watching';
                            const statusBadge = isUserDone
                              ? { label: '✓ Vu', cls: 'text-emerald-200 bg-emerald-500/20 border-emerald-400/40' }
                              : isUserWatching
                                ? { label: `En cours`, cls: 'text-cyan-200 bg-cyan-500/20 border-cyan-400/40' }
                                : s.status === 'NOT_YET_RELEASED'
                                  ? { label: 'Annoncée', cls: 'text-amber-200 bg-amber-500/15 border-amber-400/30' }
                                  : s.status === 'RELEASING'
                                    ? { label: 'Diffusion', cls: 'text-purple-200 bg-purple-500/15 border-purple-400/30' }
                                    : { label: 'Sortie', cls: 'text-slate-300 bg-white/[0.06] border-white/10' };

                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => !isCurrent && openAnimeModal(s.id)}
                                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                                  isCurrent
                                    ? 'border-neon-violet/45 bg-neon-violet/15'
                                    : isUserDone
                                      ? 'border-emerald-400/25 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.12]'
                                      : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.06]'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-display text-xs font-bold text-white">
                                      {selectedAnime.seasonsInfo.isMovieOnly ? 'Film' : `S${s.number}`}
                                    </span>
                                    <span className="truncate text-[11px] text-slate-300">
                                      {getPreferredTitle(s.title)}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[10px] text-slate-400">
                                    {s.episodes ? `${s.episodes} ép.` : 'Ép. TBA'}
                                    {s.seasonYear ? ` • ${s.seasonYear}` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-bold ${statusBadge.cls}`}
                                >
                                  {statusBadge.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Sequel detection callout (only when sequel is NOT already completed/tracked, or when announced) */}
                    {selectedAnime.sequel &&
                      (selectedAnime.sequel.status === 'NOT_YET_RELEASED' ||
                        !animeByIdMap.has(selectedAnime.sequel.id)) && (
                      <div
                        className={`relative mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                          selectedAnime.sequel.status === 'NOT_YET_RELEASED'
                            ? 'border-amber-400/30 bg-amber-500/10'
                            : 'border-purple-400/30 bg-neon-violet/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Sparkles
                            className={`h-4 w-4 shrink-0 ${
                              selectedAnime.sequel.status === 'NOT_YET_RELEASED'
                                ? 'text-amber-300'
                                : 'text-purple-300'
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white">
                              {selectedAnime.sequel.status === 'NOT_YET_RELEASED'
                                ? 'Suite annoncée !'
                                : 'Nouvelle saison disponible !'}
                            </p>
                            <p className="truncate text-[11px] text-slate-300">
                              {getPreferredTitle(selectedAnime.sequel.title)}
                              {selectedAnime.sequel.seasonYear ? ` (${selectedAnime.sequel.seasonYear})` : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openAnimeModal(selectedAnime.sequel.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition"
                        >
                          <span>Voir</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Form Sections */}
                  <div className="space-y-6 border-t border-white/[0.06] px-5 py-5 sm:px-7">
                    {/* 1. Status selector */}
                    <div>
                      <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                        Statut de visionnage
                      </label>

                      {isUnreleased && (
                        <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
                          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                          <p>
                            <strong>Pas encore sortie :</strong> cette saison est uniquement annoncée
                            {selectedAnime.seasonYear ? ` (${selectedAnime.seasonYear})` : ''}. Tu peux seulement l’ajouter en{' '}
                            <strong>À voir plus tard</strong> en attendant sa diffusion.
                          </p>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        {STATUS_OPTIONS.map((opt) => {
                          const locked = isUnreleased && opt.id !== 'plan_to_watch';
                          const active = status === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={locked}
                              onClick={() => handleStatusChange(opt.id)}
                              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                                locked
                                  ? 'cursor-not-allowed border-white/[0.05] bg-white/[0.02] text-slate-500 opacity-45'
                                  : active
                                    ? `${opt.color} ring-1 ring-current`
                                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                              }`}
                            >
                              <span className="truncate">{opt.label}</span>
                              {locked ? (
                                <Lock className="h-3.5 w-3.5 shrink-0" />
                              ) : active ? (
                                <Check className="h-3.5 w-3.5 shrink-0" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Season & Episode selector when "En cours" */}
                    <AnimatePresence initial={false}>
                      {status === 'watching' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4 space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              {/* Season */}
                              <div>
                                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                                  Saison actuelle
                                </label>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setCurrentSeason((s) => Math.max(1, s - 1))}
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 transition"
                                  >
                                    <Minus className="h-4 w-4" />
                                  </button>
                                  <span className="flex-1 text-center font-display text-sm font-bold text-white">
                                    Saison {currentSeason}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setCurrentSeason((s) => s + 1)}
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 transition"
                                  >
                                    <Plus className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>

                              {/* Episode */}
                              <div>
                                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                                  Épisode actuel {maxEpisodes ? `/ ${maxEpisodes}` : ''}
                                </label>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setCurrentEpisode((e) => Math.max(0, e - 1))}
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 transition"
                                  >
                                    <Minus className="h-4 w-4" />
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    max={maxEpisodes || undefined}
                                    value={currentEpisode}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value, 10);
                                      if (Number.isNaN(val)) {
                                        setCurrentEpisode(0);
                                        return;
                                      }
                                      setCurrentEpisode(
                                        maxEpisodes ? Math.min(maxEpisodes, Math.max(0, val)) : Math.max(0, val)
                                      );
                                    }}
                                    className="w-full rounded-xl border border-white/15 bg-night-950/70 py-1.5 text-center font-display text-sm font-bold text-white focus:border-emerald-400 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCurrentEpisode((e) =>
                                        maxEpisodes ? Math.min(maxEpisodes, e + 1) : e + 1
                                      )
                                    }
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 transition"
                                  >
                                    <Plus className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Progress bar */}
                            <div>
                              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-300">
                                <span>Progression</span>
                                <span className="font-semibold text-emerald-300">
                                  {maxEpisodes ? `${progressPercent}% (${currentEpisode}/${maxEpisodes})` : `Ép. ${currentEpisode}`}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                                <motion.div
                                  initial={false}
                                  animate={{ width: `${maxEpisodes ? progressPercent : Math.min(100, currentEpisode * 4)}%` }}
                                  transition={{ duration: 0.3 }}
                                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                                />
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* 3. Language Tag Quick Selector */}
                    <div>
                      <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                        Version / Langue
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {LANGUAGE_OPTIONS.map((opt) => {
                          const active = language === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setLanguage(opt.id)}
                              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                                active
                                  ? `${opt.color} ring-1 ring-current`
                                  : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      {language === 'Attente VF' && !settings.notifyVostfrForWaitingVf && (
                        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300/90">
                          <BellOff className="h-3.5 w-3.5 shrink-0" />
                          Alertes d’épisodes/saisons VOSTFR masquées tant que tu attends la VF.
                        </p>
                      )}
                    </div>

                    {/* 4. Multi-criteria Rating System (unlocked only for En cours or Terminé) */}
                    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                      <div className="mb-4 flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm font-bold text-white">
                            Notation détaillée
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            Moyenne automatique uniquement sur les critères chiffrés non passés.
                          </p>
                        </div>

                        <div className="shrink-0 rounded-2xl border border-amber-400/30 bg-amber-500/15 px-3 py-1.5 text-center">
                          <span className="block text-[9px] font-bold uppercase tracking-wider text-amber-200/80">
                            Globale
                          </span>
                          <span className="font-display text-lg font-extrabold text-amber-300">
                            {ratingsUnlocked && globalScore !== null ? `${formatScore(globalScore)}/5` : '—'}
                          </span>
                        </div>
                      </div>

                      {!ratingsUnlocked ? (
                        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-night-950/50 py-7 text-center px-4">
                          <Lock className="h-5 w-5 text-slate-400" />
                          <p className="text-xs font-medium text-slate-300">
                            {isUnreleased ? (
                              <>
                                Notation verrouillée : cette saison n’est pas encore sortie.
                              </>
                            ) : (
                              <>
                                Notation débloquée uniquement lorsque l’animé est <strong className="text-emerald-300">En cours</strong> ou <strong className="text-purple-300">Terminé</strong>.
                              </>
                            )}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {/* Numeric Star Criteria */}
                          {RATING_CRITERIA.map((criterion) => {
                            const isSkipped = Boolean(ratings.skipped?.[criterion.key]);
                            const currentVal = ratings[criterion.key];
                            return (
                              <div
                                key={criterion.key}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5"
                              >
                                <div className="min-w-[130px]">
                                  <span
                                    className={`text-xs font-semibold ${
                                      isSkipped ? 'text-slate-500 line-through' : 'text-slate-200'
                                    }`}
                                  >
                                    {criterion.label}
                                  </span>
                                  {!isSkipped && typeof currentVal === 'number' && (
                                    <span className="ml-2 text-xs font-bold text-amber-300">
                                      {formatScore(currentVal)}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-3">
                                  <StarRating
                                    value={isSkipped ? null : currentVal}
                                    onChange={(v) => handleCriterionScore(criterion.key, v)}
                                    disabled={isSkipped}
                                    size="sm"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSkip(criterion.key)}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                      isSkipped
                                        ? 'border-purple-400/40 bg-purple-500/20 text-purple-200'
                                        : 'border-white/10 bg-white/[0.04] text-slate-400 hover:bg-white/10 hover:text-white'
                                    }`}
                                  >
                                    {isSkipped ? (
                                      <>
                                        <RotateCcw className="h-3 w-3" />
                                        Noter
                                      </>
                                    ) : (
                                      'Passer'
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}

                          {/* 5. Vitesse / Rythme */}
                          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                            <div className="mb-2.5 flex items-center justify-between">
                              <span
                                className={`text-xs font-semibold ${
                                  ratings.skipped?.pacing ? 'text-slate-500 line-through' : 'text-slate-200'
                                }`}
                              >
                                Vitesse / Rythme
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleSkip('pacing')}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                  ratings.skipped?.pacing
                                    ? 'border-purple-400/40 bg-purple-500/20 text-purple-200'
                                    : 'border-white/10 bg-white/[0.04] text-slate-400 hover:bg-white/10 hover:text-white'
                                }`}
                              >
                                {ratings.skipped?.pacing ? (
                                  <>
                                    <RotateCcw className="h-3 w-3" />
                                    Choisir
                                  </>
                                ) : (
                                  'Passer'
                                )}
                              </button>
                            </div>

                            <div
                              className={`grid grid-cols-3 gap-2 ${
                                ratings.skipped?.pacing ? 'opacity-35 pointer-events-none' : ''
                              }`}
                            >
                              {PACING_OPTIONS.map((p) => {
                                const active = ratings.pacing === p.id && !ratings.skipped?.pacing;
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => handleCriterionScore('pacing', p.id)}
                                    className={`rounded-xl border px-2 py-2 text-center transition ${
                                      active
                                        ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                                        : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                                    }`}
                                  >
                                    <span className="block text-xs font-bold">{p.label}</span>
                                    <span className="hidden text-[10px] text-slate-400 sm:block">
                                      {p.desc}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Sticky Footer Actions */}
                <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] bg-night-950/90 px-5 py-4 backdrop-blur-xl sm:px-7 pb-safe">
                  {existingEntry ? (
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Retirer</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-2.5">
                    <button type="button" onClick={closeAnimeModal} className="btn-ghost text-xs sm:text-sm">
                      Annuler
                    </button>
                    <button type="button" onClick={handleSave} className="btn-primary text-xs sm:text-sm">
                      <Check className="h-4 w-4" />
                      <span>{existingEntry ? 'Mettre à jour' : 'Ajouter à ma liste'}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

    {/* Cascade completion & rating propagation prompt when marking Season N > 1 as Completed */}
    <AnimatePresence>
      {cascadePrompt && (() => {
        const currNum = selectedAnime?.seasonsInfo?.currentSeasonNumber || 2;
        const incCount = cascadePrompt.incompleteSeasons.length;
        const unratedCount = cascadePrompt.unratedSeasons.length;
        const hasRating = cascadePrompt.hasCurrentRating;
        const rangeLabel =
          cascadePrompt.allPrevious.length > 0
            ? `S${cascadePrompt.allPrevious[0].number}–S${cascadePrompt.allPrevious[cascadePrompt.allPrevious.length - 1].number}`
            : '';

        const targetSeasons = incCount > 0 ? cascadePrompt.incompleteSeasons : cascadePrompt.unratedSeasons;

        return (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCascadePrompt(null)}
            className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel relative w-full max-w-md rounded-3xl p-6 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setCascadePrompt(null)}
                aria-label="Fermer"
                className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="flex-1 pt-0.5 pr-4">
                  <h3 className="font-display text-lg font-bold text-white">
                    {incCount > 0
                      ? 'Saisons précédentes détectées'
                      : 'Noter aussi les saisons précédentes ?'}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                    {incCount > 0 ? (
                      <>
                        Tu viens de terminer la <strong className="text-white">Saison {currNum}</strong> de{' '}
                        <strong className="text-purple-200">{title}</strong>.{' '}
                        <strong className="text-emerald-300">
                          {incCount} saison(s) précédente(s) ({rangeLabel})
                        </strong>{' '}
                        ne sont pas encore terminées.
                      </>
                    ) : (
                      <>
                        Tu as noté la <strong className="text-white">Saison {currNum}</strong> de{' '}
                        <strong className="text-purple-200">{title}</strong>{' '}
                        {cascadePrompt.currentScore !== null && (
                          <span className="font-bold text-amber-300">
                            ({formatScore(cascadePrompt.currentScore)}/5)
                          </span>
                        )}
                        .{' '}
                        <strong className="text-amber-200">
                          {unratedCount} saison(s) précédente(s)
                        </strong>{' '}
                        n’ont pas encore de note.
                      </>
                    )}
                  </p>
                  {hasRating && unratedCount > 0 && (
                    <p className="mt-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                      Veux-tu aussi appliquer exactement la même note
                      {cascadePrompt.currentScore !== null ? ` (${formatScore(cascadePrompt.currentScore)}/5)` : ''}{' '}
                      à toutes les saisons précédentes non notées, ou préfères-tu les noter toi-même ?
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                {/* Primary: Complete + Copy Ratings (when applicable) */}
                {hasRating && unratedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedAnime) {
                        const unionMap = new Map();
                        [...cascadePrompt.incompleteSeasons, ...cascadePrompt.unratedSeasons].forEach((s) =>
                          unionMap.set(s.id, s)
                        );
                        completeWithPreviousSeasons(
                          selectedAnime,
                          cascadePrompt.userFields,
                          [...unionMap.values()],
                          { markCompleted: true, applyRatings: true }
                        );
                      }
                      setCascadePrompt(null);
                      closeAnimeModal();
                    }}
                    className="btn-primary w-full justify-center py-2.5 text-xs sm:text-sm"
                  >
                    <Star className="h-4 w-4 fill-white" />
                    <span>
                      {incCount > 0
                        ? `Tout terminer + copier ma note (${rangeLabel})`
                        : `Copier ma note sur ${rangeLabel}`}
                    </span>
                  </button>
                )}

                {/* Secondary: Complete WITHOUT copying ratings (rate manually) */}
                {incCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedAnime) {
                        completeWithPreviousSeasons(
                          selectedAnime,
                          cascadePrompt.userFields,
                          targetSeasons,
                          { markCompleted: true, applyRatings: false }
                        );
                      }
                      setCascadePrompt(null);
                      closeAnimeModal();
                    }}
                    className={
                      hasRating && unratedCount > 0
                        ? 'btn-ghost w-full justify-center py-2.5 text-xs sm:text-sm'
                        : 'btn-primary w-full justify-center py-2.5 text-xs sm:text-sm'
                    }
                  >
                    <Check className="h-4 w-4" />
                    <span>
                      {hasRating && unratedCount > 0
                        ? `Tout terminer, je noterai moi-même`
                        : `Oui, tout terminer (S1–S${currNum})`}
                    </span>
                  </button>
                )}

                {/* Tertiary: Save only current season */}
                <button
                  type="button"
                  onClick={() => {
                    if (selectedAnime) {
                      upsertAnime(selectedAnime, cascadePrompt.userFields);
                    }
                    setCascadePrompt(null);
                    closeAnimeModal();
                  }}
                  className="btn-ghost w-full justify-center py-2 text-xs text-slate-400 hover:text-white"
                >
                  {incCount > 0
                    ? `Non, enregistrer seulement la S${currNum}`
                    : 'Non, je noterai moi-même'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        );
      })()}
    </AnimatePresence>
    </>
  );
}
