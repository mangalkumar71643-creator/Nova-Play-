import type { ImageSourcePropType } from 'react-native';

/** The pictures of 7 Up Down (made by scripts/art/sevenupdown). */
export const ART = {
  table: require('../../../assets/sevenupdown/table.webp'),
  domeBack: require('../../../assets/sevenupdown/dome_back.webp'),
  domeFront: require('../../../assets/sevenupdown/dome_front.webp'),
  shadeLoop: require('../../../assets/sevenupdown/shade_loop.webp'),
  shadeLand: require('../../../assets/sevenupdown/shade_land.webp'),
  shadeRest: require('../../../assets/sevenupdown/shade_rest.webp'),
  felt: require('../../../assets/sevenupdown/felt.webp'),
  bar: require('../../../assets/sevenupdown/bar.webp'),
  clock: require('../../../assets/sevenupdown/clock.webp'),
  arch: require('../../../assets/sevenupdown/arch.webp'),
  plate: require('../../../assets/sevenupdown/plate.webp'),
  again: require('../../../assets/sevenupdown/btn_again.webp'),
  double: require('../../../assets/sevenupdown/btn_double.webp'),
  undo: require('../../../assets/sevenupdown/btn_undo.webp'),
  clear: require('../../../assets/sevenupdown/btn_clear.webp'),
} satisfies Record<string, ImageSourcePropType>;

/** The three large boxes: the cloth, the gold number on it (its size in units of the 412-wide screen) and the medal of a result in it. */
export const BOX = {
  DOWN: {
    cloth: require('../../../assets/sevenupdown/box_down.webp'),
    num: require('../../../assets/sevenupdown/num_down.webp'),
    w: 104,
    medal: require('../../../assets/sevenupdown/medal_down.webp'),
  },
  SEVEN: {
    cloth: require('../../../assets/sevenupdown/box_seven.webp'),
    num: require('../../../assets/sevenupdown/num_seven.webp'),
    w: 60,
    medal: require('../../../assets/sevenupdown/medal_seven.webp'),
  },
  UP: { cloth: require('../../../assets/sevenupdown/box_up.webp'), num: require('../../../assets/sevenupdown/num_up.webp'), w: 128, medal: require('../../../assets/sevenupdown/medal_up.webp') },
} as const;

/** The numbers 2 to 12 in pale gold. */
export const NUMBERS: Record<number, ImageSourcePropType> = {
  2: require('../../../assets/sevenupdown/n2.webp'),
  3: require('../../../assets/sevenupdown/n3.webp'),
  4: require('../../../assets/sevenupdown/n4.webp'),
  5: require('../../../assets/sevenupdown/n5.webp'),
  6: require('../../../assets/sevenupdown/n6.webp'),
  7: require('../../../assets/sevenupdown/n7.webp'),
  8: require('../../../assets/sevenupdown/n8.webp'),
  9: require('../../../assets/sevenupdown/n9.webp'),
  10: require('../../../assets/sevenupdown/n10.webp'),
  11: require('../../../assets/sevenupdown/n11.webp'),
  12: require('../../../assets/sevenupdown/n12.webp'),
};

/** The chips by value; 0 is the white one that carries the amount of a bet. */
export const CHIPS: Record<number, ImageSourcePropType> = {
  0: require('../../../assets/sevenupdown/chip0.webp'),
  1: require('../../../assets/sevenupdown/chip1.webp'),
  5: require('../../../assets/sevenupdown/chip5.webp'),
  10: require('../../../assets/sevenupdown/chip10.webp'),
  50: require('../../../assets/sevenupdown/chip50.webp'),
  100: require('../../../assets/sevenupdown/chip100.webp'),
  500: require('../../../assets/sevenupdown/chip500.webp'),
};

/** The films of the two dice: tumbling (any number), and for every number the last throw and the die lying still. */
export const TUMBLE: ImageSourcePropType[] = [require('../../../assets/sevenupdown/loop0.webp'), require('../../../assets/sevenupdown/loop1.webp')];
export const THROWS: Record<number, ImageSourcePropType>[] = [
  {
    1: require('../../../assets/sevenupdown/land0_1.webp'),
    2: require('../../../assets/sevenupdown/land0_2.webp'),
    3: require('../../../assets/sevenupdown/land0_3.webp'),
    4: require('../../../assets/sevenupdown/land0_4.webp'),
    5: require('../../../assets/sevenupdown/land0_5.webp'),
    6: require('../../../assets/sevenupdown/land0_6.webp'),
  },
  {
    1: require('../../../assets/sevenupdown/land1_1.webp'),
    2: require('../../../assets/sevenupdown/land1_2.webp'),
    3: require('../../../assets/sevenupdown/land1_3.webp'),
    4: require('../../../assets/sevenupdown/land1_4.webp'),
    5: require('../../../assets/sevenupdown/land1_5.webp'),
    6: require('../../../assets/sevenupdown/land1_6.webp'),
  },
];
export const STILL: Record<number, ImageSourcePropType>[] = [
  {
    1: require('../../../assets/sevenupdown/rest0_1.webp'),
    2: require('../../../assets/sevenupdown/rest0_2.webp'),
    3: require('../../../assets/sevenupdown/rest0_3.webp'),
    4: require('../../../assets/sevenupdown/rest0_4.webp'),
    5: require('../../../assets/sevenupdown/rest0_5.webp'),
    6: require('../../../assets/sevenupdown/rest0_6.webp'),
  },
  {
    1: require('../../../assets/sevenupdown/rest1_1.webp'),
    2: require('../../../assets/sevenupdown/rest1_2.webp'),
    3: require('../../../assets/sevenupdown/rest1_3.webp'),
    4: require('../../../assets/sevenupdown/rest1_4.webp'),
    5: require('../../../assets/sevenupdown/rest1_5.webp'),
    6: require('../../../assets/sevenupdown/rest1_6.webp'),
  },
];
