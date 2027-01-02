import React from 'react';
import { CrashScreen } from './crash/CrashScreen';
import { ROCKET_GAME } from './crash/rocket';

export default function RocketScreen() {
  return <CrashScreen game={ROCKET_GAME} />;
}
