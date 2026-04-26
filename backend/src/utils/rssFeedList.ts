export interface RssFeed {
  name: string;
  url: string;
}

export const RSS_FEEDS: RssFeed[] = [
  { name: 'IGN',                 url: 'https://feeds.feedburner.com/ign/all' },
  { name: 'Eurogamer',           url: 'https://www.eurogamer.net/?format=rss' },
  { name: 'Rock Paper Shotgun',  url: 'https://www.rockpapershotgun.com/feed' },
  { name: 'PCGamer',             url: 'https://www.pcgamer.com/rss/' },
  { name: 'Video Games Chronicle', url: 'https://www.videogameschronicle.com/feed/' },
  { name: 'GamesIndustry.biz',   url: 'https://www.gamesindustry.biz/feed/rss' },
  { name: 'Kotaku',              url: 'https://kotaku.com/rss' },
];
