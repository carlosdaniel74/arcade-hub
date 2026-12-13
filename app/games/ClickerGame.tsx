// components/games/ClickerGame.tsx
'use client';
import { useState, useEffect, useRef } from 'react';

const ROUND_SECONDS = 10;
const POINTS_PER_CLICK = 25;

export default function ClickerGame({ onFinish }: { onFinish: (score: number) => void }) {
  const [clicks, setClicks] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(ROUND_SECONDS);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isFinished, setIsFinished] = useState<boolean>(false);

  const clicksRef = useRef<number>(0);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const saveClickerScore = async (finalScore: number) => {
    try {
      await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: 'clicker',
          score: finalScore,
        }),
      });
    } catch (error) {
      console.error('Error al enviar el score de Clicker:', error);
    }
  };

  const startGame = () => {
    clicksRef.current = 0;
    setClicks(0);
    setTimeLeft(ROUND_SECONDS);
    setIsFinished(false);
    setIsPlaying(true);
  };

  useEffect(() => {
    if (!isPlaying) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsPlaying(false);
          setIsFinished(true);
          const finalScore = clicksRef.current * POINTS_PER_CLICK;
          saveClickerScore(finalScore);
          onFinishRef.current(finalScore);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPlaying]);

  const handleClickCookie = () => {
    if (!isPlaying) return;
    clicksRef.current += 1;
    setClicks(clicksRef.current);
  };

  const currentScore = clicks * POINTS_PER_CLICK;

  return (
    <div className="flex flex-col items-center w-full max-w-md mx-auto py-6 text-center gap-6">
      <div className="flex justify-between w-full bg-slate-900 border border-slate-800 px-5 py-3 rounded-2xl text-sm">
        <span>
          Tiempo: <strong className={timeLeft <= 3 ? 'text-rose-400' : 'text-amber-400'}>{timeLeft}s</strong>
        </span>
        <span>
          Clics: <strong className="text-emerald-400">{clicks}</strong>
        </span>
        <span>
          Score: <strong className="text-purple-400">{currentScore}</strong>
        </span>
      </div>

      {!isPlaying ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 w-full flex flex-col items-center gap-4 shadow-xl">
          <span className="text-5xl">{isFinished ? '⚡' : '🍪'}</span>
          <h3 className="text-2xl font-bold text-white">
            {isFinished ? '¡Tiempo Terminado!' : 'Cookie Clicker Turbo'}
          </h3>
          <p className="text-slate-400 text-sm">
            {isFinished
              ? `Lograste ${clicks} clics (${(clicks / ROUND_SECONDS).toFixed(1)} clics/seg) para ${currentScore} puntos.`
              : `Haz tantos clics como puedas durante ${ROUND_SECONDS} segundos.`}
          </p>
          <button
            onClick={startGame}
            className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-8 py-3 rounded-xl transition-all cursor-pointer shadow-lg shadow-purple-500/25"
          >
            {isFinished ? 'Jugar de Nuevo' : 'Iniciar Reto ⚡'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClickCookie}
          className="w-48 h-48 rounded-full bg-gradient-to-br from-amber-500/30 to-purple-600/30 border-4 border-amber-400/60 hover:border-amber-300 active:scale-90 transition-transform flex flex-col items-center justify-center shadow-2xl shadow-amber-500/20 cursor-pointer select-none"
        >
          <span className="text-7xl">🍪</span>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300 mt-2">¡CLIC AQUÍ!</span>
        </button>
      )}
    </div>
  );
}
