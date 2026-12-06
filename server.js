// server.js
const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const { Server } = require('socket.io');
const MainGameManager = require('./MainGameManager');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const gameManager = new MainGameManager(io);

  io.on('connection', (socket) => {
    console.log(`> Usuario conectado: ${socket.id}`);

    socket.on('join_main_event', (userData) => {
      gameManager.addPlayer(socket, userData);
    });

    socket.on('submit_answer', ({ userId, typedText }) => {
      gameManager.handleAnswer(userId, typedText);
    });

    socket.on('toggle_ready', ({ userId, isReady }) => {
      gameManager.toggleReady(userId, isReady);
    });

    socket.on('return_to_lobby', () => {
      gameManager.returnToLobby();
    });

    socket.on('disconnect', () => {
      console.log(`> Usuario desconectado: ${socket.id}`);
      gameManager.removePlayer(socket.id);
    });
  });

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, (err) => {
    if (err) throw err;
    console.log(`> Servidor listo en http://localhost:${PORT}`);
  });
});