// server.js
if (process.argv.includes('--production')) {
  process.env.NODE_ENV = 'production';
}

const { createServer } = require('http');
const next = require('next');
const { Server } = require('socket.io');
const MainGameManager = require('./MainGameManager');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  cookieHeader.split(';').forEach((part) => {
    const [rawKey, ...rawVal] = part.trim().split('=');
    if (rawKey) {
      cookies[rawKey] = decodeURIComponent(rawVal.join('='));
    }
  });
  return cookies;
}

app.prepare().then(() => {
  const server = createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(server);
  const gameManager = new MainGameManager(io);

  io.on('connection', (socket) => {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const cookieGuestId = cookies.guest_user_id;

    socket.on('join_main_event', (userData) => {
      try {
        const safeData = userData && typeof userData === 'object' ? userData : {};
        const verifiedId = cookieGuestId || (safeData.id ? String(safeData.id) : socket.id);
        gameManager.addPlayer(socket, {
          ...safeData,
          id: String(verifiedId),
        });
      } catch (err) {
        console.error('Error en join_main_event:', err);
      }
    });

    socket.on('submit_answer', (payload) => {
      try {
        if (!payload || typeof payload !== 'object') return;
        gameManager.handleAnswer(socket.id, payload.typedText);
      } catch (err) {
        console.error('Error en submit_answer:', err);
      }
    });

    socket.on('toggle_ready', (payload) => {
      try {
        if (!payload || typeof payload !== 'object') return;
        gameManager.toggleReady(socket.id, Boolean(payload.isReady));
      } catch (err) {
        console.error('Error en toggle_ready:', err);
      }
    });

    socket.on('return_to_lobby', () => {
      try {
        gameManager.returnToLobby(socket.id);
      } catch (err) {
        console.error('Error en return_to_lobby:', err);
      }
    });

    socket.on('disconnect', () => {
      try {
        gameManager.removePlayer(socket.id);
      } catch (err) {
        console.error('Error en disconnect:', err);
      }
    });
  });

  const PORT = parseInt(process.env.PORT || '3000', 10);
  server.listen(PORT, (err) => {
    if (err) throw err;
    console.log(`> Servidor listo en http://localhost:${PORT} (${dev ? 'development' : 'production'})`);
  });
});
