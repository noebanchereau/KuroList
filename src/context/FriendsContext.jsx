import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  acceptFriendRequest,
  ensureMyProfile,
  loadFriendships,
  removeFriendship,
  sendFriendRequest,
  updateMyProfile,
} from '../services/friendsService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { useAuth } from './AuthContext';
import { useAnime } from './AnimeContext';

const FriendsContext = createContext(null);

export function FriendsProvider({ children }) {
  const { user, updateDisplayName, syncUserDisplayName } = useAuth();
  const { showToast } = useAnime();

  const [myProfile, setMyProfile] = useState(null);
  const [friends, setFriends] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const canUseFriends = Boolean(user && !user.isLocalMode && isSupabaseConfigured);

  const refreshFriends = useCallback(async ({ silent = false } = {}) => {
    if (!canUseFriends) {
      setMyProfile(null);
      setFriends([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setError('');
      return;
    }

    if (!silent) setLoading(true);
    setError('');
    try {
      const [profile, rels] = await Promise.all([
        ensureMyProfile(user),
        loadFriendships(user.id),
      ]);
      setMyProfile(profile);
      setFriends(rels.friends);
      setIncomingRequests(rels.incoming);
      setOutgoingRequests(rels.outgoing);
    } catch (err) {
      const msg = err?.message || '';
      if (msg.includes('relation') || msg.includes('does not exist') || msg.includes('schema cache')) {
        setError('La migration SQL des amis n’est pas encore activée sur Supabase.');
      } else {
        setError('Impossible de charger les amis pour le moment.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [canUseFriends, user]);

  useEffect(() => {
    refreshFriends();
  }, [refreshFriends]);

  const saveProfile = useCallback(
    async (updates, { silentToast = false } = {}) => {
      if (!canUseFriends) return null;
      const updated = await updateMyProfile(user.id, updates);
      setMyProfile(updated);

      // Keep AuthContext (Navbar, Paramètres, Accueil, Wrapped) 100% synced with Amis!
      if (typeof updates.username === 'string' && updated?.username) {
        syncUserDisplayName(updated.username, updated.avatarUrl);
        await updateDisplayName(updated.username).catch(() => {});
      }

      if (!silentToast) showToast('Profil mis à jour !', 'success');
      return updated;
    },
    [canUseFriends, user, showToast, updateDisplayName, syncUserDisplayName]
  );

  const sendRequest = useCallback(
    async (targetProfile) => {
      if (!canUseFriends || !targetProfile?.id) return;
      await sendFriendRequest(user.id, targetProfile.id);
      showToast(`Demande d’ami envoyée à ${targetProfile.username} !`, 'success');
      await refreshFriends({ silent: true });
    },
    [canUseFriends, user, showToast, refreshFriends]
  );

  const acceptRequest = useCallback(
    async (item) => {
      if (!canUseFriends || !item?.friendshipId) return;
      await acceptFriendRequest(item.friendshipId);
      showToast(`Tu es maintenant ami avec ${item.profile.username} !`, 'success');
      await refreshFriends({ silent: true });
    },
    [canUseFriends, showToast, refreshFriends]
  );

  const removeRelation = useCallback(
    async (item, message = 'Ami retiré.') => {
      if (!canUseFriends || !item?.friendshipId) return;
      await removeFriendship(item.friendshipId);
      showToast(message, 'info');
      await refreshFriends({ silent: true });
    },
    [canUseFriends, showToast, refreshFriends]
  );

  // Quick lookup: userId -> { friendshipId, status, isRequester }
  const relationByUserId = useMemo(() => {
    const map = new Map();
    friends.forEach((f) => map.set(f.profile.id, f));
    incomingRequests.forEach((r) => map.set(r.profile.id, r));
    outgoingRequests.forEach((r) => map.set(r.profile.id, r));
    return map;
  }, [friends, incomingRequests, outgoingRequests]);

  const value = {
    canUseFriends,
    myProfile,
    friends,
    incomingRequests,
    outgoingRequests,
    pendingCount: incomingRequests.length,
    loading,
    error,
    relationByUserId,
    refreshFriends,
    saveProfile,
    sendRequest,
    acceptRequest,
    removeRelation,
  };

  return <FriendsContext.Provider value={value}>{children}</FriendsContext.Provider>;
}

export function useFriends() {
  const ctx = useContext(FriendsContext);
  if (!ctx) throw new Error('useFriends must be used inside FriendsProvider');
  return ctx;
}
