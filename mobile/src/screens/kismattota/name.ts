/**
 * The fortune-teller slot's name as players see it (a working name until the owner picks one). To rename the game, change it
 * here, in backend/src/services/kismatTotaEngine.ts (KISMAT_TOTA_NAME) and in admin.html's game list, then rebuild the
 * pictures that carry it (node scripts/art/build.js kismattota/title kismattota/icon kismattota/ui). Everything else (the route
 * /kismat-tota, the table KismatTotaSpin, the screen KismatTota, the report key KismatTota) keeps its name.
 */
export const KISMAT_TOTA_NAME = 'Kismat Tota';
