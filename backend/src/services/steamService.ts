import axios from 'axios';
import { SteamSearchResult, SteamGameDetails, SteamPatch } from '../types/steam';

const STEAM_API_KEY = process.env.STEAM_API_KEY!;

export async function searchGames(query: string): Promise<SteamSearchResult[]> {
  const { data } = await axios.get(
    `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=english&cc=US`,
    { timeout: 8000 }
  );
  if (!data?.items) return [];
  return (data.items as Array<{ id: number; name: string; tiny_image?: string }>)
    .slice(0, 10)
    .map(item => ({ appId: item.id, name: item.name, headerImage: item.tiny_image ?? '' }));
}

export async function getGameDetails(appId: number): Promise<SteamGameDetails> {
  const [detailsRes, reviewsRes, newsRes, playersRes] = await Promise.allSettled([
    axios.get(`https://store.steampowered.com/api/appdetails?appids=${appId}`, { timeout: 8000 }),
    axios.get(
      `https://store.steampowered.com/appreviews/${appId}?json=1&num_per_page=0&review_type=all&purchase_type=all`,
      { timeout: 8000 }
    ),
    axios.get(
      `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${appId}&count=15&maxlength=300&format=json&key=${STEAM_API_KEY}`,
      { timeout: 8000 }
    ),
    axios.get(
      `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}&key=${STEAM_API_KEY}`,
      { timeout: 8000 }
    ),
  ]);

  const appData = detailsRes.status === 'fulfilled' ? detailsRes.value.data?.[appId]?.data : null;
  if (!appData) {
    throw Object.assign(new Error('Game not found'), { statusCode: 404 });
  }

  const reviewSummary =
    reviewsRes.status === 'fulfilled' ? reviewsRes.value.data?.query_summary : null;

  const rawNews =
    newsRes.status === 'fulfilled' ? (newsRes.value.data?.appnews?.newsitems ?? []) : [];
  const patches: SteamPatch[] = (
    rawNews as Array<{ gid: string; title: string; url: string; date: number; feedname: string }>
  )
    .filter(n =>
      n.feedname === 'steam_updates' || n.feedname === 'steam_community_announcements'
    )
    .slice(0, 5)
    .map(n => ({ id: n.gid, title: n.title, url: n.url, date: n.date, feedName: n.feedname }));

  const currentPlayers =
    playersRes.status === 'fulfilled'
      ? (playersRes.value.data?.response?.player_count ?? 0)
      : 0;

  return {
    appId,
    name: appData.name,
    developer: (appData.developers as string[] | undefined)?.[0] ?? 'Unknown',
    publisher: (appData.publishers as string[] | undefined)?.[0] ?? 'Unknown',
    reviewScore:
      reviewSummary?.total_reviews > 0
        ? Math.round((reviewSummary.total_positive / reviewSummary.total_reviews) * 100)
        : 0,
    reviewCount: reviewSummary?.total_reviews ?? 0,
    reviewScoreDesc: reviewSummary?.review_score_desc ?? 'No reviews',
    patches,
    playerCountDelta: null,
    currentPlayers,
    publisherInfo: null,
  };
}
