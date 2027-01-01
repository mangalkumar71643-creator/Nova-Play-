import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { asyncHandler, ApiError } from "../middleware/errorHandler";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { prisma } from "../db/prismaClient";
import { env } from "../config/env";
import { completeDeposit, depositNumberOf, depositUtrOf, reverseDeposit, withdrawableOf } from "../services/depositService";
import {
  DEFAULT_DEPOSIT_AMOUNTS,
  getDepositAmounts,
  getDepositBonusView,
  MAX_BONUS_PERCENT,
  MAX_BONUS_TIERS,
  MAX_DEPOSIT_AMOUNTS,
  MAX_TIER_AMOUNT,
  setDepositAmounts,
  setDepositBonusConfig,
  getDepositOffer,
  setDepositOffer,
  MAX_OFFER_STAGES,
  MAX_OFFER_TIERS,
} from "../services/depositBonusService";
import { getAutoPayoutSettings, MAX_AUTO_PAYOUT_MAX, setAutoPayoutSettings } from "../services/autoPayoutService";
import { getPromotionConfig, MAX_TASKS, setPromotionConfig, TASK_CATEGORIES, TILE_CATALOG, type TileKey } from "../services/promotionService";
import { addPasskey, panelPasskeys, passkeyOptions, removePasskey } from "../services/passkeyService";
import { passkeySavedSchema } from "../services/passkeySchemas";
import { adminSignupBonus, assertDepositsOffForBonus, freeBonusBank, getSignupBonusConfig, MAX_SIGNUP_BONUS, setSignupBonusConfig, stopSignupBonus } from "../services/signupBonusService";
import { adminInviteBonus, MAX_INVITE_PEOPLE, MAX_INVITE_TIERS, setInviteBonusConfig } from "../services/inviteBonusService";
import { adminDepositBanner, setDepositBannerConfig } from "../services/depositBannerService";
import { adminWeeklyBonus, MAX_WEEKLY_DEPOSIT, MAX_WEEKLY_TIERS, setWeeklyBonusConfig } from "../services/weeklyBonusService";
import { adminSetPlayerPassword, adminIssueResetCode, listPasswordResetRequests } from "../services/authService";
import { claimSmsForGateway, reportSmsResult, smsGatewayStatus } from "../services/smsGatewayService";
import { notifyBonus, notifyDeposit, notifyWithdrawalRefund, sendBroadcast, sendToPlayer, sentMessages } from "../services/playerNotificationService";
import { adminAgentDetail, adminAgentOverview } from "../services/agentService";
import { balanceMismatches, fixBalanceToLedger, getProblems, resolveStuckDeposit, restoreAllProblems, setProblemHidden, playerDetails, hiddenDepositIds, STUCK_DEPOSIT_MINUTES } from "../services/problemsService";
import { deletePlayer, deletePlayerCheck } from "../services/deletePlayerService";
import { getPlayerReport } from "../services/playerReportService";
import { countSubscriptions, getVapidPublicKey, notifyAdmins, recentAlerts, removeSubscription, saveSubscription } from "../services/adminAlertService";
import { PROVIDER as STOCKPAY_PROVIDER, STOCKPAY_PROVIDERS } from "../services/stockpayService";
import * as rupayex from "../services/rupayexService";
import * as gateways from "../services/gatewayService";
import sunpay from "../services/sunpayService";
import * as eventPacks from "../services/eventPacksService";
import { GATEWAY_KEYS, type GatewayKey } from "../services/gatewayChoice";
import { LOTTERY_RTP } from "../services/lotteryHouse";
import { FAST2SMS_ROUTES, fast2SmsFromEnv } from "../services/smsService";
import { INTEGRATION_FIELDS, integration, integrationView, saveIntegrationSettings } from "../services/integrationSettings";
import { assertCanTransact, assertWithinDepositLimits } from "../services/responsibleGamblingService";
import { gameCatalog, getGameBets, getGameReport, getGamesOverview } from "../services/gameReportService";
import * as winGoService from "../services/winGoService";
import * as aviatorService from "../services/aviatorService";
import { getChickenRoadConfig } from "../services/chickenRoadService";
import { getMinesConfig } from "../services/minesService";
import * as popupService from "../services/popupService";
import * as customPageService from "../services/customPageService";
import * as giftCodeService from "../services/giftCodeService";
import { getAppVersionSettings, getGameSettings, getSupportTelegramUrl, MAX_MAX_PAYOUT, MIN_MAX_PAYOUT, newerVersion, SERVED_APK_VERSION, setAppDownloadUrl, setLatestAppVersion, setMaxPayout, setSupportTelegramUrl } from "../services/settingsService";
import { SOLO_GAME_KEYS, listSoloRules, setSoloRules } from "../services/soloRuleService";
import { MAX_RTP_PERCENT, MIN_RTP_PERCENT, RTP_GAMES, RTP_GROUPS, listRtpControl, setRtpControl } from "../services/rtpControl";

/** A player UID: a positive whole number that fits the database column (a bigger one made a 500). */
const isUid = (n: number) => Number.isInteger(n) && n > 0 && n <= 2147483647;

const router = Router();
router.use(requireAuth, requireAdmin);

const userSummarySelect = { firstName: true, lastName: true, uid: true, email: true, phone: true } as const;

// --- Users / KYC / reports ---

router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
    // A player id as shown in the panel ("U48128") or just its digits finds that player by UID.
    const uidDigits = /^u?(\d{1,10})$/i.exec(search)?.[1];
    const uid = uidDigits ? Number(uidDigits) : NaN;
    const where: Prisma.UserWhereInput = search
      ? {
          deletedAt: null,
          OR: [
            { email: { contains: search, mode: "insensitive" } },
            { phone: { contains: search } },
            { firstName: { contains: search, mode: "insensitive" } },
            { lastName: { contains: search, mode: "insensitive" } },
            ...(Number.isSafeInteger(uid) && uid <= 2147483647 ? [{ uid }] : []),
          ],
        }
      : { deletedAt: null };
    // ?page= asks for one page ({ users, total }); without it the first 200 as a plain list (the dashboard's table).
    const paged = req.query.page !== undefined;
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10));
    const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        // The id too: with the same time two players could swap places between two pages.
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          uid: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true,
          kycStatus: true,
          isSelfExcluded: true,
          isBanned: true,
          banReason: true,
          bannedAt: true,
          role: true,
          createdAt: true,
          wallet: { select: { balance: true, currency: true } },
        },
        skip: paged ? (page - 1) * pageSize : 0,
        take: paged ? pageSize : 200,
      }),
      paged ? prisma.user.count({ where }) : Promise.resolve(0),
    ]);
    res.json(paged ? { users, total } : users);
  })
);

const kycDecisionSchema = z.object({ status: z.enum(["APPROVED", "REJECTED"]) });
router.patch(
  "/kyc/:userId",
  asyncHandler(async (req, res) => {
    const { status } = kycDecisionSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.params.userId },
      data: { kycStatus: status },
      select: { id: true, kycStatus: true },
    });
    res.json(user);
  })
);

const banSchema = z.object({ reason: z.string().trim().min(1).max(500) });
router.patch(
  "/users/:userId/ban",
  asyncHandler(async (req, res) => {
    const { reason } = banSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.params.userId },
      data: { isBanned: true, banReason: reason, bannedAt: new Date() },
      select: { id: true, isBanned: true, banReason: true, bannedAt: true },
    });
    res.json(user);
  })
);

router.patch(
  "/users/:userId/unban",
  asyncHandler(async (req, res) => {
    const user = await prisma.user.update({
      where: { id: req.params.userId },
      data: { isBanned: false, banReason: null, bannedAt: null },
      select: { id: true, isBanned: true },
    });
    res.json(user);
  })
);

// Delete for good: first what the admin should know (balance, money on its way), then the delete itself.
router.get(
  "/users/:userId/delete-check",
  asyncHandler(async (req, res) => {
    res.json(await deletePlayerCheck(req.params.userId));
  })
);

const deletePlayerSchema = z.object({ balance: z.number() });
router.post(
  "/users/:userId/delete",
  asyncHandler(async (req, res) => {
    const { balance } = deletePlayerSchema.parse(req.body);
    res.json(await deletePlayer(req.params.userId, balance));
  })
);

