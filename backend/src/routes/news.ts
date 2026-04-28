import { Router } from 'express';
import { fetchLatestNews } from '../services/rssService';

export const newsRouter = Router();

newsRouter.get('/latest', async (_req, res, next) => {
  try {
    const data = await fetchLatestNews();
    res.json(data);
  } catch (err) {
    next(err);
  }
});
