// BigInt не сериализуется в JSON по умолчанию — преобразуем в число
// eslint-disable-next-line no-extend-native
(BigInt.prototype as unknown as Record<string, unknown>).toJSON = function () {
  return Number(this);
};

import { Router, Request, Response } from 'express';
import prisma from './db.js';

const router = Router();

// ── GET /api/profiles — все профили ──
router.get('/profiles', async (_req: Request, res: Response) => {
  try {
    const profiles = await prisma.profile.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: profiles });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Неизвестная ошибка';
    console.error('❌ Ошибка получения профилей:', message);
    res.status(500).json({ success: false, error: message });
  }
});

router.get('/profiles/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  try {
    const rec = await prisma.recognitionHistory.findUnique({
      where: {id},
    });

     return res.json({
      success: true,
      data: rec,
    });
  } catch (err) {
      const message = err instanceof Error ? err.message : 'Неизвестная ошибка';
      console.error('❌ Ошибка получения истории:', message);
      res.status(500).json({ success: false, error: message });
  }
})

// ── GET /api/history — история распознаваний (с пагинацией) ──
router.get('/history', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.recognitionHistory.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { profile: true },
      }),
      prisma.recognitionHistory.count(),
    ]);

    res.json({
      success: true,
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Неизвестная ошибка';
    console.error('❌ Ошибка получения истории:', message);
    res.status(500).json({ success: false, error: message });
  }
});

export default router;
