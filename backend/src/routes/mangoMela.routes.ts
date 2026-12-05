import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import { getMangoMelaConfig, getMyMangoMelaHistory, spinMangoMela } from "../services/mangoMelaService";

const router = Router();

router.get("/config", (_req, res) => {
  res.json(getMangoMelaConfig());
});

router.get(
  "/my-history",
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    res.json(await getMyMangoMelaHistory(req.user!.userId, limit));
  })
);

const spinSchema = z.object({ coinValue: z.number().positive(), betLevel: z.number().int().positive(), buy: z.boolean().optional() });

router.post(
  "/spin",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { coinValue, betLevel, buy } = spinSchema.parse(req.body);
    res.status(201).json(await spinMangoMela(req.user!.userId, coinValue, betLevel, buy === true));
  })
);

export default router;
