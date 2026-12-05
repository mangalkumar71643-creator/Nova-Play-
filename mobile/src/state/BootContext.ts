import { createContext, useContext } from 'react';

/**
 * Whether the loading screen the app opens on (components/BootScreen.tsx, or the website's own copy of it) is gone.
 * What comes up by itself when the app opens (the Home popups, the deposit offer, the update reminder, an alert) waits for
 * it, so none of it shows over the loading screen. Outside the app's provider it is true: nothing waits.
 */
export const BootedContext = createContext(true);

export function useBooted() {
  return useContext(BootedContext);
}
