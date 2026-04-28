export interface SteamSearchResult {
  appId: number;
  name: string;
  headerImage: string;
}

export interface DlcEntry {
  appId: number;
  name: string;
  publisher?: string;
  publisherInfo?: PublisherInfo | null;
}

export interface BundleApp {
  appId: number;
  name: string;
}

export interface BundleEntry {
  packageId: number;
  name: string;
  apps: BundleApp[];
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
  shortDesc: string;
  developer: string;
  publisher: string;
  reviewScore: number;
  reviewCount: number;
  reviewScoreDesc: string;
  patches: SteamPatch[];
  dlc: DlcEntry[];
  playerCountDelta: number | null;
  currentPlayers: number;
  publisherInfo: PublisherInfo | null;
  type: string;
  parentGame: { appId: number; name: string } | null;
  bundles: BundleEntry[];
}
