export const STATUS_OPTIONS = [
  { id: 'plan_to_watch', label: 'À voir plus tard', shortLabel: 'À voir', color: 'text-sky-300 bg-sky-500/15 border-sky-400/25' },
  { id: 'watching', label: 'En cours', shortLabel: 'En cours', color: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/25' },
  { id: 'completed', label: 'Terminé', shortLabel: 'Terminé', color: 'text-purple-300 bg-purple-500/15 border-purple-400/25' },
  { id: 'paused', label: 'En pause / Abandonné', shortLabel: 'En pause', color: 'text-amber-300 bg-amber-500/15 border-amber-400/25' },
];

export const LANGUAGE_OPTIONS = [
  { id: 'VF', label: 'VF', color: 'text-cyan-200 bg-cyan-500/20 border-cyan-400/35' },
  { id: 'VOSTFR', label: 'VOSTFR', color: 'text-violet-200 bg-violet-500/20 border-violet-400/35' },
  { id: 'VF & VOSTFR', label: 'VF & VOSTFR', color: 'text-emerald-200 bg-emerald-500/20 border-emerald-400/35' },
  { id: 'Attente VF', label: 'Attente VF', color: 'text-amber-200 bg-amber-500/20 border-amber-400/35' },
];

export const PACING_OPTIONS = [
  { id: 'Lent', label: 'Lent', desc: 'Posé & contemplatif' },
  { id: 'Équilibré', label: 'Équilibré', desc: 'Fluide & maîtrisé' },
  { id: 'Intense', label: 'Intense', desc: 'Rythme effréné' },
];

export const RATING_CRITERIA = [
  { key: 'story', label: 'Histoire / Écriture', shortLabel: 'Écriture' },
  { key: 'animation', label: 'Animation', shortLabel: 'Animation' },
  { key: 'ost', label: 'OST / Bande-son', shortLabel: 'OST' },
  { key: 'characters', label: 'Personnages', shortLabel: 'Personnages' },
];

export const GENRE_FR_MAP = {
  Action: 'Action',
  Adventure: 'Aventure',
  Comedy: 'Comédie',
  Drama: 'Drame',
  Ecchi: 'Ecchi',
  Fantasy: 'Fantaisie',
  Horror: 'Horreur',
  'Mahou Shoujo': 'Magical Girl',
  Mecha: 'Mecha',
  Music: 'Musique',
  Mystery: 'Mystère',
  Psychological: 'Psychologique',
  Romance: 'Romance',
  'Sci-Fi': 'Science-Fiction',
  'Slice of Life': 'Tranche de vie',
  Sports: 'Sport',
  Supernatural: 'Surnaturel',
  Thriller: 'Thriller',
};

export function translateGenre(genre) {
  return GENRE_FR_MAP[genre] || genre;
}

export function getStatusMeta(statusId) {
  return STATUS_OPTIONS.find((s) => s.id === statusId) || STATUS_OPTIONS[0];
}

export function getLanguageMeta(langId) {
  return LANGUAGE_OPTIONS.find((l) => l.id === langId) || LANGUAGE_OPTIONS[1];
}

export function createEmptyRatings() {
  return {
    story: null,
    animation: null,
    ost: null,
    characters: null,
    pacing: null,
    skipped: {
      story: false,
      animation: false,
      ost: false,
      characters: false,
      pacing: false,
    },
  };
}

/**
 * Calculates the global score out of 5 using ONLY non-skipped numeric criteria.
 * A skipped criterion NEVER counts as 0.
 */
export function calculateGlobalRating(ratings) {
  if (!ratings) return null;
  const skipped = ratings.skipped || {};
  const values = [];

  for (const criterion of RATING_CRITERIA) {
    if (skipped[criterion.key]) continue;
    const val = ratings[criterion.key];
    if (typeof val === 'number' && val >= 0.5 && val <= 5) {
      values.push(val);
    }
  }

  if (values.length === 0) return null;
  const avg = values.reduce((acc, v) => acc + v, 0) / values.length;
  return Math.round(avg * 100) / 100;
}

export function formatScore(score) {
  if (typeof score !== 'number' || Number.isNaN(score)) return '—';
  return Number.isInteger(score) ? `${score.toFixed(1)}` : `${Math.round(score * 10) / 10}`.replace(/\.(\d)$/, '.$1');
}

export function getPreferredTitle(titleObj) {
  if (!titleObj) return 'Animé sans titre';
  if (typeof titleObj === 'string') return titleObj;
  return titleObj.english || titleObj.romaji || titleObj.native || 'Animé sans titre';
}

/**
 * Formats exact season & episode counts into a compact French label.
 * e.g. "2 saisons · 25 ép.", "4 saisons (+1 ann.) · 75 ép.", "1 film · 1 ép."
 */
export function formatSeasonsSummary(anime, { compact = false } = {}) {
  const info = anime?.seasonsInfo;
  if (!info) {
    if (anime?.format === 'MOVIE') return 'Film';
    return anime?.episodes ? `${anime.episodes} ép.` : 'Ép. TBA';
  }

  if (info.isMovieOnly) {
    return compact ? 'Film' : '1 film · 1 ép.';
  }

  const relCount = info.releasedSeasons || info.totalSeasons || 1;
  const annCount = info.announcedSeasons || 0;
  const seasonWord = relCount > 1 ? 'saisons' : 'saison';
  const epLabel =
    info.totalEpisodes > 0
      ? `${info.totalEpisodes}${info.hasUnknownEpisodes ? '+' : ''} ép.`
      : 'Ép. TBA';

  if (compact) {
    return annCount > 0
      ? `${relCount}S (+${annCount}) · ${epLabel}`
      : `${relCount} ${relCount > 1 ? 'sais.' : 'sais.'} · ${epLabel}`;
  }

  return annCount > 0
    ? `${relCount} ${seasonWord} (+${annCount} annoncée${annCount > 1 ? 's' : ''}) · ${epLabel}`
    : `${relCount} ${seasonWord} · ${epLabel}`;
}

/**
 * Returns a stable franchise grouping key anchored on Season 1 ID when available.
 */
export function getFranchiseGroupKey(anime) {
  const rootId = anime?.seasonsInfo?.seasons?.[0]?.id;
  if (rootId) return `root:${rootId}`;
  return `id:${anime?.id}`;
}

/**
 * Groups multiple season entries belonging to the same franchise into ONE card
 * while preserving each individual season's status, episodes, and ratings.
 */
export function groupAnimeByFranchise(animeList, settings = { notifyVostfrForWaitingVf: false }) {
  const safeList = Array.isArray(animeList) ? animeList : [];
  const groups = new Map();

  for (const entry of safeList) {
    if (!entry?.id) continue;
    const key = getFranchiseGroupKey(entry);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }

  const result = [];
  for (const [groupKey, entries] of groups.entries()) {
    // Prefer the entry with the richest seasonsInfo
    const withInfo = entries.find((e) => e.seasonsInfo?.seasons?.length) || entries[0];
    const info = withInfo.seasonsInfo || null;
    const rootSeason = info?.seasons?.[0] || null;
    const rootEntry = rootSeason ? entries.find((e) => e.id === rootSeason.id) : null;

    // Sort entries by season order when known
    const sortedEntries = [...entries].sort((a, b) => {
      const sa = a.seasonsInfo?.currentSeasonNumber || a.currentSeason || 1;
      const sb = b.seasonsInfo?.currentSeasonNumber || b.currentSeason || 1;
      return sa - sb;
    });

    // Which season to open when clicking the grouped card
    const watchingEntry = sortedEntries.find((e) => e.status === 'watching');
    const targetEntry = watchingEntry || rootEntry || sortedEntries[0];

    // Display title & cover anchored on Season 1 (clean franchise title, no "Season 2 / Final Part")
    const displayTitle = rootSeason?.title || rootEntry?.title || targetEntry.title;
    const displayCover =
      rootEntry?.coverImage?.large || rootSeason?.coverImage?.large
        ? {
            extraLarge: rootEntry?.coverImage?.extraLarge || rootSeason?.coverImage?.large || targetEntry.coverImage?.extraLarge,
            large: rootEntry?.coverImage?.large || rootSeason?.coverImage?.large || targetEntry.coverImage?.large,
            medium: rootEntry?.coverImage?.medium || rootSeason?.coverImage?.medium || targetEntry.coverImage?.medium,
            color: rootEntry?.coverImage?.color || targetEntry.coverImage?.color || '#8B5CF6',
          }
        : targetEntry.coverImage;

    // Combined watched episodes across unique tracked seasons
    const watchedEpisodes = entries.reduce((sum, e) => {
      if (e.status === 'completed' && e.episodes) {
        return sum + Math.max(e.episodes, e.currentEpisode || 0);
      }
      return sum + (e.currentEpisode || 0);
    }, 0);

    const releasedSeasonsTotal = info?.releasedSeasons || info?.totalSeasons || entries.length;
    const totalEpisodes =
      info?.totalEpisodes > 0
        ? info.totalEpisodes
        : entries.reduce((sum, e) => sum + (e.episodes || 0), 0);

    const completedSeasonsCount = entries.filter((e) => e.status === 'completed').length;

    // Aggregate status
    let groupStatus = targetEntry.status || 'plan_to_watch';
    if (entries.some((e) => e.status === 'watching')) {
      groupStatus = 'watching';
    } else if (completedSeasonsCount > 0 && completedSeasonsCount >= releasedSeasonsTotal) {
      groupStatus = 'completed';
    } else if (completedSeasonsCount > 0) {
      groupStatus = 'watching'; // Partially completed franchise (still in progress)
    } else if (entries.every((e) => e.status === 'paused')) {
      groupStatus = 'paused';
    } else if (entries.every((e) => e.status === 'plan_to_watch')) {
      groupStatus = 'plan_to_watch';
    }

    // Aggregate ratings (average across rated seasons)
    const seasonScores = entries
      .map((e) => calculateGlobalRating(e.ratings))
      .filter((s) => typeof s === 'number');
    const globalScore =
      seasonScores.length > 0
        ? Math.round((seasonScores.reduce((sum, s) => sum + s, 0) / seasonScores.length) * 100) / 100
        : null;

    const criteriaAverages = {};
    for (const c of RATING_CRITERIA) {
      const vals = entries
        .filter((e) => e.ratings && !e.ratings.skipped?.[c.key] && typeof e.ratings[c.key] === 'number')
        .map((e) => e.ratings[c.key]);
      criteriaAverages[c.key] =
        vals.length > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100 : null;
    }

    // Average AniList community score across entries in the franchise
    const worldScores = entries
      .map((e) => e.averageScore)
      .filter((s) => typeof s === 'number');
    const averageScore =
      worldScores.length > 0
        ? Math.round((worldScores.reduce((sum, s) => sum + s, 0) / worldScores.length) * 10) / 10
        : targetEntry.averageScore ?? null;

    // Representative pacing for the franchise (most frequent non-skipped choice)
    const pacingCounts = {};
    entries.forEach((e) => {
      if (e.ratings && !e.ratings.skipped?.pacing && e.ratings.pacing) {
        pacingCounts[e.ratings.pacing] = (pacingCounts[e.ratings.pacing] || 0) + 1;
      }
    });
    const pacing = Object.entries(pacingCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

    // Deduplicated genres & alerts
    const genres = [...new Set(entries.flatMap((e) => e.genres || []))];
    const languages = [...new Set(entries.map((e) => e.language).filter(Boolean))];
    const trackedMap = new Map(safeList.map((item) => [item.id, item]));
    const alerts = [];
    const seenAlertKeys = new Set();
    for (const e of entries) {
      for (const a of detectAnimeAlerts(e, settings, trackedMap)) {
        const dedupKey = a.sequelId ? `seq:${a.sequelId}` : a.id;
        if (!seenAlertKeys.has(dedupKey)) {
          seenAlertKeys.add(dedupKey);
          alerts.push(a);
        }
      }
    }

    const latestUpdatedAt = entries.reduce((latest, e) => {
      if (!e.updatedAt) return latest;
      return !latest || new Date(e.updatedAt) > new Date(latest) ? e.updatedAt : latest;
    }, '');

    const progressPercent =
      groupStatus === 'completed'
        ? 100
        : totalEpisodes > 0
          ? Math.min(100, Math.round((watchedEpisodes / totalEpisodes) * 100))
          : 0;

    result.push({
      groupKey,
      id: targetEntry.id,
      rootId: rootSeason?.id || targetEntry.id,
      title: displayTitle,
      coverImage: displayCover,
      genres,
      language: targetEntry.language || languages[0] || 'VOSTFR',
      languages,
      status: groupStatus,
      watchedEpisodes,
      totalEpisodes,
      completedSeasonsCount,
      releasedSeasonsTotal,
      announcedSeasons: info?.announcedSeasons || 0,
      hasUnknownEpisodes: Boolean(info?.hasUnknownEpisodes),
      isGrouped: entries.length > 1,
      entries: sortedEntries,
      seasonsInfo: info,
      targetEntry,
      globalScore,
      averageScore,
      pacing,
      criteriaAverages,
      ratedSeasonsCount: seasonScores.length,
      progressPercent,
      alerts,
      updatedAt: latestUpdatedAt,
    });
  }

  return result;
}

export function cleanDescription(raw, maxLength = 320) {
  if (!raw) return 'Aucun synopsis disponible pour cet animé.';
  const clean = raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
  if (!maxLength || clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength).trimEnd()}…`;
}

export function formatCountdown(seconds) {
  if (!seconds || seconds <= 0) return 'Imminent';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `dans ${days}j ${hours}h`;
  if (hours > 0) return `dans ${hours}h ${minutes}min`;
  return `dans ${Math.max(1, minutes)} min`;
}

export function formatCompactNumber(num) {
  if (typeof num !== 'number' || Number.isNaN(num) || num <= 0) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}k`;
  return `${num}`;
}

export function estimateSeasonFromTitle(title) {
  if (!title) return null;
  const text = `${title.english || ''} ${title.romaji || ''}`;
  const match = text.match(/(?:season|saison|part)\s*(\d+)|\b(\d+)(?:nd|rd|th)\s*season/i);
  if (match) return parseInt(match[1] || match[2], 10);
  return null;
}

/**
 * Analyzes an anime entry (with AniList metadata) and returns news/release alerts.
 * Respects "Attente VF" unless notifyVostfrForWaitingVf is enabled.
 * When trackedMap is provided, suppresses "Nouvelle saison dispo !" for sequels
 * the user already has in their list (e.g. completed S1..S6 of Attack on Titan).
 */
export function detectAnimeAlerts(
  entry,
  options = { notifyVostfrForWaitingVf: false },
  trackedMap = null
) {
  if (!entry) return [];
  const alerts = [];
  const isWaitingVf = entry.language === 'Attente VF';
  const mutedByVf = isWaitingVf && !options.notifyVostfrForWaitingVf;

  if (mutedByVf) return alerts;

  const personalScore = calculateGlobalRating(entry.ratings);
  const buildHype = (sequel = null) => {
    const members = sequel?.popularity || entry.popularity || 0;
    const effectiveMembers = sequel
      ? Math.max(sequel.popularity || 0, Math.round((entry.popularity || 0) * 0.6))
      : entry.popularity || 0;
    const trending = Math.max(sequel?.trending || 0, entry.trending || 0);
    const favourites = sequel?.favourites || entry.favourites || 0;
    const anticipationScore = effectiveMembers + trending * 500 + favourites * 2;
    return { members, trending, favourites, personalScore, anticipationScore };
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const nextEp = entry.nextAiringEpisode;

  // Detect aired or upcoming next episode (only if user hasn't already completed this season)
  if (entry.status !== 'completed' && nextEp && nextEp.episode) {
    const timeUntil = nextEp.timeUntilAiring ?? (nextEp.airingAt ? nextEp.airingAt - nowSec : null);

    // If episode > 1 and user is behind the already-aired episode
    if (nextEp.episode > 1 && entry.currentEpisode < nextEp.episode - 1 && entry.status === 'watching') {
      const latestAired = nextEp.episode - 1;
      alerts.push({
        id: `${entry.id}-ep-aired-${latestAired}`,
        animeId: entry.id,
        type: 'episode_aired',
        badge: `Ép. ${latestAired} sorti`,
        detail: `Vous êtes à l'ép. ${entry.currentEpisode}. L'ép. ${latestAired} est disponible !`,
        priority: 3,
        ...buildHype(null),
      });
    } else if (timeUntil !== null && timeUntil <= 0) {
      alerts.push({
        id: `${entry.id}-ep-now-${nextEp.episode}`,
        animeId: entry.id,
        type: 'episode_aired',
        badge: `Ép. ${nextEp.episode} sorti`,
        detail: `Le nouvel épisode ${nextEp.episode} vient de sortir !`,
        priority: 3,
        ...buildHype(null),
      });
    } else if (timeUntil !== null && timeUntil <= 7 * 86400) {
      alerts.push({
        id: `${entry.id}-ep-soon-${nextEp.episode}`,
        animeId: entry.id,
        type: 'episode_upcoming',
        badge: `Ép. ${nextEp.episode} ${formatCountdown(timeUntil)}`,
        detail: `Diffusion prévue ${formatCountdown(timeUntil)}`,
        priority: 2,
        ...buildHype(null),
      });
    }
  }

  // Detect sequels (new season available or announced)
  const sequel = entry.sequel;
  if (sequel && sequel.id) {
    const alreadyTracked = trackedMap ? trackedMap.get(sequel.id) : null;
    const matchedSeasonNumber = entry.seasonsInfo?.seasons?.find((s) => s.id === entry.id)?.number;
    const seasonNum =
      estimateSeasonFromTitle(sequel.title) ||
      (matchedSeasonNumber ? matchedSeasonNumber + 1 : null) ||
      (entry.seasonsInfo?.currentSeasonNumber ? entry.seasonsInfo.currentSeasonNumber + 1 : null) ||
      (entry.currentSeason ? entry.currentSeason + 1 : 2);

    if (sequel.status === 'RELEASING' || sequel.status === 'FINISHED') {
      // Do NOT alert "Nouvelle saison dispo !" if user already tracks/completed that season
      if (!alreadyTracked) {
        alerts.push({
          id: `${entry.id}-sequel-avail-${sequel.id}`,
          animeId: entry.id,
          sequelId: sequel.id,
          sequel,
          type: 'sequel_available',
          badge: 'Nouvelle saison dispo !',
          detail: `${getPreferredTitle(sequel.title)} est disponible (${sequel.episodes ? `${sequel.episodes} ép.` : 'en cours'}).`,
          priority: 3,
          ...buildHype(sequel),
        });
      }
    } else if (sequel.status === 'NOT_YET_RELEASED') {
      const yearLabel = sequel.seasonYear ? ` (${sequel.seasonYear})` : '';
      alerts.push({
        id: `${entry.id}-sequel-ann-${sequel.id}`,
        animeId: entry.id,
        sequelId: sequel.id,
        sequel,
        type: 'sequel_announced',
        badge: `Saison ${seasonNum} annoncée`,
        detail: `${getPreferredTitle(sequel.title)} annoncée${yearLabel}.`,
        priority: 1,
        ...buildHype(sequel),
      });
    }
  }

  return alerts;
}

/**
 * Computes rich stats for the "Anime Wrapped" slideshow and PNG Story card.
 * Groups multi-season franchises so each anime only appears ONCE in Top 5,
 * Versus Mondial, genres, languages, and criterion averages.
 */
export function computeWrappedStats(animeList) {
  const safeList = Array.isArray(animeList) ? animeList : [];

  // Total episodes across ALL watched seasons (every episode counts!)
  const totalEpisodes = safeList.reduce((sum, item) => {
    if (item.status === 'completed' && item.episodes) {
      return sum + Math.max(item.episodes, item.currentEpisode || 0);
    }
    return sum + (item.currentEpisode || 0);
  }, 0);

  const totalMinutes = totalEpisodes * 24;
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
  const totalDays = Math.round((totalHours / 24) * 10) / 10;

  // Group seasons into unique franchises for rankings, profile, genres, and Top 5
  const grouped = groupAnimeByFranchise(safeList);

  const completedCount = grouped.filter((g) => g.status === 'completed').length;
  const watchingCount = grouped.filter((g) => g.status === 'watching').length;

  // Top 5 personal based on franchise global rating (1 entry per anime)
  const ratedAnime = grouped
    .filter((g) => typeof g.globalScore === 'number')
    .sort((a, b) => {
      if (b.globalScore !== a.globalScore) return b.globalScore - a.globalScore;
      return (b.averageScore || 0) - (a.averageScore || 0);
    });

  const top5 = ratedAnime.slice(0, 5);

  // Criterion averages (1 vote per franchise so multi-season sagas don't skew averages)
  const criteriaStats = RATING_CRITERIA.map((c) => {
    const vals = grouped
      .map((g) => g.criteriaAverages?.[c.key])
      .filter((v) => typeof v === 'number');
    const avg = vals.length > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100 : null;
    return { ...c, average: avg, count: vals.length };
  });

  const favoriteCriterion = [...criteriaStats]
    .filter((c) => c.average !== null)
    .sort((a, b) => b.average - a.average)[0] || null;

  // Pacing preference (1 vote per franchise)
  const pacingCounts = {};
  grouped.forEach((g) => {
    if (g.pacing) {
      pacingCounts[g.pacing] = (pacingCounts[g.pacing] || 0) + 1;
    }
  });
  const topPacing = Object.entries(pacingCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  // Language split (1 entry per franchise)
  let vfCount = 0;
  let vostfrCount = 0;
  let bothCount = 0;
  let waitingVfCount = 0;
  grouped.forEach((g) => {
    if (g.language === 'VF') vfCount += 1;
    else if (g.language === 'VOSTFR') vostfrCount += 1;
    else if (g.language === 'VF & VOSTFR') bothCount += 1;
    else if (g.language === 'Attente VF') waitingVfCount += 1;
  });

  const totalLang = Math.max(1, grouped.length);
  const vfPercent = Math.round(((vfCount + bothCount) / totalLang) * 100);
  const vostfrPercent = Math.round(((vostfrCount + waitingVfCount + bothCount) / totalLang) * 100);
  const pureVfPercent = Math.round((vfCount / totalLang) * 100);
  const pureVostfrPercent = Math.round((vostfrCount / totalLang) * 100);

  // Top 3 genres (1 vote per franchise)
  const genreMap = {};
  grouped.forEach((g) => {
    (g.genres || []).forEach((genre) => {
      const fr = translateGenre(genre);
      genreMap[fr] = (genreMap[fr] || 0) + 1;
    });
  });

  const topGenres = Object.entries(genreMap)
    .map(([name, count]) => ({ name, count, percent: Math.round((count / totalLang) * 100) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  // Global Versus (biggest gap between personal franchise rating /5 and AniList average /20)
  let versus = null;
  let maxAbsDiff = -1;
  ratedAnime.forEach((g) => {
    if (typeof g.averageScore !== 'number') return;
    const worldOn5 = Math.round((g.averageScore / 20) * 100) / 100;
    const diff = Math.round((g.globalScore - worldOn5) * 100) / 100;
    const absDiff = Math.abs(diff);
    if (absDiff > maxAbsDiff) {
      maxAbsDiff = absDiff;
      versus = {
        anime: g,
        personalScore: g.globalScore,
        worldScore: worldOn5,
        diff,
        kind: diff >= 0 ? 'crush' : 'disagree',
      };
    }
  });

  const overallAvg =
    ratedAnime.length > 0
      ? Math.round((ratedAnime.reduce((sum, g) => sum + g.globalScore, 0) / ratedAnime.length) * 100) / 100
      : null;

  return {
    totalAnime: grouped.length,
    totalEpisodes,
    totalHours,
    totalDays,
    completedCount,
    watchingCount,
    ratedCount: ratedAnime.length,
    overallAvg,
    top5,
    criteriaStats,
    favoriteCriterion,
    topPacing,
    languageStats: { vfCount, vostfrCount, bothCount, waitingVfCount, vfPercent, vostfrPercent, pureVfPercent, pureVostfrPercent },
    topGenres,
    versus,
  };
}
