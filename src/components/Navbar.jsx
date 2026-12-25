import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BookmarkCheck,
  CheckCheck,
  Home,
  LogIn,
  Search,
  Settings,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useAnime } from '../context/AnimeContext';
import { useAuth } from '../context/AuthContext';
import { useFriends } from '../context/FriendsContext';
import { getPreferredTitle } from '../utils/rating';
import SearchBar from './SearchBar';
import AnimePoster from './AnimePoster';
import NewsBadge from './NewsBadge';

const NAV_ITEMS = [
  { id: 'home', label: 'Accueil', Icon: Home },
  { id: 'list', label: 'Ma Liste', Icon: BookmarkCheck },
  { id: 'ranking', label: 'Classement', Icon: Trophy },
  { id: 'friends', label: 'Amis', Icon: Users },
  { id: 'wrapped', label: 'Wrapped', Icon: Sparkles },
];

export default function Navbar({ activeTab, onChangeTab }) {
  const {
    allAlerts,
    unreadAlertsCount,
    dismissAlert,
    clearAllDismissed,
    openAnimeModal,
  } = useAnime();
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const { pendingCount } = useFriends();

  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const notifRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleAlertClick = (alert) => {
    dismissAlert(alert.id);
    setNotifOpen(false);
    if (alert.sequelId) {
      openAnimeModal(alert.sequelId);
    } else {
      openAnimeModal(alert.animeId);
    }
  };

  const markAllRead = () => {
    allAlerts.forEach((a) => dismissAlert(a.id));
  };

  return (
    <>
      {/* TOP BAR (Desktop sticky + Mobile compact header) */}
      <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-night-950/75 backdrop-blur-2xl pt-safe">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:gap-6">
          {/* LEFT: Logo + Site name */}
          <button
            type="button"
            onClick={() => onChangeTab('home')}
            className="group flex shrink-0 items-center gap-2.5 focus:outline-none"
          >
            <div className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-purple-400/30 bg-gradient-to-br from-indigo-900 via-night-900 to-cyan-950 shadow-glow-sm transition group-hover:scale-105">
              <img src="./icon.svg" alt="KuroList" className="h-full w-full object-cover" />
            </div>
            <div className="text-left">
              <span className="font-display text-lg font-bold tracking-tight text-white">
                Kuro<span className="text-gradient">List</span>
              </span>
            </div>
          </button>

          {/* CENTER: Real-time AniList Search Bar (Desktop) */}
          <div className="hidden max-w-lg flex-1 md:block">
            <SearchBar />
          </div>

          {/* RIGHT: Nav links (Desktop) + Action icons */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Desktop links */}
            <nav className="mr-1 hidden items-center gap-1 lg:flex" aria-label="Navigation principale">
              {NAV_ITEMS.filter((n) => n.id !== 'home').map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTab(id)}
                    className={`relative inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                      isActive ? 'text-white' : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        className="absolute inset-0 rounded-xl border border-neon-violet/40 bg-neon-violet/15"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4" />
                    <span className="relative z-10">{label}</span>
                    {id === 'friends' && pendingCount > 0 && (
                      <span className="relative z-10 ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                        {pendingCount > 9 ? '9+' : pendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Tablet medium links (Ma Liste, Classement, Wrapped icon-compact) */}
            <nav className="hidden items-center gap-1 md:flex lg:hidden" aria-label="Navigation tablette">
              {NAV_ITEMS.filter((n) => n.id !== 'home').map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTab(id)}
                    title={label}
                    aria-label={label}
                    className={`relative rounded-xl p-2 transition ${
                      isActive
                        ? 'bg-neon-violet/20 text-purple-200 border border-neon-violet/40'
                        : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {id === 'friends' && pendingCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Mobile Search Button */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Rechercher un animé"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-200 transition hover:bg-white/[0.09] md:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Notifications Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  notifOpen
                    ? 'border-neon-violet/50 bg-neon-violet/20 text-white'
                    : 'border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]'
                }`}
              >
                <Bell className="h-4 w-4" />
                {unreadAlertsCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-[0_0_10px_rgba(244,63,94,0.6)]">
                    {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 top-full mt-2 w-[320px] sm:w-[360px] overflow-hidden rounded-2xl border border-white/[0.12] bg-night-900/95 shadow-2xl backdrop-blur-2xl"
                  >
                    <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-bold text-white">Alertes & Sorties</h3>
                        {unreadAlertsCount > 0 && (
                          <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                            {unreadAlertsCount} nouv.
                          </span>
                        )}
                      </div>
                      {allAlerts.length > 0 && (
                        <button
                          type="button"
                          onClick={unreadAlertsCount > 0 ? markAllRead : clearAllDismissed}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-300 hover:text-white transition"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          {unreadAlertsCount > 0 ? 'Tout lire' : 'Réafficher'}
                        </button>
                      )}
                    </div>

                    <div className="max-h-[360px] overflow-y-auto">
                      {allAlerts.length === 0 ? (
                        <div className="p-6 text-center text-sm text-slate-400">
                          Aucune alerte d’épisode ou de nouvelle saison pour le moment.
                        </div>
                      ) : (
                        <ul className="divide-y divide-white/[0.05]">
                          {allAlerts.map((alert) => (
                            <li key={alert.id}>
                              <button
                                type="button"
                                onClick={() => handleAlertClick(alert)}
                                className={`flex w-full items-start gap-3 p-3 text-left transition hover:bg-white/[0.06] ${
                                  !alert.isRead ? 'bg-neon-violet/[0.06]' : 'opacity-65'
                                }`}
                              >
                                <AnimePoster
                                  coverImage={alert.anime?.coverImage}
                                  title={getPreferredTitle(alert.anime?.title)}
                                  size="medium"
                                  className="w-10 shrink-0 rounded-lg border border-white/10"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    {!alert.isRead && (
                                      <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                                    )}
                                    <p className="truncate text-xs font-bold text-white">
                                      {getPreferredTitle(alert.anime?.title)}
                                    </p>
                                  </div>
                                  <div className="mt-1">
                                    <NewsBadge alert={alert} compact />
                                  </div>
                                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                                    {alert.detail}
                                  </p>
                                </div>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Settings Icon */}
            <button
              type="button"
              onClick={() => onChangeTab('settings')}
              aria-label="Paramètres"
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                activeTab === 'settings'
                  ? 'border-neon-violet/50 bg-neon-violet/20 text-white'
                  : 'border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]'
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>

            {/* Login / User Avatar (Desktop) */}
            <div className="hidden md:block">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => onChangeTab('settings')}
                  title={user?.name}
                  className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] py-1 pl-1 pr-2.5 transition hover:border-neon-violet/40 hover:bg-white/[0.09]"
                >
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="h-7 w-7 rounded-lg object-cover bg-night-800"
                  />
                  <span className="max-w-[90px] truncate text-xs font-semibold text-white">
                    {user.name}
                  </span>
                </button>
              ) : (
                <button type="button" onClick={openAuthModal} className="btn-primary py-2 text-xs">
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Connexion</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* MOBILE SEARCH OVERLAY */}
      <AnimatePresence>
        {mobileSearchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-night-950/95 p-4 backdrop-blur-2xl md:hidden pt-safe"
          >
            <div className="flex items-center justify-between mb-4 pt-2">
              <h2 className="font-display text-lg font-bold text-white">Rechercher sur AniList</h2>
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                aria-label="Fermer la recherche"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <SearchBar
              autoFocus
              mobileOverlay
              onSelectComplete={() => setMobileSearchOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE BOTTOM FIXED NAV BAR (Thumb-friendly) */}
      <nav
        aria-label="Navigation mobile"
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/[0.08] bg-night-950/88 backdrop-blur-2xl md:hidden pb-safe"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-2">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`relative flex flex-col items-center gap-1 rounded-2xl py-1.5 transition ${
                  isActive ? 'text-white' : 'text-slate-400 active:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    className="absolute inset-x-2 top-0 h-0.5 rounded-full bg-gradient-to-r from-neon-violet to-neon-cyan shadow-glow-sm"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
                <div className="relative">
                  <Icon className={`h-5 w-5 ${isActive ? 'text-purple-300' : ''}`} />
                  {id === 'friends' && pendingCount > 0 && (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                      {pendingCount > 9 ? '9+' : pendingCount}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] font-medium truncate max-w-full ${isActive ? 'font-semibold text-white' : ''}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
