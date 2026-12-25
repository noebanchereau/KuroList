import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { AnimeProvider, useAnime } from './context/AnimeContext';
import { FriendsProvider } from './context/FriendsContext';
import Navbar from './components/Navbar';
import AnimeModal from './components/AnimeModal';
import AuthModal from './components/AuthModal';
import Toast from './components/Toast';
import HomePage from './pages/HomePage';
import MyListPage from './pages/MyListPage';
import RankingPage from './pages/RankingPage';
import FriendsPage from './pages/FriendsPage';
import WrappedPage from './pages/WrappedPage';
import SettingsPage from './pages/SettingsPage';

function AppShell() {
  const [activeTab, setActiveTab] = useState('home');
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const { toast } = useAnime();

  const handleChangeTab = (tab) => {
    if (tab === 'wrapped') {
      setWrappedOpen(true);
      return;
    }
    setWrappedOpen(false);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseWrapped = () => {
    setWrappedOpen(false);
  };

  const renderPage = () => {
    switch (activeTab) {
      case 'list':
        return <MyListPage onNavigate={handleChangeTab} />;
      case 'ranking':
        return <RankingPage />;
      case 'friends':
        return <FriendsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'home':
      default:
        return <HomePage onNavigate={handleChangeTab} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar activeTab={wrappedOpen ? 'wrapped' : activeTab} onChangeTab={handleChangeTab} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-10">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {renderPage()}
        </motion.div>
      </main>

      {/* Fullscreen Anime Wrapped Slideshow (independent overlay so active page never unmounts) */}
      <AnimatePresence>
        {wrappedOpen && <WrappedPage onClose={handleCloseWrapped} />}
      </AnimatePresence>

      {/* Global Quick Modals */}
      <AnimeModal />
      <AuthModal />
      <Toast toast={toast} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AnimeProvider>
        <FriendsProvider>
          <AppShell />
        </FriendsProvider>
      </AnimeProvider>
    </AuthProvider>
  );
}
