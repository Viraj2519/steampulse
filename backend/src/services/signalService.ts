import prisma from '../../../database/client';
import { Prisma } from '../../generated/prisma/client';

export type SignalType = 'player_count' | 'rsi' | 'sentiment_score';

export async function recordSignal(
  publisherId: number,
  signalType: SignalType,
  value: number,
  metadata?: Record<string, unknown>,
): Promise<void> {
  try {
    await prisma.signalHistory.create({
      data: {
        publisherId,
        signalType,
        value,
        metadata: metadata !== undefined ? (metadata as unknown as Prisma.InputJsonValue) : undefined,
      },
    });
  } finally {}
}

export async function getSignalHistory(
  publisherId: number,
  signalType: SignalType,
  days = 30,
): Promise<{ timestamp: Date; value: number }[]> {
  const since = new Date(Date.now() - days * 86400 * 1000);
  try {
    return await prisma.signalHistory.findMany({
      where: { publisherId, signalType, timestamp: { gte: since } },
      orderBy: { timestamp: 'asc' },
      select: { timestamp: true, value: true },
    });
  } finally {}
}
