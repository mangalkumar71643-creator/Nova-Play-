import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Image, type ImageSourcePropType } from 'react-native';
import TapPressable from './TapPressable';

/** Size of a game tile, the same on the home grid and the category pages. */
export const GAME_ICON_SIZE = 150;
/** An icon tile's height for its width: the taller pictures fill it, the square ones sit in its middle. */
const ICON_BOX_ASPECT = 1.08;

export type GameId =
  | 'WinGo'
  | 'Aviator'
  | 'ChickenRoad'
  | 'Mines'
  | 'SevenUpDown'
  | 'Plinko'
  | 'DragonTiger'
  | 'Vortex'
  | 'AndarBahar'
  | 'TeenPatti'
  | 'CricketX'
  | 'JhandiMunda'
  | 'Roulette'
  | 'K3Lottery'
  | 'FiveDLottery'
  | 'TrxWin'
  | 'Baccarat'
  | 'Slot'
  | 'Aces'
  | 'Dice'
  | 'Limbo'
  | 'RedButton'
  | 'TeenPattiClub'
  | 'JaguarTemple'
  | 'RingGauntlet'
  | 'TurboSevens'
  | 'GarudaGold'
  | 'GemWheel'
  | 'BisonWays'
  | 'BullWheel'
  | 'MangoMela'
  | 'KismatTota'
  | 'Blackjack'
  | 'Keno'
  | 'Hilo'
  | 'DragonTower'
  | 'VideoPoker'
  | 'Diamonds'
  | 'Pump'
  | 'CoinFlip'
  | 'CasinoHoldem'
  | 'ThreeCardPoker'
  | 'CandyBlast'
  | 'Neon777'
  | 'Rocket'
  | 'GoalRush'
  | 'BigCatch'
  | 'Cosmonaut'
  | 'SkyJet'
  | 'NightRacer'
  | 'Airship'
  | 'GatesOfZeus'
  | 'WolfMoon'
  | 'PenaltyHero'
  | 'LuckyCups'
  | 'BombSquad'
  | 'VaultHeist'
  | 'TreasureDig'
  | 'LuckyWheel'
  | 'ScratchCard'
  | 'DiceDuel'
  | 'ColorBall'
  | 'FortuneSix'
  | 'FruitMachine'
  | 'FishermansCatch'
  | 'BookOfPharaoh'
  | 'MoneyComing';

export type GameCategory = {
  id: string;
  title: string;
  /** A short line under the title on the Home card. */
  tagline: string;
  games: GameId[];
};

export const GAME_CATEGORIES: GameCategory[] = [
  { id: 'card-table', title: 'Card & Table', tagline: 'Teen Patti · Blackjack', games: ['TeenPattiClub', 'AndarBahar', 'TeenPatti', 'DragonTiger', 'Baccarat', 'Blackjack', 'Roulette', 'Hilo', 'VideoPoker', 'CasinoHoldem', 'ThreeCardPoker'] },
  { id: 'dice-instant', title: 'Dice & Instant', tagline: 'Roll · Win · Instant', games: ['Dice', 'Limbo', 'RedButton', 'Plinko', 'SevenUpDown', 'Diamonds', 'Keno', 'LuckyWheel', 'ScratchCard', 'DiceDuel', 'ColorBall'] },
  { id: 'lottery', title: 'Lottery', tagline: 'Win Go · K3 · 5D', games: ['WinGo', 'K3Lottery', 'FiveDLottery', 'TrxWin', 'JhandiMunda', 'FortuneSix'] },
  { id: 'mines-cashout', title: 'Mines & Cash-out', tagline: 'Pick · Climb · Cash out', games: ['RingGauntlet', 'Mines', 'ChickenRoad', 'DragonTower', 'Pump', 'CoinFlip', 'PenaltyHero', 'LuckyCups', 'BombSquad', 'VaultHeist', 'TreasureDig'] },
  { id: 'slots', title: 'Slots', tagline: 'Spin · Win · Jackpot', games: ['KismatTota', 'MangoMela', 'BullWheel', 'BisonWays', 'GemWheel', 'GarudaGold', 'TurboSevens', 'JaguarTemple', 'Slot', 'Aces', 'CandyBlast', 'Neon777', 'MoneyComing', 'FruitMachine', 'FishermansCatch', 'BookOfPharaoh', 'GatesOfZeus', 'WolfMoon'] },
  { id: 'crash', title: 'Crash', tagline: 'Fly · Multiply · Cash out', games: ['Aviator', 'CricketX', 'Vortex', 'Rocket', 'GoalRush', 'BigCatch', 'Cosmonaut', 'SkyJet', 'NightRacer', 'Airship'] },
];

