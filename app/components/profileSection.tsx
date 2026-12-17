// components/ProfileSection.tsx
'use client';
import { useState, useEffect } from 'react';
import type { GuestUser } from '../page';

interface UserScoreRecord {
  id: number;
  gameId: string;
  score: number;
  pointsEarned: number;
}

interface ProfileData {
  username: string;
  pointsBalance: number;
  gamesPlayed: number;
  bestScore: number;
  recentScores: UserScoreRecord[];
}

const GAME_LABELS: Record<string, string> = {
  'main-event': '⭐ Main Event',
  snake: '🐍 Snake Retro',
  memory: '🃏 Memorama',
  clicker: '⚡ Cookie Clicker',
};

export default function ProfileSection({
  currentUser,
  onEditName,
}: {
  currentUser?: GuestUser | null;
  onEditName?: () => void;
}) {
  const [profile, setProfile] = useState<ProfileData>({
    username: currentUser?.username ?? 'Invitado',
    pointsBalance: currentUser?.pointsBalance ?? 0,
    gamesPlayed: 0,
    bestScore: 0,
    recentScores: [],
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      setIsLoading(true);
      try {
        const res = await fetch('/api/profile');
        const data = await res.json();
        if (!cancelled && data.success && data.profile) {
          setProfile(data.profile);
        }
      } catch (error) {
        console.error('Error al cargar estadísticas del perfil:', error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl font-semibold">
          Tus Puntos Generados y Perfil{' '}
          <span className="text-sm font-normal text-slate-400">({profile.username})</span>
        </h2>
        {onEditName && (
          <button
            type="button"
            onClick={onEditName}
            className="text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
          >
            ✏️ Cambiar nombre
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gradient-to-br from-purple-900/30 to-slate-900 border border-purple-500/30 rounded-2xl p-6 shadow-lg">
          <span className="text-slate-400 text-sm">Balance Total</span>
          <p className="text-4xl font-extrabold text-purple-300 mt-2">
            {profile.pointsBalance.toLocaleString()} 🪙
          </p>
          <p className="text-xs text-slate-400 mt-1">Acumulados jugando en el Main Event</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <h3 className="font-semibold mb-2 text-slate-200">Estadísticas Rápidas</h3>
          {isLoading ? (
            <p className="text-sm text-slate-500 animate-pulse py-3">Cargando estadísticas...</p>
          ) : (
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex justify-between border-b border-slate-800/60 pb-2">
                <span>Juegos con récord registrado:</span>
                <span className="text-slate-200 font-medium">{profile.gamesPlayed}</span>
              </li>
              <li className="flex justify-between">
                <span>Mejor puntuación personal:</span>
                <span className="text-purple-400 font-bold">{profile.bestScore.toLocaleString()}</span>
              </li>
            </ul>
          )}
        </div>
      </div>

      {!isLoading && profile.recentScores.length > 0 && (
        <div className="mt-8 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <h3 className="font-semibold mb-4 text-slate-200">Mis Récords por Juego</h3>
          <div className="divide-y divide-slate-800/60 text-sm">
            {profile.recentScores.map((item) => (
              <div key={item.id} className="py-3 flex justify-between items-center">
                <span className="text-slate-300 font-medium">
                  {GAME_LABELS[item.gameId] || item.gameId}
                </span>
                <div className="flex items-center gap-4">
                  <span className="text-purple-400 font-bold">{item.score.toLocaleString()} pts</span>
                  {item.pointsEarned > 0 && (
                    <span className="text-emerald-400 text-xs font-semibold">
                      +{item.pointsEarned} 🪙
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
