import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { gameRouter } from './routes/game';
import { stockRouter } from './routes/stock';
import { analyzeRouter } from './routes/analyze';
import { sentimentRouter } from './routes/sentiment';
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

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`SteamPulse backend running on port ${PORT}`);
});
