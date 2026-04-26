export interface SteamSearchResult {
  appId: number;
  name: string;
  headerImage: string;
}

export interface SteamPatch {
  id: string;
  title: string;
  url: string;
  date: number;
  feedName: string;
}

export interface PublisherInfo {
  publisher: string;
  ticker: string | null;
  exchange: string | null;
  isPrivate: boolean;
}

export interface SteamGameDetails {
  appId: number;
  name: string;
  developer: string;
  publisher: string;
  reviewScore: number;
  reviewCount: number;
  reviewScoreDesc: string;
  patches: SteamPatch[];
  playerCountDelta: number | null;
  currentPlayers: number;
  publisherInfo: PublisherInfo | null;
}
