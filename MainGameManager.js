// MainGameManager.js
const Database = require('better-sqlite3');
const path = require('path');

class MainGameManager {
  constructor(io) {
    this.io = io;
    this.players = [];
    this.gameState = 'waiting'; // 'waiting' | 'countdown' | 'playing' | 'finished'
    this.countdownTimer = 10;
    this.countdownInterval = null;
    this.finishTimeout = null;
    this.currentTurnIndex = 0;

    // Configuración de reglas
    this.MAX_PLAYERS = 8;
    this.INITIAL_LIVES = 3;
    this.TURN_DURATION = 20;
    this.WINNER_POINTS = 100;

    this.timer = this.TURN_DURATION;
    this.timerInterval = null;
    this.winner = null;
    this.lastPointsAwarded = 0;

    // 1. Conectar a SQLite (diccionario.db) en modo solo lectura
    const dictPath = path.join(__dirname, 'diccionario.db');
    this.dictDb = new Database(dictPath, { readonly: true });

    // 2. Conectar a SQLite (dev.db) para acreditar puntos y guardar scores del Main Event
    const appDbPath = path.join(__dirname, 'dev.db');
    this.appDb = new Database(appDbPath);
    this.appDb.pragma('journal_mode = WAL');

    // Cargar catálogo de sílabas y calcular la frecuencia total para el sorteo ponderado
    this.silabasCatalog = this.dictDb.prepare('SELECT id, silaba, frecuencia FROM silabas').all();
    this.totalFrecuencia = this.silabasCatalog.reduce((acc, item) => acc + item.frecuencia, 0);

    // Sentencia preparada para validar si la palabra existe y pertenece a la sílaba actual
    this.stmtValidarPalabra = this.dictDb.prepare(`
      SELECT p.id 
      FROM palabras p
      INNER JOIN silaba_palabra sp ON p.id = sp.palabra_id
      WHERE p.palabra = ? AND sp.silaba_id = ?
      LIMIT 1
    `);

    // Sentencias preparadas para otorgar puntos al ganador en dev.db
    this.stmtGetUser = this.appDb.prepare('SELECT id, username FROM users WHERE id = ?');
    this.stmtAddPoints = this.appDb.prepare('UPDATE users SET points_balance = points_balance + ? WHERE id = ?');
    this.stmtGetMainScore = this.appDb.prepare('SELECT id, score, points_earned FROM scores WHERE user_id = ? AND game_id = ?');
    this.stmtInsertMainScore = this.appDb.prepare(`
      INSERT INTO scores (user_id, player_name, game_id, score, points_earned, created_at)
      VALUES (?, ?, 'main-event', ?, ?, ?)
    `);
    this.stmtUpdateMainScore = this.appDb.prepare(`
      UPDATE scores
      SET score = MAX(score, ?),
          points_earned = points_earned + ?,
          player_name = ?,
          created_at = ?
      WHERE id = ?
    `);

    this.currentSyllableObj = null;
    this.usedWords = new Set();
  }

  normalizeWord(rawText) {
    if (typeof rawText !== 'string') return '';
    return rawText
      .trim()
      .toLowerCase()
      .replace(/[áàäâ]/g, 'a')
      .replace(/[éèëê]/g, 'e')
      .replace(/[íìïî]/g, 'i')
      .replace(/[óòöô]/g, 'o')
      .replace(/[úùüû]/g, 'u');
  }

  getPublicPlayer(player) {
    if (!player) return null;
    return {
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      lives: player.lives,
      maxLives: player.maxLives,
      isReady: player.isReady,
    };
  }

  getPublicPlayers() {
    return this.players.map((p) => this.getPublicPlayer(p));
  }

  findPlayerBySocket(socketId) {
    return this.players.find((p) => p.sockets.has(socketId));
  }

  emitToPlayer(player, event, payload) {
    if (!player) return;
    for (const sid of player.sockets) {
      this.io.to(sid).emit(event, payload);
    }
  }

  pickWeightedSyllable() {
    if (this.silabasCatalog.length === 0) return { id: 1, silaba: 'ho', frecuencia: 100 };

    let random = Math.random() * this.totalFrecuencia;
    for (const item of this.silabasCatalog) {
      if (random < item.frecuencia) {
        return item;
      }
      random -= item.frecuencia;
    }
    return this.silabasCatalog[0];
  }

