/** One stroke of the shovel, in milliseconds: it strikes the sand, then throws it. The screen and the sounds share it. */
export const STROKE = { ms: 400, hit: 110, throw: 265 };

/** When the find is seen (ms after the tap) if the server's answer took `answered` ms: with the second throw, or the first one after the answer. */
export const foundAt = (answered: number) => Math.max(1, Math.ceil((answered - STROKE.throw) / STROKE.ms)) * STROKE.ms + STROKE.throw;
