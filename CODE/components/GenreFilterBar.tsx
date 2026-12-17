// Native Sound — Multi-Tag Color-Coded Genre Filter Bar
// Allows filtering the Library by one or multiple built-in and custom genre tags.

import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../context/ThemeContext';
import { GenreChip } from './GenreChip';
import type { Genre } from '../types/track';

export interface GenreFilterBarProps {
  genres: Genre[];
  selectedGenreIds: number[];
  onToggleGenre: (genreId: number) => void;
  onClearFilters: () => void;
}

export function GenreFilterBar({
  genres,
  selectedGenreIds,
  onToggleGenre,
  onClearFilters,
}: GenreFilterBarProps) {
  const { colors, fonts } = useTheme();
  const selectedSet = new Set(selectedGenreIds);

  // Order: selected tags first, then custom tags, then built-in presets
  const orderedGenres = [...genres].sort((a, b) => {
    const aSel = selectedSet.has(a.id) ? 0 : 1;
    const bSel = selectedSet.has(b.id) ? 0 : 1;
    if (aSel !== bSel) return aSel - bSel;
    if (a.isBuiltin !== b.isBuiltin) return a.isBuiltin ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {selectedGenreIds.length > 0 && (
          <TouchableOpacity
            testID="clear-genre-filters-btn"
            style={[
              styles.clearPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onClearFilters}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Clear genre filters"
          >
            <Ionicons
              name="close"
              size={12}
              color={colors.textMuted}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.clearText,
                {
                  color: colors.textMuted,
                  fontFamily: fonts.familyBold,
                  fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                },
              ]}
            >
              Clear ({selectedGenreIds.length})
            </Text>
          </TouchableOpacity>
        )}

        {orderedGenres.map((genre) => {
          const isSelected = selectedSet.has(genre.id);
          return (
            <GenreChip
              key={genre.id}
              testID={`filter-genre-chip-${genre.name.toLowerCase().replace(/\s+/g, '-')}`}
              name={genre.name}
              color={genre.color}
              selected={isSelected}
              size="md"
              onPress={() => onToggleGenre(genre.id)}
              accessibilityLabel={`Filter by ${genre.name}`}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 10,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  clearPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  clearText: {
    fontSize: 12,
  },
});

export default GenreFilterBar;
