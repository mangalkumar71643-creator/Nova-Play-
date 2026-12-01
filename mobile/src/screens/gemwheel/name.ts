/**
 * The gem-wheel slot's name as players see it. A working name until the owner picks one: to rename the game, change it here
 * and in the server (backend/src/services/gemWheelEngine.ts, GEM_WHEEL_NAME) and admin.html's game list, then redraw the
 * pictures that carry it (cd mobile && node scripts/art/build.js gemwheel/title gemwheel/icon): they read it from this file.
 * Everything else (the screen GemWheel, the route /gem-wheel, the art folder gemwheel) keeps its name.
 */
export const GEM_WHEEL_NAME = 'Ratna Chakra';
