import Groq from 'groq-sdk';
import axios from 'axios';
import prisma from '../../../database/client';
import { searchGames } from './steamService';
import rawTickerMap from '../utils/tickerMap.json';

interface TickerEntry {
  steamName: string;
  name: string;
  ticker: string | null;
  exchange: string | null;
  isPrivate: boolean;
}

let seeding = false;

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

function buildGroups(): Map<string, TickerEntry[]> {
  const groups = new Map<string, TickerEntry[]>();
  for (const e of rawTickerMap as TickerEntry[]) {
    const arr = groups.get(e.name) ?? [];
    arr.push(e);
    groups.set(e.name, arr);
  }
  return groups;
}

async function getLlmTitles(publisherName: string, studioNames: string[]): Promise<string[]> {
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const studios = [...new Set(studioNames)].slice(0, 12).join(', ');

  const prompt = `You are a gaming database. List all notable Steam PC games published or developed by ${publisherName} (studios: ${studios}).

Rules:
- Steam PC releases only
- Exclude DLC, soundtracks, demos, tools, and betas
- Include up to 40 titles

Respond with only this JSON (nothing else):
{"games": ["Title 1", "Title 2"]}`;

  const completion = await client.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
    temperature: 0.1,
  });

  const text = completion.choices[0]?.message?.content ?? '';
  try {
    const parsed = JSON.parse(text) as { games?: unknown };
    if (Array.isArray(parsed.games)) {
      return (parsed.games as unknown[])
        .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
        .map((g: string) => g.trim());
    }
  } catch { /* fall through */ }
  return [];
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function findAppId(title: string): Promise<{ appId: number; name: string } | null> {
  try {
    const results = await searchGames(title);
    if (!results.length) return null;

    const n = norm(title);
    const exact = results.find(r => norm(r.name) === n);
    if (exact) return { appId: exact.appId, name: exact.name };

    const partial = results.find(r => {
      const rn = norm(r.name);
      return rn.startsWith(n) || n.startsWith(rn) || (n.length > 5 && rn.includes(n)) || (rn.length > 5 && n.includes(rn));
    });
    return partial ? { appId: partial.appId, name: partial.name } : null;
  } catch {
    return null;
  }
}

async function fetchPlayers(appId: number): Promise<number> {
  try {
    const { data } = await axios.get(
      `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}&key=${process.env.STEAM_API_KEY}`,
      { timeout: 6000 }
    );
    return (data?.response?.player_count as number | undefined) ?? 0;
  } catch {
    return 0;
  }
}

export function isSeedRunning(): boolean {
  return seeding;
}

export async function llmSeedAllPublishers(): Promise<void> {
  if (seeding) {
    console.log('[llm-seed] Already running — skipped');
    return;
  }
  seeding = true;

  const groups = buildGroups();
  console.log(`[llm-seed] Starting — ${groups.size} publishers`);

  for (const [publisherName, aliases] of groups) {
    try {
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

      const studioNames = aliases.map(a => a.steamName);
      const titles = await getLlmTitles(publisherName, studioNames);
      console.log(`[llm-seed] ${publisherName}: LLM returned ${titles.length} titles`);

      if (!titles.length) { await sleep(800); continue; }

      let synced = 0;
      const BATCH = 3;

      for (let i = 0; i < titles.length; i += BATCH) {
        const batch = titles.slice(i, i + BATCH);

        const appResults = await Promise.allSettled(batch.map(t => findAppId(t)));
        const apps = appResults
          .filter((r): r is PromiseFulfilledResult<{ appId: number; name: string } | null> =>
            r.status === 'fulfilled')
          .map(r => r.value)
          .filter((v): v is { appId: number; name: string } => v !== null);

        if (!apps.length) { await sleep(400); continue; }

        const countResults = await Promise.allSettled(apps.map(a => fetchPlayers(a.appId)));

        for (let j = 0; j < apps.length; j++) {
          const { appId, name } = apps[j];
          const players = countResults[j].status === 'fulfilled'
            ? (countResults[j] as PromiseFulfilledResult<number>).value
            : 0;
          try {
            await prisma.game.upsert({
              where: { appId },
              update: { name, publisherId: pub.id, currentPlayers: players },
              create: { appId, name, publisherId: pub.id, currentPlayers: players, genreTags: [] },
            });
            synced++;
          } catch { /* skip on conflict */ }
        }

        await sleep(500);
      }

      console.log(`[llm-seed] ${publisherName}: ${synced} games upserted`);
    } catch (err) {
      console.error(`[llm-seed] ${publisherName}: failed —`, err);
    }

    // Pace between publishers — respects Groq 30 req/min limit
    await sleep(1200);
  }

  seeding = false;
  console.log('[llm-seed] Complete');
}
