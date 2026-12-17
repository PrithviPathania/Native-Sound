import React from 'react';
import { Tabs } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';

export default function TabsLayout() {
  const { colors, hasCustomBackground } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
        sceneStyle: {
          backgroundColor: hasCustomBackground ? 'transparent' : colors.background,
        },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="import" />
      <Tabs.Screen name="liked" />
    </Tabs>
  );
}
