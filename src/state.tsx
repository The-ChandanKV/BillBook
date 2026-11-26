import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import * as SystemUI from 'expo-system-ui';
import { getAppearance, saveAppearance } from './data';
import type { Appearance } from './billing';

export const light = {
  background: '#F4F7F5', surface: '#FFFFFF', ink: '#10251E', muted: '#50655B', line: '#DCE7DF',
  accent: '#08654B', soft: '#E4F2E9', primary: '#08654B', danger: '#A62F39',
  hero: '#064E3B', heroText: '#FFFFFF', heroMuted: '#BDE3CF',
};
const dark: typeof light = {
  background: '#0C1713', surface: '#15231D', ink: '#EDF8F1', muted: '#A5BDB0', line: '#2C4439',
  accent: '#81DEB4', soft: '#203C31', primary: '#08654B', danger: '#FF9CA2',
  hero: '#064A39', heroText: '#FFFFFF', heroMuted: '#BDE3CF',
};

type AppContext = {
  colors: typeof light;
  darkMode: boolean;
  appearance: Appearance;
  changeAppearance: (appearance: Appearance) => Promise<void>;
  revision: number;
  refresh: () => void;
  toast: string;
  notify: (message: string) => void;
};
const Context = createContext<AppContext | null>(null);

export function AppState({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const system = useColorScheme();
  const [appearance, setAppearance] = useState<Appearance>('system');
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState({ message: '', sequence: 0 });
  const darkMode = (appearance === 'system' ? system : appearance) === 'dark';
  const colors = darkMode ? dark : light;
  useEffect(() => {
    let active = true;
    getAppearance(db).then((value) => {
      if (active && value) setAppearance(value);
    }).catch(() => setNotice((old) => ({ message: 'Could not load appearance.', sequence: old.sequence + 1 })));
    return () => { active = false; };
  }, [db]);
  useEffect(() => {
    if (Platform.OS === 'android') void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);
  useEffect(() => {
    if (!notice.message) return;
    const timer = setTimeout(() => setNotice((old) => ({ ...old, message: '' })), 3800);
    return () => clearTimeout(timer);
  }, [notice]);

  return <Context.Provider value={{
    colors, darkMode, appearance, revision, toast: notice.message,
    refresh: () => setRevision((old) => old + 1),
    notify: (message) => setNotice((old) => ({ message, sequence: old.sequence + 1 })),
    changeAppearance: async (value) => { await saveAppearance(db, value); setAppearance(value); },
  }}>{children}</Context.Provider>;
}

export function useApp() {
  const state = useContext(Context);
  if (!state) throw new Error('App state is unavailable.');
  return state;
}
