import axios from 'axios';
import { SteamSearchResult, SteamGameDetails, SteamPatch, DlcEntry, BundleEntry, BundleApp } from '../types/steam';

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

// Fetches DLC details including publisher names (filters=basic includes publishers)
async function fetchDlcDetails(dlcIds: number[]): Promise<DlcEntry[]> {
  if (!dlcIds.length) return [];
  const ids = dlcIds.slice(0, 8);
  try {
    const { data } = await axios.get(
      `https://store.steampowered.com/api/appdetails?appids=${ids.join(',')}&filters=basic`,
      { timeout: 8000 }
    );
    return ids.flatMap(id => {
      const entry = data?.[id];
      if (!entry?.success || !entry.data?.name) return [];
      const publisher = (entry.data.publishers as string[] | undefined)?.[0];
      return [{ appId: id, name: entry.data.name as string, publisher }];
    });
  } catch {
    return ids.map(id => ({ appId: id, name: `DLC #${id}` }));
  }
}

// Fetches Steam package details — returns only multi-app packages (true bundles/collections)
async function fetchPackageApps(packageIds: number[]): Promise<BundleEntry[]> {
  if (!packageIds.length) return [];
  const ids = packageIds.slice(0, 4);
  try {
    const { data } = await axios.get(
      `https://store.steampowered.com/api/packagedetails?packageids=${ids.join(',')}`,
      { timeout: 8000 }
    );
    return ids.flatMap(id => {
      const entry = data?.[id];
      if (!entry?.success || !entry.data) return [];
      const apps: BundleApp[] = (
        entry.data.apps as Array<{ id: number; name: string }> ?? []
      ).map(a => ({ appId: a.id, name: a.name }));
      // Only surface as "bundle" when 2+ distinct apps — skip single-game standard packages
      if (apps.length <= 1) return [];
      return [{ packageId: id, name: entry.data.name as string, apps }];
    });
  } catch {
    return [];
  }
}

export async function getGameDetails(appId: number): Promise<SteamGameDetails> {
  const [detailsRes, reviewsRes, newsRes, playersRes] = await Promise.allSettled([
    axios.get(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=US&l=english`,
      { timeout: 10000 }
    ),
    axios.get(
      `https://store.steampowered.com/appreviews/${appId}?json=1&num_per_page=0&review_type=all&purchase_type=all`,
      { timeout: 8000 }
    ),
    axios.get(
      `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${appId}&count=20&maxlength=300&format=json&key=${STEAM_API_KEY}`,
      { timeout: 8000 }
    ),
    axios.get(
      `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}&key=${STEAM_API_KEY}`,
      { timeout: 8000 }
    ),
  ]);

  const detailsPayload =
    detailsRes.status === 'fulfilled' ? detailsRes.value.data?.[appId] : null;
  if (!detailsPayload?.success || !detailsPayload.data) {
    throw Object.assign(new Error('Game not found on Steam'), { statusCode: 404 });
  }
  const appData = detailsPayload.data;

  const reviewSummary =
    reviewsRes.status === 'fulfilled' ? reviewsRes.value.data?.query_summary : null;

  const rawNews =
    newsRes.status === 'fulfilled' ? (newsRes.value.data?.appnews?.newsitems ?? []) : [];
  const patches: SteamPatch[] = (
    rawNews as Array<{ gid: string; title: string; url: string; date: number; feedname: string }>
  )
    .filter(n => {
      const feed = (n.feedname ?? '').toLowerCase();
      return !feed.includes('store_blog') && !feed.includes('external_blog');
    })
    .slice(0, 8)
    .map(n => ({ id: n.gid, title: n.title, url: n.url, date: n.date, feedName: n.feedname }));

  const currentPlayers =
    playersRes.status === 'fulfilled'
      ? (playersRes.value.data?.response?.player_count ?? 0)
      : 0;

  // DLC and package IDs from appData
  const rawDlcIds: number[] = Array.isArray(appData.dlc)
    ? (appData.dlc as number[]).filter(id => typeof id === 'number')
    : [];
  const rawPackageIds: number[] = Array.isArray(appData.packages)
    ? (appData.packages as number[]).filter(id => typeof id === 'number')
    : [];

  // Fetch DLC details and bundle apps in parallel
  const [dlc, bundles] = await Promise.all([
    fetchDlcDetails(rawDlcIds),
    fetchPackageApps(rawPackageIds),
  ]);

  // App type and parent game link (populated when this app is a DLC)
  const appType: string = (appData.type as string | undefined) ?? 'game';
  const fullgame = appData.fullgame as { appid?: string | number; name?: string } | undefined;
  const parentGame: { appId: number; name: string } | null =
    fullgame?.appid && fullgame?.name
      ? { appId: Number(fullgame.appid), name: String(fullgame.name) }
      : null;

  return {
    appId,
    name: appData.name ?? `App ${appId}`,
    shortDesc: (appData.short_description as string | undefined) ?? '',
    developer: (appData.developers as string[] | undefined)?.[0] ?? 'Unknown',
    publisher: (appData.publishers as string[] | undefined)?.[0] ?? 'Unknown',
    reviewScore:
      reviewSummary?.total_reviews > 0
        ? Math.round((reviewSummary.total_positive / reviewSummary.total_reviews) * 100)
        : 0,
    reviewCount: reviewSummary?.total_reviews ?? 0,
    reviewScoreDesc: reviewSummary?.review_score_desc ?? 'No reviews',
    patches,
    dlc,
    playerCountDelta: null,
    currentPlayers,
    publisherInfo: null,
    type: appType,
    parentGame,
    bundles,
  };
}