  addPlayer(socket, userData = {}) {
    const playerId = String(userData.id || socket.id);
    let player = this.players.find((p) => p.id === playerId);

    // Si la partida anterior ya había terminado y entra un jugador nuevo, reiniciar a 'waiting'
    if (!player && this.gameState === 'finished') {
      this.resetGame();
    }

    // Resolver nombre real en BD si el id es numérico
    let resolvedName = typeof userData.username === 'string' && userData.username.trim()
      ? userData.username.trim().slice(0, 32)
      : `Guest_${socket.id.slice(0, 4)}`;

    const numericId = Number(playerId);
    if (Number.isInteger(numericId) && numericId > 0) {
      const dbUser = this.stmtGetUser.get(numericId);
      if (dbUser && dbUser.username) {
        resolvedName = dbUser.username;
      }
    }

    const resolvedAvatar =
      typeof userData.avatar === 'string' && userData.avatar.startsWith('https://')
        ? userData.avatar
        : `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(resolvedName)}`;

    if (!player) {
      if (this.players.length >= this.MAX_PLAYERS) {
        socket.emit('room_error', 'La sala está llena (máximo 8 jugadores). Intenta de nuevo en unos momentos.');
        this.syncGameState(socket);
        socket.emit('update_players', this.getPublicPlayers());
        return;
      }

      player = {
        id: playerId,
        name: resolvedName,
        avatar: resolvedAvatar,
        lives: this.gameState === 'playing' ? 0 : this.INITIAL_LIVES,
        maxLives: this.INITIAL_LIVES,
        isReady: this.gameState === 'playing',
        correctWords: 0,
        sockets: new Set([socket.id]),
      };
      this.players.push(player);

      // Si había una cuenta regresiva activa y entra alguien nuevo sin estar listo, cancelarla
      if (this.gameState === 'countdown' && !this.checkAllReady()) {
        this.cancelCountdown();
      }
    } else {
      player.name = resolvedName;
      player.avatar = resolvedAvatar;
      player.sockets.add(socket.id);
    }

    this.syncGameState(socket);
    this.broadcastRoomState();

    // Sincronizar al recién llegado o reconectado si la partida ya está en curso
    if (this.gameState === 'playing' && this.currentSyllableObj) {
      socket.emit('next_question', { type: 'text', content: this.currentSyllableObj.silaba });
      socket.emit('update_used_words', Array.from(this.usedWords));
      if (this.players[this.currentTurnIndex]) {
        socket.emit('set_active_turn', {
          playerId: this.players[this.currentTurnIndex].id,
          duration: this.timer,
        });
      }
    }
  }

  removePlayer(socketId) {
    const disconnectedIndex = this.players.findIndex((p) => p.sockets.has(socketId));
    if (disconnectedIndex === -1) return;

    const player = this.players[disconnectedIndex];
    player.sockets.delete(socketId);

    // Si el jugador aún tiene otra pestaña conectada, no lo sacamos de la partida
    if (player.sockets.size > 0) return;

    const wasActiveTurn = disconnectedIndex === this.currentTurnIndex;
    this.players.splice(disconnectedIndex, 1);

    if (this.players.length < 2 && this.gameState === 'countdown') {
      this.cancelCountdown();
    } else if (this.gameState === 'waiting' && this.checkAllReady()) {
      this.startCountdown();
    }

    if (this.players.length === 0) {
      this.resetGame();
      return;
    }

    if (this.gameState === 'playing') {
      if (this.checkGameOver()) {
        this.broadcastRoomState();
        return;
      }

      if (wasActiveTurn) {
        // El jugador que tenía el turno se desconectó: pasar al siguiente vivo y reiniciar reloj
        this.currentTurnIndex = disconnectedIndex % this.players.length;
        let attempts = 0;
        while (this.players[this.currentTurnIndex].lives <= 0 && attempts < this.players.length) {
          this.currentTurnIndex = (this.currentTurnIndex + 1) % this.players.length;
          attempts++;
        }
        this.resetTimer();
        const activePlayer = this.players[this.currentTurnIndex];
        this.io.emit('set_active_turn', { playerId: activePlayer.id, duration: this.timer });
      } else {
        // Se desconectó otro jugador: mantener el índice apuntando al mismo jugador activo sin reiniciar su tiempo
        if (disconnectedIndex < this.currentTurnIndex) {
          this.currentTurnIndex = Math.max(0, this.currentTurnIndex - 1);
        }
        const activePlayer = this.players[this.currentTurnIndex];
        if (activePlayer) {
          this.io.emit('set_active_turn', { playerId: activePlayer.id, duration: this.timer });
        }
      }
    }

    this.broadcastRoomState();
  }

