import { Router } from "express";
import { z } from "zod";
import { ApiError, asyncHandler } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import { prisma } from "../db/prismaClient";
import { CLIENT_SEED_PATTERN } from "../utils/rng";
import {
  getFairnessStatus,
  listRevealedSeeds,
  rotateServerSeed,
  setClientSeed,
} from "../services/fairnessService";

const router = Router();

router.get(
  "/fairness",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getFairnessStatus(req.user!.userId));
  })
);

const clientSeedSchema = z.object({ clientSeed: z.string().trim().regex(CLIENT_SEED_PATTERN, "Use 1-64 letters, numbers, - or _ for the client seed.") });
router.put(
  "/fairness/client-seed",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { clientSeed } = clientSeedSchema.parse(req.body);
    res.json(await setClientSeed(req.user!.userId, clientSeed));
  })
);

router.post(
  "/fairness/rotate",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await rotateServerSeed(req.user!.userId));
  })
);

router.get(
  "/fairness/history",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await listRevealedSeeds(req.user!.userId));
  })
);

router.get(
  "/daily-bonus/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.userId },
      select: { dailyStreak: true, lastDailyClaimAt: true },
    });
    // The daily bonus is switched off (it paid cash to any new account, self-excluded players too): the app reads this
    // with the wallet, so it still answers, as "nothing to claim".
    res.json({ ...user, claimedToday: true, available: false });
  })
);

router.post(
  "/daily-bonus/claim",
  requireAuth,
  asyncHandler(async (req, res) => {
    void req;
    throw new ApiError(410, "The daily bonus is not available.");
  })
);

export default router;
