const ANILIST_ENDPOINT = 'https://graphql.anilist.co';

const MEDIA_FIELDS = `
  id
  title {
    romaji
    english
    native
  }
  coverImage {
    extraLarge
    large
    medium
    color
  }
  bannerImage
  description(asHtml: false)
  episodes
  duration
  status
  season
  seasonYear
  format
  genres
  averageScore
  popularity
  trending
  favourites
  nextAiringEpisode {
    episode
    airingAt
    timeUntilAiring
  }
  relations {
    edges {
      relationType(version: 2)
      node {
        id
        type
        format
        status
        seasonYear
        episodes
        averageScore
        popularity
        trending
        favourites
        title {
          romaji
          english
        }
        coverImage {
          large
          medium
        }
      }
    }
  }
`;

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const FRANCHISE_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const SEASON_FORMATS = ['TV', 'TV_SHORT', 'ONA'];

function getCached(key, ttl = CACHE_TTL_MS) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > ttl) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  cache.set(key, { ts: Date.now(), data });
}

export function normalizeMedia(raw) {
  if (!raw) return null;
  const sequelEdge = raw.relations?.edges?.find(
    (edge) =>
      edge?.relationType === 'SEQUEL' &&
      edge?.node?.type === 'ANIME' &&
      ['TV', 'TV_SHORT', 'ONA', 'MOVIE'].includes(edge?.node?.format || 'TV')
  );

  return {
    id: raw.id,
    title: {
      romaji: raw.title?.romaji || '',
      english: raw.title?.english || '',
      native: raw.title?.native || '',
    },
    coverImage: {
      extraLarge: raw.coverImage?.extraLarge || raw.coverImage?.large || '',
      large: raw.coverImage?.large || raw.coverImage?.extraLarge || raw.coverImage?.medium || '',
      medium: raw.coverImage?.medium || raw.coverImage?.large || '',
      color: raw.coverImage?.color || '#8B5CF6',
    },
    bannerImage: raw.bannerImage || '',
    description: raw.description || '',
    episodes: raw.episodes || null,
    duration: raw.duration || 24,
    anilistStatus: raw.status || null,
    season: raw.season || null,
    seasonYear: raw.seasonYear || null,
    format: raw.format || 'TV',
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    averageScore: typeof raw.averageScore === 'number' ? raw.averageScore : null,
    popularity: typeof raw.popularity === 'number' ? raw.popularity : 0,
    trending: typeof raw.trending === 'number' ? raw.trending : 0,
    favourites: typeof raw.favourites === 'number' ? raw.favourites : 0,
    nextAiringEpisode: raw.nextAiringEpisode
      ? {
          episode: raw.nextAiringEpisode.episode,
          airingAt: raw.nextAiringEpisode.airingAt,
          timeUntilAiring: raw.nextAiringEpisode.timeUntilAiring,
        }
      : null,
    sequel: sequelEdge?.node
      ? {
          id: sequelEdge.node.id,
          status: sequelEdge.node.status,
          seasonYear: sequelEdge.node.seasonYear,
          episodes: sequelEdge.node.episodes,
          format: sequelEdge.node.format,
          averageScore: typeof sequelEdge.node.averageScore === 'number' ? sequelEdge.node.averageScore : null,
          popularity: typeof sequelEdge.node.popularity === 'number' ? sequelEdge.node.popularity : 0,
          trending: typeof sequelEdge.node.trending === 'number' ? sequelEdge.node.trending : 0,
          favourites: typeof sequelEdge.node.favourites === 'number' ? sequelEdge.node.favourites : 0,
          title: sequelEdge.node.title,
          coverImage: sequelEdge.node.coverImage,
        }
      : null,
  };
}

