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
  if (m.includes('user already registered') || m.includes('email already')) return 'Un compte existe déjà avec cette adresse e-mail.';
  if (m.includes('password should be at least')) return 'Le mot de passe doit contenir au moins 8 caractères.';
  if (m.includes('invalid email')) return 'Adresse e-mail invalide.';
  if (m.includes('profiles_username_lower_unique') || m.includes('database error saving new user')) {
    return 'Ce pseudo est déjà utilisé. Choisis-en un autre.';
  }
  return message || 'Erreur d’authentification.';
}

function validatePasswordStrength(password) {
  if (!password || password.length < 8) {
    throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error('Le mot de passe doit contenir au moins une lettre et un chiffre.');
  }
}

export async function checkUsernameAvailable(username) {
  const clean = (username || '').trim();
  if (clean.length < 2) return false;
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('is_username_available', { candidate: clean });
    if (error) return true; // Let DB unique index enforce as fallback
    return Boolean(data);
  }
  const users = readUsersDb();
  return !users.some((u) => (u.name || '').trim().toLowerCase() === clean.toLowerCase());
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
 * Classic Email / Password sign in.
 */
export async function signInWithEmail(email, password) {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Veuillez saisir une adresse e-mail valide.');
  }
  if (!password || password.length < 6) {
    throw new Error('Veuillez saisir votre mot de passe.');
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
 * Classic Email / Password account registration with password strength checks.
 */
export async function signUpWithEmail(name, email, password) {
  const cleanName = (name || '').trim();
  const normalized = (email || '').trim().toLowerCase();

  if (cleanName.length < 2) {
    throw new Error('Veuillez saisir un pseudo (minimum 2 caractères).');
  }
  if (cleanName.length > 32) {
    throw new Error('Le pseudo ne doit pas dépasser 32 caractères.');
  }
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Veuillez saisir une adresse e-mail valide.');
  }
  validatePasswordStrength(password);

  // Enforce unique username before calling Supabase Auth
  const usernameFree = await checkUsernameAvailable(cleanName);
  if (!usernameFree) {
    throw new Error('Ce pseudo est déjà utilisé. Choisis-en un autre.');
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

    // Supabase returns an empty identities array when the email is already registered (anti-enumeration)
    if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
      throw new Error('Un compte existe déjà avec cette adresse e-mail.');
    }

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
  if (users.some((u) => (u.name || '').trim().toLowerCase() === cleanName.toLowerCase())) {
    throw new Error('Ce pseudo est déjà utilisé. Choisis-en un autre.');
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

export async function updateAuthDisplayName(newName) {
  const cleanName = (newName || '').trim();
  if (cleanName.length < 2 || cleanName.length > 32) {
    throw new Error('Le pseudo doit contenir entre 2 et 32 caractères.');
  }
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.updateUser({
      data: {
        full_name: cleanName,
        display_name: cleanName,
        avatar_url: buildAvatarUrl(cleanName),
      },
    });
    if (error) throw new Error(translateAuthError(error.message));
    return mapSupabaseUser(data?.user);
  }

  const current = getStoredUser();
  if (!current) return null;
  const users = readUsersDb();
  if (
    users.some(
      (u) => u.id !== current.id && (u.name || '').trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw new Error('Ce pseudo est déjà utilisé. Choisis-en un autre.');
  }
  const updated = { ...current, name: cleanName, avatar: buildAvatarUrl(cleanName) };
  writeUsersDb(users.map((u) => (u.id === current.id ? { ...u, name: cleanName, avatar: updated.avatar } : u)));
  return persistUser(updated);
}

export async function updateAuthEmail(newEmail) {
  const normalized = (newEmail || '').trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Veuillez saisir une adresse e-mail valide.');
  }
  if (isSupabaseConfigured && supabase) {
    const emailRedirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.updateUser(
      { email: normalized },
      { emailRedirectTo }
    );
    if (error) throw new Error(translateAuthError(error.message));
    return { needsConfirmation: true, email: normalized };
  }

  const current = getStoredUser();
  if (!current) return null;
  const users = readUsersDb();
  if (users.some((u) => u.id !== current.id && u.email === normalized)) {
    throw new Error('Un compte local existe déjà avec cet e-mail.');
  }
  const updated = { ...current, email: normalized };
  writeUsersDb(users.map((u) => (u.id === current.id ? { ...u, email: normalized } : u)));
  return { user: persistUser(updated), needsConfirmation: false };
}

export async function updateAuthPassword(newPassword) {
  validatePasswordStrength(newPassword);
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(translateAuthError(error.message));
    return true;
  }

  const current = getStoredUser();
  if (!current) return false;
  const users = readUsersDb();
  writeUsersDb(users.map((u) => (u.id === current.id ? { ...u, password: newPassword } : u)));
  return true;
}

export async function deleteOwnAccount() {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('delete_own_account');
    if (error) throw new Error(translateAuthError(error.message));
    await supabase.auth.signOut().catch(() => {});
  } else {
    const current = getStoredUser();
    if (current) {
      const users = readUsersDb().filter((u) => u.id !== current.id);
      writeUsersDb(users);
    }
  }
  persistUser(null);
}

export async function signOut() {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
  persistUser(null);
}
