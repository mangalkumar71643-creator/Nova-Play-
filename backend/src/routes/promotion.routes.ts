import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import { claimTask, playerPromotionPage, playerTasks } from "../services/promotionService";
import { claimWeeklyBonus, playerWeeklyBonus, playerWeeklyBonusHistory } from "../services/weeklyBonusService";
import { claimInviteChest, playerInviteBonus, playerInviteRecord } from "../services/inviteBonusService";
import { z } from "zod";

// The app's Promotion page (promotionService.ts).
const router = Router();

/** This server's own address, as agent.routes.ts builds it for invite links (keeps an /api prefix when served under one). */
function baseUrl(req: { get(name: string): string | undefined; protocol: string; originalUrl: string }) {
  const proto = req.get("x-forwarded-proto") ?? req.protocol;
  return `${proto}://${req.get("host")}${req.originalUrl.startsWith("/api/") ? "/api" : ""}`;
}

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

// The New Invitation Bonus page (inviteBonusService.ts).
router.get(
  "/invite-bonus",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await playerInviteBonus(req.user!.userId, baseUrl(req)));
  })
);

router.post(
  "/invite-bonus/claim",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { people } = z.object({ people: z.number().int().min(1).max(10_000_000) }).parse(req.body);
    res.json(await claimInviteChest(req.user!.userId, people));
  })
);

router.get(
  "/invite-bonus/record",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await playerInviteRecord(req.user!.userId));
  })
);

export default router;
