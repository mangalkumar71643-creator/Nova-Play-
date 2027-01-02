import React from 'react';
import { CrashScreen } from './crash/CrashScreen';
import { SKYJET_GAME } from './crash/skyjet';

export default function SkyJetScreen() {
  return <CrashScreen game={SKYJET_GAME} />;
}
