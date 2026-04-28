import { Router } from 'express';
import axios from 'axios';

export const trendingRouter = Router();

interface SteamItem {
  id: number;
  name: string;
  header_image: string;
}

let cache: { data: SteamItem[]; at: number } | null = null;
const TTL = 15 * 60 * 1000; // 15 min

trendingRouter.get('/', async (_req, res, next) => {
  try {
    if (cache && Date.now() - cache.at < TTL) {
      res.json(cache.data);
      return;
    }

    const { data } = await axios.get(
      'https://store.steampowered.com/api/featuredcategories/?l=en&cc=US',
      { timeout: 8000 },
    );

    const items: SteamItem[] = (data.top_sellers?.items ?? [])
      .slice(0, 12)
      .map((i: SteamItem) => ({ id: i.id, name: i.name, header_image: i.header_image }));

    cache = { data: items, at: Date.now() };
    res.json(items);
  } catch (err) {
    next(err);
  }
});
