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

    // ⚙️ CONFIGURACIÓN DE REGLAS (Modifica estos valores fácilmente)
    this.INITIAL_LIVES = 3;   // Número de vidas con las que empieza cada jugador
    this.TURN_DURATION = 20;  // Tiempo máximo de respuesta en segundos

    this.timer = this.TURN_DURATION;
    this.timerInterval = null;
    this.winner = null;

    // 1. Conectar a SQLite (diccionario.db) en modo solo lectura
    const dbPath = path.join(__dirname, 'diccionario.db');
    this.dictDb = new Database(dbPath, { readonly: true });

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

    // Estado de la partida en curso (en memoria)
    this.currentSyllableObj = null;
    this.usedWords = new Set();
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

  addPlayer(socket, userData) {
    let player = this.players.find(p => p.id === userData.id);

    // Si la partida anterior ya había terminado y entra un jugador nuevo,
    // reiniciamos la sala a 'waiting' para que pueda empezar una partida limpia
    if (!player && this.gameState === 'finished') {
      this.resetGame();
    }

    if (!player) {
      player = {
        id: userData.id || socket.id,
        name: userData.username || `Guest_${socket.id.slice(0, 4)}`,
        avatar: userData.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${socket.id}`,
        // Si entra a mitad de una partida en curso, entra eliminado (0 vidas) como espectador
        lives: this.gameState === 'playing' ? 0 : this.INITIAL_LIVES,
        maxLives: this.INITIAL_LIVES,
        isReady: this.gameState === 'playing',
        socketId: socket.id
      };
      this.players.push(player);
    } else {
      player.socketId = socket.id;
    }

    this.syncGameState(socket);
    this.broadcastRoomState();

    // Sincronizar al recién llegado si la partida ya está en curso
    if (this.gameState === 'playing' && this.currentSyllableObj) {
      socket.emit('next_question', { type: 'text', content: this.currentSyllableObj.silaba });
      socket.emit('update_used_words', Array.from(this.usedWords));
      if (this.players[this.currentTurnIndex]) {
        socket.emit('set_active_turn', {
          playerId: this.players[this.currentTurnIndex].id,
          duration: this.timer
        });
      }
    }
  }

  removePlayer(socketId) {
    const disconnectedIndex = this.players.findIndex(p => p.socketId === socketId);
    if (disconnectedIndex === -1) return;

    this.players = this.players.filter(p => p.socketId !== socketId);
    
    if (this.players.length < 2 && this.gameState === 'countdown') {
      this.cancelCountdown();
    }

    if (this.players.length === 0) {
      this.resetGame();
      return;
    }

    if (this.gameState === 'playing') {
      if (this.checkGameOver()) return;

      if (disconnectedIndex <= this.currentTurnIndex) {
        this.currentTurnIndex = Math.max(0, this.currentTurnIndex - 1);
      }
      this.currentTurnIndex = this.currentTurnIndex % this.players.length;
      
      if (this.players[this.currentTurnIndex].lives <= 0) {
        this.nextTurn();
      } else {
        const activePlayer = this.players[this.currentTurnIndex];
        this.io.emit('set_active_turn', { playerId: activePlayer.id, duration: this.timer });
      }
    }

    this.broadcastRoomState();
  }

  toggleReady(userId, isReady) {
    const player = this.players.find(p => p.id === userId);
    if (!player || this.gameState === 'playing' || this.gameState === 'finished') return;

    player.isReady = isReady;
    this.broadcastRoomState();

    if (this.checkAllReady() && this.gameState !== 'countdown') {
      this.startCountdown();
    } else if (!this.checkAllReady() && this.gameState === 'countdown') {
      this.cancelCountdown();
    }
  }

  checkAllReady() {
    if (this.players.length < 2) return false;
    return this.players.every(p => p.isReady);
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
    this.io.emit('game_state_update', { gameState: this.gameState, countdown: 10 });
    this.broadcastRoomState();
  }

  startGame() {
    if (this.finishTimeout) {
      clearTimeout(this.finishTimeout);
      this.finishTimeout = null;
    }

    this.gameState = 'playing';
    this.winner = null;
    this.currentTurnIndex = 0;
    this.usedWords.clear();
    
    // Asignar el número de vidas inicial a todos los jugadores en la sala
    this.players.forEach(p => {
      p.lives = this.INITIAL_LIVES;
      p.maxLives = this.INITIAL_LIVES;
    });

    this.currentSyllableObj = this.pickWeightedSyllable();
    
    this.io.emit('game_state_update', { gameState: this.gameState, winner: null });
    this.io.emit('update_used_words', []);
    this.broadcastRoomState();
    this.startNewRound();
  }

  returnToLobby() {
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
    this.usedWords.clear();
    this.currentSyllableObj = null;
    
    this.players.forEach(p => {
      p.isReady = false;
      p.lives = this.INITIAL_LIVES;
      p.maxLives = this.INITIAL_LIVES;
    });

    this.io.emit('update_used_words', []);
    this.io.emit('game_state_update', { gameState: this.gameState, countdown: 10, winner: null });
    this.broadcastRoomState();
  }

  syncGameState(socket) {
    socket.emit('game_state_update', { 
      gameState: this.gameState, 
      countdown: this.countdownTimer,
      winner: this.winner
    });
  }

  broadcastRoomState() {
    this.io.emit('update_players', this.players);
  }

  checkGameOver() {
    const alivePlayers = this.players.filter(p => p.lives > 0);
    
    if (alivePlayers.length <= 1 && this.players.length >= 1) {
      this.stopGameLoop();
      this.gameState = 'finished';
      this.winner = alivePlayers[0] || null;
      
      this.io.emit('game_state_update', { 
        gameState: this.gameState, 
        winner: this.winner 
      });

      // Regresar automáticamente al Lobby después de 15 segundos si nadie presionó el botón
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
      this.io.to(player.socketId).emit('answer_feedback', {
        success: false,
        message: player.lives === 0 
          ? `💀 ¡Te quedaste sin vidas! Has sido eliminado.` 
          : `${feedbackMessage} (-1 ❤️)`
      });
    }

    this.broadcastRoomState();
    this.advanceSyllableAndTurn();
  }

  handleAnswer(userId, typedText) {
    if (this.gameState !== 'playing' || !this.currentSyllableObj) return;
    
    const activePlayer = this.players[this.currentTurnIndex];
    if (!activePlayer || activePlayer.id !== userId || activePlayer.lives <= 0) return;

    const cleanWord = typedText.trim().toLowerCase();

    // 1. Si ya fue usada en esta partida -> -1 vida, cambia sílaba y pasa al siguiente
    if (this.usedWords.has(cleanWord)) {
      this.penalizePlayer(activePlayer, `¡"${cleanWord}" ya fue usada!`);
      return;
    }

    // 2. Verificar en diccionario.db si la palabra existe y corresponde a la sílaba actual
    const match = this.stmtValidarPalabra.get(cleanWord, this.currentSyllableObj.id);

    if (match) {
      // Acierto: conserva sus vidas, registra palabra, cambia sílaba y pasa turno
      this.usedWords.add(cleanWord);
      this.io.emit('update_used_words', Array.from(this.usedWords));
      this.broadcastRoomState();
      this.advanceSyllableAndTurn();
    } else {
      // Palabra inválida -> -1 vida, cambia sílaba y pasa al siguiente
      this.penalizePlayer(activePlayer, `"${cleanWord}" no es válida para "${this.currentSyllableObj.silaba.toUpperCase()}"`);
    }
  }

  nextTurn() {
    if (this.players.length === 0) return;
    
    const aliveCount = this.players.filter(p => p.lives > 0).length;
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