router.get(
  "/dashboard-summary",
  asyncHandler(async (_req, res) => {
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      newUsers7d,
      newUsersPrev7d,
      weeks,
      totalDeposit,
      deposit7d,
      totalWithdrawal,
      withdrawal7d,
      activePlayerRows,
      playerBalances,
      pendingWithdrawals,
    ] = await Promise.all([
        prisma.user.count({ where: { deletedAt: null } }),
        prisma.user.count({ where: { deletedAt: null, createdAt: { gte: weekAgo } } }),
        prisma.user.count({ where: { deletedAt: null, createdAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
        // The week before (for the "up / down" on the cards), and the games' own result: stakes minus winnings and
        // refunds, the same sum as "Game profit" in Reports.
        prisma.$queryRaw<{ depositPrev: unknown; withdrawalPrev: unknown; revenue: unknown; revenueWeek: unknown; revenuePrev: unknown; staked: unknown }[]>`
          WITH t AS (
            SELECT type, amount, "reversedAt", "createdAt",
                   CASE WHEN type IN ('GAME_STAKE', 'BET_STAKE') THEN amount
                        WHEN type IN ('GAME_PAYOUT', 'BET_PAYOUT', 'BET_REFUND') THEN -amount ELSE 0 END AS won
            FROM "Transaction" WHERE status = 'COMPLETED'
          )
          SELECT COALESCE(SUM(amount) FILTER (WHERE type = 'DEPOSIT' AND "reversedAt" IS NULL AND "createdAt" >= ${twoWeeksAgo} AND "createdAt" < ${weekAgo}), 0) AS "depositPrev",
                 COALESCE(SUM(amount) FILTER (WHERE type = 'WITHDRAWAL' AND "createdAt" >= ${twoWeeksAgo} AND "createdAt" < ${weekAgo}), 0) AS "withdrawalPrev",
                 COALESCE(SUM(won), 0) AS revenue,
                 COALESCE(SUM(won) FILTER (WHERE "createdAt" >= ${weekAgo}), 0) AS "revenueWeek",
                 COALESCE(SUM(won) FILTER (WHERE "createdAt" >= ${twoWeeksAgo} AND "createdAt" < ${weekAgo}), 0) AS "revenuePrev",
                 COALESCE(SUM(amount) FILTER (WHERE type IN ('GAME_STAKE', 'BET_STAKE')), 0) AS staked
          FROM t`,
        prisma.transaction.aggregate({ where: { type: "DEPOSIT", status: "COMPLETED", reversedAt: null }, _sum: { amount: true } }),
        prisma.transaction.aggregate({
          where: { type: "DEPOSIT", status: "COMPLETED", reversedAt: null, createdAt: { gte: weekAgo } },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({ where: { type: "WITHDRAWAL", status: "COMPLETED" }, _sum: { amount: true } }),
        prisma.transaction.aggregate({
          where: { type: "WITHDRAWAL", status: "COMPLETED", createdAt: { gte: weekAgo } },
          _sum: { amount: true },
        }),
        // "Active" = staked something (a sports bet or any game round) in the last 24h.
        prisma.transaction.findMany({
          where: { type: { in: ["GAME_STAKE", "BET_STAKE"] }, createdAt: { gte: dayAgo }, user: { deletedAt: null } },
          distinct: ["userId"],
          select: { userId: true },
        }),
        prisma.wallet.aggregate({ _sum: { balance: true } }),
        // Already deducted from wallets when requested, but not paid out yet.
        prisma.transaction.aggregate({ where: { type: "WITHDRAWAL", status: "PENDING" }, _sum: { amount: true } }),
      ]);

    const playerBalanceTotal = Number(playerBalances._sum.balance ?? 0);
    const pendingWithdrawalTotal = Number(pendingWithdrawals._sum.amount ?? 0);

    res.json({
      totalUsers,
      newUsersLast7Days: newUsers7d,
      totalDeposit: totalDeposit._sum.amount ?? 0,
      depositLast7Days: deposit7d._sum.amount ?? 0,
      totalWithdrawal: totalWithdrawal._sum.amount ?? 0,
      withdrawalLast7Days: withdrawal7d._sum.amount ?? 0,
      newUsersPrev7Days: newUsersPrev7d,
      depositPrev7Days: Number(weeks[0]?.depositPrev ?? 0),
      withdrawalPrev7Days: Number(weeks[0]?.withdrawalPrev ?? 0),
      totalRevenue: Number(weeks[0]?.revenue ?? 0),
      revenueLast7Days: Number(weeks[0]?.revenueWeek ?? 0),
      revenuePrev7Days: Number(weeks[0]?.revenuePrev ?? 0),
      totalStaked: Number(weeks[0]?.staked ?? 0),
      activePlayers: activePlayerRows.length,
      playerBalanceTotal,
      pendingWithdrawalTotal,
      // What the house would have to pay if every player cashed out now.
      owedToPlayers: playerBalanceTotal + pendingWithdrawalTotal,
    });
  })
);

/**
 * The Dashboard's chart: money in, money out, the games' result (revenue) and
 * new players for each of the last days (India time, up to 400 for the "1Y"
 * view), every day listed even when nothing happened. Counts the same rows as
 * the totals above.
 */
router.get(
  "/dashboard-trend",
  asyncHandler(async (req, res) => {
    const days = Math.min(400, Math.max(7, Math.floor(Number(req.query.days)) || 14));
    const since = Prisma.sql`(date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') - make_interval(days => ${days - 1}::int)) AT TIME ZONE 'Asia/Kolkata' AT TIME ZONE 'UTC'`;
    const [money, joined, dayList] = await Promise.all([
      prisma.$queryRaw<{ day: string; deposits: unknown; withdrawals: unknown; revenue: unknown }[]>`
        SELECT to_char(("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day,
               COALESCE(SUM(amount) FILTER (WHERE type = 'DEPOSIT' AND "reversedAt" IS NULL), 0) AS deposits,
               COALESCE(SUM(amount) FILTER (WHERE type = 'WITHDRAWAL'), 0) AS withdrawals,
               COALESCE(SUM(amount) FILTER (WHERE type IN ('GAME_STAKE', 'BET_STAKE')), 0)
                 - COALESCE(SUM(amount) FILTER (WHERE type IN ('GAME_PAYOUT', 'BET_PAYOUT', 'BET_REFUND')), 0) AS revenue
        FROM "Transaction"
        WHERE type IN ('DEPOSIT', 'WITHDRAWAL', 'GAME_STAKE', 'BET_STAKE', 'GAME_PAYOUT', 'BET_PAYOUT', 'BET_REFUND')
          AND status = 'COMPLETED' AND "createdAt" >= ${since}
        GROUP BY 1`,
      prisma.$queryRaw<{ day: string; players: bigint }[]>`
        SELECT to_char(("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day, COUNT(*) AS players
        FROM "User" WHERE "createdAt" >= ${since} AND "deletedAt" IS NULL
        GROUP BY 1`,
      prisma.$queryRaw<{ day: string }[]>`
        SELECT to_char((now() AT TIME ZONE 'Asia/Kolkata')::date - g, 'YYYY-MM-DD') AS day
        FROM generate_series(0, ${days - 1}::int) AS g ORDER BY 1`,
    ]);
    const byDay = new Map(money.map((m) => [m.day, m]));
    const newBy = new Map(joined.map((j) => [j.day, Number(j.players)]));
    res.json({
      days: dayList.map(({ day }) => ({
        day,
        deposits: Number(byDay.get(day)?.deposits ?? 0),
        withdrawals: Number(byDay.get(day)?.withdrawals ?? 0),
        revenue: Number(byDay.get(day)?.revenue ?? 0),
        newPlayers: newBy.get(day) ?? 0,
      })),
    });
  })
);

/**
 * The Dashboard's "Recent activity": the newest accounts, deposits,
 * withdrawals, bonuses and support requests in one list, newest first. `at` is
 * when the row was made (a withdrawal: when the player asked for it). A deposit
 * opened over 30 minutes ago and still unpaid is a warning; younger ones are
 * left out, most of them get paid.
 */
router.get(
  "/recent-activity",
  asyncHandler(async (req, res) => {
    const take = Math.min(50, Math.max(3, Math.floor(Number(req.query.limit)) || 6));
    const who = { select: { uid: true, firstName: true, lastName: true, phone: true } };
    const row = { id: true, amount: true, type: true, status: true, provider: true, createdAt: true, user: who } as const;
    const recent = (where: Prisma.TransactionWhereInput) =>
      prisma.transaction.findMany({ where, orderBy: { createdAt: "desc" }, take, select: row });
    const halfHourAgo = new Date(Date.now() - 30 * 60 * 1000);
    const [users, paidIn, stuck, out, gifts, tickets] = await Promise.all([
      prisma.user.findMany({
        where: { role: "USER", deletedAt: null },
        orderBy: { createdAt: "desc" },
        take,
        select: { id: true, uid: true, firstName: true, lastName: true, phone: true, createdAt: true },
      }),
      recent({ type: "DEPOSIT", status: "COMPLETED", reversedAt: null }),
      recent({ type: "DEPOSIT", status: "PENDING", reversedAt: null, createdAt: { lt: halfHourAgo } }),
      recent({ type: "WITHDRAWAL" }),
      recent({ type: { in: ["BONUS", "DEPOSIT_BONUS"] }, status: "COMPLETED" }),
      prisma.supportTicket.findMany({
        orderBy: { createdAt: "desc" },
        take,
        select: { id: true, topic: true, createdAt: true, user: who },
      }),
    ]);
    const person = (u: { uid: number | null; firstName: string | null; lastName: string | null; phone: string | null }) => ({
      uid: u.uid,
      name: [u.firstName, u.lastName].filter(Boolean).join(" ") || u.phone || "",
    });
    const items = [
      ...users.map((u) => ({ kind: "user", id: u.id, at: u.createdAt, ...person(u) })),
      ...[...paidIn, ...stuck, ...out, ...gifts].map((t) => ({
        kind: t.type === "WITHDRAWAL" ? "withdrawal" : t.type === "DEPOSIT" ? (t.status === "PENDING" ? "stuck" : "deposit") : "bonus",
        id: t.id,
        at: t.createdAt,
        amount: Number(t.amount),
        status: t.status,
        provider: t.type === "DEPOSIT_BONUS" ? "deposit-bonus" : t.provider,
        ...person(t.user),
      })),
      ...tickets.map((t) => ({ kind: "support", id: t.id, at: t.createdAt, topic: t.topic, ...person(t.user) })),
    ];
    items.sort((a, b) => b.at.getTime() - a.at.getTime());
    res.json({ items: items.slice(0, take) });
  })
);

/** The Dashboard's "Server status": this answer proves the server runs, `dbMs` that the database does and how fast. */
router.get(
  "/server-status",
  asyncHandler(async (_req, res) => {
    const start = process.hrtime.bigint();
    await prisma.$queryRaw`SELECT 1`;
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, dbMs: Math.max(1, Math.round(Number(process.hrtime.bigint() - start) / 1e6)), at: new Date() });
  })
);

type DayRow = { day: string; staked: unknown; paid: unknown; bets: bigint; players: bigint };

/**
 * House result from every game, per day (India time): what was staked, what
 * was paid back, and the profit. Built from the GAME_STAKE / GAME_PAYOUT
 * wallet transactions every game writes, so it covers all games at once.
 */
router.get(
  "/reports/daily",
  asyncHandler(async (req, res) => {
    const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
    const rows = await prisma.$queryRaw<DayRow[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day,
             COALESCE(SUM(amount) FILTER (WHERE type = 'GAME_STAKE'), 0) AS staked,
             COALESCE(SUM(amount) FILTER (WHERE type IN ('GAME_PAYOUT', 'BET_REFUND')), 0) AS paid,
             COUNT(*) FILTER (WHERE type = 'GAME_STAKE') AS bets,
             COUNT(DISTINCT "userId") FILTER (WHERE type = 'GAME_STAKE') AS players
      FROM "Transaction"
      WHERE type IN ('GAME_STAKE', 'GAME_PAYOUT', 'BET_REFUND') AND status = 'COMPLETED'
        AND "createdAt" >= (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') - make_interval(days => ${days - 1}::int)) AT TIME ZONE 'Asia/Kolkata' AT TIME ZONE 'UTC'
      GROUP BY 1
      ORDER BY 1 DESC`;
    const [allStaked, allPaid] = await Promise.all([
      prisma.transaction.aggregate({ where: { type: "GAME_STAKE", status: "COMPLETED" }, _sum: { amount: true } }),
      // A cancelled bet's refund is money paid back, like the P&L report counts it.
      prisma.transaction.aggregate({ where: { type: { in: ["GAME_PAYOUT", "BET_REFUND"] }, status: "COMPLETED" }, _sum: { amount: true } }),
    ]);
    const toDay = (r: DayRow) => {
      const staked = Number(r.staked);
      const paid = Number(r.paid);
      return { day: r.day, staked, paid, profit: Math.round((staked - paid) * 100) / 100, bets: Number(r.bets), players: Number(r.players) };
    };
    const list = rows.map(toDay);
    const sum = (k: "staked" | "paid" | "bets") => list.reduce((t, d) => t + d[k], 0);
    const periodStaked = sum("staked");
    const periodPaid = sum("paid");
    const allTimeStaked = Number(allStaked._sum.amount ?? 0);
    const allTimePaid = Number(allPaid._sum.amount ?? 0);
    res.json({
      days: list,
      period: { days, staked: periodStaked, paid: periodPaid, profit: Math.round((periodStaked - periodPaid) * 100) / 100, bets: sum("bets") },
      allTime: { staked: allTimeStaked, paid: allTimePaid, profit: Math.round((allTimeStaked - allTimePaid) * 100) / 100 },
      // Most games keep env.games.rtp; the lottery games keep the lower lottery edge.
      targetHouseEdgePercent: Math.round((1 - env.games.rtp) * 1000) / 10,
      lotteryTargetHouseEdgePercent: Math.round((1 - LOTTERY_RTP) * 1000) / 10,
    });
  })
);

type PnlRow = { period: string; type: string; provider: string | null; total: unknown };

/**
 * Profit & loss for today, the last 7 and 30 days, and all time (India time).
 *
 * Game result: stakes minus winnings across every game (plus any refunds of
 * old sports bets). Bonus cost: money handed to players without a stake
 * (gift codes, deposit bonuses, VIP rewards, admin test credits, shown apart
 * so test top-ups don't hide the real figure). Net = game result - bonuses.
 *
 * Cash: real deposits in and withdrawals paid out, plus where things stand
 * right now: what players hold in their wallets (they may withdraw it) and
 * withdrawals waiting for approval.
 */
router.get(
  "/reports/pnl",
  asyncHandler(async (_req, res) => {
    const rows = await prisma.$queryRaw<PnlRow[]>`
      WITH bounds AS (
        SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata')) AT TIME ZONE 'Asia/Kolkata' AT TIME ZONE 'UTC' AS today,
               (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') - interval '6 days') AT TIME ZONE 'Asia/Kolkata' AT TIME ZONE 'UTC' AS d7,
               (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') - interval '29 days') AT TIME ZONE 'Asia/Kolkata' AT TIME ZONE 'UTC' AS d30
      ), periods AS (
        SELECT 'today' AS period, today AS since FROM bounds
        UNION ALL SELECT 'd7', d7 FROM bounds
        UNION ALL SELECT 'd30', d30 FROM bounds
        UNION ALL SELECT 'all', '-infinity'::timestamp
      )
      SELECT p.period, t.type::text AS type,
             CASE WHEN t.type IN ('BONUS', 'DEPOSIT_BONUS') THEN t.provider ELSE NULL END AS provider,
             -- A withdrawal's fee stays with the house: only amount - fee left as cash.
             SUM(CASE WHEN t.type = 'WITHDRAWAL' THEN t.amount - COALESCE(t.fee, 0) ELSE t.amount END) AS total
      FROM periods p
      JOIN "Transaction" t ON t."createdAt" >= p.since AND t.status = 'COMPLETED'
      GROUP BY 1, 2, 3`;
    const [wallets, pending, players] = await Promise.all([
      prisma.wallet.aggregate({ _sum: { balance: true } }),
      prisma.transaction.aggregate({ where: { type: "WITHDRAWAL", status: "PENDING" }, _sum: { amount: true, fee: true }, _count: true }),
      prisma.wallet.count({ where: { balance: { gt: 0 } } }),
    ]);

    const r2 = (n: number) => Math.round(n * 100) / 100;
    const periods = ["today", "d7", "d30", "all"] as const;
    const out = Object.fromEntries(
      periods.map((period) => {
        const mine = rows.filter((r) => r.period === period);
        const sum = (types: string[], provider?: (p: string | null) => boolean) =>
          r2(mine.filter((r) => types.includes(r.type) && (!provider || provider(r.provider))).reduce((t, r) => t + Number(r.total), 0));
        const staked = sum(["GAME_STAKE", "BET_STAKE"]);
        const paid = sum(["GAME_PAYOUT", "BET_PAYOUT", "BET_REFUND"]);
        const gameProfit = r2(staked - paid);
        const testCredit = sum(["BONUS"], (p) => p === "admin-credit");
        const giftCodes = sum(["BONUS"], (p) => p === "gift-code");
        const vip = sum(["BONUS"], (p) => p === "vip-upgrade" || p === "vip-weekly");
        const depositBonus = sum(["DEPOSIT_BONUS"]);
        const otherBonus = r2(sum(["BONUS"]) - testCredit - giftCodes - vip);
        const bonuses = r2(giftCodes + vip + depositBonus + otherBonus);
        // Money taken back from a reversed deposit was never really paid in.
        const deposits = r2(sum(["DEPOSIT"]) - sum(["DEPOSIT_REVERSAL"]));
        const withdrawals = sum(["WITHDRAWAL"]);
        return [
          period,
          {
            staked,
            paid,
            gameProfit,
            edgePercent: staked > 0 ? Math.round((gameProfit / staked) * 10000) / 100 : null,
            bonuses: { total: bonuses, giftCodes, vip, depositBonus, other: otherBonus },
            testCredit,
            netProfit: r2(gameProfit - bonuses),
            deposits,
            withdrawals,
            cashIn: r2(deposits - withdrawals),
          },
        ];
      })
    );
    const playerBalances = r2(Number(wallets._sum.balance ?? 0));
    const pendingWithdrawals = r2(Number(pending._sum.amount ?? 0) - Number(pending._sum.fee ?? 0));
    res.json({
      periods: out,
      now: {
        playerBalances,
        playersWithBalance: players,
        pendingWithdrawals,
        pendingWithdrawalCount: pending._count,
        // Real money kept if every player withdrew everything now: deposits - paid withdrawals - what's still owed.
        cashIfAllWithdrew: r2((out.all as { cashIn: number }).cashIn - playerBalances - pendingWithdrawals),
      },
      targetHouseEdgePercent: Math.round((1 - env.games.rtp) * 1000) / 10,
      lotteryTargetHouseEdgePercent: Math.round((1 - LOTTERY_RTP) * 1000) / 10,
    });
  })
);

/** Every game at a glance: who is playing now, profit today and all time (gameReportService.getGamesOverview). */
router.get(
  "/games/overview",
  asyncHandler(async (_req, res) => {
    res.json(await getGamesOverview());
  })
);

/** Every game the panel can track (gameReportService.SOURCES). */
router.get("/games/catalog", (_req, res) => {
  res.json(gameCatalog());
});

/** One game's latest bets with the player and result, and its totals (gameReportService.getGameBets). */
router.get(
  "/games/:key/bets",
  asyncHandler(async (req, res) => {
    const uid = req.query.uid ? Number(req.query.uid) : null;
    if (uid !== null && !isUid(uid)) throw new ApiError(400, "Enter a valid UID.");
    const limit = req.query.limit ? Number(req.query.limit) : 100;
    const out = await getGameBets(req.params.key, uid, Number.isFinite(limit) ? limit : 100);
    if (!out) throw new ApiError(404, "No such game.");
    res.json(out);
  })
);

/** Per-game profit and loss: see gameReportService. */
router.get(
  "/reports/games",
  asyncHandler(async (_req, res) => {
    res.json(await getGameReport());
  })
);

// --- Test balance: credit a player by their UID ---
// Deposits are closed until a real payment provider is wired in; this is how
// the admin tops up a balance for testing. Recorded as a BONUS transaction
// from "admin-credit" so it never counts as a real deposit (or towards the
// first/second deposit bonus).

router.get(
  "/users/by-uid/:uid",
  asyncHandler(async (req, res) => {
    const uid = Number(req.params.uid);
    if (!isUid(uid)) throw new ApiError(400, "Enter a valid UID.");
    const user = await prisma.user.findUnique({
      where: { uid },
      select: { id: true, ...userSummarySelect, isBanned: true, isSelfExcluded: true, wallet: { select: { balance: true, lockedBonus: true, unplayedDeposit: true } } },
    });
    if (!user) throw new ApiError(404, "No player with that UID.");
    res.json({ ...user, withdrawable: user.wallet ? withdrawableOf(user.wallet) : 0 });
  })
);

/** Sets a player's login password (a player who can't get the SMS code to set it themselves); with no password given, one is
 * made. The admin's own password is needed each time. */
const playerPasswordSchema = z.object({
  adminPassword: z.string({ required_error: "Enter your admin password." }).min(1, "Enter your admin password.").max(200),
  password: z.string().min(6, "Use at least 6 characters.").max(72).refine((p) => p.trim().length > 0, "A password can't be only spaces.").optional(),
});
router.post(
  "/users/by-uid/:uid/password",
  asyncHandler(async (req, res) => {
    const uid = Number(req.params.uid);
    if (!isUid(uid)) throw new ApiError(400, "Enter a valid UID.");
    const { adminPassword, password } = playerPasswordSchema.parse(req.body);
    res.set("Cache-Control", "no-store").json(await adminSetPlayerPassword(req.user!.userId, adminPassword, uid, password));
  })
);

/** Players who tapped Forgot password and asked for a code (Players page). */
router.get(
  "/password-resets",
  asyncHandler(async (_req, res) => {
    res.json({ requests: await listPasswordResetRequests() });
  })
);

/** A one-time reset code for a player (15 minutes): the admin checks it is the owner, then tells them the code. */
router.post(
  "/users/by-uid/:uid/reset-code",
  asyncHandler(async (req, res) => {
    const uid = Number(req.params.uid);
    if (!isUid(uid)) throw new ApiError(400, "Enter a valid UID.");
    res.json(await adminIssueResetCode(uid));
  })
);

const creditSchema = z.object({ amount: z.number().positive().max(100000), note: z.string().trim().max(120).optional() });
router.post(
  "/users/by-uid/:uid/credit",
  asyncHandler(async (req, res) => {
    const uid = Number(req.params.uid);
    if (!isUid(uid)) throw new ApiError(400, "Enter a valid UID.");
    const { amount } = creditSchema.parse(req.body);
    const rounded = Math.round(amount * 100) / 100;
    const user = await prisma.user.findUnique({ where: { uid, deletedAt: null }, select: { id: true, ...userSummarySelect } });
    if (!user) throw new ApiError(404, "No player with that UID.");
    const wallet = await prisma.$transaction(async (tx) => {
      const updated = await tx.wallet.upsert({ where: { userId: user.id }, update: { balance: { increment: rounded } }, create: { userId: user.id, balance: rounded } });
      await tx.transaction.create({ data: { userId: user.id, type: "BONUS", amount: rounded, status: "COMPLETED", provider: "admin-credit" } });
      return updated;
    });
    await notifyBonus(user.id, rounded);
    res.json({ user, credited: rounded, balance: wallet.balance });
  })
);

// --- Real money, handled by hand: deposits received and payouts sent ---
// Until a payment provider is live, the admin receives a player's deposit
// (UPI / bank transfer) and records it here, and pays withdrawals out by
// hand and records those too. Both are real DEPOSIT / WITHDRAWAL
// transactions (provider "admin-manual", with the payment's UTR/reference),
// so they count in the Profit & Loss report, a deposit gets the same
// first/second deposit bonus as an app deposit and must be played before it
// can be withdrawn, and the same reference can't be recorded twice.

const MANUAL = "admin-manual";


const manualSchema = z.object({
  amount: z.number().positive().max(1000000),
  reference: z.string().trim().min(4, "Enter the payment's UTR / reference (at least 4 characters).").max(60),
});

async function findPlayerByUid(uidParam: string) {
  const uid = Number(uidParam);
  if (!isUid(uid)) throw new ApiError(400, "Enter a valid UID.");
  const user = await prisma.user.findUnique({ where: { uid, deletedAt: null }, select: { id: true, ...userSummarySelect, isBanned: true, role: true } });
  if (!user) throw new ApiError(404, "No player with that UID.");
  if (user.role === "ADMIN") throw new ApiError(400, "That is an admin account, not a player.");
  return user;
}

/** Two requests with the same reference at once: the database index (prisma/seed.ts) lets only one through. */
function duplicateReference(reference: string) {
  return (err: unknown): never => {
    if ((err as { code?: string })?.code === "P2002") throw new ApiError(409, `Reference ${reference} was already recorded.`);
    throw err;
  };
}

async function assertReferenceUnused(type: "DEPOSIT" | "WITHDRAWAL", reference: string) {
  const used = await prisma.transaction.findFirst({
    where: { type, provider: MANUAL, providerReferenceId: { equals: reference, mode: "insensitive" }, status: "COMPLETED" },
    select: { createdAt: true, user: { select: { uid: true } } },
  });
  if (used) throw new ApiError(409, `Reference ${reference} was already recorded (UID ${used.user.uid}, ${used.createdAt.toISOString().slice(0, 10)}).`);
  if (type === "DEPOSIT") {
    // The same bank payment already credited through the payment company (its UTR, or its order number).
    const paid = await prisma.transaction.findFirst({
      where: {
        type: "DEPOSIT",
        status: "COMPLETED",
        reversedAt: null,
        OR: [{ paymentUtr: { equals: reference, mode: "insensitive" } }, { providerReferenceId: { equals: reference, mode: "insensitive" } }],
      },
      select: { createdAt: true, provider: true, user: { select: { uid: true } } },
    });
    if (paid) throw new ApiError(409, `This payment (${reference}) was already credited through ${paid.provider ?? "a deposit"} (UID ${paid.user.uid}, ${paid.createdAt.toISOString().slice(0, 10)}).`);
  }
}

router.post(
  "/users/by-uid/:uid/manual-deposit",
  asyncHandler(async (req, res) => {
    const { amount, reference } = manualSchema.parse(req.body);
    const rounded = Math.round(amount * 100) / 100;
    const user = await findPlayerByUid(req.params.uid);
    if (user.isBanned) throw new ApiError(400, "This player is banned. Unban them before recording a deposit.");
    // The player's own self-exclusion and deposit limits apply to money taken by hand too.
    // (Reported as 400: the panel treats 401/403 as the admin's own session expiring.)
    try {
      await assertCanTransact(user.id);
      await assertWithinDepositLimits(user.id, rounded);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) throw new ApiError(400, `Player: ${err.message}`);
      throw err;
    }
    await assertReferenceUnused("DEPOSIT", reference);
    await prisma.wallet.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id, balance: 0 } });
    const { bonus } = await completeDeposit(user.id, rounded, MANUAL, reference).catch(duplicateReference(reference));
    await notifyDeposit(user.id, rounded, bonus);
    const wallet = await prisma.wallet.findUniqueOrThrow({ where: { userId: user.id } });
    res.json({ user, deposited: rounded, bonus, balance: wallet.balance, withdrawable: withdrawableOf(wallet) });
  })
);

router.post(
  "/users/by-uid/:uid/manual-withdraw",
  asyncHandler(async (req, res) => {
    const { amount, reference } = manualSchema.parse(req.body);
    const rounded = Math.round(amount * 100) / 100;
    const user = await findPlayerByUid(req.params.uid);
    await assertReferenceUnused("WITHDRAWAL", reference);
    const debit = prisma.$transaction(async (tx) => {
      // Under a lock on the wallet row, so two payouts at once can't both pass the check.
      await tx.$queryRaw`SELECT id FROM "Wallet" WHERE "userId" = ${user.id} FOR UPDATE`;
      const w = await tx.wallet.findUnique({ where: { userId: user.id } });
      if (!w) throw new ApiError(400, "This player has no balance.");
      const free = withdrawableOf(w);
      if (rounded > free) {
        const parts = [
          Number(w.unplayedDeposit) > 0 ? `₹${Number(w.unplayedDeposit).toFixed(2)} of deposits is not played yet (nothing can be withdrawn until it is)` : null,
          Number(w.lockedBonus) > 0 ? `₹${Number(w.lockedBonus).toFixed(2)} bonus is still locked` : null,
        ].filter(Boolean);
        throw new ApiError(400, `Only ₹${free.toFixed(2)} can be withdrawn${parts.length ? ` — ${parts.join(", ")}` : ""}.`);
      }
      const debited = await tx.wallet.updateMany({ where: { userId: user.id, balance: { gte: rounded } }, data: { balance: { decrement: rounded } } });
      if (debited.count === 0) throw new ApiError(400, "Insufficient balance");
      await tx.transaction.create({ data: { userId: user.id, type: "WITHDRAWAL", amount: rounded, status: "COMPLETED", provider: MANUAL, providerReferenceId: reference } });
      return tx.wallet.findUniqueOrThrow({ where: { userId: user.id } });
    });
    const wallet = await debit.catch(duplicateReference(reference));
    res.json({ user, withdrawn: rounded, balance: wallet.balance, withdrawable: withdrawableOf(wallet) });
  })
);

/** The latest deposits and payouts recorded by hand, newest first. */
router.get(
  "/manual-transactions",
  asyncHandler(async (_req, res) => {
    const rows = await prisma.transaction.findMany({
      where: { provider: MANUAL, type: { in: ["DEPOSIT", "WITHDRAWAL"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, type: true, amount: true, providerReferenceId: true, createdAt: true, user: { select: userSummarySelect } },
    });
    res.json(rows);
  })
);

/** UPI deposits (RupayEx and QO Pay, and StockPay before them), newest first — read-only status view for the panel. */
const upiDepositStatusQuery = z.enum(["PENDING", "COMPLETED", "FAILED"]).optional();
router.get(
  "/upi-deposits",
  asyncHandler(async (req, res) => {
    const status = upiDepositStatusQuery.parse(req.query.status);
    const rows = await prisma.transaction.findMany({
      // RupayEx, QO Pay, StockPay test (play money) and live-pilot (real money) deposits; `provider` tells them apart.
      where: { provider: { in: [...gateways.UPI_PROVIDERS, ...STOCKPAY_PROVIDERS] }, type: "DEPOSIT", status },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true, amount: true, status: true, provider: true, providerReferenceId: true, createdAt: true, reversedAt: true, user: { select: { id: true, ...userSummarySelect } } },
    });
    res.json(rows);
  })
);

// --- Deposit history: every deposit with its details, who paid, and how many were new vs returning ---

const REAL_DEPOSIT_PROVIDERS = (): string[] => [...gateways.UPI_PROVIDERS, "stockpay_live", MANUAL];
const IST_MS = 330 * 60_000;
/** Start of the period in India time; null = since the beginning. */
function historyFrom(period: string): Date | null {
  const now = Date.now();
  const midnightIst = Math.floor((now + IST_MS) / 86_400_000) * 86_400_000 - IST_MS;
  if (period === "today") return new Date(midnightIst);
  if (period === "yesterday") return new Date(midnightIst - 86_400_000);
  if (period === "7d") return new Date(midnightIst - 6 * 86_400_000);
  if (period === "30d") return new Date(midnightIst - 29 * 86_400_000);
  return null;
}
/** Real-money deposit numbers for a period (null = since the start) and for everything ever: people, new vs returning, those who had deposited before. */
async function depositSummary(from: Date | null, to: Date | null) {
  const real = REAL_DEPOSIT_PROVIDERS();
  // Summary of the chosen period (real money only), and of everything ever.
  const realList = Prisma.join(real);
  const fromD = from ?? new Date(0);
  const toD = to ?? new Date(Date.now() + 86_400_000);
  const [sum] = await prisma.$queryRaw<{ n: bigint; total: unknown; people: bigint; new_people: bigint; pending: bigint; failed: bigint }[]>`
    WITH first AS (
      SELECT "userId", MIN("createdAt") AS f FROM "Transaction"
      WHERE type = 'DEPOSIT' AND status = 'COMPLETED' AND "reversedAt" IS NULL AND provider IN (${realList}) GROUP BY "userId")
    SELECT
      count(*) FILTER (WHERE t.status = 'COMPLETED' AND t."reversedAt" IS NULL) AS n,
      coalesce(sum(t.amount) FILTER (WHERE t.status = 'COMPLETED' AND t."reversedAt" IS NULL), 0) AS total,
      count(DISTINCT t."userId") FILTER (WHERE t.status = 'COMPLETED' AND t."reversedAt" IS NULL) AS people,
      count(DISTINCT t."userId") FILTER (WHERE t.status = 'COMPLETED' AND t."reversedAt" IS NULL AND first.f >= ${fromD}) AS new_people,
      count(*) FILTER (WHERE t.status = 'PENDING' AND t."reversedAt" IS NULL) AS pending,
      count(*) FILTER (WHERE t.status = 'FAILED' OR t."reversedAt" IS NOT NULL) AS failed
    FROM "Transaction" t LEFT JOIN first ON first."userId" = t."userId"
    WHERE t.type = 'DEPOSIT' AND t.provider IN (${realList}) AND t."createdAt" >= ${fromD} AND t."createdAt" < ${toD}`;
  const [all] = await prisma.$queryRaw<{ n: bigint; total: unknown; people: bigint; before: bigint }[]>`
    SELECT count(*) AS n, coalesce(sum(amount), 0) AS total, count(DISTINCT "userId") AS people,
      count(DISTINCT "userId") FILTER (WHERE "createdAt" < ${fromD}) AS before
    FROM "Transaction" WHERE type = 'DEPOSIT' AND status = 'COMPLETED' AND "reversedAt" IS NULL AND provider IN (${realList})`;
  const players = await prisma.user.count({ where: { deletedAt: null } });
  const people = Number(sum?.people ?? 0);
  const newPeople = Number(sum?.new_people ?? 0);

  return {
    deposits: Number(sum?.n ?? 0),
    amount: Number(sum?.total ?? 0),
    people,
    newPeople,
    returningPeople: Math.max(0, people - newPeople),
    pending: Number(sum?.pending ?? 0),
    failed: Number(sum?.failed ?? 0),
    average: Number(sum?.n ?? 0) ? Math.round((Number(sum?.total ?? 0) / Number(sum?.n ?? 1)) * 100) / 100 : 0,
    // Everything ever, and how many had already deposited before this period began.
    allDeposits: Number(all?.n ?? 0),
    allAmount: Number(all?.total ?? 0),
    allPeople: Number(all?.people ?? 0),
    peopleBefore: from ? Number(all?.before ?? 0) : 0,
    players,
  };
}
const depositHistoryQuery = z.object({
  period: z.enum(["today", "yesterday", "7d", "30d", "all"]).default("30d"),
  status: z.enum(["PENDING", "COMPLETED", "FAILED"]).optional(),
  method: z.string().trim().max(30).optional(),
  q: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(5000).default(50),
});
router.get(
  "/deposit-history",
  asyncHandler(async (req, res) => {
    const f = depositHistoryQuery.parse(req.query);
    const real = REAL_DEPOSIT_PROVIDERS();
    const from = historyFrom(f.period);
    // Yesterday is a single day: it ends at today's midnight.
    const to = f.period === "yesterday" ? historyFrom("today") : null;
    const providers = !f.method || f.method === "all" ? real : f.method === "test" ? ["stockpay"] : real.includes(f.method) ? [f.method] : real;
    const where: Prisma.TransactionWhereInput = { type: "DEPOSIT", provider: { in: providers } };
    if (f.status) where.status = f.status;
    if (from || to) where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) };
    if (f.q) {
      const digits = f.q.replace(/\D/g, "");
      const or: Prisma.TransactionWhereInput[] = [
        { providerReferenceId: { equals: f.q, mode: "insensitive" } },
        { paymentUtr: { equals: f.q, mode: "insensitive" } },
        { user: { OR: [{ firstName: { contains: f.q, mode: "insensitive" } }, { lastName: { contains: f.q, mode: "insensitive" } }, { email: { contains: f.q, mode: "insensitive" } }] } },
      ];
      if (/^\d{4,7}$/.test(f.q)) or.push({ user: { uid: Number(f.q) } });
      if (digits.length >= 4) or.push({ user: { phone: { contains: digits } } });
      where.OR = or;
    }
    const credited: Prisma.TransactionWhereInput = { ...where, status: "COMPLETED", reversedAt: null };
    const [total, rows, filteredSum] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
        select: { id: true, amount: true, status: true, provider: true, providerReferenceId: true, paymentUtr: true, reversedAt: true, createdAt: true, user: { select: { id: true, ...userSummarySelect } } },
      }),
      prisma.transaction.aggregate({ where: credited, _sum: { amount: true }, _count: true }),
    ]);

    // For each player on this page: which deposit of theirs this is (1st, 2nd, ...), how many they made in all and how much.
    const userIds = [...new Set(rows.map((r) => r.user.id))];
    const mine = userIds.length
      ? await prisma.transaction.findMany({
          where: { userId: { in: userIds }, type: "DEPOSIT", status: "COMPLETED", reversedAt: null, provider: { in: real } },
          orderBy: { createdAt: "asc" },
          select: { id: true, userId: true, amount: true },
        })
      : [];
    const nth = new Map<string, number>();
    const perUser = new Map<string, { n: number; total: number }>();
    for (const t of mine) {
      const u = perUser.get(t.userId) ?? { n: 0, total: 0 };
      u.n += 1;
      u.total += Number(t.amount);
      perUser.set(t.userId, u);
      nth.set(t.id, u.n);
    }

    const summary = await depositSummary(from, to);

    res.json({
      period: f.period,
      summary,
      total,
      page: f.page,
      pageSize: f.pageSize,
      filteredAmount: Number(filteredSum._sum.amount ?? 0),
      filteredCredited: filteredSum._count,
      rows: rows.map((r) => {
        const pu = perUser.get(r.user.id);
        return {
          id: r.id,
          createdAt: r.createdAt,
          amount: Number(r.amount),
          status: r.status,
          provider: r.provider,
          depositNo: depositNumberOf(r),
          utr: depositUtrOf(r),
          reversedAt: r.reversedAt,
          credited: r.status === "COMPLETED" && !r.reversedAt,
          nth: nth.get(r.id) ?? null,
          playerDeposits: pu?.n ?? 0,
          playerTotal: pu ? Math.round(pu.total * 100) / 100 : 0,
          user: r.user,
        };
      }),
    });
  })
);

// --- Deposit History: who, how much, paid or not, and what a deposit is tracked by (phone number, order number, UID) ---

const depositTrackQuery = z.object({
  q: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(400).default(40),
});
router.get(
  "/deposit-track",
  asyncHandler(async (req, res) => {
    const f = depositTrackQuery.parse(req.query);
    const where: Prisma.TransactionWhereInput = { type: "DEPOSIT", provider: { in: REAL_DEPOSIT_PROVIDERS() } };
    if (f.q) {
      const digits = f.q.replace(/\D/g, "");
      const or: Prisma.TransactionWhereInput[] = [
        { provider: { not: MANUAL }, providerReferenceId: { contains: f.q, mode: "insensitive" } },
        // The bank's UTR too: of a deposit added by hand it is in providerReferenceId.
        { providerReferenceId: { equals: f.q, mode: "insensitive" } },
        { paymentUtr: { equals: f.q, mode: "insensitive" } },
      ];
      if (/^u?\d{4,7}$/i.test(f.q)) or.push({ user: { uid: Number(digits) } });
      // A phone number with or without +91 and spaces, or a part of it.
      if (/^[\d\s+()-]+$/.test(f.q) && digits.length >= 4) or.push({ user: { phone: { contains: digits.slice(-10) } } });
      // A name: every word of it is in the first or the last name.
      const words = f.q.split(/\s+/);
      or.push({ user: { AND: words.map((w) => ({ OR: [{ firstName: { contains: w, mode: "insensitive" as const } }, { lastName: { contains: w, mode: "insensitive" as const } }] })) } });
      // "NP-…" (deposits with no order at a payment company) is the start of the row's id, see depositNumberOf.
      const short = /^(?:NP-)?([0-9a-f]{3,10})$/i.exec(f.q)?.[1].toLowerCase();
      if (short) {
        const ids = await prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Transaction" WHERE type = 'DEPOSIT' AND (provider = ${MANUAL} OR "providerReferenceId" IS NULL) AND replace(id, '-', '') LIKE ${short + "%"} LIMIT 500`;
        or.push({ id: { in: ids.map((r) => r.id) } });
      }
      where.OR = or;
    }
    const [total, rows] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
        select: { id: true, amount: true, status: true, reversedAt: true, provider: true, providerReferenceId: true, user: { select: { uid: true, phone: true, firstName: true, lastName: true } } },
      }),
    ]);
    res.json({
      total,
      rows: rows.map((r) => ({
        id: r.id, name: [r.user.firstName, r.user.lastName].filter(Boolean).join(" ") || null, amount: Number(r.amount), status: r.status, reversed: !!r.reversedAt,
        phone: r.user.phone, orderNo: depositNumberOf(r), uid: r.user.uid,
      })),
    });
  })
);

