import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { createPopup } from "./popupService";
import { createPage, uploadPageImage, updatePage, type PageBlock } from "./customPageService";

/**
 * Event packs (owner, 2026-12-09: "5 kinds of events: a banner and a page each, that I can edit myself"). Admin → Pages → Ready pages →
 * "Event pages": Christmas, New Year, Lohri / Makar Sankranti, Republic Day and Weekend Dhamaka. "Add" makes, in the admin's own
 * Promotion Pages, a banner (a Promotion card) and the page it opens, from the ready pictures; from then on they are ordinary
 * Promotion Pages items: the admin edits the banner picture, the page's blocks, its design and its dates there, or deletes them.
 * They are added HIDDEN: nothing shows to players until the admin presses Show.
 *
 * They promise nothing: no amount, no bonus. The page greets, points to the games and to the bonuses that really run (the Promotion
 * page and the Deposit screen) and carries a notice box and a countdown for the admin to fill with the event's own offer. This needs
 * no app update: it uses the banners and page blocks of app 1.0.136 and newer.
 * Setting "eventPacks": { [key]: { popupId, pageId, addedAt } } remembers what was made, so one pack is not added twice by mistake.
 */
const KEY = "eventPacks";

type Button = { label: string; target: string; color: "gold" | "red" | "green" | "blue" | "purple" };
interface EventDef {
  key: string;
  title: string;
  when: string;
  note: string;
  background: "dark" | "red" | "blue" | "purple" | "green";
  greeting: string;
  body: string;
  endsAt: () => Date;
  buttons: Button[];
}

const IST = 330 * 60_000;
/** Midnight (India) that starts the given day, as a Date. */
const istMidnight = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d) - IST);
/** The next occurrence of month/day at or after today (India), at its midnight, plus `plusDays`. */
function nextYearly(month: number, day: number, plusDays: number): Date {
  const now = new Date(Date.now() + IST);
  let y = now.getUTCFullYear();
  if (new Date(Date.UTC(y, month - 1, day + plusDays)) < now) y += 1;
  return istMidnight(y, month, day + plusDays);
}
/** The coming Monday 00:00 India (a weekend event ends when the weekend does). */
function nextMonday(): Date {
  const now = new Date(Date.now() + IST);
  const add = ((8 - now.getUTCDay()) % 7) || 7;
  return istMidnight(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate() + add);
}

export const EVENTS: EventDef[] = [
  {
    key: "christmas", title: "Christmas", when: "25 December", note: "Red and gold, a Christmas tree with gifts.", background: "red",
    greeting: "Merry Christmas from NovaPlay!", body: "Wishing you and your family a joyful Christmas. Enjoy your favourite games this festive season.",
    endsAt: () => nextYearly(12, 25, 1),
    buttons: [{ label: "DEPOSIT", target: "Deposit", color: "green" }, { label: "PLAY AVIATOR", target: "Aviator", color: "red" }, { label: "PLAY MINES", target: "Mines", color: "gold" }],
  },
  {
    key: "newyear", title: "New Year", when: "31 December · 1 January", note: "Midnight blue with fireworks and 2027.", background: "blue",
    greeting: "Happy New Year from NovaPlay!", body: "Welcome 2027! Thank you for playing with us. Start the year with your favourite games.",
    endsAt: () => nextYearly(1, 1, 1),
    buttons: [{ label: "DEPOSIT", target: "Deposit", color: "green" }, { label: "PLAY ROULETTE", target: "Roulette", color: "red" }, { label: "PLAY BACCARAT", target: "Baccarat", color: "purple" }],
  },
  {
    key: "lohri", title: "Lohri · Makar Sankranti", when: "13–14 January", note: "Orange bonfire with kites.", background: "red",
    greeting: "Happy Lohri & Makar Sankranti!", body: "Warm wishes for Lohri and Makar Sankranti. Sit by the fire of your favourite games.",
    endsAt: () => nextYearly(1, 14, 1),
    buttons: [{ label: "DEPOSIT", target: "Deposit", color: "green" }, { label: "PLAY TEEN PATTI", target: "TeenPatti", color: "gold" }, { label: "PLAY ANDAR BAHAR", target: "AndarBahar", color: "red" }],
  },
  {
    key: "republic", title: "Republic Day", when: "26 January", note: "Saffron, white and green ribbons with gold stars.", background: "green",
    greeting: "Happy Republic Day from NovaPlay!", body: "Warm wishes on Republic Day. Enjoy the holiday with your favourite games.",
    endsAt: () => nextYearly(1, 26, 1),
    buttons: [{ label: "DEPOSIT", target: "Deposit", color: "green" }, { label: "PLAY WIN GO", target: "WinGo", color: "gold" }, { label: "PLAY CRICKET X", target: "CricketX", color: "blue" }],
  },
  {
    key: "weekend", title: "Weekend Dhamaka", when: "Every weekend", note: "Purple party with balloons, gifts and coins.", background: "purple",
    greeting: "It's the weekend!", body: "The weekend is here. Pick a game and enjoy.",
    endsAt: nextMonday,
    buttons: [{ label: "DEPOSIT", target: "Deposit", color: "green" }, { label: "PLAY GARUDA GOLD", target: "GarudaGold", color: "gold" }, { label: "PLAY 7 UP DOWN", target: "SevenUpDown", color: "purple" }],
  },
];

