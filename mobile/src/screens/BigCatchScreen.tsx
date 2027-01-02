import React from 'react';
import { CrashScreen } from './crash/CrashScreen';
import { BIGCATCH_GAME } from './crash/bigcatch';

export default function BigCatchScreen() {
  return <CrashScreen game={BIGCATCH_GAME} />;
}