// --- Deposit Desk: every deposit in one easy page (stuck / just opened / credited / failed), with the player's details ---

const depositDeskQuery = z.object({
  // stuck = payment page open for over 30 minutes and not paid; fresh = opened a moment ago
  bucket: z.enum(["stuck", "hidden", "fresh", "credited", "failed", "all"]).default("stuck"),
  period: z.enum(["today", "yesterday", "7d", "30d", "all"]).default("today"),
  method: z.string().trim().max(30).optional(),
  q: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(25),
});
router.get(
  "/deposit-desk",
  asyncHandler(async (req, res) => {
    const f = depositDeskQuery.parse(req.query);
    const real = REAL_DEPOSIT_PROVIDERS();
    const stuckBefore = new Date(Date.now() - STUCK_DEPOSIT_MINUTES * 60_000);
    const openProviders = [...gateways.UPI_PROVIDERS, ...STOCKPAY_PROVIDERS];
    // Stuck deposits whose card was hidden with the cross (the admin looked at them) are listed under "Hidden".
    const hiddenIds = await hiddenDepositIds();
    const stuckBase: Prisma.TransactionWhereInput = { status: "PENDING", reversedAt: null, createdAt: { lt: stuckBefore }, provider: { in: openProviders } };
    const bucketWhere: Record<string, Prisma.TransactionWhereInput> = {
      stuck: { ...stuckBase, id: { notIn: hiddenIds } },
      hidden: { ...stuckBase, id: { in: hiddenIds } },
      fresh: { status: "PENDING", reversedAt: null, createdAt: { gte: stuckBefore }, provider: { in: openProviders } },
      credited: { status: "COMPLETED", reversedAt: null },
      failed: { OR: [{ status: "FAILED" }, { reversedAt: { not: null } }] },
      all: {},
    };
    const providers = !f.method || f.method === "all" ? real : f.method === "test" ? ["stockpay"] : real.includes(f.method) ? [f.method] : real;
    const andList: Prisma.TransactionWhereInput[] = [{ type: "DEPOSIT", provider: { in: providers } }, bucketWhere[f.bucket]];
    // The period narrows the lists of finished deposits; the open ones (stuck / just opened) are shown whatever their age.
    const openBucket = f.bucket === "stuck" || f.bucket === "hidden" || f.bucket === "fresh";
    const from = openBucket ? null : historyFrom(f.period);
    const to = !openBucket && f.period === "yesterday" ? historyFrom("today") : null;
    if (from || to) andList.push({ createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } });
    if (f.q) {
      const digits = f.q.replace(/\D/g, "");
      const onlyNumber = /^[\d\s+()-]+$/.test(f.q);
      const or: Prisma.TransactionWhereInput[] = [
        { providerReferenceId: { equals: f.q, mode: "insensitive" } },
        { paymentUtr: { equals: f.q, mode: "insensitive" } },
        { user: { OR: [{ firstName: { contains: f.q, mode: "insensitive" } }, { lastName: { contains: f.q, mode: "insensitive" } }, { email: { contains: f.q, mode: "insensitive" } }] } },
      ];
      if (/^u?\d{4,7}$/i.test(f.q)) or.push({ user: { uid: Number(digits) } });
      if (onlyNumber && digits.length >= 4) or.push({ user: { phone: { contains: digits } } });
      if (/^\d{2,7}$/.test(f.q)) or.push({ amount: Number(digits) });
      andList.push({ OR: or });
    }
    const where: Prisma.TransactionWhereInput = { AND: andList };
    const [total, rows, filteredSum] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        orderBy: [{ createdAt: f.bucket === "stuck" || f.bucket === "hidden" ? "asc" : "desc" }, { id: "asc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
        select: { id: true, amount: true, status: true, provider: true, providerReferenceId: true, paymentUtr: true, reversedAt: true, createdAt: true, user: { select: { id: true, ...userSummarySelect } } },
      }),
      prisma.transaction.aggregate({ where, _sum: { amount: true } }),
    ]);
    const userIds = [...new Set(rows.map((r) => r.user.id))];
    const [details, mine] = await Promise.all([
      playerDetails(userIds),
      userIds.length
        ? prisma.transaction.findMany({
            where: { userId: { in: userIds }, type: "DEPOSIT", status: "COMPLETED", reversedAt: null, provider: { in: real } },
            orderBy: { createdAt: "asc" },
            select: { id: true, userId: true, amount: true },
          })
        : Promise.resolve([]),
    ]);
    const nth = new Map<string, number>();
    const perUser = new Map<string, { n: number; total: number }>();
    for (const t of mine) {
      const u = perUser.get(t.userId) ?? { n: 0, total: 0 };
      u.n += 1;
      u.total += Number(t.amount);
      perUser.set(t.userId, u);
      nth.set(t.id, u.n);
    }
    const counts = async (w: Prisma.TransactionWhereInput) => {
      const a = await prisma.transaction.aggregate({ where: { type: "DEPOSIT", provider: { in: real }, ...w }, _count: true, _sum: { amount: true } });
      return { n: a._count, amount: Number(a._sum.amount ?? 0) };
    };
    const [stuck, fresh, hidden] = await Promise.all([counts(bucketWhere.stuck), counts(bucketWhere.fresh), counts(bucketWhere.hidden)]);
    const pFrom = historyFrom(f.period);
    const pTo = f.period === "yesterday" ? historyFrom("today") : null;
    res.json({
      total, page: f.page, pageSize: f.pageSize, pageCount: Math.max(1, Math.ceil(total / f.pageSize)), filteredAmount: Number(filteredSum._sum.amount ?? 0),
      summary: { ...(await depositSummary(pFrom, pTo)), stuckCount: stuck.n, stuckAmount: stuck.amount, freshCount: fresh.n, freshAmount: fresh.amount, hiddenCount: hidden.n },
      rows: rows.map((r) => {
        const pu = perUser.get(r.user.id);
        return {
          id: r.id, createdAt: r.createdAt, amount: Number(r.amount), status: r.status, provider: r.provider,
          depositNo: depositNumberOf(r), utr: depositUtrOf(r), reversedAt: r.reversedAt,
          credited: r.status === "COMPLETED" && !r.reversedAt,
          stuck: r.status === "PENDING" && !r.reversedAt && r.createdAt < stuckBefore && openProviders.includes(r.provider ?? ""),
          hidden: hiddenIds.includes(r.id),
          nth: nth.get(r.id) ?? null, playerDeposits: pu?.n ?? 0, playerTotal: pu ? Math.round(pu.total * 100) / 100 : 0,
          user: r.user, player: details.get(r.user.id) ?? null,
        };
      }),
    });
  })
);

