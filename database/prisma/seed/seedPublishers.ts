import prisma from '../../client';
import tickerMapData from '../../../backend/src/utils/tickerMap.json';

interface TickerEntry {
  steamName: string;
  name: string;
  ticker: string | null;
  exchange: string | null;
  isPrivate: boolean;
}

async function main() {
  console.log('Seeding publishers...');
  for (const entry of tickerMapData as TickerEntry[]) {
    await prisma.publisher.upsert({
      where: { name: entry.name },
      update: {
        steamName: entry.steamName,
        ticker: entry.ticker,
        exchange: entry.exchange,
        isPrivate: entry.isPrivate,
      },
      create: {
        name: entry.name,
        steamName: entry.steamName,
        ticker: entry.ticker,
        exchange: entry.exchange,
        isPrivate: entry.isPrivate,
      },
    });
  }
  console.log(`Seeded ${(tickerMapData as TickerEntry[]).length} publishers.`);
}

main()
  .catch(err => { console.error(err); process.exit(1); })
  .finally(() => prisma.$disconnect());
