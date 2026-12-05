/**
 * The 7 x 7 cluster fruit slot's name as players see it. A working name until the owner picks one: to rename the game,
 * change it here and in the server (backend/src/services/mangoMelaEngine.ts, MANGO_MELA_NAME) and admin.html's game list,
 * then redraw the pictures that carry it (cd mobile && node scripts/art/build.js mangomela/title mangomela/icon): they read
 * it from this file. Everything else (the screen MangoMela, the route /mango-mela, the art folder mangomela) keeps its name.
 */
export const MANGO_MELA_NAME = 'Mango Mela';