// --- Deposit tracker: find any deposit, and ask RupayEx about it ---

/**
 * Deposits matching a deposit number ("NP…" order id or "NP-…" short id), a
 * UTR, or a player's UID — newest first, each with what the player sees and
 * whether it was credited.
 */
router.get(
  "/deposits/search",
  asyncHandler(async (req, res) => {
    const q = z.string().trim().min(3).max(64).parse(req.query.q);
    const shortId = /^NP-[0-9A-F]{10}$/i.test(q) ? q.slice(3).toLowerCase() : null;
    const or: Prisma.TransactionWhereInput[] = [
      { providerReferenceId: { equals: q, mode: "insensitive" } },
      { paymentUtr: { equals: q, mode: "insensitive" } },
    ];
    if (/^\d{4,7}$/.test(q)) or.push({ user: { uid: Number(q) } });
    const rows = await prisma.transaction.findMany({
      where: { type: "DEPOSIT", OR: or },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, amount: true, status: true, provider: true, providerReferenceId: true, paymentUtr: true, reversedAt: true, createdAt: true, user: { select: { id: true, ...userSummarySelect } } },
    });
    // The short "NP-…" number is the start of the id (dashes left out).
    const byShort = shortId
      ? (await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "Transaction" WHERE type = 'DEPOSIT' AND replace(id, '-', '') LIKE ${shortId + "%"} LIMIT 5`).map((r) => r.id)
      : [];
    const extra = byShort.length
      ? await prisma.transaction.findMany({
          where: { id: { in: byShort.filter((id) => !rows.some((r) => r.id === id)) } },
          select: { id: true, amount: true, status: true, provider: true, providerReferenceId: true, paymentUtr: true, reversedAt: true, createdAt: true, user: { select: { id: true, ...userSummarySelect } } },
        })
      : [];
    res.json(
      [...extra, ...rows].map((r) => ({
        ...r,
        amount: Number(r.amount),
        depositNo: depositNumberOf(r),
        utr: depositUtrOf(r),
        credited: r.status === "COMPLETED" && !r.reversedAt,
      }))
    );
  })
);

/** Asks the payment company that holds one deposit about it now; credits it if the company says it was paid and it wasn't credited (upiGateway adminRecheckDeposit). */
router.post(
  "/deposits/:id/recheck",
  asyncHandler(async (req, res) => {
    const before = await prisma.transaction.findUniqueOrThrow({ where: { id: req.params.id }, select: { status: true, userId: true, amount: true, provider: true } });
    const gateway = gateways.gatewayOf(before.provider);
    if (!gateway) throw new ApiError(400, "Only RupayEx, QO Pay or SunPay deposits can be checked.");
    const result = await gateway.adminRecheckDeposit(req.params.id);
    // Credited just now (not already before): tell the player.
    if (before.status !== "COMPLETED" && result.status === "COMPLETED") {
      const bonus = await prisma.transaction.findFirst({ where: { userId: before.userId, type: "DEPOSIT_BONUS" }, orderBy: { createdAt: "desc" }, select: { amount: true, createdAt: true } });
      const fresh = bonus && Date.now() - bonus.createdAt.getTime() < 60_000 ? Number(bonus.amount) : 0;
      await notifyDeposit(before.userId, Number(before.amount), fresh);
    }
    res.json(result);
  })
);

// --- Taking a deposit back, and checking balances against the ledger ---

/** Reverses one deposit (depositService.reverseDeposit): a credited one is
 * taken back, an uncredited one voided; either way it can never be credited
 * again. */
router.post(
  "/deposits/:id/reverse",
  asyncHandler(async (req, res) => {
    res.json(await reverseDeposit(req.params.id));
  })
);

/** Takes back every StockPay TEST deposit (play money) of one player, and
 * voids their open test orders, so test money can't stay or come back. */
router.post(
  "/users/by-uid/:uid/reverse-test-deposits",
  asyncHandler(async (req, res) => {
    const user = await findPlayerByUid(req.params.uid);
    const deposits = await prisma.transaction.findMany({
      where: { userId: user.id, type: "DEPOSIT", provider: STOCKPAY_PROVIDER, reversedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    const results = [];
    for (const d of deposits) results.push(await reverseDeposit(d.id));
    const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
    res.json({
      user,
      reversed: results.filter((r) => !r.voided).length,
      voided: results.filter((r) => r.voided).length,
      takenBack: Math.round(results.reduce((t, r) => t + r.takenBack, 0) * 100) / 100,
      shortfall: Math.round(results.reduce((t, r) => t + r.shortfall, 0) * 100) / 100,
      balance: wallet?.balance ?? 0,
    });
  })
);

/** Players whose balance differs from what their transactions add up to (problemsService.balanceMismatches). */
router.get(
  "/audit/balances",
  asyncHandler(async (_req, res) => {
    res.json(await balanceMismatches());
  })
);

// --- Phone alerts for the admin (Web Push, adminAlertService.ts) ---

router.get(
  "/alerts",
  asyncHandler(async (_req, res) => {
    res.json({ publicKey: await getVapidPublicKey(), devices: await countSubscriptions(), recent: await recentAlerts() });
  })
);

const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});
router.post(
  "/alerts/subscribe",
  asyncHandler(async (req, res) => {
    const sub = pushSubscriptionSchema.parse(req.body?.subscription);
    res.json(await saveSubscription(req.user!.userId, sub, String(req.get("user-agent") ?? "").slice(0, 300) || null));
  })
);

router.post(
  "/alerts/unsubscribe",
  asyncHandler(async (req, res) => {
    const endpoint = z.string().url().max(1000).parse(req.body?.endpoint);
    res.json(await removeSubscription(endpoint));
  })
);

router.post(
  "/alerts/test",
  asyncHandler(async (_req, res) => {
    res.json(await notifyAdmins({ title: "🔔 NovaPlay alerts are on", body: "You'll get new accounts, withdrawals, support messages and stuck deposits here. Tap to open Problems.", tag: "test" }));
  })
);

// --- Finger login of this panel (passkeyService.ts); logging in with it is in auth.routes.ts ---

router.get(
  "/passkeys",
  asyncHandler(async (req, res) => {
    res.json(await panelPasskeys(req.user!.userId));
  })
);

router.post(
  "/passkeys/options",
  asyncHandler(async (req, res) => {
    const { password } = z.object({ password: z.string().max(100).optional() }).parse(req.body ?? {});
    res.json(await passkeyOptions(req.user!.userId, password));
  })
);

router.post(
  "/passkeys",
  asyncHandler(async (req, res) => {
    const { state, response } = passkeySavedSchema.parse(req.body);
    res.json(await addPasskey(req.user!.userId, state, response, String(req.get("user-agent") ?? "")));
  })
);

router.delete(
  "/passkeys/:id",
  asyncHandler(async (req, res) => {
    res.json(await removePasskey(req.user!.userId, req.params.id));
  })
);

// --- Player Report: everything about one player, by UID (playerReportService.ts) ---

router.get(
  "/players/:uid/report",
  asyncHandler(async (req, res) => {
    const uid = Number(req.params.uid);
    if (!isUid(uid)) throw new ApiError(400, "Enter a valid UID.");
    res.json(await getPlayerReport(uid));
  })
);

// --- Problems page: everything that needs the admin, and the one-tap fixes (problemsService.ts) ---

router.get(
  "/problems",
  asyncHandler(async (req, res) => {
    const uid = typeof req.query.uid === "string" && req.query.uid.trim() ? z.coerce.number().int().positive().parse(req.query.uid.trim()) : undefined;
    res.json(await getProblems(uid, req.query.hidden === "1"));
  })
);

/** The cross (X) on a problem card: hides it (hide: true) or brings it back. Only the card is hidden, nothing else changes. */
router.post(
  "/problems/hide",
  asyncHandler(async (req, res) => {
    const { key, hide } = z.object({ key: z.string().min(3).max(140), hide: z.boolean() }).parse(req.body ?? {});
    res.json(await setProblemHidden(key, hide));
  })
);
router.post(
  "/problems/restore-all",
  asyncHandler(async (_req, res) => {
    res.json(await restoreAllProblems());
  })
);

/** One stuck UPI deposit: credited if RupayEx says paid, closed if it says not paid. */
router.post(
  "/problems/deposits/:id/resolve",
  asyncHandler(async (req, res) => {
    res.json(await resolveStuckDeposit(req.params.id));
  })
);

/** Every stuck UPI deposit (of one player, with ?uid=), one after the other. */
router.post(
  "/problems/deposits/resolve-all",
  asyncHandler(async (req, res) => {
    const uid = typeof req.query.uid === "string" && req.query.uid.trim() ? z.coerce.number().int().positive().parse(req.query.uid.trim()) : undefined;
    const { stuckDeposits } = await getProblems(uid);
    const results = [];
    for (const d of stuckDeposits.slice(0, 50)) {
      try {
        results.push({ ...(await resolveStuckDeposit(d.id)), uid: d.uid, amount: d.amount });
      } catch (err) {
        results.push({ id: d.id, uid: d.uid, amount: d.amount, status: "PENDING", result: err instanceof Error ? err.message : "Failed" });
      }
    }
    res.json({ results });
  })
);

/** Sets one player's balance to what their transactions add up to. */
router.post(
  "/problems/balances/:userId/fix",
  asyncHandler(async (req, res) => {
    res.json(await fixBalanceToLedger(req.params.userId));
  })
);

/** Starts a support conversation with a player from the panel — used by the
 * "Message player" button on a stuck UPI deposit. The admin's note becomes
 * the first message, so the player sees it in their Support screen. */
const createTicketSchema = z.object({
  userId: z.string().min(1).max(64),
  topic: z.string().trim().min(2).max(120),
  message: z.string().trim().min(1).max(2000),
});
router.post(
  "/support-tickets",
  asyncHandler(async (req, res) => {
    const { userId, topic, message } = createTicketSchema.parse(req.body);
    await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true } });
    const ticket = await prisma.supportTicket.create({
      data: { userId, topic, message, messages: { create: { sender: "ADMIN", text: message } } },
    });
    res.status(201).json(ticket);
  })
);

// --- SMS and payment keys entered in the panel (integrationSettings.ts) ---

router.get("/integrations", (_req, res) => {
  res.json(integrationView());
});

const integrationSchema = z
  .object(Object.fromEntries(Object.keys(INTEGRATION_FIELDS).map((k) => [k, z.string().max(500).optional()])) as Record<keyof typeof INTEGRATION_FIELDS, z.ZodOptional<z.ZodString>>)
  .strict();
router.put(
  "/integrations",
  asyncHandler(async (req, res) => {
    const patch = integrationSchema.parse(req.body);
    for (const k of ["smsRoute", "smsFallbackRoute"] as const) {
      const v = patch[k]?.trim();
      if (v && !(FAST2SMS_ROUTES as string[]).includes(v)) throw new ApiError(400, `${k} must be one of ${FAST2SMS_ROUTES.join(", ")}.`);
    }
    res.json(await saveIntegrationSettings(patch));
  })
);

// --- SMS / OTP: what is configured, and a test send to the admin's own phone ---

router.get("/sms/status", (_req, res) => {
  const keySet = Boolean(integration("smsApiKey"));
  let route: string | null = null;
  let error: string | null = null;
  try {
    const p = fast2SmsFromEnv();
    route = p ? ({ q: "Quick SMS (q)", otp: "OTP route (otp)", dlt: "DLT template (dlt)", whatsapp: "WhatsApp OTP (whatsapp)" } as const)[p.route] : null;
    const fb = integration("smsFallbackRoute");
    if (route && fb && fb !== p!.route) route += ` → fallback ${fb}`;
  } catch (err) {
    error = (err as Error).message;
  }
  res.json({ mode: env.smsProviderMode, keySet, route, senderId: integration("smsSenderId") || null, error });
});

const smsTestSchema = z.object({
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number."),
  route: z.enum(FAST2SMS_ROUTES as [string, ...string[]]).optional(),
});
router.post(
  "/sms/test",
  asyncHandler(async (req, res) => {
    const { phone, route } = smsTestSchema.parse(req.body);
    let provider: ReturnType<typeof fast2SmsFromEnv>;
    try {
      provider = fast2SmsFromEnv(route as (typeof FAST2SMS_ROUTES)[number] | undefined);
    } catch (err) {
      throw new ApiError(400, (err as Error).message);
    }
    if (!provider) throw new ApiError(400, "No Fast2SMS API key is set yet — add it in Admin → Payment & SMS keys.");
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await provider.sendOtp(`+91${phone}`, code);
    res.json({ sent: true, code, route: provider.route });
  })
);

// --- SMS from the admin's phone (admin-app): the app fetches texts and sends them with its SIM card ---

router.get(
  "/sms-gateway/status",
  asyncHandler(async (_req, res) => {
    res.json(await smsGatewayStatus());
  })
);

/** The phone asks for texts to send (also its heartbeat). */
router.get(
  "/sms-gateway/next",
  asyncHandler(async (_req, res) => {
    res.json({ messages: await claimSmsForGateway() });
  })
);

const smsResultSchema = z.object({ ok: z.boolean(), error: z.string().max(200).optional() });
router.post(
  "/sms-gateway/:id/result",
  asyncHandler(async (req, res) => {
    const { ok, error } = smsResultSchema.parse(req.body);
    await reportSmsResult(String(req.params.id), ok, error);
    res.json({ ok: true });
  })
);

// --- App download link (Home slider "Download app" buttons) ---

/** What the admin saved, plus the version the apps are told (settingsService.getAppVersionInfo) and why. */
async function appDownloadView() {
  const saved = await getAppVersionSettings();
  return { ...saved, apkVersion: SERVED_APK_VERSION, announcedVersion: newerVersion(saved.latestVersion, SERVED_APK_VERSION) };
}

router.get(
  "/app-download",
  asyncHandler(async (_req, res) => {
    res.json(await appDownloadView());
  })
);

const appDownloadSchema = z.object({
  url: z.union([z.literal(""), z.string().trim().url().max(500).refine((u) => /^https?:\/\//i.test(u), "Link must start with http:// or https://")]),
  latestVersion: z.union([z.literal(""), z.string().trim().regex(/^\d+\.\d+\.\d+$/, "Version must look like 1.0.1").max(20)]).optional(),
});
router.put(
  "/app-download",
  asyncHandler(async (req, res) => {
    const { url, latestVersion } = appDownloadSchema.parse(req.body);
    await setAppDownloadUrl(url);
    if (latestVersion !== undefined) await setLatestAppVersion(latestVersion);
    res.json(await appDownloadView());
  })
);

// --- Gift codes (redeemed from the app's gift box) ---

router.get(
  "/gift-codes",
  asyncHandler(async (_req, res) => {
    res.json(await giftCodeService.listGiftCodes());
  })
);

const createGiftCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{0,20}$/, "Code can only have letters and numbers (up to 20).")
    .optional()
    .transform((v) => v || undefined)
    .refine((v) => v === undefined || v.length >= 4, "Code must be at least 4 characters."),
  amount: z.number().positive().max(100000),
  maxUses: z.number().int().min(1).max(100000),
});
router.post(
  "/gift-codes",
  asyncHandler(async (req, res) => {
    res.status(201).json(await giftCodeService.createGiftCode(createGiftCodeSchema.parse(req.body)));
  })
);

router.patch(
  "/gift-codes/:id",
  asyncHandler(async (req, res) => {
    const { active } = z.object({ active: z.boolean() }).parse(req.body);
    res.json(await giftCodeService.setGiftCodeActive(req.params.id, active));
  })
);

router.delete(
  "/gift-codes/:id",
  asyncHandler(async (req, res) => {
    await giftCodeService.deleteGiftCode(req.params.id);
    res.status(204).end();
  })
);

// --- Game settings ---

router.get("/settings", (_req, res) => {
  res.json(getGameSettings());
});

const settingsSchema = z.object({ maxPayout: z.number().int().min(MIN_MAX_PAYOUT).max(MAX_MAX_PAYOUT) });
router.patch(
  "/settings",
  asyncHandler(async (req, res) => {
    const { maxPayout } = settingsSchema.parse(req.body);
    res.json(await setMaxPayout(maxPayout));
  })
);

// --- Result Rules: what a round with one player does in each least-rule game (soloRuleService.ts) ---

router.get("/solo-rules", (_req, res) => {
  res.json(listSoloRules());
});

const soloRulesSchema = z.object({
  rules: z.record(z.enum(SOLO_GAME_KEYS), z.object({ mode: z.enum(["RANDOM", "LEAST"]), houseChancePercent: z.number().min(0).max(100) })),
});
router.put(
  "/solo-rules",
  asyncHandler(async (req, res) => {
    const { rules } = soloRulesSchema.parse(req.body);
    res.json(await setSoloRules(rules));
  })
);

// --- RTP control: the return-to-player of a group of games, or of one game (rtpControl.ts) ---

router.get("/rtp-control", (_req, res) => {
  res.json(listRtpControl());
});

const rtpPercentSchema = z.number().min(MIN_RTP_PERCENT).max(MAX_RTP_PERCENT).nullable();
const rtpControlSchema = z.object({
  groups: z.record(z.enum(RTP_GROUPS.map((g) => g.key) as [string, ...string[]]), rtpPercentSchema).optional(),
  games: z.record(z.enum(RTP_GAMES.map((g) => g.key) as [string, ...string[]]), rtpPercentSchema).optional(),
});
router.put(
  "/rtp-control",
  asyncHandler(async (req, res) => {
    const body = rtpControlSchema.parse(req.body);
    res.json(await setRtpControl(body as Parameters<typeof setRtpControl>[0]));
  })
);

// --- Promotion page (promotionService.ts) ---

router.get(
  "/promotion",
  asyncHandler(async (_req, res) => {
    res.json({ ...(await getPromotionConfig()), catalog: TILE_CATALOG, categories: TASK_CATEGORIES, maxTasks: MAX_TASKS });
  })
);

const promotionSchema = z.object({
  tiles: z.array(z.object({ key: z.enum(TILE_CATALOG.map((t) => t.key) as [TileKey, ...TileKey[]]), label: z.string().trim().min(1).max(30), visible: z.boolean() })).max(TILE_CATALOG.length),
  tasks: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        period: z.enum(["daily", "weekly"]),
        category: z.enum(TASK_CATEGORIES),
        target: z.number().int().min(1).max(100_000_000),
        reward: z.number().min(0.01).max(1_000_000),
      })
    )
    .max(MAX_TASKS),
});
router.put(
  "/promotion",
  asyncHandler(async (req, res) => {
    const body = promotionSchema.parse(req.body);
    if (new Set(body.tasks.map((t) => t.id)).size !== body.tasks.length) throw new ApiError(400, "Two tasks have the same id.");
    for (const t of body.tasks) if (t.reward > t.target) throw new ApiError(400, `A ₹${t.reward} reward for betting ₹${t.target} looks like a typo (more than the bet itself).`);
    res.json({ ...(await setPromotionConfig(body)), catalog: TILE_CATALOG, categories: TASK_CATEGORIES, maxTasks: MAX_TASKS });
  })
);

// --- Weekly Deposit Bonus (panel → Promotion; weeklyBonusService.ts) ---

router.get(
  "/weekly-bonus",
  asyncHandler(async (_req, res) => {
    res.json(await adminWeeklyBonus());
  })
);

const weeklyBonusSchema = z.object({
  enabled: z.boolean(),
  tiers: z
    .array(z.object({ deposit: z.number().int().min(1).max(MAX_WEEKLY_DEPOSIT), bonus: z.number().min(0.01).max(1_000_000) }))
    .min(1)
    .max(MAX_WEEKLY_TIERS),
});
router.put(
  "/weekly-bonus",
  asyncHandler(async (req, res) => {
    const body = weeklyBonusSchema.parse(req.body);
    const tiers = body.tiers.map((t) => ({ deposit: t.deposit, bonus: Math.round(t.bonus * 100) / 100 })).sort((a, b) => a.deposit - b.deposit);
    if (new Set(tiers.map((t) => t.deposit)).size !== tiers.length) throw new ApiError(400, "Two tiers have the same deposit.");
    for (const t of tiers) if (t.bonus > t.deposit) throw new ApiError(400, `A ₹${t.bonus} bonus for a ₹${t.deposit} deposit looks like a typo (more than the deposit itself).`);
    res.json(await setWeeklyBonusConfig({ enabled: body.enabled, tiers }));
  })
);

// --- Signup Bonus (panel → Signup Bonus; signupBonusService.ts) ---

router.get(
  "/signup-bonus",
  asyncHandler(async (_req, res) => {
    res.json(await adminSignupBonus());
  })
);

const signupBonusSchema = z.object({
  enabled: z.boolean(),
  amount: z.number().min(1, "The bonus must be at least ₹1.").max(MAX_SIGNUP_BONUS, `The bonus can be ₹${MAX_SIGNUP_BONUS} at most.`),
  /** The admin agreed that new deposits go off together with turning the bonus on. */
  switchDepositsOff: z.boolean().optional(),
});
router.put(
  "/signup-bonus",
  asyncHandler(async (req, res) => {
    const body = signupBonusSchema.parse(req.body);
    if (body.enabled) {
      if (body.switchDepositsOff) await gateways.saveGatewayChoice({ deposit: "off" });
      await assertDepositsOffForBonus();
    }
    res.json(await setSignupBonusConfig({ enabled: body.enabled, amount: Math.round(body.amount * 100) / 100 }));
  })
);

/** Lets a bonus player tie a new bank account at their next withdrawal. */
router.post(
  "/signup-bonus/:uid/free-bank",
  asyncHandler(async (req, res) => {
    res.json(await freeBonusBank(z.coerce.number().int().positive().parse(req.params.uid)));
  })
);

// --- New Invitation Bonus (panel → Promotion; inviteBonusService.ts) ---

router.get(
  "/invite-bonus",
  asyncHandler(async (_req, res) => {
    res.json(await adminInviteBonus());
  })
);

const inviteBonusSchema = z.object({
  enabled: z.boolean(),
  minDeposit: z.number().min(0).max(1_000_000),
  minBets: z.number().min(0).max(10_000_000),
  days: z.number().int().min(1).max(365),
  since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "The start day must look like 2026-12-07.").nullable(),
  tiers: z
    .array(z.object({ people: z.number().int().min(1).max(MAX_INVITE_PEOPLE), bonus: z.number().min(0.01).max(10_000_000) }))
    .min(1)
    .max(MAX_INVITE_TIERS),
});
router.put(
  "/invite-bonus",
  asyncHandler(async (req, res) => {
    const body = inviteBonusSchema.parse(req.body);
    const tiers = body.tiers.map((t) => ({ people: t.people, bonus: Math.round(t.bonus * 100) / 100 })).sort((a, b) => a.people - b.people);
    if (new Set(tiers.map((t) => t.people)).size !== tiers.length) throw new ApiError(400, "Two chests need the same number of people.");
    if (body.since && Number.isNaN(Date.parse(`${body.since}T00:00:00Z`))) throw new ApiError(400, "The start day is not a real date.");
    res.json(
      await setInviteBonusConfig({
        enabled: body.enabled,
        minDeposit: Math.round(body.minDeposit * 100) / 100,
        minBets: Math.round(body.minBets * 100) / 100,
        days: body.days,
        since: body.since,
        tiers,
      })
    );
  })
);

// --- Deposit Bonus banner (Promotion tab; depositBannerService.ts): on / off and where a tap on it goes ---

router.get(
  "/deposit-banner",
  asyncHandler(async (_req, res) => {
    res.json(await adminDepositBanner());
  })
);

const depositBannerSchema = z.object({ enabled: z.boolean(), target: customPageService.targetSchema });
router.put(
  "/deposit-banner",
  asyncHandler(async (req, res) => {
    const body = depositBannerSchema.parse(req.body);
    if (body.target === "DOWNLOAD") throw new ApiError(400, "The app download link can't be opened from inside the app. Pick another place.");
    await customPageService.checkTarget(body.target);
    res.json(await setDepositBannerConfig({ enabled: body.enabled, target: body.target }));
  })
);

// --- Messages to players (panel → Messages; playerNotificationService.ts) ---

router.get(
  "/messages",
  asyncHandler(async (_req, res) => {
    res.json(await sentMessages());
  })
);

const messageSchema = z.object({
  to: z.enum(["all", "player"]),
  uid: z.number().int().positive().max(2147483647).optional(),
  title: z.string().trim().min(1, "Write a title.").max(80),
  body: z.string().trim().min(1, "Write the message.").max(500),
  giftCode: z.string().trim().max(40).optional(),
});
router.post(
  "/messages",
  asyncHandler(async (req, res) => {
    const { to, uid, title, body, giftCode } = messageSchema.parse(req.body);
    const msg = { title, body, giftCode: giftCode || undefined };
    if (to === "player") {
      if (!uid) throw new ApiError(400, "Enter the player's UID.");
      return res.status(201).json(await sendToPlayer(uid, msg));
    }
    res.status(201).json(await sendBroadcast(msg));
  })
);

// --- Automatic withdrawals (autoPayoutService.ts) ---

router.get(
  "/auto-payout",
  asyncHandler(async (_req, res) => {
    res.json({ ...(await getAutoPayoutSettings()), limit: MAX_AUTO_PAYOUT_MAX });
  })
);

const autoPayoutSchema = z.object({ enabled: z.boolean(), max: z.number().int().min(100).max(MAX_AUTO_PAYOUT_MAX) });
router.put(
  "/auto-payout",
  asyncHandler(async (req, res) => {
    res.json({ ...(await setAutoPayoutSettings(autoPayoutSchema.parse(req.body))), limit: MAX_AUTO_PAYOUT_MAX });
  })
);

// --- Invites / agents (agentService.ts): who invited whom and what it earned ---

router.get(
  "/agents",
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 60) : "";
    res.json(await adminAgentOverview(search));
  })
);

router.get(
  "/agents/:uid",
  asyncHandler(async (req, res) => {
    const uid = Number(req.params.uid);
    if (!isUid(uid)) throw new ApiError(400, "Enter a valid UID.");
    res.json(await adminAgentDetail(uid));
  })
);

// --- Deposit bonus slabs (depositBonusService.ts) ---

router.get(
  "/deposit-bonus",
  asyncHandler(async (_req, res) => {
    res.json(await getDepositBonusView());
  })
);

const bonusTierSchema = z.object({
  min: z.number().int().min(1).max(MAX_TIER_AMOUNT),
  bonus: z.number().min(0).max(MAX_TIER_AMOUNT).transform((b) => Math.round(b * 100) / 100),
});
const bonusRuleSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("percent"),
    percent: z.number().min(0).max(MAX_BONUS_PERCENT),
    // 0 = no limit
    cap: z.number().min(0).max(MAX_TIER_AMOUNT),
  }),
  z.object({
    type: z.literal("slabs"),
    tiers: z
      .array(bonusTierSchema)
      .max(MAX_BONUS_TIERS)
      .refine((t) => new Set(t.map((x) => x.min)).size === t.length, "Two slabs have the same deposit amount."),
  }),
]);
const depositBonusSchema = z.object({
  // reset: forget the rules and go back to the default percent bonus.
  reset: z.boolean().optional(),
  enabled: z.boolean(),
  first: bonusRuleSchema,
  every: bonusRuleSchema,
});
router.put(
  "/deposit-bonus",
  asyncHandler(async (req, res) => {
    const body = depositBonusSchema.parse(req.body);
    if (body.reset) return res.json(await setDepositBonusConfig(null));
    const empty = (r: z.infer<typeof bonusRuleSchema>) => (r.type === "percent" ? r.percent === 0 : r.tiers.length === 0);
    if (body.enabled && empty(body.first) && empty(body.every)) throw new ApiError(400, "Set a bonus for the first deposit or for every deposit, or switch the bonus off.");
    res.json(await setDepositBonusConfig({ enabled: body.enabled, first: body.first, every: body.every }));
  })
);

// --- Deposit Offer: slabs per deposit number, shown as the app's popup (depositBonusService.ts) ---

router.get(
  "/deposit-offer",
  asyncHandler(async (_req, res) => {
    res.json({ ...(await getDepositOffer()), maxStages: MAX_OFFER_STAGES, maxTiers: MAX_OFFER_TIERS });
  })
);

const offerTierSchema = z.object({ min: z.number().int().min(1).max(MAX_TIER_AMOUNT), bonus: z.number().min(0).max(MAX_TIER_AMOUNT) });
const depositOfferSchema = z.object({
  enabled: z.boolean(),
  stages: z.array(z.array(offerTierSchema).max(MAX_OFFER_TIERS)).max(MAX_OFFER_STAGES),
});
router.put(
  "/deposit-offer",
  asyncHandler(async (req, res) => {
    const body = depositOfferSchema.parse(req.body);
    for (const [i, tiers] of body.stages.entries()) {
      const mins = tiers.map((t) => t.min);
      if (new Set(mins).size !== mins.length) throw new ApiError(400, `Deposit ${i + 1}: two rows have the same deposit amount.`);
      for (const t of tiers) if (t.bonus > t.min * 2) throw new ApiError(400, `Deposit ${i + 1}: a ₹${t.bonus} bonus on ₹${t.min} looks like a typo (more than double the deposit).`);
    }
    if (body.enabled && !body.stages.some((t) => t.length > 0)) throw new ApiError(400, "Add at least one row, or switch the offer off.");
    res.json({ ...(await setDepositOffer(body)), maxStages: MAX_OFFER_STAGES, maxTiers: MAX_OFFER_TIERS });
  })
);

// --- The Deposit screen's amount buttons (depositBonusService.ts) ---

router.get(
  "/deposit-amounts",
  asyncHandler(async (_req, res) => {
    res.json({ amounts: await getDepositAmounts(), min: rupayex.MIN_UPI_DEPOSIT, max: rupayex.MAX_UPI_DEPOSIT, maxButtons: MAX_DEPOSIT_AMOUNTS, defaults: DEFAULT_DEPOSIT_AMOUNTS });
  })
);

const depositAmountsSchema = z.object({
  // reset: back to the default buttons.
  reset: z.boolean().optional(),
  amounts: z
    .array(z.number().int().min(rupayex.MIN_UPI_DEPOSIT).max(rupayex.MAX_UPI_DEPOSIT))
    .max(MAX_DEPOSIT_AMOUNTS)
    .refine((a) => new Set(a).size === a.length, "The same amount is there twice."),
});
router.put(
  "/deposit-amounts",
  asyncHandler(async (req, res) => {
    const body = depositAmountsSchema.parse(req.body);
    if (!body.reset && body.amounts.length === 0) throw new ApiError(400, "Keep at least one amount.");
    res.json(await setDepositAmounts(body.reset ? null : body.amounts));
  })
);

// --- Withdraw Desk: one easy page for every withdrawal (waiting / sent / paid / rejected) ---
// Read-only: the buttons on that page use the same withdrawal routes below.

const withdrawDeskQuery = z.object({
  // action = waits for the admin (nothing sent yet); sent = sent to a payment company, waiting for it
  bucket: z.enum(["action", "sent", "paid", "rejected", "all"]).default("action"),
  period: z.enum(["today", "yesterday", "7d", "30d", "all"]).default("all"),
  gateway: z.string().trim().max(20).optional(),
  q: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(25),
});
router.get(
  "/withdraw-desk",
  asyncHandler(async (req, res) => {
    const f = withdrawDeskQuery.parse(req.query);
    // Payouts sent to a payment company move on as it reports them (in the background).
    gateways.sweepAll().catch((err) => console.error("Payment gateway sweep failed", err));

    const bucketWhere: Record<string, Prisma.TransactionWhereInput> = {
      action: { status: "PENDING", provider: null },
      sent: { status: "PENDING", provider: { not: null } },
      paid: { status: "COMPLETED" },
      rejected: { status: "FAILED" },
      all: {},
    };
    const from = historyFrom(f.period);
    const to = f.period === "yesterday" ? historyFrom("today") : null;
    const base: Prisma.TransactionWhereInput = { type: "WITHDRAWAL" };
    const where: Prisma.TransactionWhereInput = { ...base, ...bucketWhere[f.bucket] };
    if (from || to) where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) };
    if (f.gateway === "manual") where.provider = MANUAL;
    else if (f.gateway && (GATEWAY_KEYS as readonly string[]).includes(f.gateway)) where.provider = f.gateway;
    if (f.q) {
      const digits = f.q.replace(/\D/g, "");
      const onlyNumber = /^[\d\s+()-]+$/.test(f.q);
      const or: Prisma.TransactionWhereInput[] = [
        { providerReferenceId: { equals: f.q, mode: "insensitive" } },
        { user: { OR: [{ firstName: { contains: f.q, mode: "insensitive" } }, { lastName: { contains: f.q, mode: "insensitive" } }, { email: { contains: f.q, mode: "insensitive" } }, { payoutAccountNumber: { contains: f.q } }, { payoutAccountHolderName: { contains: f.q, mode: "insensitive" } }] } },
      ];
      if (/^u?\d{4,7}$/i.test(f.q)) or.push({ user: { uid: Number(digits) } });
      // Digits are a phone number / amount only when the whole search is a number (a name like "Ravi 2" is not).
      if (onlyNumber && digits.length >= 4) or.push({ user: { phone: { contains: digits } } });
      if (/^\d{3,7}$/.test(f.q)) or.push({ amount: Number(digits) });
      where.OR = or;
    }

    const [total, rows] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        // Waiting ones: oldest first (who has waited longest); history: newest first.
        orderBy: [{ createdAt: f.bucket === "action" || f.bucket === "sent" ? "asc" : "desc" }, { id: "asc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
        select: {
          id: true, amount: true, fee: true, status: true, provider: true, providerReferenceId: true, providerFee: true, sentAt: true, createdAt: true, userId: true,
          user: { select: { ...userSummarySelect, isBanned: true, payoutAccountHolderName: true, payoutAccountNumber: true, payoutIfsc: true } },
        },
      }),
    ]);

    // Per player on this page: what to look at before paying.
    const userIds = [...new Set(rows.map((r) => r.userId))];
    const accounts = [...new Set(rows.map((r) => r.user.payoutAccountNumber).filter((a): a is string => !!a))];
    const [testDeposits, paidBefore, waitingNow, sameBank, wallets] = userIds.length
      ? await Promise.all([
          prisma.transaction.findMany({ where: { userId: { in: userIds }, type: "DEPOSIT", provider: STOCKPAY_PROVIDER, status: "COMPLETED", reversedAt: null }, distinct: ["userId"], select: { userId: true } }),
          prisma.transaction.groupBy({ by: ["userId"], where: { userId: { in: userIds }, type: "WITHDRAWAL", status: "COMPLETED" }, _count: true, _sum: { amount: true } }),
          prisma.transaction.groupBy({ by: ["userId"], where: { userId: { in: userIds }, type: "WITHDRAWAL", status: "PENDING" }, _count: true }),
          accounts.length ? prisma.user.findMany({ where: { payoutAccountNumber: { in: accounts } }, select: { uid: true, payoutAccountNumber: true, id: true } }) : Promise.resolve([]),
          prisma.wallet.findMany({ where: { userId: { in: userIds } }, select: { userId: true, balance: true } }),
        ])
      : [[], [], [], [], []];
    const testSet = new Set(testDeposits.map((t) => t.userId));
    const paidMap = new Map(paidBefore.map((p) => [p.userId, { n: p._count, total: Number(p._sum.amount ?? 0) }]));
    const waitMap = new Map(waitingNow.map((p) => [p.userId, p._count]));
    const balMap = new Map(wallets.map((w) => [w.userId, Number(w.balance)]));

    const items = rows.map((w) => {
      const sharedWith = w.user.payoutAccountNumber
        ? sameBank.filter((u) => u.payoutAccountNumber === w.user.payoutAccountNumber && u.id !== w.userId).map((u) => u.uid)
        : [];
      const paid = paidMap.get(w.userId) ?? { n: 0, total: 0 };
      const flags: string[] = [];
      if (testSet.has(w.userId)) flags.push("Has StockPay TEST (play-money) deposits — do not pay real money");
      if (sharedWith.length) flags.push(`Same bank account as UID ${sharedWith.join(", ")}`);
      if (!w.user.payoutAccountNumber) flags.push("No bank account on file");
      if ((waitMap.get(w.userId) ?? 0) > 1) flags.push(`${waitMap.get(w.userId)} withdrawals waiting from this player`);
      if (w.user.isBanned) flags.push("Player is banned");
      if (w.status === "PENDING" && paid.n === 0) flags.push("First withdrawal of this player");
      return {
        id: w.id, amount: Number(w.amount), fee: Number(w.fee ?? 0), status: w.status, provider: w.provider, reference: w.providerReferenceId,
        providerFee: w.providerFee != null ? Number(w.providerFee) : null, sentAt: w.sentAt, createdAt: w.createdAt,
        player: { uid: w.user.uid, name: [w.user.firstName, w.user.lastName].filter(Boolean).join(" ") || "Unknown", phone: w.user.phone, email: w.user.email,
          holder: w.user.payoutAccountHolderName, account: w.user.payoutAccountNumber, ifsc: w.user.payoutIfsc, balance: balMap.get(w.userId) ?? 0, paidCount: paid.n, paidTotal: paid.total },
        flags, danger: testSet.has(w.userId) || sharedWith.length > 0 || !w.user.payoutAccountNumber || !!w.user.isBanned,
      };
    });

    // Counts for the tabs (not narrowed by the period / search) and what happened today.
    const midnight = historyFrom("today")!;
    const [needs, sent, paidToday, rejToday, payoutsToday] = await Promise.all([
      prisma.transaction.aggregate({ where: { ...base, ...bucketWhere.action }, _count: true, _sum: { amount: true }, _min: { createdAt: true } }),
      prisma.transaction.aggregate({ where: { ...base, ...bucketWhere.sent }, _count: true, _sum: { amount: true } }),
      prisma.transaction.aggregate({ where: { ...base, status: "COMPLETED", createdAt: { gte: midnight } }, _count: true, _sum: { amount: true } }),
      prisma.transaction.aggregate({ where: { ...base, status: "FAILED", createdAt: { gte: midnight } }, _count: true, _sum: { amount: true } }),
      prisma.transaction.aggregate({ where: { ...base, status: "COMPLETED", createdAt: { gte: midnight } }, _sum: { fee: true, providerFee: true } }),
    ]);
    const filtered = await prisma.transaction.aggregate({ where, _sum: { amount: true } });
    res.json({
      total, page: f.page, pageSize: f.pageSize, pageCount: Math.max(1, Math.ceil(total / f.pageSize)), filteredAmount: Number(filtered._sum.amount ?? 0),
      summary: {
        needCount: needs._count, needAmount: Number(needs._sum.amount ?? 0), oldestWaiting: needs._min.createdAt,
        sentCount: sent._count, sentAmount: Number(sent._sum.amount ?? 0),
        paidTodayCount: paidToday._count, paidTodayAmount: Number(paidToday._sum.amount ?? 0),
        rejectedTodayCount: rejToday._count, rejectedTodayAmount: Number(rejToday._sum.amount ?? 0),
        feeKeptToday: Number(payoutsToday._sum.fee ?? 0), companyFeeToday: Number(payoutsToday._sum.providerFee ?? 0),
      },
      rows: items,
    });
  })
);

// --- Withdrawals (require manual approval — see wallet.routes.ts POST /withdraw) ---

const withdrawalStatusQuery = z.enum(["PENDING", "COMPLETED", "FAILED"]).optional();
router.get(
  "/withdrawals",
  asyncHandler(async (req, res) => {
    const status = withdrawalStatusQuery.parse(req.query.status);
    // Payouts sent with a payment company move on as it reports them (throttled,
    // in the background so an outage there never holds up this list).
    gateways.sweepAll().catch((err) => console.error("Payment gateway sweep failed", err));
    const withdrawals = await prisma.transaction.findMany({
      where: { type: "WITHDRAWAL", status },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            payoutAccountHolderName: true,
            payoutAccountNumber: true,
            payoutIfsc: true,
          },
        },
      },
      take: 200,
    });
    // Players who have StockPay TEST deposits ("Simulate successful payment"
    // = play money): flagged so the panel warns before real money is paid out.
    const testUsers = new Set(
      (
        await prisma.transaction.findMany({
          where: { userId: { in: [...new Set(withdrawals.map((w) => w.userId))] }, provider: STOCKPAY_PROVIDER, type: "DEPOSIT", status: "COMPLETED" },
          distinct: ["userId"],
          select: { userId: true },
        })
      ).map((r) => r.userId)
    );
    res.json(withdrawals.map((w) => ({ ...w, testMoney: testUsers.has(w.userId) })));
  })
);

// A pending withdrawal is claimed before anything is paid or refunded, by a
// single conditional update that only one request can win: a double click,
// a retried request or an approve racing a reject finds it already claimed
// and stops.
const unclaimedPendingWithdrawal = (id: string) =>
  ({ id, type: "WITHDRAWAL", status: "PENDING", provider: null }) as const;

router.post(
  "/withdrawals/:transactionId/approve",
  asyncHandler(async (req, res) => {
    const transaction = await prisma.transaction.findUniqueOrThrow({ where: { id: req.params.transactionId } });
    // Paid out by hand (UPI / bank transfer): the admin gives the payment's
    // UTR/reference and the request is simply marked paid. Nothing here sends
    // money, so there is no "approve" without one: it used to go through a
    // stand-in payment provider that marked the withdrawal paid while no money
    // was sent (the panel always asks for the UTR; RupayEx pays from its own button).
    const reference = typeof req.body?.reference === "string" ? req.body.reference.trim() : "";
    if (reference.length < 4 || reference.length > 60) throw new ApiError(400, "Enter the UTR / reference of the payment you sent (4-60 characters).");
    await assertReferenceUnused("WITHDRAWAL", reference);
    const marked = await prisma.transaction.updateMany({
      where: unclaimedPendingWithdrawal(transaction.id),
      data: { status: "COMPLETED", provider: MANUAL, providerReferenceId: reference },
    });
    if (marked.count === 0) throw new ApiError(400, "This withdrawal is not pending, or is already being processed.");
    res.json(await prisma.transaction.findUniqueOrThrow({ where: { id: transaction.id } }));
  })
);

// Bank payouts through a payment company (upiGateway.ts), one set of routes per company (rupayex, qopay):
// sent only from here (or by the auto payout, through the live company), by the admin's button; the status
// check moves it on (SUCCESS -> paid, REJECTED -> refunded) and the list above runs the same check for
// every open one. A NEW payout needs the company to be live for payouts (Admin -> Payment gateways); one
// already sent keeps being followed whatever the switch says.
const payoutSchema = z.object({ account: z.string().trim().min(1).max(40) });
const settleSchema = z.object({ outcome: z.enum(["paid", "refund"]) });
for (const key of GATEWAY_KEYS as readonly GatewayKey[]) {
  const gw = gateways.GATEWAYS[key];
  router.post(
    `/withdrawals/:transactionId/${key}`,
    asyncHandler(async (req, res) => {
      // The account number the admin was shown: refused if the player has changed it since.
      const { account } = payoutSchema.parse(req.body ?? {});
      gateways.assertPayoutLive(key);
      const result = await gw.sendPayout(req.params.transactionId, account);
      res.json({ ...result, transaction: await prisma.transaction.findUniqueOrThrow({ where: { id: req.params.transactionId } }) });
    })
  );
  router.post(
    `/withdrawals/:transactionId/${key}-status`,
    asyncHandler(async (req, res) => {
      const result = await gw.syncPayout(req.params.transactionId);
      res.json({ ...result, transaction: await prisma.transaction.findUniqueOrThrow({ where: { id: req.params.transactionId } }) });
    })
  );
  // After checking the company's own dashboard: settle a payout it won't
  // settle itself - paid, or failed with the amount refunded to the player.
  router.post(
    `/withdrawals/:transactionId/${key}-settle`,
    asyncHandler(async (req, res) => {
      const { outcome } = settleSchema.parse(req.body ?? {});
      const tx = await gw.settlePayoutByHand(req.params.transactionId, outcome);
      if (outcome === "refund") await notifyWithdrawalRefund(tx.userId, Number(tx.amount));
      res.json(tx);
    })
  );
  router.get(
    `/${key}/balance`,
    asyncHandler(async (_req, res) => {
      res.json(await gw.walletBalance());
    })
  );
}

// --- Event pages (Christmas, New Year, ...): a ready banner + page added to Promotion Pages, hidden until shown (eventPacksService.ts) ---
router.get("/event-packs", asyncHandler(async (_req, res) => { res.json(await eventPacks.listEventPacks()); }));
router.post(
  "/event-packs/:key/add",
  asyncHandler(async (req, res) => {
    const origin = `${req.protocol}://${req.get("host")}`;
    res.json(await eventPacks.addEventPack(req.params.key, origin));
  })
);
router.post(
  "/event-packs/:key/show",
  asyncHandler(async (req, res) => {
    const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body ?? {});
    res.json(await eventPacks.showEventPack(req.params.key, enabled));
  })
);

