import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../../../database/client';

export const reportsRouter = Router();

// GET /api/reports/:publisher — last 5 saved reports for a publisher
reportsRouter.get('/:publisher', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const publisherName = decodeURIComponent(req.params.publisher);

    const pub = await prisma.publisher.findFirst({ where: { name: publisherName } });

    if (!pub) { res.json([]); return; }

    const rows = await prisma.publisherReport.findMany({
      where: { publisherId: pub.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, gameName: true, healthGrade: true, reportJson: true, createdAt: true },
    });

    res.json(rows);
  } catch (err) {
    next(err);
  } finally {
    // no connection to release — Prisma manages pooling
  }
});
