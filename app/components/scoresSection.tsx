// components/ScoresSection.tsx
'use client';
import { useState, useEffect } from 'react';

const MINI_GAMES = [
  { id: 'main-event', name: 'Main Event', icon: '⭐' },
  { id: 'snake', name: 'Snake Retro', icon: '🐍' },
  { id: 'memory', name: 'Memorama', icon: '🃏' },
  { id: 'clicker', name: 'Cookie Clicker', icon: '⚡' },
];

interface ScoreItem {
  id: number;
  playerName: string;
  gameId: string;
  score: number;
  pointsEarned: number;
}

export default function ScoresSection() {
  const [selectedGameFilter, setSelectedGameFilter] = useState<string>('all');
  const [scoresData, setScoresData] = useState<ScoreItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Efecto para consultar la API cada vez que cambie el filtro del dropdown
  useEffect(() => {
    async function fetchScores() {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/scores?game=${selectedGameFilter}`);
        
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const data = await response.json();
          if (data.success) {
            setScoresData(data.scores);
          }
        } else {
          console.error('El servidor no devolvió JSON:', await response.text());
        }
      } catch (error) {
        console.error('Error al obtener los scores:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchScores();
  }, [selectedGameFilter]);

  return (
    <section>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <h2 className="text-2xl font-semibold">Tabla de Puntuaciones</h2>
        
        {/* Dropdown de Filtrado */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-400">Filtrar por:</span>
          <select
            value={selectedGameFilter}
            onChange={(e) => setSelectedGameFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 text-slate-200 text-sm rounded-xl px-4 py-2 focus:outline-none focus:border-purple-500 transition-colors cursor-pointer"
          >
            <option value="all">🌍 Global (Todos los juegos)</option>
            {MINI_GAMES.map((game) => (
              <option key={game.id} value={game.id}>
                {game.icon} {game.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabla de Resultados */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 text-sm bg-slate-950/40">
              <th className="p-4">Jugador</th>
              <th className="p-4">Juego</th>
              <th className="p-4">Puntuación</th>
              <th className="p-4">Puntos Generados 🪙</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {isLoading ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-500 animate-pulse">
                  Cargando puntuaciones...
                </td>
              </tr>
            ) : scoresData.length > 0 ? (
              scoresData.map((row) => {
                const gameInfo = MINI_GAMES.find((g) => g.id === row.gameId);
                return (
                  <tr key={row.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4 font-medium">{row.playerName}</td>
                    <td className="p-4 text-slate-400 flex items-center gap-2">
                      <span>{gameInfo?.icon || '🎮'}</span> {gameInfo?.name || row.gameId}
                    </td>
                    <td className="p-4 font-bold text-purple-400">{row.score.toLocaleString()}</td>
                    <td className="p-4 text-emerald-400">+{row.pointsEarned} pts</td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-500">
                  No hay puntuaciones registradas para este filtro todavía.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}