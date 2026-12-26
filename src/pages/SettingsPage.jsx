import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Check,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  User,
  UserX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAnime } from '../context/AnimeContext';
import { useFriends } from '../context/FriendsContext';
import { THEME_ACCENTS, THEME_MODES } from '../utils/theme';
import ConfirmModal from '../components/ConfirmModal';

export default function SettingsPage() {
  const {
    user,
    isAuthenticated,
    isLocalMode,
    openAuthModal,
    logout,
    updateDisplayName,
    updateEmail,
    updatePassword,
    deleteAccount,
  } = useAuth();
  const {
    animeList,
    settings,
    syncStatus,
    updateSettings,
    exportListJson,
    importListJson,
    resetAllData,
    showToast,
  } = useAnime();
  const { canUseFriends, saveProfile } = useFriends();

  const fileInputRef = useRef(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmDeleteAccountOpen, setConfirmDeleteAccountOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Account edit panel state
  const [accountEditOpen, setAccountEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [savingName, setSavingName] = useState(false);

  const [editEmail, setEditEmail] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setEditName(user.name || '');
      setEditEmail(user.email || '');
    }
  }, [user]);

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importListJson(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    const clean = editName.trim();
    if (clean.length < 2) {
      showToast('Le pseudo doit contenir au moins 2 caractères.', 'error');
      return;
    }
    setSavingName(true);
    try {
      // Update public.profiles first (enforces strict case-insensitive uniqueness + updates Amis tab)
      if (canUseFriends) {
        await saveProfile({ username: clean }, { silentToast: true });
      } else {
        await updateDisplayName(clean);
      }
      showToast('Pseudo mis à jour partout !', 'success');
    } catch (err) {
      showToast(err?.message || 'Impossible de modifier le pseudo.', 'error');
    } finally {
      setSavingName(false);
    }
  };

  const handleSaveEmail = async (e) => {
    e.preventDefault();
    setSavingEmail(true);
    try {
      const res = await updateEmail(editEmail);
      if (res?.needsConfirmation) {
        showToast(
          `Lien de confirmation envoyé à ${res.email}. Valide-le pour finaliser le changement !`,
          'info'
        );
      } else {
        showToast('Adresse e-mail mise à jour !', 'success');
      }
    } catch (err) {
      showToast(err?.message || 'Impossible de modifier l’e-mail.', 'error');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      showToast('Les deux mots de passe ne correspondent pas.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmNewPassword('');
      showToast('Mot de passe mis à jour avec succès !', 'success');
    } catch (err) {
      showToast(err?.message || 'Impossible de changer le mot de passe.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteAccount();
      resetAllData();
      setAccountEditOpen(false);
      showToast('Ton compte et toutes tes données ont été supprimés.', 'info');
    } catch (err) {
      showToast(err?.message || 'Impossible de supprimer le compte.', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Paramètres <span className="text-gradient">& Compte</span>
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Personnalise tes préférences, modifie ou supprime ton compte et sauvegarde ta liste.
        </p>
      </div>

      {/* 1. Account Card */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <User className="h-5 w-5 text-purple-300" />
          <h2 className="font-display text-base font-bold text-white">Compte & Synchronisation</h2>
        </div>

        {isAuthenticated ? (
          <>
            <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-purple-400/30 object-cover bg-night-800"
                />
                <div className="min-w-0">
                  <h3 className="truncate font-display text-base font-bold text-white">{user.name}</h3>
                  <p className="truncate text-xs text-slate-400">{user.email}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                      <ShieldCheck className="h-3 w-3" />
                      Connecté par e-mail ({isLocalMode ? 'Local' : 'Cloud'})
                    </span>
                    {!isLocalMode && syncStatus !== 'idle' && (
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          syncStatus === 'synced'
                            ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                            : syncStatus === 'error'
                              ? 'border-rose-400/30 bg-rose-500/15 text-rose-200'
                              : 'border-amber-400/30 bg-amber-500/15 text-amber-200'
                        }`}
                      >
                        {syncStatus === 'synced'
                          ? 'Synchronisé'
                          : syncStatus === 'error'
                            ? 'Erreur sync (local actif)'
                            : 'Synchronisation…'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAccountEditOpen((prev) => !prev)}
                  className="btn-ghost text-xs py-2"
                >
                  <Edit3 className="h-4 w-4 text-purple-300" />
                  <span>{accountEditOpen ? 'Fermer' : 'Modifier'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    showToast('Tu as été déconnecté.', 'info');
                  }}
                  className="btn-ghost text-xs py-2 text-rose-300 hover:text-rose-200 hover:bg-rose-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Déconnexion</span>
                </button>
              </div>
            </div>

            {/* Expandable Account Management Forms */}
            <AnimatePresence initial={false}>
              {accountEditOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-night-950/50 p-4 sm:p-5">
                    {/* Edit Pseudo (synced with Amis!) */}
                    <form onSubmit={handleSaveName} className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                        <User className="h-3.5 w-3.5 text-purple-300" />
                        <span>Modifier mon pseudo (unique, synchronisé avec Amis)</span>
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={32}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-sm text-white focus:border-neon-violet/60 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={savingName}
                          className="btn-primary py-2 text-xs shrink-0"
                        >
                          {savingName && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Enregistrer</span>
                        </button>
                      </div>
                    </form>

                    {/* Edit Email */}
                    <form onSubmit={handleSaveEmail} className="space-y-2 border-t border-white/[0.06] pt-4">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                        <Mail className="h-3.5 w-3.5 text-cyan-300" />
                        <span>Modifier mon adresse e-mail</span>
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="email"
                          required
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-sm text-white focus:border-neon-violet/60 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={savingEmail}
                          className="btn-ghost py-2 text-xs shrink-0"
                        >
                          {savingEmail && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Changer</span>
                        </button>
                      </div>
                      {!isLocalMode && (
                        <p className="text-[11px] text-slate-500">
                          Un lien de confirmation sera envoyé à la nouvelle adresse e-mail.
                        </p>
                      )}
                    </form>

                    {/* Change Password */}
                    <form onSubmit={handleSavePassword} className="space-y-2 border-t border-white/[0.06] pt-4">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                        <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                        <span>Changer mon mot de passe</span>
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="relative">
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            required
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Nouveau (8+ car., lettre & chiffre)"
                            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 pr-9 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword((prev) => !prev)}
                            aria-label="Afficher ou masquer"
                            className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                          >
                            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Confirmer le mot de passe"
                          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingPassword}
                        className="btn-ghost py-2 text-xs"
                      >
                        {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Mettre à jour le mot de passe</span>
                      </button>
                    </form>

                    {/* Danger Zone: Delete Account */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rose-400/20 pt-4">
                      <div>
                        <p className="text-xs font-bold text-rose-300">Zone dangereuse</p>
                        <p className="text-[11px] text-slate-400">
                          Supprime définitivement ton compte, tes amis et toute ta liste cloud.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={deletingAccount}
                        onClick={() => setConfirmDeleteAccountOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 transition disabled:opacity-50"
                      >
                        {deletingAccount ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <UserX className="h-3.5 w-3.5" />
                        )}
                        <span>Supprimer mon compte</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        ) : (
          <div className="flex flex-col gap-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">Non connecté (Mode invité local)</p>
              <p className="text-xs text-slate-400">
                Tout fonctionne sans compte via LocalStorage. Connecte-toi par e-mail pour synchroniser ta liste sur tous tes appareils.
              </p>
            </div>
            <button type="button" onClick={openAuthModal} className="btn-primary shrink-0">
              <LogIn className="h-4 w-4" />
              <span>Se connecter</span>
            </button>
          </div>
        )}

        <p className="text-[11px] text-slate-400">
          {isLocalMode ? (
            <>
              <strong>Mode local actif :</strong> tes données sont sauvegardées sur cet appareil.
            </>
          ) : (
            <>
              <strong>Cloud Supabase actif :</strong> ta liste et tes paramètres sont sauvegardés automatiquement sur tous tes appareils (PC, Android, iOS).
            </>
          )}
        </p>
      </motion.section>

      {/* 2. Theme & Style Customization */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.04 }}
        className="glass-card p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <Palette className="h-5 w-5 text-purple-300" />
          <div>
            <h2 className="font-display text-base font-bold text-white">Apparence & Style</h2>
            <p className="text-xs text-slate-400">
              Choisis le mode d’affichage et la couleur d’accentuation (sauvegardés automatiquement).
            </p>
          </div>
        </div>

        {/* Mode Selector (Sombre / Noir Pur / Clair / Système) */}
        <div className="space-y-2.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Thème d’affichage
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {THEME_MODES.map((m) => {
              const active = (settings.themeMode || 'dark') === m.id;
              const ModeIcon =
                m.id === 'light' ? Sun : m.id === 'system' ? Monitor : Moon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    updateSettings({ themeMode: m.id });
                    showToast(`Thème : ${m.label}`, 'success');
                  }}
                  className={`group relative flex flex-col gap-2.5 rounded-2xl border p-3 text-left transition ${
                    active
                      ? 'border-neon-violet bg-neon-violet/15 ring-1 ring-neon-violet/50'
                      : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]'
                  }`}
                >
                  {/* Visual mini preview */}
                  <div
                    className="relative flex h-12 w-full items-end gap-1.5 overflow-hidden rounded-xl border border-white/10 p-2"
                    style={{ background: m.previewBg }}
                  >
                    <div
                      className="h-5 flex-1 rounded-md opacity-90"
                      style={{ backgroundColor: m.previewCard }}
                    />
                    <div
                      className="h-7 w-5 rounded-md opacity-75"
                      style={{ backgroundColor: m.previewCard }}
                    />
                    {active && (
                      <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-neon-violet text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <ModeIcon className="h-3.5 w-3.5 text-slate-300" />
                      <span className="font-display text-xs font-bold text-white">{m.label}</span>
                    </div>
                    <span className="mt-0.5 block text-[10px] text-slate-400">{m.desc}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color Swatches */}
        <div className="space-y-2.5 border-t border-white/[0.07] pt-4">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Couleur d’accentuation
          </label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {THEME_ACCENTS.map((acc) => {
              const active = (settings.themeAccent || 'violet') === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    updateSettings({ themeAccent: acc.id });
                    showToast(`Style : ${acc.label}`, 'success');
                  }}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                    active
                      ? 'border-neon-violet bg-neon-violet/15 ring-1 ring-neon-violet/45'
                      : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]'
                  }`}
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow-md"
                    style={{ background: acc.swatch }}
                  >
                    {active && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                  </span>
                  <span className="truncate text-xs font-semibold text-white">{acc.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* 3. Default Language Preference */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="glass-card p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Globe className="h-5 w-5 text-cyan-300" />
          <h2 className="font-display text-base font-bold text-white">Langue par défaut</h2>
        </div>

        <p className="text-xs text-slate-400">
          Choisis la version attribuée automatiquement quand tu ajoutes un nouvel animé à ta liste.
        </p>

        <div className="grid grid-cols-2 gap-3 max-w-sm">
          {['VF', 'VOSTFR'].map((lang) => {
            const active = settings.defaultLanguage === lang;
            return (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  updateSettings({ defaultLanguage: lang });
                  showToast(`Langue par défaut : ${lang}`, 'success');
                }}
                className={`rounded-2xl border px-4 py-3 text-sm font-bold transition ${
                  active
                    ? 'border-neon-violet/50 bg-neon-violet/20 text-white shadow-glow-sm'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                {lang}
              </button>
            );
          })}
        </div>
      </motion.section>

      {/* 3. Notifications Preferences */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="glass-card p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Bell className="h-5 w-5 text-amber-300" />
          <h2 className="font-display text-base font-bold text-white">Notifications & Alertes</h2>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-white">
              Alertes d’épisodes VOSTFR pour les animés en « Attente VF »
            </p>
            <p className="text-xs text-slate-400">
              Désactivé par défaut afin d’éviter les notifications de sorties tant que la VF n’est pas disponible.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.notifyVostfrForWaitingVf}
            onClick={() =>
              updateSettings({ notifyVostfrForWaitingVf: !settings.notifyVostfrForWaitingVf })
            }
            className={`relative h-7 w-12 shrink-0 rounded-full border transition ${
              settings.notifyVostfrForWaitingVf
                ? 'border-neon-violet bg-neon-violet'
                : 'border-white/15 bg-white/10'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                settings.notifyVostfrForWaitingVf ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </label>
      </motion.section>

      {/* 4. Data Export / Import / Reset */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="glass-card p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-emerald-300" />
            <h2 className="font-display text-base font-bold text-white">
              Sauvegarde locale (JSON)
            </h2>
          </div>
          <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
            {animeList.length} animé(s)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button type="button" onClick={exportListJson} className="btn-ghost justify-center py-3">
            <Download className="h-4 w-4 text-cyan-300" />
            <span>Exporter ma liste (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-ghost justify-center py-3"
          >
            <Upload className="h-4 w-4 text-emerald-300" />
            <span>Importer une sauvegarde JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/[0.07] pt-4">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Réinitialiser les données</span>
          </button>
        </div>
      </motion.section>

      <ConfirmModal
        open={confirmResetOpen}
        danger
        title="Réinitialiser toutes les données ?"
        description="Cette action supprimera définitivement toute ta liste locale, tes notations et tes préférences. Pense à exporter une sauvegarde JSON avant."
        confirmLabel="Oui, tout effacer"
        cancelLabel="Annuler"
        onConfirm={resetAllData}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <ConfirmModal
        open={confirmDeleteAccountOpen}
        danger
        title="Supprimer définitivement ton compte ?"
        description="Ton compte, ton profil public, tes amis et toute ta liste cloud seront supprimés immédiatement et de façon irréversible. Tu pourras ensuite réutiliser ton e-mail ou ton pseudo."
        confirmLabel="Oui, supprimer mon compte"
        cancelLabel="Annuler"
        onConfirm={handleDeleteAccount}
        onCancel={() => setConfirmDeleteAccountOpen(false)}
      />
    </div>
  );
}
