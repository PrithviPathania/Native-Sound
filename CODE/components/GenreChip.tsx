// Native Sound — Color-Coded Genre Tag Chip Component
// Displays a compact rounded pill using the genre's persisted hex color
// with theme-aware WCAG contrast and optional primary star & remove actions.

import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../context/ThemeContext';
import { getGenreChipThemeColors } from '../constants/genres';

export interface GenreChipProps {
  name: string;
  color: string;
  isPrimary?: boolean;
  selected?: boolean;
  size?: 'sm' | 'md';
  onPress?: () => void;
  onRemove?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

export function GenreChip({
  name,
  color,
  isPrimary = false,
  selected = false,
  size = 'md',
  onPress,
  onRemove,
  accessibilityLabel,
  testID,
}: GenreChipProps) {
  const { colors, fonts } = useTheme();

  const chipColors = useMemo(
    () => getGenreChipThemeColors(color, colors.surface, selected),
    [color, colors.surface, selected]
  );

  const isSmall = size === 'sm';

  const labelContent = (
    <View style={styles.mainContent}>
      {isPrimary ? (
        <Ionicons
          name="star"
          size={isSmall ? 9 : 11}
          color={chipColors.textColor}
          style={styles.leadingIcon}
        />
      ) : (
        <View
          style={[
            styles.colorDot,
            isSmall ? styles.colorDotSm : styles.colorDotMd,
            { backgroundColor: chipColors.dotColor },
          ]}
        />
      )}

      <Text
        style={[
          styles.label,
          isSmall ? styles.labelSm : styles.labelMd,
          {
            color: chipColors.textColor,
            fontFamily: isPrimary || selected ? fonts.familyBold : fonts.family,
            fontWeight: fonts.disableSyntheticBold
              ? undefined
              : isPrimary || selected
                ? '700'
                : '600',
            letterSpacing: fonts.letterSpacing,
          },
        ]}
        numberOfLines={1}
      >
        {name}
      </Text>
    </View>
  );

  return (
    <View
      testID={!onPress ? testID : undefined}
      style={[
        styles.chip,
        isSmall ? styles.chipSm : styles.chipMd,
        {
          backgroundColor: chipColors.backgroundColor,
          borderColor: chipColors.borderColor,
        },
      ]}
    >
      {onPress ? (
        <TouchableOpacity
          testID={testID}
          onPress={onPress}
          activeOpacity={0.75}
          style={styles.pressArea}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? name}
          accessibilityState={{ selected }}
        >
          {labelContent}
        </TouchableOpacity>
      ) : (
        labelContent
      )}

      {onRemove && (
        <TouchableOpacity
          onPress={(e) => {
            e.stopPropagation?.();
            onRemove();
          }}
          hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
          style={styles.removeBtn}
          accessibilityLabel={`Remove ${name} tag`}
          accessibilityRole="button"
        >
          <Ionicons
            name="close-circle"
            size={isSmall ? 12 : 14}
            color={chipColors.textColor}
          />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
    maxWidth: 190,
  },
  chipSm: {
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  chipMd: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pressArea: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  mainContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  colorDot: {
    borderRadius: 999,
    marginRight: 5,
  },
  colorDotSm: {
    width: 6,
    height: 6,
  },
  colorDotMd: {
    width: 7,
    height: 7,
  },
  leadingIcon: {
    marginRight: 4,
  },
  label: {
    flexShrink: 1,
  },
  labelSm: {
    fontSize: 10,
    lineHeight: 14,
  },
  labelMd: {
    fontSize: 12,
    lineHeight: 16,
  },
  removeBtn: {
    marginLeft: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default GenreChip;
