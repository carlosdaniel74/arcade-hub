// components/MainGame.tsx
'use client';
import { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import type { GuestUser } from '../page';

interface Player {
  id: string;
  name: string;
  avatar: string;
  lives: number;
  maxLives: number;
  isReady: boolean;
}

interface QuestionData {
  type: 'text';
  content: string;
}

interface MainGameProps {
  currentUser?: GuestUser | null;
  isLoadingUser?: boolean;
  onPointsUpdated?: () => void;
}

export default function MainGame({
  currentUser,
  isLoadingUser = false,
  onPointsUpdated,
}: MainGameProps) {
  const [fetchedUser, setFetchedUser] = useState<GuestUser | null>(null);
  const user = currentUser ?? fetchedUser;
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);

  const [gameState, setGameState] = useState<'waiting' | 'countdown' | 'playing' | 'finished'>('waiting');
  const [countdown, setCountdown] = useState<number>(10);
  const [isReady, setIsReady] = useState<boolean>(false);
  const [winner, setWinner] = useState<Player | null>(null);
  const [pointsAwarded, setPointsAwarded] = useState<number>(0);

  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);
  const [questionData, setQuestionData] = useState<QuestionData>({ type: 'text', content: '' });
  const [usedWords, setUsedWords] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(20);

  const socketRef = useRef<Socket | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onPointsUpdatedRef = useRef(onPointsUpdated);

  useEffect(() => {
    onPointsUpdatedRef.current = onPointsUpdated;
  }, [onPointsUpdated]);

  useEffect(() => {
    if (currentUser || isLoadingUser) return;

    let cancelled = false;
    async function fetchUser() {
      try {
        const res = await fetch('/api/guest');
        const data = await res.json();
        if (!cancelled && data.success && data.user) {
          setFetchedUser(data.user);
        }
      } catch (error) {
        console.error('Error al obtener usuario:', error);
      }
    }
    fetchUser();

    return () => {
      cancelled = true;
    };
  }, [currentUser, isLoadingUser]);

  const userId = user?.id;
  const username = user?.username;

  useEffect(() => {
    if (!userId || !username) return;

    const socket = io({
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      setRoomError(null);
      socket.emit('join_main_event', {
        id: String(userId),
        username,
        avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(username)}`,
      });
    });

    socket.on('disconnect', () => setIsConnected(false));

    socket.on('room_error', (msg: string) => {
      setRoomError(msg);
    });

    socket.on('update_players', (serverPlayers: Player[]) => {
      setPlayers(serverPlayers);
      const me = serverPlayers.find((p) => p.id === String(userId));
      if (me) setIsReady(me.isReady);
    });

    socket.on('game_state_update', ({ gameState: nextState, countdown: nextCountdown, winner: nextWinner, pointsAwarded: nextPts }) => {
      setGameState(nextState);
      if (nextCountdown !== undefined) setCountdown(nextCountdown);
      if (nextWinner !== undefined) setWinner(nextWinner);
      if (nextPts !== undefined) setPointsAwarded(nextPts);
      if (nextState === 'finished') {
        onPointsUpdatedRef.current?.();
      }
    });

    socket.on('countdown_tick', (time: number) => {
      setCountdown(time);
    });

    socket.on('next_question', (data: QuestionData) => {
      setQuestionData(data);
      setInputValue('');
    });

    socket.on('update_used_words', (words: string[]) => {
      setUsedWords(words);
    });

    socket.on('set_active_turn', ({ playerId, duration }: { playerId: string; duration: number }) => {
      setActivePlayerId(playerId);
      setTimeLeft(duration);
      setInputValue('');
      if (playerId === String(userId)) {
        if (focusTimeoutRef.current) clearTimeout(focusTimeoutRef.current);
        focusTimeoutRef.current = setTimeout(() => inputRef.current?.focus(), 100);
      }
    });

    socket.on('update_timer', (time: number) => setTimeLeft(time));

    socket.on('answer_feedback', ({ message }: { success: boolean; message: string }) => {
      setFeedbackMsg(message);
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = setTimeout(() => setFeedbackMsg(null), 2800);
    });

    return () => {
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
      if (focusTimeoutRef.current) clearTimeout(focusTimeoutRef.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [userId, username]);

  const handleToggleReady = () => {
    if (!user || !socketRef.current) return;
    const newReadyState = !isReady;
    setIsReady(newReadyState);
    socketRef.current.emit('toggle_ready', { isReady: newReadyState });
  };

  const handleReturnToLobby = () => {
    socketRef.current?.emit('return_to_lobby');
  };

  const handleSubmitAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !socketRef.current || activePlayerId !== String(user.id) || !inputValue.trim()) return;
    socketRef.current.emit('submit_answer', { typedText: inputValue });
    setInputValue('');
  };

  const renderLives = (lives: number, maxLives: number) => {
    const total = maxLives || 3;
    return (
      <div className="flex items-center justify-center gap-0.5 mt-1" title={`${lives} de ${total} vidas`}>
        {Array.from({ length: total }).map((_, i) => (
          <span
            key={i}
            className={`text-xs transition-all duration-300 ${
              i < lives ? 'scale-100 opacity-100' : 'grayscale opacity-30 scale-90'
            }`}
          >
            {i < lives ? '❤️' : '🖤'}
          </span>
        ))}
      </div>
    );
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-slate-400 animate-pulse">
        Cargando perfil de jugador...
      </div>
    );
  }

  const me = players.find((p) => p.id === String(user.id));
  const amIAlive = me ? me.lives > 0 : false;
  const isMyTurn = activePlayerId === String(user.id) && amIAlive;
  const activePlayerIndex = players.findIndex((p) => p.id === activePlayerId);
  const minPlayersMet = players.length >= 2;

  return (
    <div className="flex flex-col items-center justify-between min-h-[85vh] w-full max-w-4xl mx-auto p-4 gap-6 relative">
      {roomError && (
        <div className="w-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-sm font-semibold px-4 py-3 rounded-2xl text-center">
          ⚠️ {roomError}
        </div>
      )}

      {/* 🏆 VISTA 3: PANTALLA DE GANADOR (FIN DE LA PARTIDA) */}
      {gameState === 'finished' ? (
        <div className="w-full flex flex-col items-center justify-center bg-slate-900 border border-purple-500/40 rounded-3xl p-10 my-auto text-center shadow-2xl gap-6">
          <div className="text-6xl animate-bounce">🏆</div>
          <div>
            <span className="text-xs uppercase tracking-widest text-purple-400 font-bold block mb-1">
              ¡Partida Finalizada!
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white">
              {winner ? `¡${winner.name} es el ganador!` : '¡Empate / Sin sobrevivientes!'}
            </h2>
          </div>

          {winner && (
            <div className="flex flex-col items-center bg-slate-950/70 border border-amber-500/40 px-8 py-6 rounded-3xl shadow-lg shadow-amber-500/10">
              <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-amber-400 shadow-md mb-3">
                <img src={winner.avatar} alt={winner.name} className="w-full h-full object-cover" />
              </div>
              <span className="text-lg font-bold text-amber-300">{winner.name}</span>
              {renderLives(winner.lives, winner.maxLives)}
              {pointsAwarded > 0 && (
                <span className="mt-3 text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-1 rounded-full">
                  +{pointsAwarded} 🪙 puntos acreditados
                </span>
              )}
            </div>
          )}

          {me && (
            <button
              onClick={handleReturnToLobby}
              className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-8 py-4 rounded-2xl transition-all shadow-lg shadow-purple-600/30 cursor-pointer text-lg mt-2"
            >
              🔄 Volver a la Sala y Jugar de Nuevo
            </button>
          )}
        </div>
      ) : gameState !== 'playing' ? (
        /* 💣 VISTA 1: SALA DE ESPERA (LOBBY) */
        <div className="w-full flex flex-col items-center justify-center bg-slate-900 border border-slate-800 rounded-3xl p-8 my-auto text-center shadow-2xl gap-6">
          <span className="text-4xl">💣</span>
          <div>
            <h2 className="text-3xl font-extrabold text-white mb-2">Sala de Espera - Main Event</h2>
            <p className="text-slate-400 text-sm">
              {minPlayersMet
                ? 'Esperando a que todos los jugadores estén listos...'
                : 'Se necesitan al menos 2 jugadores para comenzar la partida.'}
            </p>
          </div>

          {gameState === 'countdown' && (
            <div className="bg-purple-600/20 border border-purple-500/40 px-6 py-3 rounded-2xl animate-pulse">
              <p className="text-purple-300 text-sm font-semibold">¡Todos listos! El juego empieza en:</p>
              <span className="text-4xl font-black text-purple-400">{countdown}s</span>
            </div>
          )}

          {me && (
            <button
              onClick={handleToggleReady}
              disabled={!minPlayersMet}
              className={`font-bold px-8 py-4 rounded-2xl transition-all shadow-lg cursor-pointer text-lg ${
                isReady
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30 disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              {isReady ? '❌ Cancelar (No estoy listo)' : '✅ ¡Estoy Listo!'}
            </button>
          )}

          <div className="w-full mt-4 border-t border-slate-800 pt-6">
            <h3 className="text-xs uppercase tracking-widest text-slate-400 mb-4 font-semibold">
              Jugadores en la Sala ({players.length}/8)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="bg-slate-950/60 border border-slate-800/80 p-3 rounded-2xl flex flex-col items-center gap-2"
                >
                  <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-700">
                    <img src={p.avatar} alt={p.name} className="w-full h-full object-cover" />
                  </div>
                  <span className="text-xs font-medium text-slate-300 truncate max-w-[100px]">{p.name}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      p.isReady ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}
                  >
                    {p.isReady ? 'Listo 👍' : 'Esperando...'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* 🎮 VISTA 2: PARTIDA EN CURSO */
        <>
          <div className="absolute top-2 left-4 bg-slate-900 border border-slate-800 px-4 py-2 rounded-2xl flex items-center gap-3 shadow-lg">
            <span className="text-xl">⏳</span>
            <div>
              <span className="text-[10px] uppercase tracking-widest text-slate-400 block">Tiempo</span>
              <span className={`text-lg font-black ${timeLeft <= 5 ? 'text-rose-500 animate-pulse' : 'text-purple-400'}`}>
                {timeLeft}s
              </span>
            </div>
          </div>

          <div className="absolute top-2 right-4">
            <span
              className={`text-xs px-3 py-1.5 rounded-full font-medium ${
                isConnected
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
              }`}
            >
              {isConnected ? '🟢 En Línea' : '🔴 Reconectando...'}
            </span>
          </div>

          {/* Sección Superior: Sílaba / Fragmento */}
          <div className="w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 mt-12 text-center shadow-2xl relative overflow-hidden">
            <span className="text-xs uppercase tracking-widest text-purple-400 font-bold mb-2 block">
              Main Event ⚡ Turno de:{' '}
              <span className="text-white underline">
                {players.find((p) => p.id === activePlayerId)?.name || 'Esperando...'}
              </span>
            </span>
            <p className="text-xs text-slate-400 uppercase tracking-wider mt-2">Escribe una palabra que contenga:</p>
            <div className="inline-block my-4 bg-slate-950/80 py-4 px-10 rounded-2xl border-2 border-purple-500/40 shadow-inner">
              <h2 className="text-4xl md:text-6xl font-black text-purple-400 tracking-widest uppercase select-none">
                {questionData.content}
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              {!amIAlive
                ? '💀 Estás en modo espectador. Observa la partida hasta que termine.'
                : isMyTurn
                  ? '¡Es tu turno! Si fallas, repites palabra o se acaba el tiempo pierdes 1 vida ❤️.'
                  : 'Espera tu turno mientras el jugador activo escribe...'}
            </p>
          </div>

          {/* Notificación de error/repetición */}
          {feedbackMsg && (
            <div className="bg-rose-500/20 border border-rose-500/50 text-rose-300 text-xs font-bold px-4 py-2 rounded-xl animate-bounce">
              {feedbackMsg}
            </div>
          )}

          {/* Sección Central: Textbox */}
          <form onSubmit={handleSubmitAnswer} className="w-full max-w-xl flex flex-col gap-3">
            <input
              ref={inputRef}
              type="text"
              disabled={!isMyTurn}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={
                !amIAlive
                  ? 'Modo espectador...'
                  : isMyTurn
                    ? `Palabra con "${questionData.content.toUpperCase()}"...`
                    : 'Esperando tu turno...'
              }
              autoComplete="off"
              className={`w-full bg-slate-900 border text-slate-100 text-lg rounded-2xl px-6 py-4 focus:outline-none transition-all shadow-inner ${
                isMyTurn
                  ? 'border-purple-500 focus:ring-2 focus:ring-purple-500/50'
                  : 'border-slate-800 opacity-50 cursor-not-allowed'
              }`}
            />
            <button
              type="submit"
              disabled={!isMyTurn || !inputValue.trim()}
              className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3.5 rounded-2xl transition-all shadow-lg shadow-purple-600/30 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Enviar Palabra 🚀
            </button>
          </form>

          {/* Historial de Palabras Ya Usadas en esta Partida */}
          {usedWords.length > 0 && (
            <div className="w-full max-w-2xl bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4">
              <span className="text-[11px] uppercase tracking-widest text-slate-400 font-semibold block mb-2 text-center">
                Palabras ya utilizadas ({usedWords.length})
              </span>
              <div className="flex flex-wrap justify-center gap-2 max-h-24 overflow-y-auto px-1">
                {usedWords
                  .slice()
                  .reverse()
                  .map((word, idx) => (
                    <span
                      key={`${word}-${idx}`}
                      className="text-xs bg-slate-900 border border-slate-700/70 text-slate-300 px-2.5 py-1 rounded-lg font-mono"
                    >
                      {word}
                    </span>
                  ))}
              </div>
            </div>
          )}

          {/* Sección Inferior: Jugadores con flecha y vidas */}
          <div className="w-full bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6 backdrop-blur-md">
            <h3 className="text-xs uppercase tracking-widest font-semibold text-slate-400 mb-4 text-center">
              Jugadores en Partida
            </h3>
            <div className="flex justify-center items-center gap-6 overflow-x-auto py-2">
              {players.map((player, index) => {
                const isActive = activePlayerIndex === index && player.lives > 0;
                const isEliminated = player.lives <= 0;

                return (
                  <div
                    key={player.id}
                    className={`flex flex-col items-center relative transition-all duration-300 ${
                      isEliminated ? 'opacity-40' : ''
                    }`}
                  >
                    {isActive && (
                      <div className="absolute -top-7 animate-bounce flex flex-col items-center z-10">
                        <span className="text-purple-400 text-xl font-bold drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]">
                          ▼
                        </span>
                      </div>
                    )}
                    <div
                      className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl overflow-hidden border-2 transition-all duration-300 relative ${
                        isEliminated
                          ? 'border-rose-900 grayscale'
                          : isActive
                            ? 'border-purple-500 shadow-lg shadow-purple-500/50 scale-105'
                            : 'border-slate-800 opacity-75'
                      }`}
                    >
                      <img src={player.avatar} alt={player.name} className="w-full h-full object-cover bg-slate-800" />
                      {isEliminated && (
                        <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center">
                          <span className="text-2xl">💀</span>
                        </div>
                      )}
                    </div>
                    <span className="text-xs font-medium text-slate-300 mt-2 max-w-[80px] truncate">{player.name}</span>
                    {renderLives(player.lives, player.maxLives)}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
