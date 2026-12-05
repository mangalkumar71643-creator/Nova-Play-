import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler";
import { DOWNLOAD_TARGET, getPopupImage, listLivePopups, POPUP_KINDS, type PopupKind } from "../services/popupService";
import { getAppVersionInfo } from "../services/settingsService";

// Public: the app fetches these before the player is necessarily logged in.
const router = Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    // ?kind=SLIDER for the Home banner, ?kind=CATEGORY_SLIDER for the category screen; no kind keeps older apps on app-open popups.
    const kind = POPUP_KINDS.includes(req.query.kind as PopupKind) ? (req.query.kind as PopupKind) : "POPUP";
    const rows = await listLivePopups(kind);
    // An app-open popup whose button downloads the app is for the website, which asks with ?web=1. Installed apps never get
    // it: they have the app already (and apps up to 1.0.126 show popups without their buttons).
    res.json(kind === "POPUP" && req.query.web !== "1" ? rows.filter((r) => r.buttonTarget !== DOWNLOAD_TARGET) : rows);
  })
);

router.get(
  "/:id/image",
  asyncHandler(async (req, res) => {
    const { image, mimeType } = await getPopupImage(req.params.id);
    res.setHeader("Content-Type", mimeType);
    // The URL carries ?v=<updatedAt>, so a given URL's bytes never change.
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(Buffer.from(image));
  })
);

// Public: the app checks this on startup to nudge older installs to update:
// to the APK this server hands out, or the admin's newer version (settingsService.ts),
// downloaded from the admin's link, else this server's own APK.
router.get(
  "/app-version",
  asyncHandler(async (req, res) => {
    const proto = req.get("x-forwarded-proto") ?? req.protocol;
    res.json(await getAppVersionInfo(`${proto}://${req.get("host")}/download/NovaPlay.apk`));
  })
);

export default router;
