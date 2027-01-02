/* Made by scripts/art/aviator/b3d (plane.py way, pack.py way): where things are in the plane's pictures. Metres, x to the right, y up. */
/** The window of each film: left, bottom, right, top. */
export const FLY = { box: [-3.6, -1.92, 3.4, 2.58], n: 48, cols: 5 };
export const AWAY = { box: [-3.95, -3, 3.85, 4.2], n: 20, cols: 5 };
/** The tail, where the red trail begins. */
export const TAIL = [-2.515, -0.642];
/** The middle of the propeller in every fourth picture of the flight. */
export const HUB = {
  at: [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48],
  x: [2.976, 2.963, 2.961, 2.969, 2.984, 3.003, 3.021, 3.033, 3.037, 3.03, 3.014, 2.994, 2.976],
  y: [0.455, 0.484, 0.52, 0.554, 0.576, 0.581, 0.567, 0.539, 0.503, 0.469, 0.446, 0.441, 0.455],
};
/** The round disc of the propeller is seen as an ellipse: half its length, half its width, and how far it is turned. */
export const DISC = { long: 1.443, wide: 0.59, turn: '98.2deg' };
