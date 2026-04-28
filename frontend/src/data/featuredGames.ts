export interface FeaturedGame {
  appId: number;
  name: string;
  publisher: string;
  ticker: string;
  exchange: string;
}

export const FEATURED_GAMES: FeaturedGame[] = [
  {
    appId: 271590,
    name: 'Grand Theft Auto V',
    publisher: 'Rockstar Games',
    ticker: 'TTWO',
    exchange: 'NASDAQ',
  },
  {
    appId: 1172470,
    name: 'Apex Legends',
    publisher: 'Electronic Arts',
    ticker: 'EA',
    exchange: 'NASDAQ',
  },
  {
    appId: 1593500,
    name: 'God of War',
    publisher: 'Sony Interactive Entertainment',
    ticker: 'SONY',
    exchange: 'NYSE',
  },
  {
    appId: 1240440,
    name: 'Halo Infinite',
    publisher: 'Xbox Game Studios',
    ticker: 'MSFT',
    exchange: 'NASDAQ',
  },
  {
    appId: 990080,
    name: 'Hogwarts Legacy',
    publisher: 'Warner Bros. Games',
    ticker: 'WBD',
    exchange: 'NASDAQ',
  },
  {
    appId: 1245620,
    name: 'Elden Ring',
    publisher: 'FromSoftware / Kadokawa',
    ticker: 'KDKWY',
    exchange: 'OTC',
  },
  {
    appId: 1091500,
    name: 'Cyberpunk 2077',
    publisher: 'CD Projekt',
    ticker: 'OTGLY',
    exchange: 'OTC',
  },
  {
    appId: 1174180,
    name: 'Red Dead Redemption 2',
    publisher: 'Rockstar Games',
    ticker: 'TTWO',
    exchange: 'NASDAQ',
  },
  {
    appId: 1151640,
    name: 'Horizon Zero Dawn',
    publisher: 'Sony Interactive Entertainment',
    ticker: 'SONY',
    exchange: 'NYSE',
  },
];

export function steamHeaderUrl(appId: number): string {
  return `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/header.jpg`;
}