/** The picture of every game. */
export const GAME_ICONS: Record<GameId, ImageSourcePropType> = {
  Aviator: require('../../assets/icons/aviator.webp'),
  Vortex: require('../../assets/icons/vortex.webp'),
  ChickenRoad: require('../../assets/icons/chicken-road.webp'),
  Mines: require('../../assets/icons/mines.webp'),
  WinGo: require('../../assets/icons/wingo.webp'),
  K3Lottery: require('../../assets/icons/k3-lottery.webp'),
  FiveDLottery: require('../../assets/icons/five-d-lottery.webp'),
  TrxWin: require('../../assets/icons/trx-win.webp'),
  JhandiMunda: require('../../assets/icons/jhandi-munda.webp'),
  FortuneSix: require('../../assets/icons/fortune-six.webp'),
  AndarBahar: require('../../assets/icons/andar-bahar.webp'),
  DragonTiger: require('../../assets/icons/dragon-tiger.webp'),
  TeenPatti: require('../../assets/icons/teen-patti.webp'),
  Baccarat: require('../../assets/icons/baccarat.webp'),
  Blackjack: require('../../assets/icons/blackjack.webp'),
  CasinoHoldem: require('../../assets/icons/casino-holdem.webp'),
  ThreeCardPoker: require('../../assets/icons/three-card-poker.webp'),
  Roulette: require('../../assets/icons/roulette.webp'),
  Hilo: require('../../assets/icons/hilo.webp'),
  VideoPoker: require('../../assets/icons/video-poker.webp'),
  Dice: require('../../assets/icons/dice.webp'),
  Diamonds: require('../../assets/icons/diamonds.webp'),
  LuckyWheel: require('../../assets/icons/lucky-wheel.webp'),
  ScratchCard: require('../../assets/icons/scratch-card.webp'),
  DiceDuel: require('../../assets/icons/dice-duel.webp'),
  ColorBall: require('../../assets/icons/color-ball.webp'),
  Limbo: require('../../assets/icons/limbo.webp'),
  RedButton: require('../../assets/icons/red-button.webp'),
  TeenPattiClub: require('../../assets/icons/teen-patti-club.webp'),
  JaguarTemple: require('../../assets/icons/jaguar-temple.webp'),
  RingGauntlet: require('../../assets/icons/ring-gauntlet.webp'),
  TurboSevens: require('../../assets/icons/turbo-sevens.webp'),
  GarudaGold: require('../../assets/icons/garuda-gold.webp'),
  GemWheel: require('../../assets/icons/gem-wheel.webp'),
  BisonWays: require('../../assets/icons/bison-ways.webp'),
  BullWheel: require('../../assets/icons/bull-wheel.webp'),
  MangoMela: require('../../assets/icons/mango-mela.webp'),
  KismatTota: require('../../assets/icons/kismat-tota.webp'),
  Plinko: require('../../assets/icons/plinko.webp'),
  SevenUpDown: require('../../assets/icons/seven-up-down.webp'),
  Keno: require('../../assets/icons/keno.webp'),
  CoinFlip: require('../../assets/icons/coin-flip.webp'),
  DragonTower: require('../../assets/icons/dragon-tower.webp'),
  Pump: require('../../assets/icons/pump.webp'),
  LuckyCups: require('../../assets/icons/lucky-cups.webp'),
  VaultHeist: require('../../assets/icons/vault-heist.webp'),
  PenaltyHero: require('../../assets/icons/penalty-hero.webp'),
  BombSquad: require('../../assets/icons/bomb-squad.webp'),
  TreasureDig: require('../../assets/icons/treasure-dig.webp'),
  Slot: require('../../assets/icons/royal-gems.webp'),
  Aces: require('../../assets/icons/golden-aces.webp'),
  CandyBlast: require('../../assets/icons/candy-blast.webp'),
  Neon777: require('../../assets/icons/neon-777.webp'),
  MoneyComing: require('../../assets/icons/money-coming.webp'),
  FruitMachine: require('../../assets/icons/fruit-machine.webp'),
  FishermansCatch: require('../../assets/icons/fishermans-catch.webp'),
  BookOfPharaoh: require('../../assets/icons/book-of-pharaoh.webp'),
  GatesOfZeus: require('../../assets/icons/gates-of-zeus.webp'),
  WolfMoon: require('../../assets/icons/wolf-moon.webp'),
  CricketX: require('../../assets/icons/cricket-x.webp'),
  Rocket: require('../../assets/icons/rocket.webp'),
  GoalRush: require('../../assets/icons/goal-rush.webp'),
  BigCatch: require('../../assets/icons/big-catch.webp'),
  Cosmonaut: require('../../assets/icons/cosmonaut.webp'),
  SkyJet: require('../../assets/icons/sky-jet.webp'),
  NightRacer: require('../../assets/icons/night-racer.webp'),
  Airship: require('../../assets/icons/airship.webp'),
};

/**
 * One game's tile, `size` wide; tapping it opens the game. The pictures are not all the same shape (some are a little taller than wide): each
 * is drawn at the tile's full width in a slightly taller box, so a row of tiles lines up edge to edge.
 */
export function GameTile({ id, size = GAME_ICON_SIZE }: { id: GameId; size?: number }) {
  const navigation = useNavigation();
  return (
    <TapPressable
      onPress={() => (navigation as any).navigate(id)}
      style={({ pressed }) => ({ width: size, height: Math.round(size * ICON_BOX_ASPECT), transform: [{ scale: pressed ? 0.95 : 1 }] })}
      accessibilityRole="button"
      accessibilityLabel={id}
    >
      <Image source={GAME_ICONS[id]} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
    </TapPressable>
  );
}
