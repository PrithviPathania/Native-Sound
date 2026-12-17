// Native Sound — Compact Sorting Control & Selector Modal (ADR 11)
// Used in Library and Liked Songs headers with independent persistent state.

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Pressable,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../context/ThemeContext';
import { Radii } from '../constants/theme';
import {
  SORT_OPTIONS,
  DEFAULT_SORT_DIRECTION_BY_FIELD,
} from '../constants/genres';
import type { SortConfig, SortField } from '../types/track';

export interface SortControlBarProps {
  sortConfig: SortConfig;
  onChangeSort: (next: SortConfig) => void;
  testIDPrefix?: string;
}

export function SortControlBar({
  sortConfig,
  onChangeSort,
  testIDPrefix = 'sort',
}: SortControlBarProps) {
  const { colors, fonts } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);

  const activeOption =
    SORT_OPTIONS.find((opt) => opt.field === sortConfig.sortBy) ?? SORT_OPTIONS[0];

  const directionIcon = sortConfig.sortDir === 'asc' ? 'arrow-up' : 'arrow-down';
  const directionText =
    sortConfig.sortDir === 'asc' ? activeOption.ascLabel : activeOption.descLabel;

  const handleToggleDirection = () => {
    onChangeSort({
      sortBy: sortConfig.sortBy,
      sortDir: sortConfig.sortDir === 'asc' ? 'desc' : 'asc',
    });
  };

  const handleSelectField = (field: SortField) => {
    if (field === sortConfig.sortBy) {
      onChangeSort({
        sortBy: field,
        sortDir: sortConfig.sortDir === 'asc' ? 'desc' : 'asc',
      });
    } else {
      onChangeSort({
        sortBy: field,
        sortDir: DEFAULT_SORT_DIRECTION_BY_FIELD[field],
      });
    }
    setModalVisible(false);
  };

  return (
    <View style={styles.wrapper}>
      {/* Active sort mode selector button */}
      <TouchableOpacity
        testID={`${testIDPrefix}-selector-btn`}
        style={[
          styles.sortPill,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
        activeOpacity={0.75}
        onPress={() => setModalVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={`Sort by ${activeOption.shortLabel} (${directionText}). Tap to change sorting.`}
      >
        <Ionicons
          name="swap-vertical"
          size={14}
          color={colors.primary}
          style={styles.iconLeft}
        />
        <Text
          style={[
            styles.pillLabel,
            {
              color: colors.textPrimary,
              fontFamily: fonts.familyBold,
              fontWeight: fonts.disableSyntheticBold ? undefined : '600',
              letterSpacing: fonts.letterSpacing,
            },
          ]}
          numberOfLines={1}
        >
          {activeOption.shortLabel}
        </Text>
        <Ionicons
          name="chevron-down"
          size={12}
          color={colors.textMuted}
          style={styles.chevron}
        />
      </TouchableOpacity>

      {/* Quick 1-tap asc/desc reversal toggle */}
      <TouchableOpacity
        testID={`${testIDPrefix}-direction-btn`}
        style={[
          styles.dirBtn,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
        activeOpacity={0.75}
        onPress={handleToggleDirection}
        accessibilityRole="button"
        accessibilityLabel={`Toggle sort direction, currently ${directionText}`}
      >
        <Ionicons name={directionIcon} size={14} color={colors.primary} />
      </TouchableOpacity>

      {/* Sort Selector Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setModalVisible(false)}
        >
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={(e) => e.stopPropagation?.()}
          >
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text
                style={[
                  styles.sheetTitle,
                  {
                    color: colors.textPrimary,
                    fontFamily: fonts.familyBold,
                    fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                    letterSpacing: fonts.letterSpacing,
                  },
                ]}
              >
                Sort Tracks
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                accessibilityLabel="Close sort menu"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {SORT_OPTIONS.map((option) => {
              const isSelected = option.field === sortConfig.sortBy;
              const currentDirLabel = isSelected
                ? sortConfig.sortDir === 'asc'
                  ? option.ascLabel
                  : option.descLabel
                : option.defaultDir === 'asc'
                  ? option.ascLabel
                  : option.descLabel;

              return (
                <TouchableOpacity
                  key={option.field}
                  testID={`${testIDPrefix}-option-${option.field}`}
                  style={[
                    styles.optionRow,
                    isSelected && { backgroundColor: colors.activeRowBg },
                  ]}
                  activeOpacity={0.75}
                  onPress={() => handleSelectField(option.field)}
                  accessibilityRole="button"
                  accessibilityLabel={`Sort by ${option.label}`}
                  accessibilityState={{ selected: isSelected }}
                >
                  <View style={styles.optionTextWrap}>
                    <Text
                      style={[
                        styles.optionTitle,
                        {
                          color: isSelected ? colors.primary : colors.textPrimary,
                          fontFamily: isSelected ? fonts.familyBold : fonts.family,
                          fontWeight: fonts.disableSyntheticBold
                            ? undefined
                            : isSelected
                              ? '700'
                              : '500',
                          letterSpacing: fonts.letterSpacing,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                    <Text
                      style={[
                        styles.optionSub,
                        {
                          color: colors.textMuted,
                          fontFamily: fonts.family,
                          letterSpacing: fonts.letterSpacing,
                        },
                      ]}
                    >
                      {currentDirLabel}
                    </Text>
                  </View>

                  {isSelected && (
                    <View style={styles.selectedRight}>
                      <Ionicons
                        name={directionIcon}
                        size={16}
                        color={colors.primary}
                        style={{ marginRight: 6 }}
                      />
                      <Ionicons name="checkmark" size={18} color={colors.primary} />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.standard,
    borderWidth: 1,
  },
  iconLeft: {
    marginRight: 5,
  },
  pillLabel: {
    fontSize: 12,
    maxWidth: 110,
  },
  chevron: {
    marginLeft: 4,
  },
  dirBtn: {
    width: 30,
    height: 30,
    borderRadius: Radii.standard,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  sheet: {
    width: '100%',
    maxWidth: 340,
    borderRadius: Radii.large,
    borderWidth: 1,
    overflow: 'hidden',
    paddingBottom: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  sheetTitle: {
    fontSize: 16,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14,
  },
  optionSub: {
    fontSize: 12,
    marginTop: 2,
  },
  selectedRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

export default SortControlBar;
