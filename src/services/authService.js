import { isSupabaseConfigured, supabase } from './supabaseClient';

/**
 * Authentication adapter layer.
 * - Automatically activates real Supabase Auth (Google OAuth + Email/Password)
 *   as soon as VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.
 * - Otherwise operates transparently in LocalStorage mode so every feature
 *   works immediately with zero configuration.
 */

export const AUTH_PROVIDER = isSupabaseConfigured ? 'supabase' : 'local';

const USER_STORAGE_KEY = 'kurolist_auth_user_v1';
const USERS_DB_KEY = 'kurolist_local_users_v1';

function readUsersDb() {
  try {
    const raw = localStorage.getItem(USERS_DB_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeUsersDb(users) {
  localStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
}

function buildAvatarUrl(name) {
  const encoded = encodeURIComponent(name || 'Otaku');
  return `https://api.dicebear.com/9.x/initials/svg?seed=${encoded}&backgroundColor=4f46e5,7c3aed,0891b2&textColor=ffffff`;
}

function persistUser(user) {
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_STORAGE_KEY);
  }
  return user;
}

function mapSupabaseUser(sbUser) {
  if (!sbUser) return null;
  const meta = sbUser.user_metadata || {};
  const provider = sbUser.app_metadata?.provider || 'email';
  const name =
    meta.full_name ||
    meta.name ||
    meta.display_name ||
    (sbUser.email ? sbUser.email.split('@')[0] : 'Membre');
  const avatar = meta.avatar_url || meta.picture || buildAvatarUrl(name);

  return {
    id: sbUser.id,
    name,
    email: sbUser.email || '',
    provider,
    avatar,
    isLocalMode: false,
    createdAt: sbUser.created_at || new Date().toISOString(),
  };
}

function translateAuthError(message = '') {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail ou mot de passe incorrect.';
  if (m.includes('email not confirmed')) return 'Veuillez confirmer votre adresse e-mail avant de vous connecter.';
  if (m.includes('user already registered')) return 'Un compte existe déjà avec cet e-mail.';
  if (m.includes('password should be at least')) return 'Le mot de passe doit contenir au moins 6 caractères.';
  if (m.includes('invalid email')) return 'Adresse e-mail invalide.';
  return message || 'Erreur d’authentification.';
}

export function getStoredUser() {
  if (isSupabaseConfigured) return null;
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function getInitialAuthUser() {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase.auth.getSession();
    return mapSupabaseUser(data?.session?.user || null);
  }
  return getStoredUser();
}

export function subscribeToAuthChanges(callback) {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(mapSupabaseUser(session?.user || null));
  });
  return () => data?.subscription?.unsubscribe();
}

/**
 * Google OAuth login.
 * Preserves the exact origin + pathname so GitHub Pages subpaths
 * (e.g. https://pseudo.github.io/kurolist/) work seamlessly.
 */
export async function signInWithGoogle() {
  if (isSupabaseConfigured && supabase) {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) throw new Error(translateAuthError(error.message));
    return { redirecting: true };
  }

  await new Promise((r) => setTimeout(r, 450));
  const user = {
    id: 'local-google-user',
    name: 'Membre Google (Local)',
    email: 'demo.google@kurolist.fr',
    provider: 'google',
    avatar: buildAvatarUrl('Kuro Google'),
    isLocalMode: true,
    createdAt: new Date().toISOString(),
  };
  return persistUser(user);
}

/**
 * Classic Email / Password sign in.
 */
export async function signInWithEmail(email, password) {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Veuillez saisir une adresse e-mail valide.');
  }
  if (!password || password.length < 4) {
    throw new Error('Le mot de passe doit contenir au moins 4 caractères.');
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalized,
      password,
    });
    if (error) throw new Error(translateAuthError(error.message));
    return mapSupabaseUser(data?.user);
  }

  await new Promise((r) => setTimeout(r, 350));
  const users = readUsersDb();
  const existing = users.find((u) => u.email === normalized);

  if (existing && existing.password !== password) {
    throw new Error('Mot de passe incorrect pour ce compte local.');
  }

  const name = existing?.name || normalized.split('@')[0];
  const user = {
    id: existing?.id || `local-${Date.now()}`,
    name,
    email: normalized,
    provider: 'email',
    avatar: existing?.avatar || buildAvatarUrl(name),
    isLocalMode: true,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  if (!existing) {
    users.push({ ...user, password });
    writeUsersDb(users);
  }

  return persistUser(user);
}

/**
 * Classic Email / Password account registration.
 */
export async function signUpWithEmail(name, email, password) {
  const cleanName = (name || '').trim();
  const normalized = (email || '').trim().toLowerCase();

  if (cleanName.length < 2) {
    throw new Error('Veuillez saisir un pseudo (minimum 2 caractères).');
  }
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Veuillez saisir une adresse e-mail valide.');
  }
  if (!password || password.length < 6) {
    throw new Error('Le mot de passe doit contenir au moins 6 caractères.');
  }

  if (isSupabaseConfigured && supabase) {
    const emailRedirectTo = `${window.location.origin}${window.location.pathname}`;
    const { data, error } = await supabase.auth.signUp({
      email: normalized,
      password,
      options: {
        emailRedirectTo,
        data: {
          full_name: cleanName,
          display_name: cleanName,
        },
      },
    });
    if (error) throw new Error(translateAuthError(error.message));
    if (!data?.session && data?.user) {
      return {
        needsConfirmation: true,
        email: normalized,
        name: cleanName,
      };
    }
    return mapSupabaseUser(data?.user);
  }

  await new Promise((r) => setTimeout(r, 400));
  const users = readUsersDb();
  if (users.some((u) => u.email === normalized)) {
    throw new Error('Un compte local existe déjà avec cet e-mail.');
  }

  const user = {
    id: `local-${Date.now()}`,
    name: cleanName,
    email: normalized,
    provider: 'email',
    avatar: buildAvatarUrl(cleanName),
    isLocalMode: true,
    createdAt: new Date().toISOString(),
  };

  users.push({ ...user, password });
  writeUsersDb(users);
  return persistUser(user);
}

export async function resetPasswordForEmail(email) {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Veuillez saisir une adresse e-mail valide.');
  }

  if (isSupabaseConfigured && supabase) {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.resetPasswordForEmail(normalized, { redirectTo });
    if (error) throw new Error(translateAuthError(error.message));
    return true;
  }

  throw new Error('La réinitialisation de mot de passe nécessite la connexion Supabase.');
}

export async function signOut() {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
  persistUser(null);
}