// --- SunPay Payments: every webhook SunPay sent, the ones needing a look first (sunpayService.ts) ---
router.get(
  "/sunpay/webhooks",
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
    res.json(await sunpay.listWebhooks({ filter: req.query.filter === "all" || q ? "all" : "attention", q: q || undefined }));
  })
);
// One-click credit of a paid webhook whose amount did not match the order (what SunPay reported is credited, once).
router.post(
  "/sunpay/webhooks/:id/credit",
  asyncHandler(async (req, res) => {
    res.json(await sunpay.creditSavedWebhook(req.params.id));
  })
);
// Tells whether the saved SunPay keys are right, without making an order or a payment.
router.post(
  "/sunpay/check-keys",
  asyncHandler(async (_req, res) => {
    res.json(await sunpay.checkKeys());
  })
);

// --- Payment gateways: which company is live for deposits and payouts ---
router.get(
  "/payment-gateways",
  asyncHandler(async (_req, res) => {
    res.json({ ...gateways.gatewaysView(), signupBonusOn: (await getSignupBonusConfig()).enabled });
  })
);
const gatewayChoiceSchema = z
  .object({ deposit: z.enum(["rupayex", "qopay", "sunpay", "off"]).optional(), payout: z.enum(["rupayex", "qopay", "sunpay", "off"]).optional() })
  .strict()
  .refine((v) => v.deposit !== undefined || v.payout !== undefined, "Nothing to change.");
