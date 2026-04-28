import axios from 'axios';
import prisma from '../../../database/client';
import rawTickerMap from '../utils/tickerMap.json';

interface TickerEntry {
  steamName: string;
  name: string;
  ticker: string | null;
  exchange: string | null;
  isPrivate: boolean;
}

const STEAM_KEY = process.env.STEAM_API_KEY!;

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

// Group every steamName alias by canonical publisher name
function buildPublisherGroups(): Map<string, TickerEntry[]> {
  const groups = new Map<string, TickerEntry[]>();
  for (const e of rawTickerMap as TickerEntry[]) {
    const list = groups.get(e.name) ?? [];
    list.push(e);
    groups.set(e.name, list);
  }
  return groups;
}

// Parse app IDs and titles out of Steam's results_html JSON field
function parseResultsHtml(html: string): Array<{ appId: number; name: string }> {
  const appIds: number[] = [];
  const names: string[] = [];

  for (const m of html.matchAll(/data-ds-appid="(\d+)"/g)) {
    appIds.push(parseInt(m[1], 10));
  }
  for (const m of html.matchAll(/<span class="title">([^<]+)<\/span>/g)) {
    names.push(
      m[1]
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&#(\d+);/g, (_, c: string) => String.fromCharCode(parseInt(c, 10)))
        .trim()
    );
  }

  const results: Array<{ appId: number; name: string }> = [];
  const len = Math.min(appIds.length, names.length);
  for (let i = 0; i < len; i++) {
    if (appIds[i] > 0 && names[i]) results.push({ appId: appIds[i], name: names[i] });
  }
  return results;
}

// Steam publisher-filtered store search — returns up to 25 games for a studio alias
async function fetchAppsForAlias(steamName: string): Promise<Array<{ appId: number; name: string }>> {
  const tryUrl = async (url: string): Promise<Array<{ appId: number; name: string }>> => {
    const { data } = await axios.get(url, { timeout: 10000 });

    // Structured items format (future-proof)
    const items = data?.items as Array<{ id?: number; appid?: number; name: string }> | undefined;
    if (Array.isArray(items) && items.length) {
      return items
        .map(item => ({ appId: (item.id ?? item.appid ?? 0), name: item.name }))
        .filter(item => item.appId > 0 && item.name);
    }

    // Standard response: parse HTML embedded in results_html
    const html = data?.results_html as string | undefined;
    if (html) return parseResultsHtml(html);

    return [];
  };

  try {
    const results = await tryUrl(
      `https://store.steampowered.com/search/results/?publisher=${encodeURIComponent(steamName)}&json=1&count=25&cc=us`
    );
    if (results.length) return results;
  } catch {
    // fall through
  }

  // Fallback: developer-filter search
  try {
    return await tryUrl(
      `https://store.steampowered.com/search/results/?developer=${encodeURIComponent(steamName)}&json=1&count=25&cc=us`
    );
  } catch {
    return [];
  }
}

async function fetchPlayerCount(appId: number): Promise<number> {
  try {
    const { data } = await axios.get(
      `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}&key=${STEAM_KEY}`,
      { timeout: 6000 }
    );
    return data?.response?.player_count ?? 0;
  } catch {
    return 0;
  }
}

// Sync one canonical publisher: searches every alias, deduplicates games, fetches player counts
async function syncPublisher(
  publisherName: string,
  aliases: TickerEntry[],
  publisherId: number
): Promise<number> {
  // Collect all unique appIds across every alias for this publisher
  const foundApps = new Map<number, string>(); // appId → name

  for (const alias of aliases) {
    const apps = await fetchAppsForAlias(alias.steamName);
    for (const app of apps) {
      if (!foundApps.has(app.appId)) {
        foundApps.set(app.appId, app.name);
      }
    }
    // Pause between alias searches to respect Steam rate limits
    await sleep(400);
  }

  if (foundApps.size === 0) return 0;

  const appList = [...foundApps.entries()].map(([appId, name]) => ({ appId, name }));

  // Fetch all player counts in parallel (batched in groups of 10)
  const BATCH = 10;
  const playerCounts = new Map<number, number>();
  for (let i = 0; i < appList.length; i += BATCH) {
    const batch = appList.slice(i, i + BATCH);
    const results = await Promise.allSettled(batch.map(a => fetchPlayerCount(a.appId)));
    for (let j = 0; j < batch.length; j++) {
      const count =
        results[j].status === 'fulfilled'
          ? (results[j] as PromiseFulfilledResult<number>).value
          : 0;
      playerCounts.set(batch[j].appId, count);
    }
    if (i + BATCH < appList.length) await sleep(200);
  }

  // Upsert all discovered games
  let synced = 0;
  for (const { appId, name } of appList) {
    try {
      await prisma.game.upsert({
        where: { appId },
        update: { name, publisherId, currentPlayers: playerCounts.get(appId) ?? 0 },
        create: { appId, name, publisherId, currentPlayers: playerCounts.get(appId) ?? 0, genreTags: [] },
      });
      synced++;
    } catch {
      // skip individual failures
    }
  }

  return synced;
}

export async function syncAllPublishers(): Promise<void> {
  const groups = buildPublisherGroups();
  console.log(`[sync] Starting — ${groups.size} publishers, ${(rawTickerMap as TickerEntry[]).length} total aliases`);

  let totalGames = 0;

  for (const [publisherName, aliases] of groups) {
    try {
      // Ensure publisher row exists in DB
      const pub = await prisma.publisher.upsert({
        where: { name: publisherName },
        update: {},
        create: {
          name: publisherName,
          steamName: aliases[0].steamName,
          ticker: aliases[0].ticker ?? null,
          exchange: aliases[0].exchange ?? null,
          isPrivate: aliases[0].isPrivate,
        },
      });

      const count = await syncPublisher(publisherName, aliases, pub.id);
      totalGames += count;
      console.log(`[sync] ${publisherName}: ${count} games (${aliases.length} aliases searched)`);
    } catch {
      console.log(`[sync] ${publisherName}: failed, skipping`);
    }

    // Brief pause between publishers
    await sleep(300);
  }

  console.log(`[sync] Complete — ${totalGames} games across ${groups.size} publishers`);
}
