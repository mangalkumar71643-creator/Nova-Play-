import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import { getBullWheelConfig, getMyBullWheelHistory, spinBullWheel } from "../services/bullWheelService";

const router = Router();

router.get("/config", (_req, res) => {
  res.json(getBullWheelConfig());
});

router.get(
  "/my-history",
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    res.json(await getMyBullWheelHistory(req.user!.userId, limit));
  })
);

const spinSchema = z.object({ betSize: z.number().positive(), betLevel: z.number().int().positive() });

router.post(
  "/spin",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { betSize, betLevel } = spinSchema.parse(req.body);
    res.status(201).json(await spinBullWheel(req.user!.userId, betSize, betLevel));
  })
);

export default router;
