import React from 'react';
import { CrashScreen } from './crash/CrashScreen';
import { AIRSHIP_GAME } from './crash/airship';

export default function AirshipScreen() {
  return <CrashScreen game={AIRSHIP_GAME} />;
}
