import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import { prisma } from "../db/prismaClient";

const router = Router();

const limitsSchema = z.object({
  depositLimitDaily: z.number().positive().nullable().optional(),
  depositLimitWeekly: z.number().positive().nullable().optional(),
  depositLimitMonthly: z.number().positive().nullable().optional(),
});

router.put(
  "/deposit-limits",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = limitsSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: input,
      select: {
        depositLimitDaily: true,
        depositLimitWeekly: true,
        depositLimitMonthly: true,
      },
    });
    res.json(user);
  })
);

// Ten years at most; a longer wish is a permanent exclusion for the support team to set up.
const selfExclusionSchema = z.object({
  days: z.number().int().positive().max(3650),
});

router.post(
  "/self-exclude",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { days } = selfExclusionSchema.parse(req.body);
    const until = new Date();
    until.setDate(until.getDate() + days);

    // An exclusion can only be made longer, never shorter: a player already excluded keeps the later end date
    // (an exclusion with no end date stays without one).
    const current = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.userId }, select: { isSelfExcluded: true, selfExclusionUntil: true } });
    const active = current.isSelfExcluded && (!current.selfExclusionUntil || current.selfExclusionUntil > new Date());
    if (active && !current.selfExclusionUntil) {
      res.json({ isSelfExcluded: true, selfExclusionUntil: null });
      return;
    }
    const finalUntil = active && current.selfExclusionUntil && current.selfExclusionUntil > until ? current.selfExclusionUntil : until;

    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: { isSelfExcluded: true, selfExclusionUntil: finalUntil },
      select: { isSelfExcluded: true, selfExclusionUntil: true },
    });
    res.json(user);
  })
);

export default router;