type Made = { popupId: string; pageId: string; addedAt: string };
type Saved = Record<string, Made>;

async function readSaved(): Promise<Saved> {
  const row = await prisma.setting.findUnique({ where: { key: KEY } });
  if (!row) return {};
  try {
    const v = JSON.parse(row.value);
    return v && typeof v === "object" ? (v as Saved) : {};
  } catch {
    return {};
  }
}
async function writeSaved(v: Saved) {
  const value = JSON.stringify(v);
  await prisma.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
}

/** The ready picture: from the deployed public folder when it is there, else from this deployment's own web address. */
async function art(name: string, origin: string): Promise<Buffer> {
  try {
    return await readFile(resolve(__dirname, "../../public/ready-pages/events", name));
  } catch {
    const res = await fetch(`${origin}/ready-pages/events/${name}`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new ApiError(502, "The event picture could not be loaded. Try again in a minute.");
    return Buffer.from(await res.arrayBuffer());
  }
}

/** What the admin sees: each event, and whether it has been added, and whether it is showing. */
export async function listEventPacks() {
  const saved = await readSaved();
  const out = [];
  for (const e of EVENTS) {
    const made = saved[e.key];
    let added = false;
    let showing = false;
    if (made) {
      const [popup, page] = await Promise.all([
        prisma.popup.findFirst({ where: { id: made.popupId, deletedAt: null }, select: { active: true } }),
        prisma.customPage.findFirst({ where: { id: made.pageId, deletedAt: null }, select: { active: true } }),
      ]);
      added = !!popup || !!page;
      showing = !!popup?.active && !!page?.active;
    }
    out.push({ key: e.key, title: e.title, when: e.when, note: e.note, image: `/ready-pages/events/${e.key}-banner.webp`, added, showing, popupId: made?.popupId ?? null, pageId: made?.pageId ?? null });
  }
  return out;
}

const blocksFor = (e: EventDef, heroId: string): PageBlock[] => [
  { type: "image", imageId: heroId, target: null, size: "full", rounded: false },
  { type: "text", text: e.greeting, style: "heading", align: "center", color: "gold" },
  { type: "text", text: e.body, style: "body", align: "center", color: "default" },
  { type: "countdown", label: `${e.title} ends in`, endsAt: e.endsAt().toISOString(), endedText: `${e.title} has ended. See you at the next one!` },
  { type: "box", title: "Offers", text: `Check the Promotion page and the Deposit screen for the bonuses running right now. (Edit this box in Admin → Promotion Pages to write this ${e.title} offer in your own words.)`, color: "gold" },
  { type: "space", size: "s" },
  ...e.buttons.map((b) => ({ type: "button" as const, label: b.label, target: b.target, color: b.color })),
  { type: "space", size: "m" },
  { type: "box", title: "Play responsibly", text: "Play only with money you can afford to lose. Set yourself limits and take breaks.", color: "blue" },
];

/** Adds the event's banner and page (hidden), and remembers them. */
export async function addEventPack(key: string, origin: string) {
  const e = EVENTS.find((x) => x.key === key);
  if (!e) throw new ApiError(404, "No such event.");
  const saved = await readSaved();
  const made = saved[key];
  if (made) {
    const [popup, page] = await Promise.all([
      prisma.popup.count({ where: { id: made.popupId, deletedAt: null } }),
      prisma.customPage.count({ where: { id: made.pageId, deletedAt: null } }),
    ]);
    if (popup || page) throw new ApiError(409, `${e.title} was already added. Open it in Promotion Pages (or delete it there first to add it again).`);
  }
  const [bannerImg, pageImg] = await Promise.all([art(`${key}-banner.webp`, origin), art(`${key}-page.webp`, origin)]);
  const hero = await uploadPageImage({ imageBase64: pageImg.toString("base64"), mimeType: "image/webp", width: 1080, height: 900 });
  const { id: pageId } = await createPage({ title: `${e.title} (event page)`, blocks: blocksFor(e, hero.id), background: e.background, showTitle: false });
  const popup = await createPopup({
    title: `${e.title} (event banner)`, imageBase64: bannerImg.toString("base64"), mimeType: "image/webp", width: 1088, height: 496, kind: "PROMOTION",
    buttonText: null, buttonTarget: `page:${pageId}`,
  });
  // Hidden until the admin looks at them and presses Show.
  await prisma.popup.update({ where: { id: popup.id }, data: { active: false } });
  await updatePage(pageId, { active: false });
  saved[key] = { popupId: popup.id, pageId, addedAt: new Date().toISOString() };
  await writeSaved(saved);
  return listEventPacks();
}

/** Show or hide the banner and its page together. */
export async function showEventPack(key: string, enabled: boolean) {
  const made = (await readSaved())[key];
  if (!made) throw new ApiError(404, "Add this event first.");
  const [popup, page] = await Promise.all([
    prisma.popup.findFirst({ where: { id: made.popupId, deletedAt: null }, select: { id: true } }),
    prisma.customPage.findFirst({ where: { id: made.pageId, deletedAt: null }, select: { id: true } }),
  ]);
  if (!popup && !page) throw new ApiError(404, "Its banner and page were deleted. Add the event again.");
  if (popup) await prisma.popup.update({ where: { id: popup.id }, data: { active: enabled } });
  if (page) await updatePage(page.id, { active: enabled });
  return listEventPacks();
}

/**
 * Puts every event's banner + page into the admin panel (hidden) by itself, once, so nothing has to be added by hand:
 * the owner opens Promotion Pages, edits what he likes and presses Show when the day comes. The claim row makes only one
 * server do it; an event the owner deleted later is never added back, and a failed run is tried again on the next start.
 */
export async function seedEventPacksOnce(origin: string) {
  const claimKey = `${KEY}Seeded`;
  try {
    await prisma.setting.create({ data: { key: claimKey, value: new Date().toISOString() } });
  } catch {
    return; // already seeded (or another server is doing it right now)
  }
  try {
    for (const e of EVENTS) {
      const saved = await readSaved();
      if (saved[e.key]) continue; // added before (maybe deleted since: not brought back)
      await addEventPack(e.key, origin);
    }
  } catch (err) {
    await prisma.setting.delete({ where: { key: claimKey } }).catch(() => undefined);
    throw err;
  }
}
