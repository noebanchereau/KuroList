import { isSupabaseConfigured, supabase } from './supabaseClient';

const TABLE_NAME = 'user_anime_data';

/**
 * Pulls the logged-in user's anime list, settings, and dismissed alert IDs from Supabase.
 * Returns null if no row exists yet (first cloud login).
 */
export async function loadCloudUserData(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select('anime_list, settings, dismissed_alerts, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) return null;
  return {
    animeList: Array.isArray(data.anime_list) ? data.anime_list : [],
    settings: data.settings && typeof data.settings === 'object' ? data.settings : null,
    dismissedAlertIds: Array.isArray(data.dismissed_alerts) ? data.dismissed_alerts : [],
    updatedAt: data.updated_at || null,
  };
}

/**
 * Upserts the logged-in user's entire list & preferences into Supabase (protected by RLS).
 */
export async function saveCloudUserData(userId, payload) {
  if (!isSupabaseConfigured || !supabase || !userId) return;

  const { error } = await supabase.from(TABLE_NAME).upsert(
    {
      user_id: userId,
      anime_list: payload.animeList || [],
      settings: payload.settings || {},
      dismissed_alerts: payload.dismissedAlertIds || [],
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw error;
  }
}
