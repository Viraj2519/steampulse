import prisma from '../../../database/client';

export async function getStoredPlayerCount(appId: number): Promise<number | null> {
  try {
    const game = await prisma.game.findUnique({ where: { appId } });
    return game?.currentPlayers ?? null;
  } finally {
    // connection returned to pool
  }
}

export async function upsertGame(
  appId: number,
  name: string,
  publisherId: number | null,
  currentPlayers: number
): Promise<void> {
  try {
    const existing = await prisma.game.findUnique({ where: { appId } });

    if (!existing) {
      await prisma.game.create({
        data: { appId, name, publisherId, currentPlayers, genreTags: [] },
      });
      return;
    }

    // Only refresh the baseline player count after 24 hours so the delta
    // reflects a real daily trend rather than resetting every request.
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const shouldRefreshPlayers = existing.updatedAt < oneDayAgo;

    await prisma.game.update({
      where: { appId },
      data: {
        name,
        ...(publisherId !== null ? { publisherId } : {}),
        ...(shouldRefreshPlayers ? { currentPlayers } : {}),
      },
    });
  } finally {
    // connection returned to pool
  }
}
