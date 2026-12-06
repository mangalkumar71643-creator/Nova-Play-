import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import { claimTask, playerPromotionPage, playerTasks } from "../services/promotionService";
import { claimWeeklyBonus, playerWeeklyBonus, playerWeeklyBonusHistory } from "../services/weeklyBonusService";

// The app's Promotion page (promotionService.ts).
const router = Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await playerPromotionPage());
  })
);

router.get(
  "/tasks",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await playerTasks(req.user!.userId));
  })
);

router.post(
  "/tasks/:taskId/claim",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await claimTask(req.user!.userId, req.params.taskId));
  })
);

// The Weekly Deposit Bonus page (weeklyBonusService.ts).
router.get(
  "/weekly-bonus",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await playerWeeklyBonus(req.user!.userId));
  })
);

router.post(
  "/weekly-bonus/claim",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await claimWeeklyBonus(req.user!.userId));
  })
);

router.get(
  "/weekly-bonus/history",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await playerWeeklyBonusHistory(req.user!.userId));
  })
);

export default router;
