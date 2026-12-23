import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  Database,
  Download,
  Globe,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAnime } from '../context/AnimeContext';
import ConfirmModal from '../components/ConfirmModal';

export default function SettingsPage() {
  const { user, isAuthenticated, isLocalMode, provider, openAuthModal, logout } = useAuth();
  const {
    animeList,
    settings,
    syncStatus,
    updateSettings,
    exportListJson,
    importListJson,
    resetAllData,
    loadStarterDemo,
    showToast,
  } = useAnime();

  const fileInputRef = useRef(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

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

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Paramètres <span className="text-gradient">& Compte</span>
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Personnalise tes préférences, gère ton compte et sauvegarde ta liste localement.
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
          <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <img
                src={user.avatar}
                alt={user.name}
                className="h-14 w-14 rounded-2xl border border-purple-400/30 object-cover bg-night-800"
              />
              <div>
                <h3 className="font-display text-base font-bold text-white">{user.name}</h3>
                <p className="text-xs text-slate-400">{user.email}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                    <ShieldCheck className="h-3 w-3" />
                    Connecté via {user.provider === 'google' ? 'Google OAuth' : 'E-mail'} ({isLocalMode ? 'Local' : 'Cloud'})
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

            <button
              type="button"
              onClick={async () => {
                await logout();
                showToast('Tu as été déconnecté.', 'info');
              }}
              className="btn-ghost text-rose-300 hover:text-rose-200 hover:bg-rose-500/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Déconnexion</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">Non connecté (Mode invité local)</p>
              <p className="text-xs text-slate-400">
                Tout fonctionne sans compte via LocalStorage. Connecte-toi via Google ou E-mail pour personnaliser ton profil.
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
              <strong>Mode local actif :</strong> tes données sont sauvegardées sur cet appareil. Ajoute tes clés Supabase dans <code className="text-purple-300">GitHub Secrets</code> pour activer la vraie connexion Google, E-mail et la synchro cloud (voir <code className="text-purple-300">README.md</code>).
            </>
          ) : (
            <>
              <strong>Cloud Supabase actif :</strong> ta liste et tes paramètres sont sauvegardés automatiquement sur tous tes appareils (PC, Android, iOS).
            </>
          )}
        </p>
      </motion.section>

      {/* 2. Default Language Preference */}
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

      {/* 4. Data Export / Import / Demo / Reset */}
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
          <button type="button" onClick={loadStarterDemo} className="btn-ghost text-xs">
            <Sparkles className="h-3.5 w-3.5 text-purple-300" />
            <span>Ajouter la sélection démo</span>
          </button>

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
    </div>
  );
}
