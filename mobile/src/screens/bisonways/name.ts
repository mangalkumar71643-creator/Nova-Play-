/**
 * The wildlife ways slot's name as players see it. A working name until the owner picks one: to rename the game, change it
 * here and in the server (backend/src/services/bisonWaysEngine.ts, BISON_WAYS_NAME) and admin.html's game list, then redraw
 * the pictures that carry it (cd mobile && node scripts/art/build.js bisonways/title bisonways/icon): they read it from this
 * file. Everything else (the screen BisonWays, the route /bison-ways, the art folder bisonways) keeps its name.
 */
export const BISON_WAYS_NAME = 'Bison Thunder';
