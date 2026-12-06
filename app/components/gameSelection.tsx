// components/GamesSection.tsx
'use client';

import { useState } from 'react';
import MainEventCard from './mainEventCard';
import SnakeGame from '../games/snakeGame';
import MemoryGame from '../games/MemoryGame';
import MainGame from '../games/MainGame';

const MINI_GAMES = [
  { id: 'snake', name: 'Snake Retro', description: 'Come la manzana y crece sin chocar.', icon: '🐍' },
  { id: 'memory', name: 'Memorama', description: 'Encuentra las parejas de cartas.', icon: '🃏' },
  { id: 'clicker', name: 'Cookie Clicker', description: 'Haz clic tan rápido como puedas.', icon: '⚡' },
];

export default function GamesSection() {
  const [selectedGame, setSelectedGame] = useState<string | null>(null);

  if (selectedGame) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col items-center animate-fadeIn">
        <div className="w-full flex justify-between items-center mb-4">
          <button
            onClick={() => setSelectedGame(null)}
            className="text-sm text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            ← Volver a los juegos
          </button>
          <span className="text-sm font-semibold uppercase tracking-wider text-purple-400">
            Jugando: {selectedGame === 'main-event' ? '⭐ Main Event' : selectedGame}
          </span>
        </div>

        <div className="w-full min-h-[400px] bg-slate-950 rounded-xl border border-slate-800 flex flex-col items-center justify-center p-4">
          {selectedGame === 'snake' ? (
            <SnakeGame onFinish={(score) => console.log('Score Snake:', score)} />
          ) : selectedGame === 'memory' ? (
            <MemoryGame onFinish={(score) => console.log('Score Memory:', score)} />
          ) : selectedGame === 'main-event' ? (
            <MainGame />
          ) : (
            <div className="text-slate-500 text-center">
              <p className="text-xl font-bold mb-2">Minijuego: {selectedGame}</p>
              <p className="text-sm">[Aquí va el canvas o lógica del minijuego en JS/React]</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <section>
      {/* Tarjeta del Main Event (Otorga puntos) */}
      <MainEventCard onPlay={(gameId) => setSelectedGame(gameId)} />

      <h2 className="text-2xl font-semibold mb-6 mt-10">Demás Minijuegos (Solo Score)</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {MINI_GAMES.map((game) => (
          <div
            key={game.id}
            onClick={() => setSelectedGame(game.id)}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-6 cursor-pointer hover:border-purple-500 transition-all hover:shadow-lg hover:shadow-purple-500/10 group flex flex-col justify-between"
          >
            <div>
              <span className="text-4xl mb-4 block">{game.icon}</span>
              <h3 className="text-xl font-bold group-hover:text-purple-400 transition-colors">{game.name}</h3>
              <p className="text-slate-400 text-sm mt-2">{game.description}</p>
            </div>
            <button className="mt-6 w-full bg-slate-800 group-hover:bg-purple-600 text-white py-2 rounded-xl font-medium transition-colors cursor-pointer">
              Jugar Ahora
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}