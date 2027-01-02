import React from 'react';
import { CrashScreen } from './crash/CrashScreen';
import { COSMONAUT_GAME } from './crash/cosmonaut';

export default function CosmonautScreen() {
  return <CrashScreen game={COSMONAUT_GAME} />;
}
