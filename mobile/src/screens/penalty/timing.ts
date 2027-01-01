/** The run-up, in milliseconds. The screen and the sound of the kick share it, so that the thud falls on the moment the boot meets the ball. */
export const RUN = {
  /** From the press to the kick. */
  kick: 600,
  /** As far as he has come by now, the server should have answered. If not, he goes on in slow motion. */
  stride: 340,
  slow: 2.6,
};

/** When the boot meets the ball (ms after the press) if the server's answer took `answered` ms. */
export const kickAt = (answered: number) => (answered <= RUN.stride ? RUN.kick : RUN.stride + (RUN.kick - RUN.stride) * RUN.slow);
