const http = require('http');
const { env, validateEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');
const { attachSocketServer } = require('./sockets/socketServer');

async function startServer() {
  validateEnv();
  await connectDB();
  console.log('[DB] Connected to MongoDB Atlas');

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = attachSocketServer(httpServer, env.corsOrigin);

  app.set('io', io);

  httpServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[Server Error] Port ${env.port} is already in use. On macOS, AirPlay Receiver uses port 5000 by default—disable it in System Settings or set a different PORT (e.g. PORT=5001) in backend/.env.`
      );
      process.exit(1);
    }
    throw err;
  });

  httpServer.listen(env.port, () => {
    console.log(`[Server] Listening on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`[Server] ${signal} received. Closing gracefully...`);
    io.close();
    httpServer.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[Startup Error]', err.message);
    process.exit(1);
  });
}

module.exports = { startServer };
