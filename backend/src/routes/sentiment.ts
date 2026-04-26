import { Router, Request, Response, NextFunction } from 'express';
import { fetchNewsSentiment } from '../services/rssService';

export const sentimentRouter = Router();

// GET /api/sentiment/news/:publisher?gameName=...
sentimentRouter.get('/news/:publisher', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const publisher = decodeURIComponent(req.params.publisher);
    const gameName = req.query.gameName ? decodeURIComponent(req.query.gameName as string) : undefined;
    const data = await fetchNewsSentiment(publisher, gameName);
    res.json(data);
  } catch (err) {
    next(err);
  }
});
