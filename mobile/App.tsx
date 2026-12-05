import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppAlertHost } from './src/components/AppAlert';
import AppUpdateCheck from './src/components/AppUpdateCheck';
import { BootGate } from './src/components/BootScreen';
import NotificationWatcher from './src/components/NotificationWatcher';
import RotateNotice from './src/components/RotateNotice';
import RootNavigator from './src/navigation/RootNavigator';
import { preloadUiSounds } from './src/sound/ui';
import { AuthProvider } from './src/state/AuthContext';
import { BootedContext } from './src/state/BootContext';
import { GameStateProvider } from './src/state/GameStateContext';

export default function App() {
  // The app's typeface (theme `fonts`). Nothing is drawn until it is ready, so text never flashes in the
  // phone's own font first; if it can't be loaded the app still opens, in the system font.
  const [fontsLoaded, fontError] = useFonts({
    'Montserrat-SemiBold': require('./assets/fonts/Montserrat_600SemiBold.ttf'),
    'Montserrat-Bold': require('./assets/fonts/Montserrat_700Bold.ttf'),
    'Montserrat-ExtraBold': require('./assets/fonts/Montserrat_800ExtraBold.ttf'),
    'Montserrat-Black': require('./assets/fonts/Montserrat_900Black.ttf'),
    'Montserrat-ExtraBoldItalic': require('./assets/fonts/Montserrat_800ExtraBold_Italic.ttf'),
  });
  // The interface sounds (a popup being closed ...) are made ahead, so the first tap is heard.
  useEffect(() => {
    preloadUiSounds();
  }, []);

  const fontsReady = fontsLoaded || !!fontError;
  // The loading screen (components/BootScreen) is over everything from the first frame until the fonts are in and the saved
  // session is restored (the session is restored meanwhile: AuthProvider starts at once), then it fades into the app.
  // What pops up by itself (the Home popups, the update reminder, alerts) waits for it to go (BootedContext).
  const [booted, setBooted] = useState(false);

  return (
    <SafeAreaProvider>
      <BootedContext.Provider value={booted}>
        <AuthProvider>
          <GameStateProvider>
            <StatusBar hidden />
            {fontsReady ? (
              <>
                <RootNavigator />
                <AppUpdateCheck />
                <NotificationWatcher />
                <AppAlertHost />
                <RotateNotice />
              </>
            ) : (
              <View style={{ flex: 1, backgroundColor: '#170709' }} />
            )}
            {booted ? null : <BootGate fontsReady={fontsReady} onDone={() => setBooted(true)} />}
          </GameStateProvider>
        </AuthProvider>
      </BootedContext.Provider>
    </SafeAreaProvider>
  );
}
