import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAnime } from '../context/AnimeContext';
import { useFriends } from '../context/FriendsContext';
import { fetchFriendAnimeList, searchMemberProfiles } from '../services/friendsService';
import {
  computeWrappedStats,
  formatScore,
  getPreferredTitle,
  getStatusMeta,
  groupAnimeByFranchise,
} from '../utils/rating';
import AnimePoster from '../components/AnimePoster';
import ConfirmModal from '../components/ConfirmModal';
import { PosterGridSkeleton } from '../components/Skeletons';

const STATUS_FILTERS = [
  { id: 'all', label: 'Tous' },
  { id: 'watching', label: 'En cours' },
  { id: 'completed', label: 'Terminés' },
  { id: 'plan_to_watch', label: 'À voir' },
];

export default function FriendsPage() {
  const { isAuthenticated, openAuthModal } = useAuth();
  const { animeList: myAnimeList, openAnimeModal, showToast } = useAnime();
  const {
    canUseFriends,
    myProfile,
    friends,
    incomingRequests,
    outgoingRequests,
    loading,
    error,
    relationByUserId,
    refreshFriends,
    saveProfile,
    sendRequest,
    acceptRequest,
    removeRelation,
  } = useFriends();

  // Search members state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [actionBusyId, setActionBusyId] = useState(null);

  // Edit profile state
  const [editingProfile, setEditingProfile] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Selected friend profile detail view
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [friendRawList, setFriendRawList] = useState([]);
  const [friendLoading, setFriendLoading] = useState(false);
  const [friendError, setFriendError] = useState('');
  const [friendStatusFilter, setFriendStatusFilter] = useState('all');
  const [friendTextFilter, setFriendTextFilter] = useState('');

  // Confirm remove modal
  const [friendToRemove, setFriendToRemove] = useState(null);

  // Keep myAnime grouped map for quick comparison on friend's profile
  const myGroupedMap = useMemo(() => {
    const grouped = groupAnimeByFranchise(myAnimeList);
    return new Map(grouped.map((g) => [g.groupKey, g]));
  }, [myAnimeList]);

  useEffect(() => {
    if (myProfile && !editingProfile) {
      setEditUsername(myProfile.username || '');
      setEditBio(myProfile.bio || '');
    }
  }, [myProfile, editingProfile]);

  // Debounced member search
  useEffect(() => {
    if (!canUseFriends || !myProfile) {
      setSearchResults([]);
      return;
    }
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      searchMemberProfiles(q, myProfile.id)
        .then((res) => {
          if (!cancelled) setSearchResults(res);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, canUseFriends, myProfile]);

  // Load selected friend's anime list
  const openFriendProfile = async (item) => {
    setSelectedFriend(item);
    setFriendStatusFilter('all');
    setFriendTextFilter('');
    setFriendRawList([]);
    setFriendError('');

    if (item.profile.showListToFriends === false) {
      return;
    }

    setFriendLoading(true);
    try {
      const data = await fetchFriendAnimeList(item.profile.id);
      setFriendRawList(data?.animeList || []);
    } catch {
      setFriendError('Impossible de charger la liste de cet ami.');
    } finally {
      setFriendLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!myProfile?.friendCode) return;
    try {
      await navigator.clipboard.writeText(myProfile.friendCode);
      setCopiedCode(true);
      showToast('Code ami copié !', 'success');
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showToast(`Ton code ami : ${myProfile.friendCode}`, 'info');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveProfile({ username: editUsername, bio: editBio });
      setEditingProfile(false);
    } catch (err) {
      showToast(err?.message || 'Erreur lors de la mise à jour.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTogglePrivacy = async () => {
    if (!myProfile) return;
    try {
      await saveProfile({ showListToFriends: !myProfile.showListToFriends });
    } catch {
      showToast('Impossible de modifier la confidentialité.', 'error');
    }
  };

  const handleSendRequest = async (profile) => {
    setActionBusyId(profile.id);
    try {
      await sendRequest(profile);
    } catch (err) {
      showToast(err?.message || 'Impossible d’envoyer la demande.', 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleAccept = async (item) => {
    setActionBusyId(item.profile.id);
    try {
      await acceptRequest(item);
    } catch {
      showToast('Impossible d’accepter la demande.', 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRemove = async (item, message) => {
    setActionBusyId(item.profile.id);
    try {
      await removeRelation(item, message);
      if (selectedFriend?.profile.id === item.profile.id) {
        setSelectedFriend(null);
      }
    } catch {
      showToast('Action impossible pour le moment.', 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  // Friend profile derived stats & grouped anime
  const friendStats = useMemo(() => computeWrappedStats(friendRawList), [friendRawList]);
  const friendGrouped = useMemo(() => groupAnimeByFranchise(friendRawList), [friendRawList]);
  const commonCount = useMemo(
    () => friendGrouped.filter((g) => myGroupedMap.has(g.groupKey)).length,
    [friendGrouped, myGroupedMap]
  );

  const filteredFriendAnime = useMemo(() => {
    const q = friendTextFilter.trim().toLowerCase();
    return friendGrouped
      .filter((g) => {
        if (friendStatusFilter !== 'all' && g.status !== friendStatusFilter) return false;
        if (q) {
          const hay = g.entries
            .map((a) => `${a.title?.english || ''} ${a.title?.romaji || ''}`)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.globalScore || 0) - (a.globalScore || 0));
  }, [friendGrouped, friendStatusFilter, friendTextFilter]);

  // =========================================================================
  // NOT SIGNED IN / LOCAL MODE
  // =========================================================================
  if (!isAuthenticated || !canUseFriends) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 pb-12">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Amis <span className="text-gradient">& Profils</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Ajoute tes amis, compare vos notes et découvre leurs animés préférés.
          </p>
        </div>

        <div className="glass-card flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-400/30 bg-neon-violet/15 text-purple-200 shadow-glow-sm">
            <Users className="h-7 w-7" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="font-display text-lg font-bold text-white">
              Connecte-toi pour accéder aux amis
            </h2>
            <p className="text-xs leading-relaxed text-slate-400">
              Crée ton compte par e-mail (gratuit) pour obtenir ton code ami unique{' '}
              <span className="font-semibold text-cyan-200">KURO-XXXXXX</span>, ajouter tes proches et consulter leurs listes et notes en toute sécurité.
            </p>
          </div>
          <button type="button" onClick={openAuthModal} className="btn-primary mt-1">
            <LogIn className="h-4 w-4" />
            <span>Se connecter / Créer un compte</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // FRIEND PROFILE DETAIL VIEW
  // =========================================================================
  if (selectedFriend) {
    const fProfile = selectedFriend.profile;
    return (
      <div className="space-y-6 pb-12">
        {/* Back button */}
        <button
          type="button"
          onClick={() => setSelectedFriend(null)}
          className="btn-ghost text-xs py-2"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Retour à mes amis</span>
        </button>

        {/* Friend Profile Hero */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card relative overflow-hidden p-5 sm:p-7"
        >
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-neon-violet/20 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <img
                src={fProfile.avatarUrl}
                alt={fProfile.username}
                className="h-16 w-16 shrink-0 rounded-2xl border border-purple-400/35 object-cover bg-night-800 sm:h-20 sm:w-20"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate font-display text-2xl font-extrabold text-white">
                    {fProfile.username}
                  </h1>
                  <span className="rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
                    {fProfile.friendCode}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  {fProfile.bio || 'Passionné d’animation japonaise sur KuroList.'}
                </p>
                {commonCount > 0 && (
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                    <Sparkles className="h-3 w-3" />
                    {commonCount} animé{commonCount > 1 ? 's' : ''} en commun avec toi
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFriendToRemove(selectedFriend)}
              className="btn-ghost self-start text-xs text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 sm:self-center"
            >
              <UserMinus className="h-4 w-4" />
              <span>Retirer</span>
            </button>
          </div>
        </motion.section>

        {fProfile.showListToFriends === false ? (
          <div className="glass-card flex flex-col items-center gap-2 p-10 text-center">
            <Lock className="h-7 w-7 text-slate-400" />
            <p className="font-display text-base font-bold text-white">Liste privée</p>
            <p className="text-xs text-slate-400">
              {fProfile.username} a choisi de masquer sa liste d’animés pour le moment.
            </p>
          </div>
        ) : friendLoading ? (
          <PosterGridSkeleton count={8} />
        ) : friendError ? (
          <div className="glass-card p-8 text-center text-sm text-rose-300">{friendError}</div>
        ) : (
          <>
            {/* KPI Stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="glass-card p-4 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Épisodes vus
                </span>
                <span className="mt-1 block font-display text-2xl font-extrabold text-purple-300">
                  {friendStats.totalEpisodes}
                </span>
              </div>
              <div className="glass-card p-4 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Heures estimées
                </span>
                <span className="mt-1 block font-display text-2xl font-extrabold text-cyan-300">
                  {friendStats.totalHours}h
                </span>
              </div>
              <div className="glass-card p-4 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Animés suivis
                </span>
                <span className="mt-1 block font-display text-2xl font-extrabold text-emerald-300">
                  {friendStats.totalAnime}
                </span>
              </div>
              <div className="glass-card p-4 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Note moyenne
                </span>
                <span className="mt-1 block font-display text-2xl font-extrabold text-amber-300">
                  {friendStats.overallAvg ? `${formatScore(friendStats.overallAvg)}/5` : '—'}
                </span>
              </div>
            </div>

            {/* Friend's Top 3 Podium */}
            {friendStats.top5.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-300" />
                  <h2 className="font-display text-base font-bold text-white">
                    Top 3 de {fProfile.username}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {friendStats.top5.slice(0, 3).map((anime, idx) => (
                    <button
                      key={anime.groupKey}
                      type="button"
                      onClick={() => openAnimeModal(anime.targetEntry.id)}
                      className="glass-card-hover flex items-center gap-3 p-3 text-left"
                    >
                      <span
                        className={`font-display text-xl font-extrabold w-7 text-center ${
                          idx === 0 ? 'text-amber-300' : idx === 1 ? 'text-slate-200' : 'text-orange-300'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <AnimePoster
                        coverImage={anime.coverImage}
                        title={getPreferredTitle(anime.title)}
                        size="medium"
                        className="w-12 shrink-0 rounded-lg border border-white/10"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {getPreferredTitle(anime.title)}
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {formatScore(anime.globalScore)}/5
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Friend's full grouped anime list */}
            <section className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {STATUS_FILTERS.map((f) => {
                    const active = friendStatusFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFriendStatusFilter(f.id)}
                        className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-neon-violet/50 bg-neon-violet/20 text-white'
                            : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={friendTextFilter}
                    onChange={(e) => setFriendTextFilter(e.target.value)}
                    placeholder="Filtrer ses animés…"
                    className="w-full rounded-xl border border-white/[0.1] bg-white/[0.04] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-neon-violet/50 focus:outline-none"
                  />
                </div>
              </div>

              {filteredFriendAnime.length === 0 ? (
                <div className="glass-card p-8 text-center text-sm text-slate-400">
                  {friendGrouped.length === 0
                    ? `${fProfile.username} n’a pas encore ajouté d’animé.`
                    : 'Aucun animé ne correspond à ce filtre.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {filteredFriendAnime.map((group) => {
                    const title = getPreferredTitle(group.title);
                    const statusMeta = getStatusMeta(group.status);
                    const myMatch = myGroupedMap.get(group.groupKey);

                    return (
                      <button
                        key={group.groupKey}
                        type="button"
                        onClick={() => openAnimeModal(group.targetEntry.id)}
                        className="glass-card-hover group flex flex-col overflow-hidden p-2.5 text-left"
                      >
                        <div className="relative">
                          <AnimePoster
                            coverImage={group.coverImage}
                            title={title}
                            className="w-full rounded-xl border border-white/10"
                          />
                          <div className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-night-950/85 px-2 py-0.5 text-[11px] font-bold text-amber-300 backdrop-blur-md">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            <span>{group.globalScore !== null ? formatScore(group.globalScore) : '—'}</span>
                          </div>
                        </div>

                        <div className="mt-2.5 flex-1 space-y-1 px-0.5">
                          <h3 className="line-clamp-2 font-display text-xs font-bold leading-snug text-white group-hover:text-purple-200 transition sm:text-sm">
                            {title}
                          </h3>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className={`font-semibold ${statusMeta.color.split(' ')[0]}`}>
                              {statusMeta.shortLabel}
                            </span>
                            <span className="text-slate-400">
                              {group.watchedEpisodes}
                              {group.totalEpisodes > 0 ? `/${group.totalEpisodes}` : ''} ép.
                            </span>
                          </div>
                          {myMatch && (
                            <p className="rounded-md border border-neon-violet/30 bg-neon-violet/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-200 truncate">
                              Toi : {myMatch.globalScore !== null ? `${formatScore(myMatch.globalScore)}/5` : 'Suivi'}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        <ConfirmModal
          open={Boolean(friendToRemove)}
          danger
          title="Retirer cet ami ?"
          description={`Es-tu sûr de vouloir retirer ${friendToRemove?.profile.username || ''} de ta liste d’amis ?`}
          confirmLabel="Oui, retirer"
          cancelLabel="Annuler"
          onConfirm={() => {
            if (friendToRemove) handleRemove(friendToRemove, 'Ami retiré.');
          }}
          onCancel={() => setFriendToRemove(null)}
        />
      </div>
    );
  }

  // =========================================================================
  // MAIN FRIENDS HUB
  // =========================================================================
  return (
    <div className="space-y-7 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Amis <span className="text-gradient">& Communauté</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Partage ton code ami, ajoute tes proches et explore leurs profils animés.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refreshFriends({ silent: false })}
          disabled={loading}
          className="btn-ghost text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* My Friend Card */}
      {myProfile && (
        <section className="glass-card p-5 sm:p-6 space-y-4">
          {!editingProfile ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4 min-w-0">
                <img
                  src={myProfile.avatarUrl}
                  alt={myProfile.username}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-purple-400/35 object-cover bg-night-800"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-display text-lg font-bold text-white">
                      {myProfile.username}
                    </h2>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
                      title="Copier mon code ami"
                    >
                      <span>{myProfile.friendCode}</span>
                      {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    </button>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-400">
                    {myProfile.bio || 'Ajoute une courte bio pour que tes amis te reconnaissent.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePrivacy}
                  className={`btn-ghost text-xs py-2 ${
                    myProfile.showListToFriends ? 'text-emerald-200' : 'text-amber-200'
                  }`}
                >
                  {myProfile.showListToFriends ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Liste visible par mes amis</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Liste masquée</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="btn-ghost text-xs py-2"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Modifier</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Pseudo public
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={32}
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-night-950/70 px-3.5 py-2 text-sm text-white focus:border-neon-violet/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Courte bio (max 180 car.)
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Ex: Fan de seinen & d'OST épiques…"
                    className="w-full rounded-xl border border-white/15 bg-night-950/70 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="btn-ghost text-xs"
                >
                  Annuler
                </button>
                <button type="submit" disabled={savingProfile} className="btn-primary text-xs">
                  {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Enregistrer</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Search & Add Friends */}
      <section className="glass-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-cyan-300" />
          <h2 className="font-display text-base font-bold text-white">Ajouter un ami</h2>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par pseudo ou code ami (ex: KURO-AB12CD)…"
            className="w-full rounded-xl border border-white/[0.1] bg-white/[0.04] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-neon-violet/60 focus:outline-none"
          />
          {searching && (
            <Loader2 className="absolute right-3.5 top-3 h-4 w-4 animate-spin text-neon-violet" />
          )}
        </div>

        {searchQuery.trim().length >= 2 && (
          <div className="space-y-2">
            {!searching && searchResults.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">
                Aucun membre trouvé pour « {searchQuery} ».
              </p>
            ) : (
              searchResults.map((profile) => {
                const rel = relationByUserId.get(profile.id);
                const busy = actionBusyId === profile.id;

                return (
                  <div
                    key={profile.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={profile.avatarUrl}
                        alt={profile.username}
                        className="h-10 w-10 shrink-0 rounded-xl object-cover bg-night-800"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {profile.username}
                        </p>
                        <p className="font-mono text-[10px] text-cyan-300">{profile.friendCode}</p>
                      </div>
                    </div>

                    {!rel ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSendRequest(profile)}
                        className="btn-primary py-1.5 text-xs shrink-0"
                      >
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
                        <span>Ajouter</span>
                      </button>
                    ) : rel.status === 'accepted' ? (
                      <button
                        type="button"
                        onClick={() => openFriendProfile(rel)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Voir profil</span>
                      </button>
                    ) : rel.isRequester ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200">
                        <Clock className="h-3.5 w-3.5" />
                        <span>En attente</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAccept(rel)}
                        className="btn-primary py-1.5 text-xs shrink-0"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Accepter</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-white">Demandes reçues</h2>
            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-300">
              {incomingRequests.length}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {incomingRequests.map((item) => (
              <div
                key={item.friendshipId}
                className="glass-card flex items-center justify-between gap-3 border-purple-400/30 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.profile.avatarUrl}
                    alt={item.profile.username}
                    className="h-11 w-11 shrink-0 rounded-xl object-cover bg-night-800"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-white">
                      {item.profile.username}
                    </p>
                    <p className="font-mono text-[10px] text-cyan-300">{item.profile.friendCode}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={actionBusyId === item.profile.id}
                    onClick={() => handleAccept(item)}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Accepter</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusyId === item.profile.id}
                    onClick={() => handleRemove(item, 'Demande refusée.')}
                    aria-label="Refuser"
                    className="btn-ghost p-2 text-rose-300 hover:bg-rose-500/15"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Friends List */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-purple-300" />
          <h2 className="font-display text-lg font-bold text-white">
            Mes amis ({friends.length})
          </h2>
        </div>

        {loading && friends.length === 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="glass-card h-24 skeleton-shimmer" />
            ))}
          </div>
        ) : friends.length === 0 ? (
          <div className="glass-card p-10 text-center space-y-2">
            <Users className="mx-auto h-8 w-8 text-slate-500" />
            <p className="font-display text-base font-bold text-white">
              Aucun ami pour le moment
            </p>
            <p className="text-xs text-slate-400">
              Partage ton code ami{' '}
              <strong className="font-mono text-cyan-200">{myProfile?.friendCode || 'KURO-…'}</strong>{' '}
              ou recherche un membre ci-dessus pour l’ajouter !
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {friends.map((item) => (
              <motion.div
                key={item.friendshipId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card-hover flex flex-col justify-between gap-3 p-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={item.profile.avatarUrl}
                    alt={item.profile.username}
                    className="h-12 w-12 shrink-0 rounded-2xl border border-white/15 object-cover bg-night-800"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-sm font-bold text-white">
                      {item.profile.username}
                    </h3>
                    <p className="font-mono text-[10px] text-cyan-300">{item.profile.friendCode}</p>
                    {item.profile.bio && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                        {item.profile.bio}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                  <button
                    type="button"
                    onClick={() => openFriendProfile(item)}
                    className="btn-primary flex-1 py-2 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Voir profil & animés</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFriendToRemove(item)}
                    aria-label="Retirer cet ami"
                    className="btn-ghost p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <UserMinus className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Outgoing Requests */}
      {outgoingRequests.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Demandes envoyées ({outgoingRequests.length})
          </h3>
          <div className="space-y-2">
            {outgoingRequests.map((item) => (
              <div
                key={item.friendshipId}
                className="glass-card flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.profile.avatarUrl}
                    alt={item.profile.username}
                    className="h-8 w-8 rounded-lg object-cover bg-night-800"
                  />
                  <span className="truncate text-xs font-semibold text-slate-200">
                    {item.profile.username}
                  </span>
                  <span className="hidden font-mono text-[10px] text-slate-500 sm:inline">
                    {item.profile.friendCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(item, 'Demande annulée.')}
                  className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 transition"
                >
                  Annuler
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmModal
        open={Boolean(friendToRemove)}
        danger
        title="Retirer cet ami ?"
        description={`Es-tu sûr de vouloir retirer ${friendToRemove?.profile.username || ''} de ta liste d’amis ?`}
        confirmLabel="Oui, retirer"
        cancelLabel="Annuler"
        onConfirm={() => {
          if (friendToRemove) handleRemove(friendToRemove, 'Ami retiré.');
        }}
        onCancel={() => setFriendToRemove(null)}
      />
    </div>
  );
}