  toggleReady(socketId, isReady) {
    const player = this.findPlayerBySocket(socketId);
    if (!player || this.gameState === 'playing' || this.gameState === 'finished') return;

    player.isReady = Boolean(isReady);
    this.broadcastRoomState();

    if (this.checkAllReady() && this.gameState !== 'countdown') {
      this.startCountdown();
    } else if (!this.checkAllReady() && this.gameState === 'countdown') {
      this.cancelCountdown();
    }
  }

  checkAllReady() {
    if (this.players.length < 2) return false;
    return this.players.every((p) => p.isReady);
  }

  startCountdown() {
    this.gameState = 'countdown';
    this.countdownTimer = 10;
    this.io.emit('game_state_update', { gameState: this.gameState, countdown: this.countdownTimer });

    if (this.countdownInterval) clearInterval(this.countdownInterval);

    this.countdownInterval = setInterval(() => {
      this.countdownTimer--;
      this.io.emit('countdown_tick', this.countdownTimer);

      if (this.countdownTimer <= 0) {
        clearInterval(this.countdownInterval);
        this.countdownInterval = null;
        this.startGame();
      }
    }, 1000);
  }

  cancelCountdown() {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    this.gameState = 'waiting';
    this.countdownTimer = 10;
    this.io.emit('game_state_update', { gameState: this.gameState, countdown: 10 });
    this.broadcastRoomState();
  }

  startGame() {
    if (this.players.length < 2) {
      this.cancelCountdown();
      return;
    }

    if (this.finishTimeout) {
      clearTimeout(this.finishTimeout);
      this.finishTimeout = null;
    }

    this.gameState = 'playing';
    this.winner = null;
    this.lastPointsAwarded = 0;
    this.currentTurnIndex = 0;
    this.usedWords.clear();

    this.players.forEach((p) => {
      p.lives = this.INITIAL_LIVES;
      p.maxLives = this.INITIAL_LIVES;
      p.correctWords = 0;
    });

    this.currentSyllableObj = this.pickWeightedSyllable();

    this.io.emit('game_state_update', { gameState: this.gameState, winner: null, pointsAwarded: 0 });
    this.io.emit('update_used_words', []);
    this.broadcastRoomState();
    this.startNewRound();
  }

  returnToLobby(socketId) {
    if (this.gameState !== 'finished') return;
    const player = this.findPlayerBySocket(socketId);
    if (!player) return;
    this.resetGame();
  }

  resetGame() {
    this.stopGameLoop();
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    if (this.finishTimeout) {
      clearTimeout(this.finishTimeout);
      this.finishTimeout = null;
    }

    this.gameState = 'waiting';
    this.countdownTimer = 10;
    this.winner = null;
    this.lastPointsAwarded = 0;
    this.usedWords.clear();
    this.currentSyllableObj = null;

    this.players.forEach((p) => {
      p.isReady = false;
      p.lives = this.INITIAL_LIVES;
      p.maxLives = this.INITIAL_LIVES;
      p.correctWords = 0;
    });

    this.io.emit('update_used_words', []);
    this.io.emit('game_state_update', {
      gameState: this.gameState,
      countdown: 10,
      winner: null,
      pointsAwarded: 0,
    });
    this.broadcastRoomState();
  }

  syncGameState(socket) {
    socket.emit('game_state_update', {
      gameState: this.gameState,
      countdown: this.countdownTimer,
      winner: this.getPublicPlayer(this.winner),
      pointsAwarded: this.lastPointsAwarded,
    });
  }

  broadcastRoomState() {
    this.io.emit('update_players', this.getPublicPlayers());
  }

  awardMainEventResults(winnerPlayer) {
    let awarded = 0;
    try {
      const nowIso = new Date().toISOString();
      const saveTx = this.appDb.transaction(() => {
        for (const p of this.players) {
          const userId = Number(p.id);
          if (!Number.isInteger(userId) || userId <= 0) continue;

          const dbUser = this.stmtGetUser.get(userId);
          if (!dbUser) continue;

          const isWinner = winnerPlayer && winnerPlayer.id === p.id;
          const pts = isWinner ? this.WINNER_POINTS + p.correctWords * 10 : p.correctWords * 2;
          const matchScore = p.correctWords * 100 + (isWinner ? p.lives * 50 : 0);

          if (isWinner) {
            awarded = pts;
          }

          if (pts > 0) {
            this.stmtAddPoints.run(pts, userId);
          }

          if (matchScore > 0 || isWinner) {
            const existing = this.stmtGetMainScore.get(userId, 'main-event');
            if (existing) {
              this.stmtUpdateMainScore.run(matchScore, pts, dbUser.username, nowIso, existing.id);
            } else {
              this.stmtInsertMainScore.run(userId, dbUser.username, matchScore, pts, nowIso);
            }
          }
        }
      });
      saveTx();
    } catch (err) {
      console.error('Error al guardar recompensas del Main Event:', err);
    }
    return awarded;
  }

