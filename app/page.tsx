// app/page.tsx
'use client';
import { useState, useEffect } from 'react';
import GamesSection from './components/gameSelection';
import ScoresSection from './components/scoresSection';
import ProfileSection from './components/profileSection';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'games' | 'scores' | 'profile'>('games');
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Inicializar o recuperar el usuario invitado al cargar la página
  useEffect(() => {
    async function initGuest() {
      try {
        const res = await fetch('/api/guest');
        const data = await res.json();
        if (data.success) {
          setCurrentUser(data.user);
          console.log('Usuario activo:', data.user);
        }
      } catch (error) {
        console.error('Error al inicializar el usuario invitado:', error);
      }
    }
    initGuest();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header / Barra de Navegación con pestañas restaurada */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur px-6 py-4 flex justify-between items-center sticky top-0 z-50">
        <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
          🎮 MiniArcade Next <span className="text-xs text-slate-400 font-normal">{currentUser ? `(${currentUser.username})` : ''}</span>
        </h1>
        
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
            Mis Puntos 🪙
          </button>
        </nav>
      </header>

      {/* Contenido Dinámico según la Pestaña Activa */}
      <div className="flex-1 p-6 max-w-6xl mx-auto w-full">
        {activeTab === 'games' && <GamesSection />}
        {activeTab === 'scores' && <ScoresSection />}
        {activeTab === 'profile' && <ProfileSection />}
      </div>
    </main>
  );
}