router.put(
  "/payment-gateways",
  asyncHandler(async (req, res) => {
    const view = await gateways.saveGatewayChoice(gatewayChoiceSchema.parse(req.body ?? {}));
    // The signup bonus is given only while new deposits are off.
    const signupBonusStopped = view.choice.deposit !== "off" && (await stopSignupBonus());
    res.json({ ...view, signupBonusOn: (await getSignupBonusConfig()).enabled, signupBonusStopped });
  })
);

router.post(
  "/withdrawals/:transactionId/reject",
  asyncHandler(async (req, res) => {
    const transaction = await prisma.transaction.findUniqueOrThrow({ where: { id: req.params.transactionId } });
    // Refund the earmarked amount (it was deducted the moment the
    // withdrawal was requested — see wallet.routes.ts) and record the
    // reversal as its own transaction so the customer's history stays
    // accurate rather than showing a debit for money that never left.
    // The claim and the refund commit together, so it is refunded once.
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.transaction.updateMany({
        where: unclaimedPendingWithdrawal(transaction.id),
        data: { status: "FAILED" },
      });
      if (claimed.count === 0) {
        throw new ApiError(400, "This withdrawal is not pending, or is already being processed.");
      }
      await tx.wallet.update({
        where: { userId: transaction.userId },
        data: { balance: { increment: transaction.amount } },
      });
      await tx.transaction.create({
        data: { userId: transaction.userId, type: "WITHDRAWAL_REVERSAL", amount: transaction.amount, status: "COMPLETED" },
      });
      return tx.transaction.findUniqueOrThrow({ where: { id: transaction.id } });
    });
    await notifyWithdrawalRefund(transaction.userId, Number(transaction.amount));
    res.json(updated);
  })
);

