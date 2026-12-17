// app/page.tsx
'use client';
import { useState, useEffect, useCallback } from 'react';
import GamesSection from './components/gameSelection';
import ScoresSection from './components/scoresSection';
import ProfileSection from './components/profileSection';
import UsernameModal from './components/UsernameModal';

export interface GuestUser {
  id: number;
  username: string;
  pointsBalance: number;
  isGuest: boolean;
}

const AUTO_GUEST_PATTERN = /^Guest_[0-9a-f]{4}$/i;

export default function Home() {
  const [activeTab, setActiveTab] = useState<'games' | 'scores' | 'profile'>('games');
  const [currentUser, setCurrentUser] = useState<GuestUser | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState<boolean>(true);
  const [isEditingName, setIsEditingName] = useState<boolean>(false);

  const refreshGuest = useCallback(async () => {
    try {
      const res = await fetch('/api/guest');
      const data = await res.json();
      if (data.success) {
        setCurrentUser(data.user ?? null);
      }
    } catch (error) {
      console.error('Error al actualizar el usuario invitado:', error);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function initGuest() {
      try {
        const res = await fetch('/api/guest');
        const data = await res.json();
        if (!cancelled && data.success) {
          setCurrentUser(data.user ?? null);
        }
      } catch (error) {
        console.error('Error al inicializar el usuario:', error);
      } finally {
        if (!cancelled) setIsLoadingUser(false);
      }
    }
    initGuest();
    return () => {
      cancelled = true;
    };
  }, []);

  const needsInitialUsername =
    !isLoadingUser && (!currentUser || AUTO_GUEST_PATTERN.test(currentUser.username));

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Modal obligatorio al entrar si aún no tiene nombre, o editable bajo demanda */}
      {(needsInitialUsername || isEditingName) && (
        <UsernameModal
          initialUsername={
            currentUser && !AUTO_GUEST_PATTERN.test(currentUser.username)
              ? currentUser.username
              : ''
          }
          allowClose={!needsInitialUsername}
          onSuccess={(savedUser) => {
            setCurrentUser(savedUser);
            setIsEditingName(false);
          }}
          onClose={() => setIsEditingName(false)}
        />
      )}

      {/* Header / Barra de Navegación */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur px-6 py-4 flex flex-wrap gap-3 justify-between items-center sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
            🎮 MiniArcade Next
          </h1>
          {currentUser && !AUTO_GUEST_PATTERN.test(currentUser.username) && (
            <button
              type="button"
              onClick={() => setIsEditingName(true)}
              title="Cambiar nombre de usuario"
              className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 px-2.5 py-1 rounded-full transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <span>👤 {currentUser.username}</span>
              <span className="text-slate-400">✏️</span>
            </button>
          )}
        </div>

        <nav className="flex gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('games')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
              activeTab === 'games' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
            }`}
          >
            Juegos
          </button>
          <button
            onClick={() => setActiveTab('scores')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
              activeTab === 'scores' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
            }`}
          >
            Scores & Leaderboard
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
              activeTab === 'profile' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
            }`}
          >
            Mis Puntos {currentUser ? `(${currentUser.pointsBalance})` : ''} 🪙
          </button>
        </nav>
      </header>

      {/* Contenido Dinámico según la Pestaña Activa */}
      <div className="flex-1 p-6 max-w-6xl mx-auto w-full">
        {activeTab === 'games' && (
          <GamesSection
            currentUser={currentUser}
            isLoadingUser={isLoadingUser}
            onRefreshUser={refreshGuest}
          />
        )}
        {activeTab === 'scores' && <ScoresSection />}
        {activeTab === 'profile' && (
          <ProfileSection
            currentUser={currentUser}
            onEditName={() => setIsEditingName(true)}
          />
        )}
      </div>
    </main>
  );
}
