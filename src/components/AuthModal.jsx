import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Loader2, Lock, Mail, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAnime } from '../context/AnimeContext';

export default function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    requestPasswordReset,
    isLocalMode,
  } = useAuth();
  const { showToast } = useAnime();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(email);
        setInfoMessage(
          `Si un compte existe pour ${email.trim()}, un e-mail de réinitialisation vient d’être envoyé.`
        );
        return;
      }
      if (mode === 'login') {
        const u = await loginWithEmail(email, password);
        showToast(`Bienvenue ${u.name} !`, 'success');
      } else {
        const u = await registerWithEmail(name, email, password);
        if (u?.needsConfirmation) {
          setInfoMessage(
            `Un lien de confirmation vient d'être envoyé à ${u.email}. Clique dessus puis connecte-toi !`
          );
          setPassword('');
          return;
        }
        showToast(`Compte créé ! Bienvenue ${u.name}.`, 'success');
      }
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err.message || 'Erreur lors de la connexion.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      const u = await loginWithGoogle();
      if (u?.redirecting) {
        return; // Browser is redirecting to Google OAuth
      }
      showToast(`Connecté avec Google (${u.name}) !`, 'success');
    } catch (err) {
      setError(err.message || 'Connexion Google indisponible.');
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeAuthModal}
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: 16 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel relative w-full max-w-md overflow-hidden rounded-3xl p-6 shadow-2xl sm:p-7"
          >
            <button
              type="button"
              onClick={closeAuthModal}
              aria-label="Fermer"
              className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-purple-400/30 bg-neon-violet/15 shadow-glow-sm">
                <img src="./icon.svg" alt="KuroList" className="h-9 w-9 rounded-lg" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                {mode === 'login'
                  ? 'Connexion à KuroList'
                  : mode === 'register'
                    ? 'Créer un compte'
                    : 'Mot de passe oublié'}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {mode === 'forgot'
                  ? 'Saisis ton adresse e-mail pour recevoir un lien de réinitialisation.'
                  : 'Synchronise ta liste et tes notations sur tous tes appareils.'}
              </p>
            </div>

            {isLocalMode && (
              <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-3 text-xs text-cyan-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                <p>
                  <strong>Mode local actif :</strong> tes données sont sauvegardées dans ton navigateur. Prêt à être relié à Supabase ou Firebase Auth.
                </p>
              </div>
            )}

            {/* Google OAuth Button (hidden in forgot-password mode) */}
            {mode !== 'forgot' && (
              <>
                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow transition hover:bg-slate-100 active:scale-[0.98] disabled:opacity-60"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>Continuer avec Google</span>
                </button>

                <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-500">
                  <span className="h-px flex-1 bg-white/10" />
                  <span>ou par e-mail</span>
                  <span className="h-px flex-1 bg-white/10" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ton pseudo"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                  />
                </div>
              )}

              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Adresse e-mail"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                />
              </div>

              {mode !== 'forgot' && (
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mot de passe"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                  />
                </div>
              )}

              {mode === 'login' && !isLocalMode && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setInfoMessage('');
                    }}
                    className="text-[11px] font-medium text-purple-300 hover:text-white transition"
                  >
                    Mot de passe oublié ?
                  </button>
                </div>
              )}

              {infoMessage && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {mode === 'login'
                    ? 'Se connecter'
                    : mode === 'register'
                      ? 'Créer mon compte'
                      : 'Envoyer le lien'}
                </span>
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-400">
              {mode === 'forgot' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfoMessage('');
                  }}
                  className="font-semibold text-purple-300 hover:text-white transition"
                >
                  Retour à la connexion
                </button>
              ) : (
                <>
                  {mode === 'login' ? 'Pas encore de compte ?' : 'Déjà inscrit ?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === 'login' ? 'register' : 'login');
                      setError('');
                      setInfoMessage('');
                    }}
                    className="font-semibold text-purple-300 hover:text-white transition"
                  >
                    {mode === 'login' ? 'Créer un compte' : 'Se connecter'}
                  </button>
                </>
              )}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
