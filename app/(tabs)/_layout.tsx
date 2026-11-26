import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../src/state';
import type { IconName } from '../../src/ui';

const screens: { route: string; label: string; icon: IconName; selected: IconName }[] = [
  { route: 'index', label: 'Dashboard', icon: 'grid-outline', selected: 'grid' },
  { route: 'products', label: 'Products', icon: 'cube-outline', selected: 'cube' },
  { route: 'new-bill', label: 'New Bill', icon: 'add-circle-outline', selected: 'add-circle' },
  { route: 'history', label: 'History', icon: 'receipt-outline', selected: 'receipt' },
  { route: 'settings', label: 'Settings', icon: 'settings-outline', selected: 'settings' },
];

export default function TabLayout() {
  const { colors } = useApp();
  return <Tabs screenOptions={{
    headerShown: false, tabBarHideOnKeyboard: true, tabBarLabelPosition: 'below-icon',
    tabBarActiveTintColor: colors.accent, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line, paddingTop: 5 },
    tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
  }}>
    {screens.map(({ route, label, icon, selected }) =>
      <Tabs.Screen key={route} name={route} options={{ title: label, tabBarIcon: ({ color, focused }) =>
        <Ionicons name={focused ? selected : icon} size={route === 'new-bill' ? 27 : 21} color={color} />,
      }} />)}
  </Tabs>;
}
