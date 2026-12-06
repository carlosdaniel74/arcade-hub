// components/games/SnakeGame.tsx
'use client';
import { useState, useEffect, useRef } from 'react';

const GRID_SIZE = 20;
const CANVAS_SIZE = 400;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];
const INITIAL_DIRECTION = { x: 1, y: 0 };
const GAME_SPEED = 100;

const handleGameOver = async (finalScore: number) => {
  try {
    const response = await fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId: 'snake', // o 'memory' según corresponda
        score: finalScore,
      }),
    });

    const data = await response.json();
    if (data.success) {
      console.log('¡Score guardado con éxito en la base de datos!');
    }
  } catch (error) {
    console.error('Error al enviar el score:', error);
  }
};

export default function SnakeGame({ onFinish }: { onFinish: (score: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [snake, setSnake] = useState(INITIAL_SNAKE);
  const [direction, setDirection] = useState(INITIAL_DIRECTION);
  const [food, setFood] = useState({ x: 5, y: 5 });
  const [isGameOver, setIsGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const spawnFood = (currentSnake: typeof INITIAL_SNAKE) => {
    let newFood: { x: number; y: number };
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * (CANVAS_SIZE / GRID_SIZE)),
        y: Math.floor(Math.random() * (CANVAS_SIZE / GRID_SIZE)),
      };
      const isOnSnake = currentSnake.some((part) => part.x === newFood.x && part.y === newFood.y);
      if (!isOnSnake) break;
    }
    return newFood;
  };

  const startGame = () => {
    const newSnake = INITIAL_SNAKE;
    setSnake(newSnake);
    setDirection(INITIAL_DIRECTION);
    setFood(spawnFood(newSnake));
    setScore(0);
    setIsGameOver(false);
    setIsPlaying(true);
  };

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (!isPlaying) return;
      switch (e.key) {
        case 'ArrowUp':
          if (direction.y === 0) setDirection({ x: 0, y: -1 });
          break;
        case 'ArrowDown':
          if (direction.y === 0) setDirection({ x: 0, y: 1 });
          break;
        case 'ArrowLeft':
          if (direction.x === 0) setDirection({ x: -1, y: 0 });
          break;
        case 'ArrowRight':
          if (direction.x === 0) setDirection({ x: 1, y: 0 });
          break;
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [direction, isPlaying]);

  useEffect(() => {
    if (!isPlaying || isGameOver) return;

    const interval = setInterval(() => {
      setSnake((prevSnake) => {
        const head = { x: prevSnake[0].x + direction.x, y: prevSnake[0].y + direction.y };

        if (
          head.x < 0 ||
          head.x >= CANVAS_SIZE / GRID_SIZE ||
          head.y < 0 ||
          head.y >= CANVAS_SIZE / GRID_SIZE ||
          prevSnake.some((part) => part.x === head.x && part.y === head.y)
        ) {
          setIsGameOver(true);
          setIsPlaying(false);
          handleGameOver(score);
          onFinish(score);
          return prevSnake;
        }

        const newSnake = [head, ...prevSnake];

        if (head.x === food.x && head.y === food.y) {
          setScore((s) => s + 100);
          setFood(spawnFood(newSnake));
        } else {
          newSnake.pop();
        }

        return newSnake;
      });
    }, GAME_SPEED);

    return () => clearInterval(interval);
  }, [isPlaying, isGameOver, direction, food, score, onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(
      food.x * GRID_SIZE + GRID_SIZE / 2,
      food.y * GRID_SIZE + GRID_SIZE / 2,
      GRID_SIZE / 2 - 2,
      0,
      Math.PI * 2
    );
    ctx.fill();

    snake.forEach((part, index) => {
      ctx.fillStyle = index === 0 ? '#a855f7' : '#c084fc';
      ctx.fillRect(part.x * GRID_SIZE + 1, part.y * GRID_SIZE + 1, GRID_SIZE - 2, GRID_SIZE - 2);
    });
  }, [snake, food]);

  return (
    <div className="flex flex-col items-center w-full max-w-lg mx-auto py-2">
      <div className="flex justify-between w-full mb-4 text-slate-300 font-medium">
        <span>Score: <strong className="text-purple-400">{score}</strong></span>
        <span className="text-xs text-slate-400">Usa las flechas del teclado ⬆️⬇️⬅️➡️</span>
      </div>

      <div className="relative border-2 border-slate-800 rounded-xl overflow-hidden shadow-2xl bg-slate-950">
        <canvas ref={canvasRef} width={CANVAS_SIZE} height={CANVAS_SIZE} className="block" />

        {!isPlaying && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            {isGameOver ? (
              <>
                <span className="text-4xl mb-2">💀</span>
                <h3 className="text-2xl font-bold text-white mb-1">¡Game Over!</h3>
                <p className="text-slate-400 mb-4">Puntuación final: <strong className="text-purple-400">{score}</strong></p>
              </>
            ) : (
              <>
                <span className="text-4xl mb-2">🐍</span>
                <h3 className="text-2xl font-bold text-white mb-1">Snake Retro</h3>
                <p className="text-slate-400 mb-4">Come manzanas y evita chocar.</p>
              </>
            )}
            <button
              onClick={startGame}
              className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-6 py-3 rounded-xl transition-all cursor-pointer shadow-lg shadow-purple-500/25"
            >
              {isGameOver ? 'Jugar de Nuevo' : 'Iniciar Partida'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}