// --- Support tickets / Live Support chat ---

router.get(
  "/support-tickets",
  asyncHandler(async (_req, res) => {
    const tickets = await prisma.supportTicket.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      // Everything but the screenshot's bytes (fetched one at a time below).
      select: {
        id: true,
        userId: true,
        topic: true,
        message: true,
        status: true,
        createdAt: true,
        resolvedAt: true,
        category: true,
        orderRef: true,
        amount: true,
        utr: true,
        attachmentType: true,
        user: { select: { uid: true, firstName: true, lastName: true, email: true, phone: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      take: 200,
    });
    res.json(tickets.map(({ attachmentType, ...t }) => ({ ...t, hasAttachment: Boolean(attachmentType) })));
  })
);

/** A request's screenshot, as a data URL for the panel to show. */
router.get(
  "/support-tickets/:ticketId/attachment",
  asyncHandler(async (req, res) => {
    const t = await prisma.supportTicket.findUniqueOrThrow({ where: { id: req.params.ticketId }, select: { attachment: true, attachmentType: true } });
    if (!t.attachment || !t.attachmentType) throw new ApiError(404, "No screenshot on this request.");
    res.json({ dataUrl: `data:${t.attachmentType};base64,${Buffer.from(t.attachment).toString("base64")}` });
  })
);

// The Customer Service page's Telegram link.
router.get(
  "/support-links",
  asyncHandler(async (_req, res) => {
    res.json({ telegramUrl: await getSupportTelegramUrl() });
  })
);
const supportLinksSchema = z.object({
  telegramUrl: z.union([z.literal(""), z.string().trim().url().max(300).refine((u) => /^https?:\/\//i.test(u), "Link must start with http:// or https://")]),
});
router.put(
  "/support-links",
  asyncHandler(async (req, res) => {
    res.json(await setSupportTelegramUrl(supportLinksSchema.parse(req.body).telegramUrl));
  })
);

router.get(
  "/support-tickets/:ticketId/messages",
  asyncHandler(async (req, res) => {
    const messages = await prisma.chatMessage.findMany({
      where: { ticketId: req.params.ticketId },
      orderBy: { createdAt: "asc" },
    });
    res.json(messages);
  })
);

const replySchema = z.object({ text: z.string().trim().min(1).max(2000) });

router.post(
  "/support-tickets/:ticketId/reply",
  asyncHandler(async (req, res) => {
    const { text } = replySchema.parse(req.body);
    const message = await prisma.chatMessage.create({
      data: { ticketId: req.params.ticketId, sender: "ADMIN", text },
    });
    res.status(201).json(message);
  })
);

router.patch(
  "/support-tickets/:ticketId/reopen",
  asyncHandler(async (req, res) => {
    res.json(await prisma.supportTicket.update({ where: { id: req.params.ticketId }, data: { status: "OPEN", resolvedAt: null } }));
  })
);

router.patch(
  "/support-tickets/:ticketId/resolve",
  asyncHandler(async (req, res) => {
    const ticket = await prisma.supportTicket.update({
      where: { id: req.params.ticketId },
      data: { status: "RESOLVED", resolvedAt: new Date() },
    });
    res.json(ticket);
  })
);

// --- Live game monitoring (Win Go / Aviator / ...) ---
// Everything here is read-only — lets an admin watch a round unfold, check
// past rounds against their revealed seed, and audit who's actually been
// betting, without granting any special foresight the game's fairness
// model wouldn't otherwise allow (the live views below return exactly what
// a player already sees).

const winGoDurationQuery = z.coerce.number().refine((n) => winGoService.WINGO_DURATIONS.includes(n as winGoService.WinGoDuration), {
  message: "Invalid duration",
});

router.get(
  "/wingo/live",
  asyncHandler(async (req, res) => {
    const duration = winGoDurationQuery.parse(req.query.duration ?? 30);
    res.json(await winGoService.getCurrentRoundView(duration));
  })
);

router.get(
  "/wingo/rounds",
  asyncHandler(async (req, res) => {
    const duration = winGoDurationQuery.parse(req.query.duration ?? 30);
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    res.json(await winGoService.getWinGoHistory(duration, limit));
  })
);

router.get(
  "/wingo/bets",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const duration = req.query.duration ? winGoDurationQuery.parse(req.query.duration) : undefined;
    const bets = await prisma.winGoBet.findMany({
      where: duration ? { round: { durationSeconds: duration } } : undefined,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: { select: userSummarySelect },
        round: { select: { periodNumber: true, durationSeconds: true, settled: true } },
      },
    });
    res.json(bets);
  })
);

router.get(
  "/aviator/live",
  asyncHandler(async (_req, res) => {
    res.json(await aviatorService.getCurrentRoundView());
  })
);

router.get(
  "/aviator/rounds",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    res.json(await aviatorService.getHistory(limit));
  })
);

