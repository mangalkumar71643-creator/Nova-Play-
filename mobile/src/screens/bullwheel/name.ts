/**
 * The power-wheel slot's name as players see it. A working name until the owner picks one: to rename the game, change it here
 * (the screen, the rules and the pictures' name plate and Home tile are made from it: rebuild the pictures with
 * `node scripts/art/build.js bullwheel`), in the server (backend/src/services/bullWheelEngine.ts, BULL_WHEEL_NAME) and in
 * admin.html's game list. Everything else (the route /bull-wheel, the screen BullWheel, the table BullWheelSpin) keeps its name.
 */
export const BULL_WHEEL_NAME = 'Steel Horns';
