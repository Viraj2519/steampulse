export type SourceTier = 'esrb' | 'uspto' | 'court' | 'dev' | 'journalist' | 'forum' | 'chan';
export type ClaimType = 'sequel' | 'dlc' | 'port' | 'acquisition' | 'cancellation' | 'other';
export type LeakStatus = 'active' | 'confirmed' | 'denied' | 'expired';

export interface LeakRecord {
  id: number;
  publisherId: number | null;
  externalId: string;
  claimType: ClaimType;
  claimSpecificity: number;
  summary: string;
  sourceId: string;
  sourceTier: SourceTier;
  confidence: number;
  corrobCount: number;
  status: LeakStatus;
  publishedAt: string;
  confirmedAt: string | null;
  createdAt: string;
}

export interface IngestLeakPayload {
  publisher: string;
  externalId: string;
  rawText: string;
  sourceId: string;
  sourceTier: SourceTier;
  publishedAt: string;
}

export interface UpdateLeakStatusPayload {
  status: LeakStatus;
}

export interface ActiveLeakSummary {
  claimType: ClaimType;
  summary: string;
  confidence: number;
  sourceTier: SourceTier;
  publishedAt: string;
}
