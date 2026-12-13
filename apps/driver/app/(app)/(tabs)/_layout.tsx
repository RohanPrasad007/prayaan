import { useDriverMessages } from '@/src/i18n/useDriverMessages';
import { Redirect, Tabs } from 'expo-router';
import { Home, Package, Bell, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { VT_THEME } from '@/src/constants/theme';

export default function AppTabsLayout() {
  const { messages: m } = useDriverMessages();
  const driver = useAuthStore((state) => state.driver);
  const insets = useSafeAreaInsets();
  if (!driver) return <Redirect href="/" />;
  if (driver.kycStatus !== 'approved') return <Redirect href="/(app)/kyc" />;
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: VT_THEME.colors.primary,
        tabBarInactiveTintColor: VT_THEME.colors.outline,
        headerShown: false,
        tabBarStyle: {
          backgroundColor: VT_THEME.colors.surfaceLowest,
          borderTopWidth: 1,
          borderTopColor: VT_THEME.colors.outlineVariant,
          height: 60 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: 'WorkSans_600SemiBold',
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: m.home,
          tabBarIcon: ({ color, size }) => (
            <Home color={color} size={size ?? 22} />
          ),
        }}
      />
      <Tabs.Screen
        name="shipments"
        options={{
          title: m.shipments,
          tabBarIcon: ({ color, size }) => (
            <Package color={color} size={size ?? 22} />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: m.alerts,
          tabBarIcon: ({ color, size }) => (
            <Bell color={color} size={size ?? 22} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: m.profile,
          tabBarIcon: ({ color, size }) => (
            <User color={color} size={size ?? 22} />
          ),
        }}
      />
    </Tabs>
  );
}
