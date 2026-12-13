// components/games/SnakeGame.tsx
'use client';
import { useState, useEffect, useRef, useCallback } from 'react';

const GRID_SIZE = 20;
const CANVAS_SIZE = 400;
const CELLS = CANVAS_SIZE / GRID_SIZE;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];
const INITIAL_DIRECTION = { x: 1, y: 0 };
const GAME_SPEED = 100;

interface Point {
  x: number;
  y: number;
}

const saveSnakeScore = async (finalScore: number) => {
  try {
    const response = await fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId: 'snake',
        score: finalScore,
      }),
    });

    const data = await response.json();
    if (data.success) {
      console.log('¡Score de Snake guardado con éxito!');
    }
  } catch (error) {
    console.error('Error al enviar el score:', error);
  }
};

export default function SnakeGame({ onFinish }: { onFinish: (score: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [isGameOver, setIsGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Referencias mutables para evitar efectos secundarios dentro de setState updaters y giros dobles en un mismo tick
  const snakeRef = useRef<Point[]>(INITIAL_SNAKE);
  const lastMovedDirRef = useRef<Point>(INITIAL_DIRECTION);
  const dirQueueRef = useRef<Point[]>([]);
  const foodRef = useRef<Point>({ x: 5, y: 5 });
  const scoreRef = useRef<number>(0);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const spawnFood = useCallback((currentSnake: Point[]): Point => {
    while (true) {
      const candidate = {
        x: Math.floor(Math.random() * CELLS),
        y: Math.floor(Math.random() * CELLS),
      };
      const isOnSnake = currentSnake.some((part) => part.x === candidate.x && part.y === candidate.y);
      if (!isOnSnake) return candidate;
    }
  }, []);

  const startGame = () => {
    const initialSnake = INITIAL_SNAKE.map((p) => ({ ...p }));
    const initialFood = spawnFood(initialSnake);

    snakeRef.current = initialSnake;
    lastMovedDirRef.current = { ...INITIAL_DIRECTION };
    dirQueueRef.current = [];
    foodRef.current = initialFood;
    scoreRef.current = 0;

    setSnake(initialSnake);
    setFood(initialFood);
    setScore(0);
    setIsGameOver(false);
    setIsPlaying(true);
  };

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (!isPlaying) return;

      const arrowKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
      if (!arrowKeys.includes(e.key)) return;

      // Evitar que la página haga scroll mientras se juega con las flechas
      e.preventDefault();

      const referenceDir =
        dirQueueRef.current.length > 0
          ? dirQueueRef.current[dirQueueRef.current.length - 1]
          : lastMovedDirRef.current;

      let nextDir: Point | null = null;
      if (e.key === 'ArrowUp' && referenceDir.y === 0) nextDir = { x: 0, y: -1 };
      else if (e.key === 'ArrowDown' && referenceDir.y === 0) nextDir = { x: 0, y: 1 };
      else if (e.key === 'ArrowLeft' && referenceDir.x === 0) nextDir = { x: -1, y: 0 };
      else if (e.key === 'ArrowRight' && referenceDir.x === 0) nextDir = { x: 1, y: 0 };

      if (nextDir && dirQueueRef.current.length < 2) {
        dirQueueRef.current.push(nextDir);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying || isGameOver) return;

    const interval = setInterval(() => {
      const currentSnake = snakeRef.current;
      const moveDir = dirQueueRef.current.shift() ?? lastMovedDirRef.current;
      lastMovedDirRef.current = moveDir;

      const head = {
        x: currentSnake[0].x + moveDir.x,
        y: currentSnake[0].y + moveDir.y,
      };

      const hitWall = head.x < 0 || head.x >= CELLS || head.y < 0 || head.y >= CELLS;
      const hitSelf = currentSnake.some((part) => part.x === head.x && part.y === head.y);

      if (hitWall || hitSelf) {
        setIsGameOver(true);
        setIsPlaying(false);
        const finalScore = scoreRef.current;
        saveSnakeScore(finalScore);
        onFinishRef.current(finalScore);
        return;
      }

      const nextSnake = [head, ...currentSnake];
      if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
        const nextScore = scoreRef.current + 100;
        scoreRef.current = nextScore;
        setScore(nextScore);

        const nextFood = spawnFood(nextSnake);
        foodRef.current = nextFood;
        setFood(nextFood);
      } else {
        nextSnake.pop();
      }

      snakeRef.current = nextSnake;
      setSnake(nextSnake);
    }, GAME_SPEED);

    return () => clearInterval(interval);
  }, [isPlaying, isGameOver, spawnFood]);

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
        <span>
          Score: <strong className="text-purple-400">{score}</strong>
        </span>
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
                <p className="text-slate-400 mb-4">
                  Puntuación final: <strong className="text-purple-400">{score}</strong>
                </p>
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
