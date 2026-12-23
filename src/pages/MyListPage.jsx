import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Bookmark, Search, Sparkles, Star } from 'lucide-react';
import { useAnime } from '../context/AnimeContext';
import {
  formatScore,
  getLanguageMeta,
  getPreferredTitle,
  getStatusMeta,
  groupAnimeByFranchise,
} from '../utils/rating';
import AnimePoster from '../components/AnimePoster';
import NewsBadge from '../components/NewsBadge';

const STATUS_FILTERS = [
  { id: 'all', label: 'Tous' },
  { id: 'watching', label: 'En cours' },
  { id: 'plan_to_watch', label: 'À voir' },
  { id: 'completed', label: 'Terminés' },
  { id: 'paused', label: 'En pause' },
];

const LANG_FILTERS = [
  { id: 'all', label: 'Toutes langues' },
  { id: 'VF', label: 'VF' },
  { id: 'VOSTFR', label: 'VOSTFR' },
  { id: 'VF & VOSTFR', label: 'VF & VOSTFR' },
  { id: 'Attente VF', label: 'Attente VF' },
];

export default function MyListPage({ onNavigate }) {
  const { animeList, settings, openAnimeModal } = useAnime();

  const [statusFilter, setStatusFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [textFilter, setTextFilter] = useState('');

  // Group all seasons of the same franchise into ONE clean card
  const groupedList = useMemo(
    () => groupAnimeByFranchise(animeList, settings),
    [animeList, settings]
  );

  const filteredList = useMemo(() => {
    const q = textFilter.trim().toLowerCase();
    return groupedList
      .filter((group) => {
        if (statusFilter !== 'all' && group.status !== statusFilter) return false;
        if (langFilter !== 'all' && !group.languages.includes(langFilter)) return false;
        if (q) {
          const hay = group.entries
            .map((item) => `${item.title?.english || ''} ${item.title?.romaji || ''} ${item.title?.native || ''}`)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  }, [groupedList, statusFilter, langFilter, textFilter]);

  const countByStatus = useMemo(() => {
    const counts = { all: groupedList.length, watching: 0, plan_to_watch: 0, completed: 0, paused: 0 };
    groupedList.forEach((g) => {
      if (counts[g.status] !== undefined) counts[g.status] += 1;
    });
    return counts;
  }, [groupedList]);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Ma Liste <span className="text-gradient">Animés</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {groupedList.length} animé(s) suivi(s) • Saisons regroupées automatiquement.
          </p>
        </div>

        {/* Text Filter */}
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={textFilter}
            onChange={(e) => setTextFilter(e.target.value)}
            placeholder="Filtrer ma liste…"
            className="w-full rounded-xl border border-white/[0.1] bg-white/[0.04] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/50 focus:outline-none"
          />
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-3">
        {/* Status pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-neon-violet/50 bg-neon-violet/20 text-white shadow-glow-sm'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-white/[0.07] text-slate-400'
                  }`}
                >
                  {countByStatus[f.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Language pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {LANG_FILTERS.map((f) => {
            const active = langFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setLangFilter(f.id)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                    : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid */}
      {groupedList.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center gap-3 p-12 text-center">
          <Bookmark className="h-8 w-8 text-slate-500" />
          <p className="font-display text-base font-bold text-white">Ta liste est vide</p>
          <p className="max-w-md text-xs text-slate-400">
            Recherche n’importe quel animé dans la barre en haut pour commencer ta collection.
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.('ranking')}
            className="btn-primary mt-1 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Parcourir le Classement Mondial</span>
          </button>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="glass-card p-10 text-center text-sm text-slate-400">
          Aucun animé ne correspond à ces filtres.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filteredList.map((group, idx) => {
            const title = getPreferredTitle(group.title);
            const langMeta = getLanguageMeta(group.language);
            const statusMeta = getStatusMeta(group.status);
            const sequelAlert = group.alerts.find(
              (a) => a.type === 'sequel_available' || a.type === 'sequel_announced'
            );

            const epTotalLabel = group.totalEpisodes > 0 ? `/${group.totalEpisodes}${group.hasUnknownEpisodes ? '+' : ''}` : '';
            const seasonsLabel =
              group.releasedSeasonsTotal > 1
                ? `${group.completedSeasonsCount}/${group.releasedSeasonsTotal} sais.${group.announcedSeasons > 0 ? ` (+${group.announcedSeasons})` : ''}`
                : `1 sais.${group.announcedSeasons > 0 ? ` (+${group.announcedSeasons})` : ''}`;

            return (
              <motion.button
                key={group.groupKey}
                type="button"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.3) }}
                onClick={() => openAnimeModal(group.targetEntry)}
                className="glass-card-hover group flex flex-col overflow-hidden p-2.5 text-left"
              >
                {/* Poster (pp) with overlay badges */}
                <div className="relative">
                  <AnimePoster
                    coverImage={group.coverImage}
                    title={title}
                    className="w-full rounded-xl border border-white/10"
                  />

                  {/* Top left: Global Score */}
                  <div className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-night-950/85 px-2 py-0.5 text-[11px] font-bold text-amber-300 backdrop-blur-md">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    <span>{group.globalScore !== null ? formatScore(group.globalScore) : '—'}</span>
                  </div>

                  {/* Top right: Language badge */}
                  <div
                    className={`absolute right-2 top-2 rounded-lg border px-1.5 py-0.5 text-[9px] font-bold backdrop-blur-md ${langMeta.color}`}
                  >
                    {langMeta.label === 'VF & VOSTFR' ? 'VF/VO' : langMeta.label}
                  </div>

                  {/* Bottom sequel badge */}
                  {sequelAlert && (
                    <div className="absolute inset-x-1.5 bottom-1.5 flex justify-center">
                      <NewsBadge alert={sequelAlert} compact />
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="mt-2.5 flex flex-1 flex-col justify-between px-0.5">
                  <div>
                    <h3 className="line-clamp-2 font-display text-xs font-bold leading-snug text-white group-hover:text-purple-200 transition sm:text-sm">
                      {title}
                    </h3>
                    <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
                      <span className={`truncate font-semibold ${statusMeta.color.split(' ')[0]}`}>
                        {statusMeta.shortLabel}
                      </span>
                      <span className="shrink-0 text-slate-400">
                        {group.watchedEpisodes}{epTotalLabel} ép.
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] font-medium text-cyan-200/80">
                      {seasonsLabel}
                    </p>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-neon-violet to-neon-cyan"
                      style={{ width: `${group.progressPercent}%` }}
                    />
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}
