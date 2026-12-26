import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchAnimeById,
  fetchAnimeByIds,
  fetchFranchiseSeasons,
  fetchFranchiseSeasonsBatch,
} from '../services/anilist';
import { loadCloudUserData, saveCloudUserData } from '../services/cloudSync';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { useAuth } from './AuthContext';
import { createEmptyRatings, detectAnimeAlerts, getPreferredTitle } from '../utils/rating';
import { applyThemeToDocument } from '../utils/theme';

const LIST_STORAGE_KEY = 'kurolist_anime_list_v1';
const SETTINGS_STORAGE_KEY = 'kurolist_settings_v1';
const INIT_FLAG_KEY = 'kurolist_initialized_v1';
const DISMISSED_ALERTS_KEY = 'kurolist_dismissed_alerts_v1';

const DEFAULT_SETTINGS = {
  defaultLanguage: 'VOSTFR',
  notifyVostfrForWaitingVf: false,
  themeMode: 'dark',
  themeAccent: 'violet',
};

const AnimeContext = createContext(null);

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function AnimeProvider({ children }) {
  const { user } = useAuth();
  const [animeList, setAnimeList] = useState(() => {
    const loaded = loadJson(LIST_STORAGE_KEY, []);
    // Safety cleanup: unreleased seasons can never be marked watching/completed
    return Array.isArray(loaded)
      ? loaded.map((item) =>
          item?.anilistStatus === 'NOT_YET_RELEASED' &&
          (item.status === 'watching' || item.status === 'completed' || item.status === 'paused')
            ? { ...item, status: 'plan_to_watch', currentEpisode: 0 }
            : item
        )
      : [];
  });
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJson(SETTINGS_STORAGE_KEY, {}),
  }));
  const [dismissedAlertIds, setDismissedAlertIds] = useState(() => loadJson(DISMISSED_ALERTS_KEY, []));

  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const cloudReadyUserRef = useRef(null);
  const skipNextPushRef = useRef(false);

  const [selectedAnime, setSelectedAnime] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Persist to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(LIST_STORAGE_KEY, JSON.stringify(animeList));
    } catch {
      // Ignore quota errors
    }
  }, [animeList]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  // Apply theme mode & accent palette live (and watch OS changes when set to 'system')
  useEffect(() => {
    const mode = settings.themeMode || 'dark';
    const accent = settings.themeAccent || 'violet';
    applyThemeToDocument(mode, accent);

    if (mode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = () => applyThemeToDocument('system', accent);
    mq.addEventListener?.('change', handleChange);
    return () => mq.removeEventListener?.('change', handleChange);
  }, [settings.themeMode, settings.themeAccent]);

  // Persist to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(dismissedAlertIds));
    } catch {
      // Ignore quota errors
    }
  }, [dismissedAlertIds]);

  // Pull cloud data when a real Supabase user logs in
  useEffect(() => {
    const cloudUserId =
      user && !user.isLocalMode && isSupabaseConfigured ? user.id : null;

    if (!cloudUserId) {
      cloudReadyUserRef.current = null;
      setSyncStatus('idle');
      return;
    }

    let cancelled = false;
    setSyncStatus('syncing');
    loadCloudUserData(cloudUserId)
      .then(async (cloudData) => {
        if (cancelled) return;
        if (cloudData && cloudData.animeList.length > 0) {
          skipNextPushRef.current = true;
          setAnimeList(cloudData.animeList);
          if (cloudData.settings) {
            setSettings((prev) => ({ ...prev, ...cloudData.settings }));
          }
          if (Array.isArray(cloudData.dismissedAlertIds)) {
            setDismissedAlertIds(cloudData.dismissedAlertIds);
          }
          cloudReadyUserRef.current = cloudUserId;
          setSyncStatus('synced');
        } else {
          // First login on cloud: upload current local list so nothing is lost
          await saveCloudUserData(cloudUserId, {
            animeList,
            settings,
            dismissedAlertIds,
          });
          if (!cancelled) {
            cloudReadyUserRef.current = cloudUserId;
            setSyncStatus('synced');
          }
        }
      })
      .catch(() => {
        if (!cancelled) setSyncStatus('error');
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.isLocalMode]);

  // Debounced push to Supabase whenever list, settings, or alerts change while signed in
  useEffect(() => {
    const cloudUserId =
      user && !user.isLocalMode && isSupabaseConfigured ? user.id : null;
    if (!cloudUserId || cloudReadyUserRef.current !== cloudUserId) return;

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    setSyncStatus('syncing');
    const timer = setTimeout(() => {
      saveCloudUserData(cloudUserId, { animeList, settings, dismissedAlertIds })
        .then(() => setSyncStatus('synced'))
        .catch(() => setSyncStatus('error'));
    }, 1200);

    return () => clearTimeout(timer);
  }, [animeList, settings, dismissedAlertIds, user?.id, user?.isLocalMode]);

  // V1 starts cleanly without injecting demo data (LocalStorage or Supabase cloud sync)
  useEffect(() => {
    const initialized = localStorage.getItem(INIT_FLAG_KEY);
    if (!initialized) {
      localStorage.setItem(INIT_FLAG_KEY, '1');
    }
  }, []);

  // Quietly enrich any existing entries missing exact seasonsInfo OR sequel hype metadata
  const enrichedIdsRef = useRef(new Set());
  const hypeSyncedRef = useRef(false);
  useEffect(() => {
    const missingIds = animeList
      .filter((a) => !a.seasonsInfo && !enrichedIdsRef.current.has(a.id))
      .map((a) => a.id);
    if (missingIds.length === 0) return;

    missingIds.forEach((id) => enrichedIdsRef.current.add(id));
    let cancelled = false;

    fetchFranchiseSeasonsBatch(missingIds).then((map) => {
      if (cancelled || map.size === 0) return;
      setAnimeList((prev) =>
        prev.map((entry) => {
          const info = map.get(entry.id);
          return info ? { ...entry, seasonsInfo: info } : entry;
        })
      );
    });

    return () => {
      cancelled = true;
    };
  }, [animeList]);

  useEffect(() => {
    if (hypeSyncedRef.current || animeList.length === 0) return;
    const needsHypeRefresh = animeList.some(
      (a) => typeof a.trending !== 'number' || (a.sequel && typeof a.sequel.popularity !== 'number')
    );
    if (!needsHypeRefresh) return;

    hypeSyncedRef.current = true;
    let cancelled = false;
    fetchAnimeByIds(animeList.map((a) => a.id))
      .then((freshItems) => {
        if (cancelled || freshItems.length === 0) return;
        const byId = new Map(freshItems.map((m) => [m.id, m]));
        setAnimeList((prev) =>
          prev.map((entry) => {
            const fresh = byId.get(entry.id);
            if (!fresh) return entry;
            return {
              ...entry,
              popularity: fresh.popularity,
              trending: fresh.trending,
              favourites: fresh.favourites,
              averageScore: fresh.averageScore,
              nextAiringEpisode: fresh.nextAiringEpisode,
              sequel: fresh.sequel,
            };
          })
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [animeList]);

  // Refresh AniList live metadata (nextAiringEpisode, sequel, averageScore, seasonsInfo)
  const refreshMetadata = useCallback(
    async ({ silent = false } = {}) => {
      if (animeList.length === 0) return;
      setIsRefreshing(true);
      try {
        const ids = animeList.map((a) => a.id);
        const [freshItems, seasonsMap] = await Promise.all([
          fetchAnimeByIds(ids),
          fetchFranchiseSeasonsBatch(ids),
        ]);
        const byId = new Map(freshItems.map((m) => [m.id, m]));

        setAnimeList((prev) =>
          prev.map((entry) => {
            const fresh = byId.get(entry.id);
            const seasonsInfo = seasonsMap.get(entry.id) || entry.seasonsInfo || null;
            if (!fresh) return { ...entry, seasonsInfo };
            return {
              ...entry,
              title: fresh.title,
              coverImage: fresh.coverImage,
              bannerImage: fresh.bannerImage,
              description: fresh.description,
              episodes: fresh.episodes,
              anilistStatus: fresh.anilistStatus,
              seasonYear: fresh.seasonYear,
              genres: fresh.genres,
              averageScore: fresh.averageScore,
              popularity: fresh.popularity,
              trending: fresh.trending,
              favourites: fresh.favourites,
              nextAiringEpisode: fresh.nextAiringEpisode,
              sequel: fresh.sequel,
              seasonsInfo,
            };
          })
        );
        if (!silent) showToast('Actualités & saisons AniList mises à jour !', 'success');
      } catch {
        if (!silent) showToast('Impossible de joindre AniList pour le moment.', 'error');
      } finally {
        setIsRefreshing(false);
      }
    },
    [animeList, showToast]
  );

  // Save or update an anime entry in user's list
  const upsertAnime = useCallback(
    (animeData, userFields = {}) => {
      if (!animeData?.id) return;
      const isUnreleased = animeData.anilistStatus === 'NOT_YET_RELEASED';
      const safeStatus = isUnreleased
        ? 'plan_to_watch'
        : userFields.status || 'plan_to_watch';
      const safeEpisode = isUnreleased ? 0 : userFields.currentEpisode ?? 0;

      setAnimeList((prev) => {
        const idx = prev.findIndex((a) => a.id === animeData.id);
        const now = new Date().toISOString();

        if (idx >= 0) {
          const existing = prev[idx];
          const updated = {
            ...existing,
            ...animeData,
            ...userFields,
            status: isUnreleased ? 'plan_to_watch' : userFields.status || existing.status || 'plan_to_watch',
            currentEpisode: isUnreleased ? 0 : userFields.currentEpisode ?? existing.currentEpisode ?? 0,
            ratings: userFields.ratings || existing.ratings || createEmptyRatings(),
            updatedAt: now,
          };
          const next = [...prev];
          next[idx] = updated;
          return next;
        }

        const newEntry = {
          ...animeData,
          status: safeStatus,
          currentSeason: userFields.currentSeason || 1,
          currentEpisode: safeEpisode,
          language: userFields.language || settings.defaultLanguage || 'VOSTFR',
          ratings: userFields.ratings || createEmptyRatings(),
          addedAt: now,
          updatedAt: now,
        };
        return [newEntry, ...prev];
      });
      showToast(`"${getPreferredTitle(animeData.title)}" enregistré !`, 'success');
    },
    [settings.defaultLanguage, showToast]
  );

  const removeAnime = useCallback(
    (id) => {
      const target = animeList.find((a) => a.id === id);
      setAnimeList((prev) => prev.filter((a) => a.id !== id));
      if (target) {
        showToast(`"${getPreferredTitle(target.title)}" retiré de ta liste.`, 'info');
      }
    },
    [animeList, showToast]
  );

  const incrementEpisode = useCallback(
    (id) => {
      let toastMsg = '';
      setAnimeList((prev) =>
        prev.map((entry) => {
          if (entry.id !== id) return entry;
          const nextEp = (entry.currentEpisode || 0) + 1;
          const maxEp = entry.episodes;

          if (maxEp && nextEp >= maxEp) {
            toastMsg = `${getPreferredTitle(entry.title)} : Ép. ${maxEp}/${maxEp} — Terminé ?`;
            return {
              ...entry,
              currentEpisode: maxEp,
              updatedAt: new Date().toISOString(),
            };
          }

          toastMsg = `${getPreferredTitle(entry.title)} → Ép. ${nextEp}`;
          return {
            ...entry,
            currentEpisode: nextEp,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      if (toastMsg) showToast(toastMsg, 'success');
    },
    [showToast]
  );

  const markAsCompleted = useCallback(
    (id) => {
      setAnimeList((prev) =>
        prev.map((entry) => {
          if (entry.id !== id) return entry;
          return {
            ...entry,
            status: 'completed',
            currentEpisode: entry.episodes || entry.currentEpisode,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showToast('Animé marqué comme terminé !', 'success');
    },
    [showToast]
  );

  /**
   * Saves the current anime as completed AND optionally cascades "completed" status
   * and/or clones the current ratings onto earlier released seasons (S1 .. S{N-1}).
   */
  const completeWithPreviousSeasons = useCallback(
    (
      currentAnime,
      userFields = {},
      previousSeasons = [],
      { markCompleted = true, applyRatings = false } = {}
    ) => {
      if (!currentAnime?.id) return;
      const now = new Date().toISOString();
      const baseLang = userFields.language || settings.defaultLanguage || 'VOSTFR';
      const seasonsInfo = currentAnime.seasonsInfo || null;
      const cloneRatings = (src) =>
        src
          ? {
              story: src.story ?? null,
              animation: src.animation ?? null,
              ost: src.ost ?? null,
              characters: src.characters ?? null,
              pacing: src.pacing ?? null,
              skipped: {
                story: Boolean(src.skipped?.story),
                animation: Boolean(src.skipped?.animation),
                ost: Boolean(src.skipped?.ost),
                characters: Boolean(src.skipped?.characters),
                pacing: Boolean(src.skipped?.pacing),
              },
            }
          : createEmptyRatings();

      let updatedCount = 0;

      setAnimeList((prev) => {
        const nextMap = new Map(prev.map((a) => [a.id, a]));

        // Save current season entry
        const existingCurr = nextMap.get(currentAnime.id);
        nextMap.set(currentAnime.id, {
          ...(existingCurr || {}),
          ...currentAnime,
          ...userFields,
          status: userFields.status || 'completed',
          currentEpisode:
            (userFields.status || 'completed') === 'completed'
              ? currentAnime.episodes || userFields.currentEpisode || existingCurr?.currentEpisode || 0
              : userFields.currentEpisode ?? existingCurr?.currentEpisode ?? 0,
          language: baseLang,
          ratings: cloneRatings(userFields.ratings || existingCurr?.ratings),
          seasonsInfo: seasonsInfo || existingCurr?.seasonsInfo || null,
          addedAt: existingCurr?.addedAt || now,
          updatedAt: now,
        });

        // Cascade to previous released seasons
        for (const s of previousSeasons) {
          if (!s?.id || s.id === currentAnime.id) continue;
          const existingPrev = nextMap.get(s.id);
          const seasonInfoObj = seasonsInfo
            ? { ...seasonsInfo, currentSeasonNumber: s.number }
            : existingPrev?.seasonsInfo || null;

          const nextStatus = markCompleted ? 'completed' : existingPrev?.status || 'completed';
          const nextRatings = applyRatings
            ? cloneRatings(userFields.ratings)
            : existingPrev?.ratings || createEmptyRatings();

          if (existingPrev) {
            nextMap.set(s.id, {
              ...existingPrev,
              status: nextStatus,
              currentSeason: s.number,
              currentEpisode:
                nextStatus === 'completed'
                  ? existingPrev.episodes || s.episodes || existingPrev.currentEpisode || 0
                  : existingPrev.currentEpisode || 0,
              ratings: nextRatings,
              seasonsInfo: seasonInfoObj,
              updatedAt: now,
            });
          } else {
            nextMap.set(s.id, {
              id: s.id,
              title: {
                english: s.title?.english || '',
                romaji: s.title?.romaji || '',
                native: '',
              },
              coverImage: {
                extraLarge: s.coverImage?.large || s.coverImage?.medium || '',
                large: s.coverImage?.large || s.coverImage?.medium || '',
                medium: s.coverImage?.medium || s.coverImage?.large || '',
                color: currentAnime.coverImage?.color || '#8B5CF6',
              },
              bannerImage: currentAnime.bannerImage || '',
              description: '',
              episodes: s.episodes || null,
              duration: 24,
              anilistStatus: s.status || 'FINISHED',
              seasonYear: s.seasonYear || null,
              format: s.format || 'TV',
              genres: currentAnime.genres || [],
              averageScore: currentAnime.averageScore || null,
              popularity: currentAnime.popularity || 0,
              nextAiringEpisode: null,
              sequel: null,
              seasonsInfo: seasonInfoObj,
              status: nextStatus,
              currentSeason: s.number,
              currentEpisode: nextStatus === 'completed' ? s.episodes || 0 : 0,
              language: baseLang,
              ratings: nextRatings,
              addedAt: now,
              updatedAt: now,
            });
          }
          updatedCount += 1;
        }

        return [...nextMap.values()];
      });

      const currNum =
        currentAnime.seasonsInfo?.currentSeasonNumber ||
        userFields.currentSeason ||
        updatedCount + 1;

      if (markCompleted && applyRatings) {
        showToast(`Saisons 1 à ${currNum} terminées et notées à l'identique !`, 'success');
      } else if (applyRatings) {
        showToast(`Ta note a été appliquée aux saisons précédentes !`, 'success');
      } else {
        showToast(`Saisons 1 à ${currNum} terminées (à noter quand tu veux).`, 'success');
      }
    },
    [settings.defaultLanguage, showToast]
  );

  // Open quick modal with fresh AniList data + exact franchise seasons chain
  const openAnimeModal = useCallback(
    async (animeOrId) => {
      setModalOpen(true);
      const targetId =
        typeof animeOrId === 'number' || typeof animeOrId === 'string'
          ? Number(animeOrId)
          : animeOrId?.id;

      if (typeof animeOrId === 'number' || typeof animeOrId === 'string') {
        const localMatch = animeList.find((a) => a.id === targetId);
        if (localMatch) {
          setSelectedAnime(localMatch);
          setModalLoading(false);
        } else {
          setSelectedAnime(null);
          setModalLoading(true);
          try {
            const fetched = await fetchAnimeById(targetId);
            setSelectedAnime(fetched);
          } catch {
            showToast('Impossible de charger les détails de cet animé.', 'error');
            setModalOpen(false);
            setModalLoading(false);
            return;
          } finally {
            setModalLoading(false);
          }
        }
      } else {
        const existing = animeList.find((a) => a.id === targetId);
        setSelectedAnime(existing ? { ...animeOrId, ...existing } : animeOrId);
        setModalLoading(false);
      }

      // Enrich full metadata if opened from a deduplicated root preview
      if (targetId && typeof animeOrId === 'object' && animeOrId._needsRootEnrich) {
        fetchAnimeById(targetId)
          .then((fetched) => {
            if (!fetched) return;
            setSelectedAnime((curr) =>
              curr && curr.id === targetId
                ? {
                    ...fetched,
                    ...(existing || {}),
                    seasonsInfo: curr.seasonsInfo || existing?.seasonsInfo || animeOrId.seasonsInfo || null,
                  }
                : curr
            );
          })
          .catch(() => {});
      }

      // Enrich exact seasons & episode counts in background if missing
      if (targetId) {
        const existing = animeList.find((a) => a.id === targetId);
        const alreadyHasSeasons =
          existing?.seasonsInfo ||
          (typeof animeOrId === 'object' && animeOrId.seasonsInfo);
        if (!alreadyHasSeasons) {
          fetchFranchiseSeasons(targetId)
            .then((info) => {
              if (!info) return;
              setSelectedAnime((curr) =>
                curr && curr.id === targetId ? { ...curr, seasonsInfo: info } : curr
              );
              if (existing) {
                setAnimeList((prev) =>
                  prev.map((a) => (a.id === targetId ? { ...a, seasonsInfo: info } : a))
                );
              }
            })
            .catch(() => {});
        }
      }
    },
    [animeList, showToast]
  );

  const closeAnimeModal = useCallback(() => {
    setModalOpen(false);
    setModalLoading(false);
  }, []);

  const updateSettings = useCallback((partial) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const dismissAlert = useCallback((alertId) => {
    setDismissedAlertIds((prev) => (prev.includes(alertId) ? prev : [...prev, alertId]));
  }, []);

  const clearAllDismissed = useCallback(() => {
    setDismissedAlertIds([]);
  }, []);

  const exportListJson = useCallback(() => {
    const payload = {
      app: 'KuroList',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      animeList,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kurolist-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Sauvegarde JSON téléchargée !', 'success');
  }, [animeList, settings, showToast]);

  const importListJson = useCallback(
    (jsonText) => {
      try {
        const parsed = JSON.parse(jsonText);
        const importedList = Array.isArray(parsed) ? parsed : parsed.animeList;
        if (!Array.isArray(importedList)) {
          throw new Error('Format invalide');
        }
        const cleaned = importedList.filter((item) => item && typeof item.id === 'number' && item.title);
        setAnimeList(cleaned);
        if (parsed.settings && typeof parsed.settings === 'object') {
          setSettings((prev) => ({ ...prev, ...parsed.settings }));
        }
        showToast(`${cleaned.length} animé(s) importé(s) avec succès !`, 'success');
        return true;
      } catch {
        showToast('Fichier JSON invalide ou corrompu.', 'error');
        return false;
      }
    },
    [showToast]
  );

  const resetAllData = useCallback(() => {
    setAnimeList([]);
    setDismissedAlertIds([]);
    setSettings(DEFAULT_SETTINGS);
    localStorage.removeItem(LIST_STORAGE_KEY);
    localStorage.removeItem(DISMISSED_ALERTS_KEY);
    localStorage.removeItem(SETTINGS_STORAGE_KEY);
    localStorage.setItem(INIT_FLAG_KEY, '1');
    showToast('Toutes les données locales ont été réinitialisées.', 'info');
  }, [showToast]);

  const animeByIdMap = useMemo(() => new Map(animeList.map((a) => [a.id, a])), [animeList]);

  // Derived alerts across entire user list (suppressing already-tracked sequels & duplicates)
  const allAlerts = useMemo(() => {
    const collected = [];
    const seenKeys = new Set();
    animeList.forEach((entry) => {
      const entryAlerts = detectAnimeAlerts(entry, settings, animeByIdMap);
      entryAlerts.forEach((alert) => {
        const dedupKey = alert.sequelId ? `seq:${alert.sequelId}` : alert.id;
        if (seenKeys.has(dedupKey)) return;
        seenKeys.add(dedupKey);
        collected.push({
          ...alert,
          anime: entry,
          isRead: dismissedAlertIds.includes(alert.id),
        });
      });
    });
    return collected.sort((a, b) => {
      const hypeDiff = (b.anticipationScore || 0) - (a.anticipationScore || 0);
      if (hypeDiff !== 0) return hypeDiff;
      return b.priority - a.priority;
    });
  }, [animeList, animeByIdMap, settings, dismissedAlertIds]);

  const unreadAlertsCount = useMemo(() => allAlerts.filter((a) => !a.isRead).length, [allAlerts]);

  const value = {
    animeList,
    animeByIdMap,
    settings,
    allAlerts,
    unreadAlertsCount,
    selectedAnime,
    modalOpen,
    modalLoading,
    isRefreshing,
    isInitializing,
    syncStatus,
    toast,
    showToast,
    upsertAnime,
    removeAnime,
    incrementEpisode,
    markAsCompleted,
    completeWithPreviousSeasons,
    openAnimeModal,
    closeAnimeModal,
    refreshMetadata,
    updateSettings,
    dismissAlert,
    clearAllDismissed,
    exportListJson,
    importListJson,
    resetAllData,
  };

  return <AnimeContext.Provider value={value}>{children}</AnimeContext.Provider>;
}

export function useAnime() {
  const ctx = useContext(AnimeContext);
  if (!ctx) throw new Error('useAnime must be used inside AnimeProvider');
  return ctx;
}