router.get(
  "/aviator/bets",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const bets = await prisma.aviatorBet.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: { select: userSummarySelect },
        round: { select: { periodNumber: true, crashMultiplier: true, settled: true } },
      },
    });
    res.json(bets);
  })
);

router.get("/chicken-road/config", (_req, res) => {
  res.json(getChickenRoadConfig());
});

router.get(
  "/chicken-road/rounds",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const rounds = await prisma.chickenRoadRound.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { user: { select: userSummarySelect } },
    });
    res.json(rounds);
  })
);

router.get("/mines/config", (_req, res) => {
  res.json(getMinesConfig());
});

router.get(
  "/mines/rounds",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const rounds = await prisma.minesRound.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { user: { select: userSummarySelect } },
    });
    res.json(rounds);
  })
);

// --- Home-screen popups ---

router.get(
  "/popups",
  asyncHandler(async (_req, res) => {
    res.json(await popupService.listAllPopups());
  })
);

// Empty text / target clears the button. The target is the app screen name of a game (e.g. "Aviator"), "Deposit", "DOWNLOAD",
// a custom page ("page:<id>", Admin → Pages) or a website ("url:https://..."); the app ignores targets it doesn't know.
const popupButtonSchema = {
  buttonText: z.string().trim().max(20).nullish().transform((v) => v || null),
  buttonTarget: z.union([z.literal(""), customPageService.targetSchema]).nullish().transform((v) => v || null),
};
const createPopupSchema = z.object({
  title: z.string().trim().min(1).max(80),
  imageBase64: z.string().min(1),
  mimeType: z.enum(popupService.POPUP_MIME_TYPES),
  width: z.number().int().min(50).max(4000),
  height: z.number().int().min(50).max(4000),
  kind: z.enum(popupService.POPUP_KINDS).default("POPUP"),
  ...popupButtonSchema,
});
router.post(
  "/popups",
  asyncHandler(async (req, res) => {
    const input = createPopupSchema.parse(req.body);
    await customPageService.checkTarget(input.buttonTarget);
    res.status(201).json(await popupService.createPopup(input));
  })
);

const updatePopupSchema = z
  .object({
    title: z.string().trim().min(1).max(80).optional(),
    active: z.boolean().optional(),
    buttonText: popupButtonSchema.buttonText.optional(),
    buttonTarget: popupButtonSchema.buttonTarget.optional(),
    // a new picture (Admin → Promotion Pages: "Change picture"); all four together
    imageBase64: z.string().min(1).optional(),
    mimeType: z.enum(popupService.POPUP_MIME_TYPES).optional(),
    width: z.number().int().min(50).max(4000).optional(),
    height: z.number().int().min(50).max(4000).optional(),
  })
  .refine((v) => [v.imageBase64, v.mimeType, v.width, v.height].every((x) => x === undefined) || [v.imageBase64, v.mimeType, v.width, v.height].every((x) => x !== undefined), {
    message: "A new picture needs its data, type, width and height.",
  });
router.patch(
  "/popups/:id",
  asyncHandler(async (req, res) => {
    const input = updatePopupSchema.parse(req.body);
    await customPageService.checkTarget(input.buttonTarget);
    res.json(await popupService.updatePopup(req.params.id, input));
  })
);

const reorderPopupsSchema = z.object({ ids: z.array(z.string().min(1)).max(200), kind: z.enum(popupService.POPUP_KINDS).default("POPUP") });
router.post(
  "/popups/reorder",
  asyncHandler(async (req, res) => {
    const { ids, kind } = reorderPopupsSchema.parse(req.body);
    res.json(await popupService.reorderPopups(ids, kind));
  })
);

router.delete(
  "/popups/:id",
  asyncHandler(async (req, res) => {
    await popupService.deletePopup(req.params.id);
    res.status(204).end();
  })
);

// --- Custom pages (Admin → Pages): what a banner, a popup or a page's button can open in the app ---

router.get(
  "/pages",
  asyncHandler(async (_req, res) => {
    res.json(await customPageService.listPages());
  })
);

const pageSchema = z.object({
  title: z.string().trim().min(1, "Give the page a name.").max(80),
  blocks: customPageService.blocksSchema,
  background: z.enum(customPageService.PAGE_BACKGROUNDS).optional(),
  bgImageId: z.string().uuid().nullable().optional(),
  bgShade: z.enum(customPageService.SHADES).optional(),
  showTitle: z.boolean().optional(),
});
router.post(
  "/pages",
  asyncHandler(async (req, res) => {
    res.status(201).json(await customPageService.createPage(pageSchema.parse(req.body)));
  })
);

router.put(
  "/pages/:id",
  asyncHandler(async (req, res) => {
    res.json(await customPageService.updatePage(req.params.id, pageSchema.partial().extend({ active: z.boolean().optional() }).parse(req.body)));
  })
);

router.delete(
  "/pages/:id",
  asyncHandler(async (req, res) => {
    await customPageService.deletePage(req.params.id);
    res.status(204).end();
  })
);

const pageImageSchema = z.object({
  imageBase64: z.string().min(1),
  mimeType: z.enum(customPageService.PAGE_IMAGE_MIME_TYPES),
  width: z.number().int().min(50).max(2400),
  height: z.number().int().min(20).max(12000),
});
// The banner's own picture as a page picture (Promotion Pages: its picture on top of its page)
router.post(
  "/pages/images/from-banner/:id",
  asyncHandler(async (req, res) => {
    res.status(201).json(await customPageService.copyBannerPicture(req.params.id));
  })
);

router.post(
  "/pages/images",
  asyncHandler(async (req, res) => {
    res.status(201).json(await customPageService.uploadPageImage(pageImageSchema.parse(req.body)));
  })
);

export default router;
