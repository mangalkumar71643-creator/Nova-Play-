import React from 'react';
import { CrashScreen } from './crash/CrashScreen';
import { GOALRUSH_GAME } from './crash/goalrush';

export default function GoalRushScreen() {
  return <CrashScreen game={GOALRUSH_GAME} />;
}
