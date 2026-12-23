import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAnime } from '../context/AnimeContext';

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: '', color: 'bg-white/10' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Faible', color: 'bg-rose-500' };
  if (score <= 2) return { score: 2, label: 'Moyen', color: 'bg-amber-500' };
  if (score <= 3) return { score: 3, label: 'Bon', color: 'bg-cyan-400' };
  return { score: 4, label: 'Très fort', color: 'bg-emerald-400' };
}

export default function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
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
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const resetFormState = (nextMode) => {
    setMode(nextMode);
    setError('');
    setInfoMessage('');
    setConfirmPassword('');
    setShowPassword(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (mode === 'register' && password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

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
            `Un lien de confirmation vient d’être envoyé à ${u.email}. Clique dessus puis connecte-toi !`
          );
          setPassword('');
          setConfirmPassword('');
          return;
        }
        showToast(`Compte créé ! Bienvenue ${u.name}.`, 'success');
      }
      setName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'Erreur lors de la connexion.');
    } finally {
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
                  : 'Connexion sécurisée par e-mail — synchronisation cloud automatique.'}
              </p>
            </div>

            {isLocalMode && (
              <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-3 text-xs text-cyan-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                <p>
                  <strong>Mode local actif :</strong> tes données sont sauvegardées dans ce navigateur.
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    autoComplete="nickname"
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
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Adresse e-mail"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                />
              </div>

              {mode !== 'forgot' && (
                <div className="space-y-1.5">
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'Mot de passe (8+ car., lettre & chiffre)' : 'Mot de passe'}
                      className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      className="absolute right-2.5 top-2 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {/* Strength bar on signup */}
                  {mode === 'register' && password.length > 0 && (
                    <div className="flex items-center gap-2 px-1">
                      <div className="flex flex-1 gap-1">
                        {[1, 2, 3, 4].map((lvl) => (
                          <div
                            key={lvl}
                            className={`h-1 flex-1 rounded-full transition-all ${
                              strength.score >= lvl ? strength.color : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-semibold text-slate-300">
                        {strength.label}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {mode === 'register' && (
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirmer le mot de passe"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                  />
                </div>
              )}

              {mode === 'login' && !isLocalMode && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => resetFormState('forgot')}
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
                  onClick={() => resetFormState('login')}
                  className="font-semibold text-purple-300 hover:text-white transition"
                >
                  Retour à la connexion
                </button>
              ) : (
                <>
                  {mode === 'login' ? 'Pas encore de compte ?' : 'Déjà inscrit ?'}{' '}
                  <button
                    type="button"
                    onClick={() => resetFormState(mode === 'login' ? 'register' : 'login')}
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