  checkGameOver() {
    const alivePlayers = this.players.filter((p) => p.lives > 0);

    if (alivePlayers.length <= 1 && this.players.length >= 1) {
      this.stopGameLoop();
      this.gameState = 'finished';
      this.winner = alivePlayers[0] || null;
      this.lastPointsAwarded = this.awardMainEventResults(this.winner);

      this.io.emit('game_state_update', {
        gameState: this.gameState,
        winner: this.getPublicPlayer(this.winner),
        pointsAwarded: this.lastPointsAwarded,
      });

      this.finishTimeout = setTimeout(() => {
        if (this.gameState === 'finished') {
          this.resetGame();
        }
      }, 15000);

      return true;
    }
    return false;
  }

  advanceSyllableAndTurn() {
    if (this.checkGameOver()) return;

    this.currentSyllableObj = this.pickWeightedSyllable();
    this.io.emit('next_question', { type: 'text', content: this.currentSyllableObj.silaba });

    this.resetTimer();
    this.nextTurn();
  }

  penalizePlayer(player, feedbackMessage = null) {
    player.lives = Math.max(0, player.lives - 1);

    if (feedbackMessage) {
      this.emitToPlayer(player, 'answer_feedback', {
        success: false,
        message:
          player.lives === 0
            ? '💀 ¡Te quedaste sin vidas! Has sido eliminado.'
            : `${feedbackMessage} (-1 ❤️)`,
      });
    }

    this.broadcastRoomState();
    this.advanceSyllableAndTurn();
  }

  handleAnswer(socketId, typedText) {
    if (this.gameState !== 'playing' || !this.currentSyllableObj) return;
    if (typeof typedText !== 'string') return;

    const activePlayer = this.players[this.currentTurnIndex];
    if (!activePlayer || !activePlayer.sockets.has(socketId) || activePlayer.lives <= 0) return;

    const cleanWord = this.normalizeWord(typedText);
    if (!cleanWord) return;

    // 1. Si ya fue usada en esta partida -> -1 vida, cambia sílaba y pasa al siguiente
    if (this.usedWords.has(cleanWord)) {
      this.penalizePlayer(activePlayer, `¡"${cleanWord}" ya fue usada!`);
      return;
    }

    // 2. Verificar en diccionario.db si la palabra existe y corresponde a la sílaba actual
    const match = this.stmtValidarPalabra.get(cleanWord, this.currentSyllableObj.id);

    if (match) {
      activePlayer.correctWords = (activePlayer.correctWords || 0) + 1;
      this.usedWords.add(cleanWord);
      this.io.emit('update_used_words', Array.from(this.usedWords));
      this.broadcastRoomState();
      this.advanceSyllableAndTurn();
    } else {
      this.penalizePlayer(
        activePlayer,
        `"${cleanWord}" no es válida para "${this.currentSyllableObj.silaba.toUpperCase()}"`
      );
    }
  }

  nextTurn() {
    if (this.players.length === 0) return;

    const aliveCount = this.players.filter((p) => p.lives > 0).length;
    if (aliveCount <= 1) {
      this.checkGameOver();
      return;
    }

    let attempts = 0;
    do {
      this.currentTurnIndex = (this.currentTurnIndex + 1) % this.players.length;
      attempts++;
    } while (this.players[this.currentTurnIndex].lives <= 0 && attempts <= this.players.length);

    const activePlayer = this.players[this.currentTurnIndex];
    this.io.emit('set_active_turn', { playerId: activePlayer.id, duration: this.timer });
  }

  resetTimer() {
    this.timer = this.TURN_DURATION;
    this.io.emit('update_timer', this.timer);
  }

  startNewRound() {
    if (this.players.length === 0) return;
    this.resetTimer();
    this.io.emit('next_question', { type: 'text', content: this.currentSyllableObj.silaba });
    this.io.emit('set_active_turn', { playerId: this.players[this.currentTurnIndex].id, duration: this.timer });

    if (this.timerInterval) clearInterval(this.timerInterval);

    this.timerInterval = setInterval(() => {
      this.timer--;
      this.io.emit('update_timer', this.timer);

      if (this.timer <= 0) {
        const activePlayer = this.players[this.currentTurnIndex];
        if (activePlayer) {
          this.penalizePlayer(activePlayer, '⏳ ¡Se acabó tu tiempo!');
        }
      }
    }, 1000);
  }

  stopGameLoop() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }
}

module.exports = MainGameManager;
