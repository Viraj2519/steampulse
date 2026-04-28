import { Router } from 'express';
import { getEarnings } from '../services/edgarService';

export const financialsRouter = Router();

// GET /api/financials/:ticker
financialsRouter.get('/:ticker', async (req, res, next) => {
  try {
    const { ticker } = req.params;
    if (!ticker) {
      res.status(400).json({ error: 'ticker is required' });
      return;
    }
    const data = await getEarnings(ticker);
    res.json(data);
  } catch (err) {
    next(err);
  }
});
