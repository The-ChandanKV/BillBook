import { Component, Suspense, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { migrate } from '../src/data';
import { AppState, useApp } from '../src/state';

function Navigation() {
  const { colors, darkMode, toast } = useApp();
  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <StatusBar style={darkMode ? 'light' : 'dark'} />
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.ink,
      contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="invoice/[id]" options={{ title: 'Invoice preview', headerBackButtonDisplayMode: 'minimal' }} />
    </Stack>
    {!!toast && <View pointerEvents="none" style={[styles.toast, { backgroundColor: colors.hero }]}>
      <Text accessibilityLiveRegion="polite" style={{ color: '#FFFFFF', textAlign: 'center', fontWeight: '600' }}>{toast}</Text>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', bottom: 104, alignSelf: 'center', maxWidth: '88%', zIndex: 10,
    elevation: 7, paddingVertical: 13, paddingHorizontal: 17, borderRadius: 13 },
});

class StartupBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <Startup message="BillBook could not start. Close and reopen the app to try again." />
      : this.props.children;
  }
}

function Startup({ message }: { message: string }) {
  return <View style={{ flex: 1, padding: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#064E3B' }}>
    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 17, textAlign: 'center' }}>{message}</Text>
  </View>;
}

export default function RootLayout() {
  return <StartupBoundary>
    <Suspense fallback={<Startup message="Opening BillBook…" />}>
      <SQLiteProvider databaseName="billbook.db" onInit={migrate} useSuspense>
        <AppState><Navigation /></AppState>
      </SQLiteProvider>
    </Suspense>
  </StartupBoundary>;
}