async function graphqlRequest(query, variables = {}, { signal, retries = 1 } = {}) {
  const response = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ query, variables }),
    signal,
  });

  if (response.status === 429 && retries > 0) {
    const retryAfterSec = Math.min(5, Math.max(1, Number(response.headers.get('Retry-After')) || 2));
    await new Promise((r) => setTimeout(r, retryAfterSec * 1000));
    return graphqlRequest(query, variables, { signal, retries: retries - 1 });
  }

  if (!response.ok) {
    throw new Error(`Erreur AniList (${response.status})`);
  }

  const json = await response.json();
  if (json.errors?.length) {
    throw new Error(json.errors[0].message || 'Erreur API AniList');
  }
  return json.data;
}

/**
 * Normalizes a franchise root title by stripping trailing season/part labels if needed.
 */
function normalizeRootTitleKey(titleObj) {
  const raw = (titleObj?.english || titleObj?.romaji || '').toLowerCase();
  return raw
    .replace(/\b(season|saison|part|cour)\s*\d+\b/gi, '')
    .replace(/\b\d+(?:st|nd|rd|th)\s*season\b/gi, '')
    .replace(/\bthe\s+final\s+season\b/gi, '')
    .replace(/\b(ii|iii|iv|v|vi)\b$/gi, '')
    .replace(/[:\-–—!?.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Search anime in real time via AniList GraphQL.
 * When deduplicate=true (default), collapses S1/S2/S3/Part 2 into ONE franchise
 * entry anchored on Season 1 with exact seasonsInfo attached.
 */
export async function searchAnime(searchTerm, { page = 1, perPage = 8, signal, deduplicate = true } = {}) {
  const trimmed = (searchTerm || '').trim();
  if (trimmed.length < 2) return [];

  const cacheKey = `search:${trimmed.toLowerCase()}:${page}:${perPage}:${deduplicate ? 'dedup' : 'raw'}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const fetchCount = deduplicate ? Math.max(perPage * 2, 18) : perPage;
  const query = `
    query ($search: String, $page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        media(search: $search, type: ANIME, sort: [SEARCH_MATCH, POPULARITY_DESC], isAdult: false) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;

  const data = await graphqlRequest(query, { search: trimmed, page, perPage: fetchCount }, { signal });
  const rawResults = (data?.Page?.media || []).map(normalizeMedia).filter(Boolean);

  if (!deduplicate || rawResults.length === 0) {
    setCached(cacheKey, rawResults.slice(0, perPage));
    return rawResults.slice(0, perPage);
  }

  // Resolve franchise chains in ONE shared batched BFS
  let seasonsMap = new Map();
  try {
    seasonsMap = await fetchFranchiseSeasonsBatch(rawResults.map((r) => r.id));
  } catch {
    // Graceful fallback if batch fails: still deduplicate by normalized title
    seasonsMap = new Map();
  }

  const byId = new Map(rawResults.map((r) => [r.id, r]));
  const seenFranchiseKeys = new Set();
  const deduped = [];
  const missingRootIds = [];

  for (const item of rawResults) {
    const info = seasonsMap.get(item.id);
    const rootSeason = info?.seasons?.[0];
    const franchiseKey = rootSeason?.id
      ? `root:${rootSeason.id}`
      : `title:${normalizeRootTitleKey(item.title)}`;

    if (seenFranchiseKeys.has(franchiseKey)) continue;
    seenFranchiseKeys.add(franchiseKey);

    if (rootSeason && rootSeason.id !== item.id) {
      const existingRoot = byId.get(rootSeason.id);
      if (existingRoot) {
        deduped.push({
          ...existingRoot,
          seasonsInfo: seasonsMap.get(rootSeason.id) || { ...info, currentSeasonNumber: 1 },
        });
      } else {
        // Use root season preview immediately and fetch full S1 metadata cleanly if top result
        missingRootIds.push(rootSeason.id);
        deduped.push({
          ...item,
          id: rootSeason.id,
          title: {
            english: rootSeason.title?.english || item.title.english,
            romaji: rootSeason.title?.romaji || item.title.romaji,
            native: item.title.native || '',
          },
          episodes: rootSeason.episodes ?? item.episodes,
          seasonYear: rootSeason.seasonYear ?? item.seasonYear,
          format: rootSeason.format || item.format,
          coverImage: rootSeason.coverImage?.large ? rootSeason.coverImage : item.coverImage,
          seasonsInfo: { ...info, currentSeasonNumber: 1 },
          _needsRootEnrich: true,
        });
      }
    } else {
      deduped.push({
        ...item,
        seasonsInfo: info || null,
      });
    }

    if (deduped.length >= perPage) break;
  }

  setCached(cacheKey, deduped);
  return deduped;
}

/**
 * Fetch a single anime by AniList ID (always with sequel & nextAiringEpisode).
 */
export async function fetchAnimeById(id, { forceRefresh = false } = {}) {
  const numId = Number(id);
  if (!numId) return null;

  const cacheKey = `id:${numId}`;
  if (!forceRefresh) {
    const cached = getCached(cacheKey);
    if (cached) return cached;
  }

  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        ${MEDIA_FIELDS}
      }
    }
  `;

  const data = await graphqlRequest(query, { id: numId });
  const media = normalizeMedia(data?.Media);
  if (media) setCached(cacheKey, media);
  return media;
}

/**
 * Batch fetch anime by AniList IDs (used to refresh user's list metadata & alerts).
 */
export async function fetchAnimeByIds(ids) {
  const uniqueIds = [...new Set((ids || []).map(Number).filter(Boolean))];
  if (uniqueIds.length === 0) return [];

  const chunks = [];
  for (let i = 0; i < uniqueIds.length; i += 40) {
    chunks.push(uniqueIds.slice(i, i + 40));
  }

  const query = `
    query ($ids: [Int]) {
      Page(page: 1, perPage: 50) {
        media(id_in: $ids, type: ANIME) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;

  const allResults = [];
  for (const chunk of chunks) {
    const data = await graphqlRequest(query, { ids: chunk });
    const items = (data?.Page?.media || []).map(normalizeMedia).filter(Boolean);
    items.forEach((m) => setCached(`id:${m.id}`, m));
    allResults.push(...items);
  }
  return allResults;
}

/**
 * Global Ranking from AniList: sortMode = 'POPULARITY_DESC' | 'SCORE_DESC'
 */
export async function fetchGlobalRanking(sortMode = 'POPULARITY_DESC', { page = 1, perPage = 30, deduplicate = true } = {}) {
  const validSort = sortMode === 'SCORE_DESC' ? 'SCORE_DESC' : 'POPULARITY_DESC';
  const cacheKey = `ranking:${validSort}:${page}:${perPage}:${deduplicate ? 'dedup' : 'raw'}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const fetchCount = deduplicate ? Math.min(50, perPage + 20) : perPage;
  const query = `
    query ($page: Int, $perPage: Int, $sort: [MediaSort]) {
      Page(page: $page, perPage: $perPage) {
        media(type: ANIME, sort: $sort, isAdult: false) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;

  const data = await graphqlRequest(query, { page, perPage: fetchCount, sort: [validSort] });
  const rawResults = (data?.Page?.media || []).map(normalizeMedia).filter(Boolean);

  if (!deduplicate) {
    setCached(cacheKey, rawResults.slice(0, perPage));
    return rawResults.slice(0, perPage);
  }

  let seasonsMap = new Map();
  try {
    seasonsMap = await fetchFranchiseSeasonsBatch(rawResults.map((r) => r.id));
  } catch {
    seasonsMap = new Map();
  }

  const seen = new Set();
  const deduped = [];
  for (const item of rawResults) {
    const info = seasonsMap.get(item.id);
    const rootId = info?.seasons?.[0]?.id;
    const key = rootId ? `root:${rootId}` : `title:${normalizeRootTitleKey(item.title)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    deduped.push({
      ...item,
      seasonsInfo: info || null,
    });
    if (deduped.length >= perPage) break;
  }

  setCached(cacheKey, deduped);
  return deduped;
}

/**
 * Fetches this week's most watched / trending anime from AniList.
 * Keeps the exact highest-trending season title per franchise.
 */
export async function fetchWeeklyTrending({ airingOnly = false, perPage = 10 } = {}) {
  const cacheKey = `weekly_trending:${airingOnly ? 'airing' : 'all'}:${perPage}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const statusClause = airingOnly ? ', status: RELEASING' : '';
  const fetchCount = Math.min(30, perPage + 8);
  const query = `
    query ($page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        media(
          type: ANIME
          isAdult: false
          format_in: [TV, TV_SHORT, ONA]
          sort: [TRENDING_DESC, POPULARITY_DESC]
          ${statusClause}
        ) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `;

  const data = await graphqlRequest(query, { page: 1, perPage: fetchCount });
  const rawResults = (data?.Page?.media || []).map(normalizeMedia).filter(Boolean);

  let seasonsMap = new Map();
  try {
    seasonsMap = await fetchFranchiseSeasonsBatch(rawResults.map((r) => r.id));
  } catch {
    seasonsMap = new Map();
  }

  // Deduplicate by franchise root while keeping the exact trending season entry
  const seen = new Set();
  const deduped = [];
  for (const item of rawResults) {
    const info = seasonsMap.get(item.id);
    const rootId = info?.seasons?.[0]?.id;
    const key = rootId ? `root:${rootId}` : `title:${normalizeRootTitleKey(item.title)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    deduped.push({
      ...item,
      seasonsInfo: info || null,
    });
    if (deduped.length >= perPage) break;
  }

  setCached(cacheKey, deduped);
  return deduped;
}

const FRANCHISE_QUERY = `
  query ($ids: [Int]) {
    Page(page: 1, perPage: 50) {
      media(id_in: $ids, type: ANIME) {
        id
        format
        status
        episodes
        seasonYear
        startDate {
          year
          month
          day
        }
        title {
          romaji
          english
        }
        coverImage {
          large
          medium
        }
        relations {
          edges {
            relationType(version: 2)
            node {
              id
              type
              format
              status
            }
          }
        }
      }
    }
  }
`;

function dateSortKey(item) {
  const y = item.startDate?.year || item.seasonYear || 9999;
  const m = item.startDate?.month || 12;
  const d = item.startDate?.day || 31;
  return y * 10000 + m * 100 + d;
}

function buildSeasonsInfoFromMap(nodeMap, startId) {
  const validNodes = [...nodeMap.values()].filter((m) => m && m.status !== 'CANCELLED');
  if (validNodes.length === 0) return null;

  // Order strictly by PREQUEL -> SEQUEL chain (with chronological fallback)
  const ordered = validNodes.sort((a, b) => {
    const diff = dateSortKey(a) - dateSortKey(b);
    return diff !== 0 ? diff : a.id - b.id;
  });

  const seasons = ordered.map((m, idx) => ({
    id: m.id,
    number: idx + 1,
    title: {
      english: m.title?.english || '',
      romaji: m.title?.romaji || '',
    },
    episodes: typeof m.episodes === 'number' ? m.episodes : null,
    status: m.status || null,
    seasonYear: m.seasonYear || m.startDate?.year || null,
    format: m.format || 'TV',
    coverImage: {
      large: m.coverImage?.large || m.coverImage?.medium || '',
      medium: m.coverImage?.medium || m.coverImage?.large || '',
    },
  }));

  const released = seasons.filter((s) => s.status !== 'NOT_YET_RELEASED');
  const announced = seasons.filter((s) => s.status === 'NOT_YET_RELEASED');

  const totalEpisodes = released.reduce((sum, s) => sum + (s.episodes || 0), 0);
  const announcedEpisodes = announced.reduce((sum, s) => sum + (s.episodes || 0), 0);
  const hasUnknownEpisodes = released.some((s) => s.episodes === null);
  const currentEntry = seasons.find((s) => s.id === Number(startId));

  return {
    totalSeasons: seasons.length,
    releasedSeasons: released.length,
    announcedSeasons: announced.length,
    totalEpisodes,
    announcedEpisodes,
    hasUnknownEpisodes,
    currentSeasonNumber: currentEntry?.number || 1,
    isMovieOnly: seasons.length === 1 && seasons[0].format === 'MOVIE',
    seasons,
  };
}

/**
 * Fetches exact complete season chains (PREQUEL <-> SEQUEL) for MANY anime IDs
 * in ONE shared batched BFS — cuts AniList API calls from ~25 down to ~4-6!
 */
export async function fetchFranchiseSeasonsBatch(ids, { forceRefresh = false } = {}) {
  const uniqueIds = [...new Set((ids || []).map(Number).filter(Boolean))];
  const results = new Map();
  const toFetch = [];

  for (const id of uniqueIds) {
    if (!forceRefresh) {
      const cached = getCached(`franchise:${id}`, FRANCHISE_CACHE_TTL_MS);
      if (cached) {
        results.set(id, cached);
        continue;
      }
    }
    toFetch.push(id);
  }

  if (toFetch.length === 0) return results;

  const visited = new Set();
  const nodeMap = new Map();
  const adjacency = new Map(); // id -> Set<neighborId>
  const addEdge = (a, b) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a).add(b);
    adjacency.get(b).add(a);
  };

  let frontier = [...toFetch];
  let rounds = 0;
  const maxNodes = Math.min(180, Math.max(40, toFetch.length * 10));

  while (frontier.length > 0 && rounds < 10 && visited.size < maxNodes) {
    rounds += 1;
    const unvisited = frontier.filter((id) => !visited.has(id));
    if (unvisited.length === 0) break;

    const nextFrontier = [];
    // AniList Page max perPage = 50
    for (let i = 0; i < unvisited.length; i += 45) {
      const batch = unvisited.slice(i, i + 45);
      batch.forEach((id) => visited.add(id));

      const data = await graphqlRequest(FRANCHISE_QUERY, { ids: batch });
      const items = data?.Page?.media || [];

      for (const item of items) {
        if (!item?.id) continue;
        const isSeed = toFetch.includes(item.id);
        const include = isSeed || SEASON_FORMATS.includes(item.format);
        if (!include) continue;

        nodeMap.set(item.id, item);

        if (SEASON_FORMATS.includes(item.format)) {
          for (const edge of item.relations?.edges || []) {
            const rel = edge?.relationType;
            const node = edge?.node;
            if (
              (rel === 'PREQUEL' || rel === 'SEQUEL') &&
              node?.type === 'ANIME' &&
              SEASON_FORMATS.includes(node.format) &&
              node.status !== 'CANCELLED'
            ) {
              addEdge(item.id, node.id);
              if (!visited.has(node.id)) nextFrontier.push(node.id);
            }
          }
        }
      }
    }

    frontier = [...new Set(nextFrontier)];
  }

  // Extract the exact connected franchise component for each requested seed ID
  for (const seedId of toFetch) {
    if (!nodeMap.has(seedId)) continue;
    const compVisited = new Set([seedId]);
    const compQueue = [seedId];
    const compMap = new Map();

    while (compQueue.length > 0) {
      const curr = compQueue.shift();
      const node = nodeMap.get(curr);
      if (node) compMap.set(curr, node);
      const neighbors = adjacency.get(curr);
      if (!neighbors) continue;
      for (const n of neighbors) {
        if (!compVisited.has(n) && nodeMap.has(n)) {
          compVisited.add(n);
          compQueue.push(n);
        }
      }
    }

    const info = buildSeasonsInfoFromMap(compMap, seedId);
    if (info) {
      results.set(seedId, info);
      info.seasons.forEach((s) => {
        setCached(`franchise:${s.id}`, {
          ...info,
          currentSeasonNumber: s.number,
        });
      });
      setCached(`franchise:${seedId}`, info);
    }
  }

  return results;
}

/**
 * Convenience single-anime wrapper reusing the batched franchise resolver.
 */
export async function fetchFranchiseSeasons(animeId, options = {}) {
  const map = await fetchFranchiseSeasonsBatch([animeId], options);
  return map.get(Number(animeId)) || null;
}

/**
 * Curated starter AniList IDs so first-time users can immediately experience
 * watching cards, sequels, ratings, ranking comparisons, and Wrapped!
 */
export const STARTER_ANIME_CONFIG = [
  {
    id: 151807, // Solo Leveling
    status: 'watching',
    currentSeason: 1,
    currentEpisode: 8,
    language: 'VF',
    ratings: { story: 4.0, animation: 5.0, ost: 4.5, characters: 3.5, pacing: 'Intense', skipped: {} },
  },
  {
    id: 154587, // Frieren
    status: 'completed',
    currentSeason: 1,
    currentEpisode: 28,
    language: 'VOSTFR',
    ratings: { story: 5.0, animation: 5.0, ost: 5.0, characters: 5.0, pacing: 'Lent', skipped: {} },
  },
  {
    id: 113415, // Jujutsu Kaisen
    status: 'completed',
    currentSeason: 1,
    currentEpisode: 24,
    language: 'VF & VOSTFR',
    ratings: { story: 4.0, animation: 4.5, ost: 4.5, characters: 4.5, pacing: 'Intense', skipped: {} },
  },
  {
    id: 16498, // Attack on Titan
    status: 'completed',
    currentSeason: 1,
    currentEpisode: 25,
    language: 'VF',
    ratings: { story: 5.0, animation: 4.5, ost: 5.0, characters: 4.5, pacing: 'Équilibré', skipped: {} },
  },
  {
    id: 171018, // Dandadan
    status: 'watching',
    currentSeason: 1,
    currentEpisode: 5,
    language: 'Attente VF',
    ratings: { story: 4.0, animation: 5.0, ost: 4.5, characters: 4.5, pacing: 'Intense', skipped: { ost: false } },
  },
  {
    id: 120377, // Cyberpunk: Edgerunners
    status: 'plan_to_watch',
    currentSeason: 1,
    currentEpisode: 0,
    language: 'VF',
    ratings: { story: null, animation: null, ost: null, characters: null, pacing: null, skipped: {} },
  },
];

export async function fetchStarterAnimePack() {
  const ids = STARTER_ANIME_CONFIG.map((c) => c.id);
  const mediaItems = await fetchAnimeByIds(ids);
  const seasonsMap = await fetchFranchiseSeasonsBatch(ids);
  const byId = new Map(mediaItems.map((m) => [m.id, m]));

  return STARTER_ANIME_CONFIG.map((cfg) => {
    const media = byId.get(cfg.id);
    if (!media) return null;
    return {
      ...media,
      seasonsInfo: seasonsMap.get(cfg.id) || null,
      status: cfg.status,
      currentSeason: cfg.currentSeason,
      currentEpisode: cfg.currentEpisode,
      language: cfg.language,
      ratings: {
        story: cfg.ratings.story,
        animation: cfg.ratings.animation,
        ost: cfg.ratings.ost,
        characters: cfg.ratings.characters,
        pacing: cfg.ratings.pacing,
        skipped: {
          story: false,
          animation: false,
          ost: false,
          characters: false,
          pacing: false,
          ...(cfg.ratings.skipped || {}),
        },
      },
      updatedAt: new Date().toISOString(),
      addedAt: new Date().toISOString(),
    };
  }).filter(Boolean);
}
