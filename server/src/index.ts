import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { getDb } from './db/database.js';
import { apiRouter } from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  getDb();

  const app = express();
  app.use(
    cors({
      origin: [env.clientUrl, 'http://localhost:5173', 'http://localhost:4173', `http://localhost:${env.port}`],
      credentials: false
    })
  );
  app.use(express.json());
  app.use('/api', apiRouter);

  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`FoodieMinds API listening on http://localhost:${env.port}`);
    console.log(`Swiggy Food MCP endpoint: ${env.swiggyMcpUrl}`);
  });
}
