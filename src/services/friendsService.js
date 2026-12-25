import { isSupabaseConfigured, supabase } from './supabaseClient';

const FRIEND_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateFriendCode() {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += FRIEND_CODE_CHARS[Math.floor(Math.random() * FRIEND_CODE_CHARS.length)];
  }
  return `KURO-${code}`;
}

function buildAvatarUrl(name) {
  const encoded = encodeURIComponent(name || 'Otaku');
  return `https://api.dicebear.com/9.x/initials/svg?seed=${encoded}&backgroundColor=4f46e5,7c3aed,0891b2&textColor=ffffff`;
}

function normalizeUsername(rawName, email) {
  const candidate = (rawName || (email ? email.split('@')[0] : '') || 'Membre')
    .trim()
    .slice(0, 32);
  return candidate.length >= 2 ? candidate : `${candidate}_` .slice(0, 2).padEnd(2, 'k');
}

function mapProfile(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username || 'Membre',
    friendCode: row.friend_code || '',
    avatarUrl: row.avatar_url || buildAvatarUrl(row.username),
    bio: row.bio || '',
    showListToFriends: row.show_list_to_friends !== false,
    updatedAt: row.updated_at || null,
  };
}

/**
 * Ensures the authenticated Supabase user has a row in `public.profiles`
 * with a unique `KURO-XXXXXX` friend code.
 */
export async function ensureMyProfile(user) {
  if (!isSupabaseConfigured || !supabase || !user || user.isLocalMode) return null;

  const { data: existing, error: readError } = await supabase
    .from('profiles')
    .select('id, username, friend_code, avatar_url, bio, show_list_to_friends, updated_at')
    .eq('id', user.id)
    .maybeSingle();

  if (readError) throw readError;
  if (existing) return mapProfile(existing);

  const username = normalizeUsername(user.name, user.email);
  const avatarUrl = user.avatar || buildAvatarUrl(username);

  // Try up to 4 times in the extremely rare case of friend_code collision
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const friendCode = generateFriendCode();
    const { data: created, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        username,
        friend_code: friendCode,
        avatar_url: avatarUrl,
        bio: '',
        show_list_to_friends: true,
        updated_at: new Date().toISOString(),
      })
      .select('id, username, friend_code, avatar_url, bio, show_list_to_friends, updated_at')
      .single();

    if (!insertError) return mapProfile(created);
    // 23505 = unique violation (retry if code collided; otherwise re-read)
    if (insertError.code !== '23505') throw insertError;
  }

  throw new Error('Impossible de générer un code ami unique.');
}

/**
 * Updates the logged-in user's public profile fields.
 */
export async function updateMyProfile(userId, updates = {}) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const payload = { updated_at: new Date().toISOString() };
  if (typeof updates.username === 'string') {
    const clean = updates.username.trim().slice(0, 32);
    if (clean.length < 2) {
      throw new Error('Le pseudo doit contenir au moins 2 caractères.');
    }
    payload.username = clean;
    payload.avatar_url = buildAvatarUrl(clean);
  }
  if (typeof updates.bio === 'string') {
    payload.bio = updates.bio.trim().slice(0, 180);
  }
  if (typeof updates.showListToFriends === 'boolean') {
    payload.show_list_to_friends = updates.showListToFriends;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('id, username, friend_code, avatar_url, bio, show_list_to_friends, updated_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Ce pseudo est déjà utilisé. Choisis-en un autre.');
    }
    throw error;
  }
  return mapProfile(data);
}

/**
 * Searches member profiles by friend code (`KURO-XXXXXX`) or username.
 */
export async function searchMemberProfiles(query, myUserId) {
  if (!isSupabaseConfigured || !supabase || !myUserId) return [];
  const trimmed = (query || '').trim();
  if (trimmed.length < 2) return [];

  // Strip special PostgREST characters to keep the ilike filter safe
  const safe = trimmed.replace(/[%,()]/g, '');
  if (!safe) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, friend_code, avatar_url, bio, show_list_to_friends, updated_at')
    .neq('id', myUserId)
    .or(`friend_code.ilike.%${safe.toUpperCase()}%,username.ilike.%${safe}%`)
    .limit(12);

  if (error) throw error;
  return (data || []).map(mapProfile);
}

/**
 * Loads all friendships (accepted, incoming pending, outgoing pending) for the user,
 * enriched with the other user's public profile.
 */
export async function loadFriendships(myUserId) {
  if (!isSupabaseConfigured || !supabase || !myUserId) {
    return { friends: [], incoming: [], outgoing: [] };
  }

  const { data: rows, error } = await supabase
    .from('friendships')
    .select('id, requester_id, addressee_id, status, created_at, updated_at')
    .or(`requester_id.eq.${myUserId},addressee_id.eq.${myUserId}`)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  if (!rows || rows.length === 0) {
    return { friends: [], incoming: [], outgoing: [] };
  }

  const otherIds = [
    ...new Set(
      rows.map((r) => (r.requester_id === myUserId ? r.addressee_id : r.requester_id))
    ),
  ];

  const { data: profilesData, error: profError } = await supabase
    .from('profiles')
    .select('id, username, friend_code, avatar_url, bio, show_list_to_friends, updated_at')
    .in('id', otherIds);

  if (profError) throw profError;

  const profileMap = new Map((profilesData || []).map((p) => [p.id, mapProfile(p)]));

  const friends = [];
  const incoming = [];
  const outgoing = [];

  for (const r of rows) {
    const isRequester = r.requester_id === myUserId;
    const otherId = isRequester ? r.addressee_id : r.requester_id;
    const profile = profileMap.get(otherId);
    if (!profile) continue;

    const item = {
      friendshipId: r.id,
      status: r.status,
      isRequester,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      profile,
    };

    if (r.status === 'accepted') {
      friends.push(item);
    } else if (isRequester) {
      outgoing.push(item);
    } else {
      incoming.push(item);
    }
  }

  return { friends, incoming, outgoing };
}

export async function sendFriendRequest(myUserId, targetUserId) {
  if (!isSupabaseConfigured || !supabase || !myUserId || !targetUserId) {
    throw new Error('Connexion requise.');
  }
  const { error } = await supabase.from('friendships').insert({
    requester_id: myUserId,
    addressee_id: targetUserId,
    status: 'pending',
  });
  if (error) {
    if (error.code === '23505') {
      throw new Error('Une demande ou amitié existe déjà avec ce membre.');
    }
    throw error;
  }
}

export async function acceptFriendRequest(friendshipId) {
  if (!isSupabaseConfigured || !supabase || !friendshipId) {
    throw new Error('Connexion requise.');
  }
  const { error } = await supabase
    .from('friendships')
    .update({ status: 'accepted', updated_at: new Date().toISOString() })
    .eq('id', friendshipId);
  if (error) throw error;
}

export async function removeFriendship(friendshipId) {
  if (!isSupabaseConfigured || !supabase || !friendshipId) {
    throw new Error('Connexion requise.');
  }
  const { error } = await supabase
    .from('friendships')
    .delete()
    .eq('id', friendshipId);
  if (error) throw error;
}

/**
 * Fetches an accepted friend's anime list (enforced by Supabase RLS + show_list_to_friends).
 * Never selects private fields like settings or dismissed_alerts.
 */
export async function fetchFriendAnimeList(friendId) {
  if (!isSupabaseConfigured || !supabase || !friendId) return null;

  const { data, error } = await supabase
    .from('user_anime_data')
    .select('anime_list, updated_at')
    .eq('user_id', friendId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    animeList: Array.isArray(data.anime_list) ? data.anime_list : [],
    updatedAt: data.updated_at || null,
  };
}
