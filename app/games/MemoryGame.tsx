// components/games/MemoryGame.tsx
'use client';
import { useState, useEffect, useRef } from 'react';

const CARD_ICONS = ['🐶', '🐱', '🦊', '🐼', '🐨', '🦁'];

interface Card {
  id: number;
  icon: string;
  isFlipped: boolean;
  isMatched: boolean;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createShuffledDeck(): Card[] {
  const duplicatedIcons = [...CARD_ICONS, ...CARD_ICONS];
  return shuffleArray(duplicatedIcons).map((icon, index) => ({
    id: index,
    icon,
    isFlipped: false,
    isMatched: false,
  }));
}

export default function MemoryGame({ onFinish }: { onFinish: (score: number) => void }) {
  const [cards, setCards] = useState<Card[]>(() => createShuffledDeck());
  const [firstSelection, setFirstSelection] = useState<Card | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [moves, setMoves] = useState<number>(0);
  const [matches, setMatches] = useState<number>(0);
  const [isWon, setIsWon] = useState<boolean>(false);
  const flipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const initializeGame = () => {
    if (flipTimeoutRef.current) {
      clearTimeout(flipTimeoutRef.current);
      flipTimeoutRef.current = null;
    }

    setCards(createShuffledDeck());
    setFirstSelection(null);
    setIsChecking(false);
    setMoves(0);
    setMatches(0);
    setIsWon(false);
  };

  useEffect(() => {
    return () => {
      if (flipTimeoutRef.current) clearTimeout(flipTimeoutRef.current);
    };
  }, []);

  const handleGameOver = async (finalScore: number) => {
    try {
      const response = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: 'memory',
          score: finalScore,
        }),
      });

      const data = await response.json();
      if (data.success) {
        console.log('¡Score de Memorama guardado con éxito!');
      }
    } catch (error) {
      console.error('Error al enviar el score de memoria:', error);
    }
  };

  const handleCardClick = (clickedCard: Card) => {
    if (isChecking || clickedCard.isFlipped || clickedCard.isMatched) return;

    setCards((prev) =>
      prev.map((card) => (card.id === clickedCard.id ? { ...card, isFlipped: true } : card))
    );

    if (!firstSelection) {
      setFirstSelection(clickedCard);
    } else {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      setIsChecking(true);

      if (firstSelection.icon === clickedCard.icon) {
        const firstId = firstSelection.id;
        setCards((prev) =>
          prev.map((card) =>
            card.id === firstId || card.id === clickedCard.id
              ? { ...card, isMatched: true }
              : card
          )
        );
        setFirstSelection(null);
        setIsChecking(false);

        const newMatches = matches + 1;
        setMatches(newMatches);

        if (newMatches === CARD_ICONS.length) {
          setIsWon(true);
          const finalScore = Math.max(1000 - nextMoves * 20, 200);
          onFinish(finalScore);
          handleGameOver(finalScore);
        }
      } else {
        const firstId = firstSelection.id;
        flipTimeoutRef.current = setTimeout(() => {
          setCards((prev) =>
            prev.map((card) =>
              card.id === firstId || card.id === clickedCard.id
                ? { ...card, isFlipped: false }
                : card
            )
          );
          setFirstSelection(null);
          setIsChecking(false);
        }, 1000);
      }
    }
  };

  return (
    <div className="flex flex-col items-center w-full max-w-lg mx-auto py-4">
      <div className="flex justify-between w-full mb-6 text-slate-300 font-medium">
        <span>
          Movimientos: <strong className="text-purple-400">{moves}</strong>
        </span>
        <span>
          Parejas: <strong className="text-emerald-400">{matches} / {CARD_ICONS.length}</strong>
        </span>
      </div>

      {isWon ? (
        <div className="text-center py-12 animate-fadeIn">
          <span className="text-5xl mb-4 block">🎉</span>
          <h3 className="text-2xl font-bold text-white mb-2">¡Has ganado el Memorama!</h3>
          <p className="text-slate-400 mb-6">
            Completado en {moves} movimientos (Puntuación:{' '}
            <strong className="text-purple-400">{Math.max(1000 - moves * 20, 200)}</strong>).
          </p>
          <button
            onClick={initializeGame}
            className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-6 py-3 rounded-xl transition-all cursor-pointer"
          >
            Jugar de Nuevo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-4 w-full">
          {cards.map((card) => (
            <div
              key={card.id}
              onClick={() => handleCardClick(card)}
              className={`h-24 rounded-2xl flex items-center justify-center text-3xl cursor-pointer transition-all transform duration-300 shadow-md ${
                card.isFlipped || card.isMatched
                  ? 'bg-slate-900 border-2 border-purple-500 rotate-0'
                  : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:scale-105'
              }`}
            >
              {card.isFlipped || card.isMatched ? card.icon : '❓'}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
