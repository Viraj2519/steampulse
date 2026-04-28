import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { syncAllPublishers } from './services/syncService';
import { llmSeedAllPublishers } from './services/llmSyncService';
import { gameRouter } from './routes/game';
import { stockRouter } from './routes/stock';
import { analyzeRouter } from './routes/analyze';
import { sentimentRouter } from './routes/sentiment';
import { newsRouter } from './routes/news';
import { trendingRouter } from './routes/trending';
import { financialsRouter } from './routes/financials';
import { leaksRouter } from './routes/leaks';
import { reportsRouter } from './routes/reports';
import { leaderboardRouter } from './routes/leaderboard';
import { signalsRouter } from './routes/signals';
import { errorHandler } from './middleware/errorHandler';

dotenv.config();

const REQUIRED_ENV = ['DATABASE_URL', 'STEAM_API_KEY', 'ALPHA_VANTAGE_KEY', 'GROQ_API_KEY'];
const missing = REQUIRED_ENV.filter(k => !process.env[k]);
if (missing.length > 0) {
  console.error('Missing env vars:', missing.join(', '));
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.use('/api', gameRouter);
app.use('/api/stock', stockRouter);
app.use('/api/analyze', analyzeRouter);
app.use('/api/sentiment', sentimentRouter);
app.use('/api/news', newsRouter);
app.use('/api/trending', trendingRouter);
app.use('/api/financials', financialsRouter);
app.use('/api/leaks', leaksRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/publishers', leaderboardRouter);
app.use('/api/signals', signalsRouter);

app.use(errorHandler);

const ONE_HOUR = 60 * 60 * 1000;

app.listen(PORT, () => {
  console.log(`SteamPulse backend running on port ${PORT}`);
  // LLM-driven full game seed runs once on startup for accurate leaderboard data
  llmSeedAllPublishers().catch(() => null);
  // HTML-based sync refreshes player counts every hour
  syncAllPublishers().catch(() => null);
  setInterval(() => syncAllPublishers().catch(() => null), ONE_HOUR);
});
