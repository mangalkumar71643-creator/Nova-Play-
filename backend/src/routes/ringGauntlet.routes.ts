import { Router } from "express";
import { z } from "zod";
import { ApiError, asyncHandler } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import { cashOutRingBoard, getMyCurrentRingBoard, getMyRingBoardHistory, getRingBoardConfig, partCashOutRingBoard, spinRingBoard } from "../services/ringBoardService";
import {
  OLD_RULES_MESSAGE,
  advanceRingGauntletRound,
  cashOutRingGauntletRound,
  getMyCurrentRingGauntletRound,
  getMyRingGauntletHistory,
  getRingGauntletConfig,
  partCashOutRingGauntletRound,
} from "../services/ringGauntletService";

const router = Router();
const roundIdSchema = z.object({ roundId: z.string().min(1) });
const limitOf = (value: unknown) => Math.min(Number(value) || 30, 100);

// ---------- the rules of Vortex (app 1.0.161 on) ----------

router.get("/v2/config", (_req, res) => {
  res.json(getRingBoardConfig());
});

router.get(
  "/v2/current",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getMyCurrentRingBoard(req.user!.userId));
  })
);

router.get(
  "/v2/history",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getMyRingBoardHistory(req.user!.userId, limitOf(req.query.limit)));
  })
);

const spinSchema = z.object({ stake: z.number().positive() });

router.post(
  "/v2/spin",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { stake } = spinSchema.parse(req.body);
    res.json(await spinRingBoard(req.user!.userId, stake));
  })
);

router.post(
  "/v2/cashout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { roundId } = roundIdSchema.parse(req.body);
    res.json(await cashOutRingBoard(req.user!.userId, roundId));
  })
);

router.post(
  "/v2/part-cashout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { roundId } = roundIdSchema.parse(req.body);
    res.json(await partCashOutRingBoard(req.user!.userId, roundId));
  })
);

// ---------- the old rules (apps up to 1.0.160; see ringGauntletService.ts) ----------

router.get("/config", (_req, res) => {
  res.json(getRingGauntletConfig());
});

router.get(
  "/current",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getMyCurrentRingGauntletRound(req.user!.userId));
  })
);

router.get(
  "/my-history",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getMyRingGauntletHistory(req.user!.userId, limitOf(req.query.limit)));
  })
);

router.post(
  "/advance",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { roundId } = roundIdSchema.parse(req.body);
    res.json(await advanceRingGauntletRound(req.user!.userId, roundId));
  })
);

router.post(
  "/cashout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { roundId } = roundIdSchema.parse(req.body);
    res.json(await cashOutRingGauntletRound(req.user!.userId, roundId));
  })
);

router.post(
  "/part-cashout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { roundId } = roundIdSchema.parse(req.body);
    res.json(await partCashOutRingGauntletRound(req.user!.userId, roundId));
  })
);

const noNewRounds = asyncHandler(async () => {
  throw new ApiError(426, OLD_RULES_MESSAGE);
});
router.post("/start", requireAuth, noNewRounds);
router.post("/auto", requireAuth, noNewRounds);

export default router;
