// Native Sound — App Background & Contrast Overlay (ADR 06)
// Renders the user-uploaded background image full-bleed behind screens with a
// semi-transparent dark overlay to preserve text readability, and gracefully
// falls back to the active color theme when no image is set or loading fails.

import React from 'react';
import {
  View,
  Image,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';

/**
 * Semi-transparent dark contrast scrim rendered over custom background images.
 * Keeps white primary text above WCAG AA contrast even over bright imagery.
 */
export const BACKGROUND_OVERLAY_COLOR = 'rgba(0, 0, 0, 0.60)';

/**
 * Renders only the absolutely positioned background image and dark contrast
 * scrim when a custom background image is active. Useful inside modal screens
 * (such as the animated Player modal) that need to keep their own root container.
 */
export function BackgroundImageLayer() {
  const { backgroundImageUri, hasCustomBackground, reportBackgroundLoadError } = useTheme();

  if (!hasCustomBackground || !backgroundImageUri) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      style={styles.layerContainer}
      testID="custom-background-layer"
    >
      <Image
        key={backgroundImageUri}
        source={{ uri: backgroundImageUri }}
        resizeMode="cover"
        style={styles.backgroundImage}
        onError={reportBackgroundLoadError}
        accessible={false}
        accessibilityIgnoresInvertColors
        testID="custom-background-image"
      />
      <View
        pointerEvents="none"
        style={[styles.overlay, { backgroundColor: BACKGROUND_OVERLAY_COLOR }]}
        testID="custom-background-overlay"
      />
    </View>
  );
}

interface AppBackgroundProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  baseBackgroundColor?: string;
  testID?: string;
}

/**
 * Full-screen container that paints the active theme's background color as a
 * reliable base, overlays the user's custom background image + dark contrast
 * scrim when configured, and renders screen content above them.
 */
export default function AppBackground({
  children,
  style,
  baseBackgroundColor,
  testID = 'app-background',
}: AppBackgroundProps) {
  const { colors } = useTheme();

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        { backgroundColor: baseBackgroundColor ?? colors.background },
        style,
      ]}
    >
      <BackgroundImageLayer />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  layerContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  content: {
    flex: 1,
  },
});
