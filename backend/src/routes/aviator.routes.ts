import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import {
  cashOutAviatorBet,
  getAviatorConfig,
  getCurrentRoundView,
  getHistory,
  getMyBets,
  getMyCurrentBet,
  getRoundBets,
  getRoundInfo,
  getTopBets,
  getTopRounds,
  placeAviatorBet,
} from "../services/aviatorService";

const router = Router();

router.get("/config", (_req, res) => {
  res.json(getAviatorConfig());
});

router.get(
  "/current",
  asyncHandler(async (_req, res) => {
    res.json(await getCurrentRoundView());
  })
);

router.get(
  "/history",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    res.json(await getHistory(limit));
  })
);

const betSchema = z.object({
  amount: z.number().positive(),
  autoCashoutAt: z.number().min(1.01).max(1_000_000).optional(),
});

router.post(
  "/bet",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { amount, autoCashoutAt } = betSchema.parse(req.body);
    const bet = await placeAviatorBet(req.user!.userId, amount, autoCashoutAt);
    res.status(201).json(bet);
  })
);

const cashoutSchema = z.object({
  betId: z.string().min(1),
});

router.post(
  "/cashout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { betId } = cashoutSchema.parse(req.body);
    res.json(await cashOutAviatorBet(req.user!.userId, betId));
  })
);

router.get(
  "/my-current-bet",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getMyCurrentBet(req.user!.userId));
  })
);

router.get(
  "/my-bets",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getMyBets(req.user!.userId));
  })
);

router.get(
  "/round-bets",
  requireAuth,
  asyncHandler(async (req, res) => {
    const periodNumber = z.string().min(1).parse(req.query.periodNumber);
    const limit = Math.min(Number(req.query.limit) || 100, 200);
    res.json(await getRoundBets(periodNumber, limit));
  })
);

const topPeriod = z.enum(["day", "month", "year"]);

router.get(
  "/top-bets",
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const { sort, period } = z.object({ sort: z.enum(["x", "win"]).optional(), period: topPeriod.optional() }).parse(req.query);
    res.json(await getTopBets(limit, sort, period));
  })
);

router.get(
  "/top-rounds",
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    res.json(await getTopRounds(limit, topPeriod.optional().parse(req.query.period)));
  })
);

router.get(
  "/round/:periodNumber",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getRoundInfo(req.params.periodNumber));
  })
);

export default router;
