import React from 'react';
import { CrashScreen } from './crash/CrashScreen';
import { NIGHTRACER_GAME } from './crash/nightracer';

export default function NightRacerScreen() {
  return <CrashScreen game={NIGHTRACER_GAME} />;
}
