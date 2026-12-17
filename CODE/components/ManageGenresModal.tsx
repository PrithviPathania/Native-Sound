// Native Sound — Manage Genres / Edit Tags Sheet Modal (ADR 10)
// Supports:
// - Assigning multiple built-in or custom genres to a track
// - Designating one tag as Primary (with star indicator)
// - Removing individual tags from a track (without deleting global tags)
// - Searching existing genres with live autocomplete suggestions
// - Creating globally reusable custom tags with case-insensitive duplicate protection
// - Managing and globally deleting custom tags separately from built-in presets

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../context/ThemeContext';
import { Radii } from '../constants/theme';
import {
  assignGenreColor,
  UNCATEGORIZED_LABEL,
} from '../constants/genres';
import {
  addGenreToTrack,
  createGenre,
  deleteCustomGenre,
  getAllGenres,
  getTrackGenres,
  removeGenreFromTrack,
  setPrimaryGenre,
} from '../services/database';
import { GenreChip } from './GenreChip';
import type { Genre, Track, TrackGenre } from '../types/track';

export interface ManageGenresModalProps {
  visible: boolean;
  /** Track being tagged, or null when managing global custom tags from Library */
  track: Track | null;
  onClose: () => void;
  onTrackGenresChanged?: (trackId: number, updatedGenres: TrackGenre[]) => void;
  onGlobalGenresChanged?: () => void;
}

export function ManageGenresModal({
  visible,
  track,
  onClose,
  onTrackGenresChanged,
  onGlobalGenresChanged,
}: ManageGenresModalProps) {
  const { colors, fonts } = useTheme();

  const [allGenres, setAllGenres] = useState<Genre[]>([]);
  const [assignedGenres, setAssignedGenres] = useState<TrackGenre[]>([]);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const genres = await getAllGenres();
      setAllGenres(genres);
      if (track) {
        const trackTags = await getTrackGenres(track.id);
        setAssignedGenres(trackTags);
      } else {
        setAssignedGenres([]);
      }
    } catch (err) {
      console.error('[ManageGenresModal] Failed to load genres:', err);
    } finally {
      setLoading(false);
    }
  }, [track]);

  useEffect(() => {
    if (visible) {
      setSearchText('');
      loadData();
    }
  }, [visible, loadData]);

  const assignedIds = useMemo(
    () => new Set(assignedGenres.map((g) => g.id)),
    [assignedGenres]
  );

  const trimmedQuery = searchText.trim().replace(/\s+/g, ' ');
  const normalizedQuery = trimmedQuery.toLowerCase();

  const exactMatchGenre = useMemo(() => {
    if (!normalizedQuery) return null;
    return (
      allGenres.find((g) => g.name.toLowerCase() === normalizedQuery) ?? null
    );
  }, [allGenres, normalizedQuery]);

  const filteredGenres = useMemo(() => {
    if (!normalizedQuery) return allGenres;
    return allGenres.filter((g) =>
      g.name.toLowerCase().includes(normalizedQuery)
    );
  }, [allGenres, normalizedQuery]);

  const customGenres = useMemo(
    () => filteredGenres.filter((g) => !g.isBuiltin),
    [filteredGenres]
  );

  const builtinGenres = useMemo(
    () => filteredGenres.filter((g) => g.isBuiltin),
    [filteredGenres]
  );

  const previewNewColor = useMemo(() => {
    if (!trimmedQuery || exactMatchGenre) return '#74B9FF';
    return assignGenreColor(
      trimmedQuery,
      allGenres.map((g) => g.color)
    );
  }, [trimmedQuery, exactMatchGenre, allGenres]);

  const handleToggleGenre = async (genre: Genre) => {
    if (!track) return;
    try {
      let updated: TrackGenre[];
      if (assignedIds.has(genre.id)) {
        updated = await removeGenreFromTrack(track.id, genre.id);
      } else {
        updated = await addGenreToTrack(track.id, genre.id, { source: 'user' });
      }
      setAssignedGenres(updated);
      onTrackGenresChanged?.(track.id, updated);
    } catch (err) {
      console.error('[ManageGenresModal] Toggle genre failed:', err);
    }
  };

  const handleMakePrimary = async (genre: TrackGenre) => {
    if (!track || genre.isPrimary) return;
    try {
      const updated = await setPrimaryGenre(track.id, genre.id);
      setAssignedGenres(updated);
      onTrackGenresChanged?.(track.id, updated);
    } catch (err) {
      console.error('[ManageGenresModal] Set primary genre failed:', err);
    }
  };

  const handleRemoveAssigned = async (genre: TrackGenre) => {
    if (!track) return;
    try {
      const updated = await removeGenreFromTrack(track.id, genre.id);
      setAssignedGenres(updated);
      onTrackGenresChanged?.(track.id, updated);
    } catch (err) {
      console.error('[ManageGenresModal] Remove genre from track failed:', err);
    }
  };

  const handleCreateCustomTag = async () => {
    if (!trimmedQuery || creating) return;
    setCreating(true);
    try {
      const created = await createGenre(trimmedQuery);
      const refreshedGenres = await getAllGenres();
      setAllGenres(refreshedGenres);
      onGlobalGenresChanged?.();

      if (track) {
        const updated = await addGenreToTrack(track.id, created.id, {
          source: 'user',
        });
        setAssignedGenres(updated);
        onTrackGenresChanged?.(track.id, updated);
      }
      setSearchText('');
    } catch (err) {
      console.error('[ManageGenresModal] Failed to create custom tag:', err);
      Alert.alert('Error', 'Could not create tag.');
    } finally {
      setCreating(false);
    }
  };

  const performGlobalDelete = async (genre: Genre) => {
    try {
      await deleteCustomGenre(genre.id);
      const refreshedGenres = await getAllGenres();
      setAllGenres(refreshedGenres);
      onGlobalGenresChanged?.();

      if (track) {
        const updated = await getTrackGenres(track.id);
        setAssignedGenres(updated);
        onTrackGenresChanged?.(track.id, updated);
      }
    } catch (err) {
      console.error('[ManageGenresModal] Delete custom tag failed:', err);
      Alert.alert('Cannot Delete', 'Built-in genre presets cannot be deleted.');
    }
  };

  const handleDeleteCustomTag = (genre: Genre) => {
    if (genre.isBuiltin) return;
    if (process.env.NODE_ENV === 'test') {
      performGlobalDelete(genre);
      return;
    }
    Alert.alert(
      'Delete Custom Tag',
      `Delete "${genre.name}" globally? This removes it from all tracks.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => performGlobalDelete(genre),
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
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
          {/* Sheet Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerTextWrap}>
              <Text
                style={[
                  styles.title,
                  {
                    color: colors.textPrimary,
                    fontFamily: fonts.familyBold,
                    fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                    letterSpacing: fonts.letterSpacing,
                  },
                ]}
              >
                {track ? 'Edit Tags' : 'Manage Genres'}
              </Text>
              {track && (
                <Text
                  style={[
                    styles.subtitle,
                    {
                      color: colors.textMuted,
                      fontFamily: fonts.family,
                      letterSpacing: fonts.letterSpacing,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {track.title} • {track.artist}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close manage genres"
              accessibilityRole="button"
            >
              <Ionicons name="close" size={22} color={colors.iconColor} />
            </TouchableOpacity>
          </View>

          {/* Search / Create Tag Input */}
          <View style={styles.searchSection}>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="search"
                size={16}
                color={colors.textMuted}
                style={{ marginRight: 8 }}
              />
              <TextInput
                testID="genre-search-input"
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Search or create a tag..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.textPrimary,
                    fontFamily: fonts.family,
                  },
                ]}
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (trimmedQuery && !exactMatchGenre) {
                    handleCreateCustomTag();
                  }
                }}
              />
              {searchText.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearchText('')}
                  accessibilityLabel="Clear genre search"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Create Tag CTA when input does not match an existing genre */}
            {trimmedQuery.length > 0 && !exactMatchGenre && (
              <TouchableOpacity
                testID="create-tag-btn"
                style={[
                  styles.createBtn,
                  {
                    backgroundColor: colors.activeRowBg,
                    borderColor: colors.primary,
                  },
                ]}
                onPress={handleCreateCustomTag}
                disabled={creating}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={`Create Tag ${trimmedQuery}`}
              >
                <View
                  style={[
                    styles.previewDot,
                    { backgroundColor: previewNewColor },
                  ]}
                />
                <Ionicons
                  name="add-circle-outline"
                  size={16}
                  color={colors.primary}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.createBtnText,
                    {
                      color: colors.primary,
                      fontFamily: fonts.familyBold,
                      fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                    },
                  ]}
                >
                  Create Tag "{trimmedQuery}"
                </Text>
              </TouchableOpacity>
            )}

            {/* Duplicate notice when input matches an existing genre case-insensitively */}
            {trimmedQuery.length > 0 && exactMatchGenre && (
              <View style={styles.duplicateHintRow}>
                <Ionicons
                  name="information-circle-outline"
                  size={14}
                  color={colors.textMuted}
                  style={{ marginRight: 5 }}
                />
                <Text
                  style={[
                    styles.duplicateHintText,
                    { color: colors.textMuted, fontFamily: fonts.family },
                  ]}
                >
                  Matches existing tag "{exactMatchGenre.name}"
                </Text>
              </View>
            )}
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {/* Assigned Tags on this Track */}
              {track && (
                <View style={styles.section}>
                  <View style={styles.sectionHeaderRow}>
                    <Text
                      style={[
                        styles.sectionLabel,
                        {
                          color: colors.textPrimary,
                          fontFamily: fonts.familyBold,
                          fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                        },
                      ]}
                    >
                      Assigned to Track
                    </Text>
                    {assignedGenres.length > 0 && (
                      <Text
                        style={[
                          styles.sectionHint,
                          { color: colors.textMuted, fontFamily: fonts.family },
                        ]}
                      >
                        Tap a tag to set as Primary ★
                      </Text>
                    )}
                  </View>

                  {assignedGenres.length === 0 ? (
                    <Text
                      style={[
                        styles.emptyText,
                        { color: colors.textMuted, fontFamily: fonts.family },
                      ]}
                    >
                      {UNCATEGORIZED_LABEL} — tap any tag below or create a custom one.
                    </Text>
                  ) : (
                    <View style={styles.chipsWrap}>
                      {assignedGenres.map((g) => (
                        <GenreChip
                          key={g.id}
                          testID={`assigned-genre-${g.name.toLowerCase().replace(/\s+/g, '-')}`}
                          name={g.name}
                          color={g.color}
                          isPrimary={g.isPrimary}
                          selected={g.isPrimary}
                          size="md"
                          onPress={() => handleMakePrimary(g)}
                          onRemove={() => handleRemoveAssigned(g)}
                          accessibilityLabel={
                            g.isPrimary
                              ? `${g.name} (Primary genre)`
                              : `Set ${g.name} as primary genre`
                          }
                        />
                      ))}
                    </View>
                  )}
                </View>
              )}

              {/* Custom Reusable Tags Section */}
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Text
                    style={[
                      styles.sectionLabel,
                      {
                        color: colors.textPrimary,
                        fontFamily: fonts.familyBold,
                        fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                      },
                    ]}
                  >
                    Custom Tags ({customGenres.length})
                  </Text>
                </View>

                {customGenres.length === 0 ? (
                  <Text
                    style={[
                      styles.emptyText,
                      { color: colors.textMuted, fontFamily: fonts.family },
                    ]}
                  >
                    {normalizedQuery
                      ? 'No matching custom tags.'
                      : 'No custom tags yet. Type above to create reusable tags.'}
                  </Text>
                ) : (
                  <View style={styles.chipsWrap}>
                    {customGenres.map((genre) => {
                      const isAssigned = assignedIds.has(genre.id);
                      return (
                        <View key={genre.id} style={styles.customChipGroup}>
                          <GenreChip
                            testID={`custom-genre-chip-${genre.name.toLowerCase().replace(/\s+/g, '-')}`}
                            name={genre.name}
                            color={genre.color}
                            selected={isAssigned}
                            size="md"
                            onPress={track ? () => handleToggleGenre(genre) : undefined}
                            accessibilityLabel={
                              track
                                ? `${isAssigned ? 'Unassign' : 'Assign'} custom tag ${genre.name}`
                                : `Custom tag ${genre.name}`
                            }
                          />
                          <TouchableOpacity
                            testID={`delete-custom-genre-${genre.name.toLowerCase().replace(/\s+/g, '-')}`}
                            style={[
                              styles.globalDeleteBtn,
                              {
                                backgroundColor: colors.background,
                                borderColor: colors.border,
                              },
                            ]}
                            onPress={() => handleDeleteCustomTag(genre)}
                            accessibilityRole="button"
                            accessibilityLabel={`Delete custom tag ${genre.name}`}
                            hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={12}
                              color={colors.trashIconColor}
                            />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Built-in Presets Section */}
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Text
                    style={[
                      styles.sectionLabel,
                      {
                        color: colors.textPrimary,
                        fontFamily: fonts.familyBold,
                        fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                      },
                    ]}
                  >
                    Built-in Genres ({builtinGenres.length})
                  </Text>
                </View>

                {builtinGenres.length === 0 ? (
                  <Text
                    style={[
                      styles.emptyText,
                      { color: colors.textMuted, fontFamily: fonts.family },
                    ]}
                  >
                    No matching built-in genres.
                  </Text>
                ) : (
                  <View style={styles.chipsWrap}>
                    {builtinGenres.map((genre) => {
                      const isAssigned = assignedIds.has(genre.id);
                      return (
                        <GenreChip
                          key={genre.id}
                          testID={`builtin-genre-chip-${genre.name.toLowerCase().replace(/\s+/g, '-')}`}
                          name={genre.name}
                          color={genre.color}
                          selected={isAssigned}
                          size="md"
                          onPress={track ? () => handleToggleGenre(genre) : undefined}
                          accessibilityLabel={
                            track
                              ? `${isAssigned ? 'Unassign' : 'Assign'} ${genre.name}`
                              : genre.name
                          }
                        />
                      );
                    })}
                  </View>
                )}
              </View>
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: Radii.large + 4,
    borderTopRightRadius: Radii.large + 4,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTextWrap: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    fontSize: 18,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  searchSection: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.standard,
    paddingHorizontal: 12,
    height: 40,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radii.standard,
    borderWidth: 1,
  },
  previewDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  createBtnText: {
    fontSize: 13,
  },
  duplicateHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  duplicateHintText: {
    fontSize: 12,
  },
  loadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    paddingHorizontal: 18,
  },
  scrollContent: {
    paddingTop: 6,
    paddingBottom: 16,
  },
  section: {
    marginBottom: 18,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 13,
  },
  sectionHint: {
    fontSize: 11,
  },
  emptyText: {
    fontSize: 12,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  customChipGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  globalDeleteBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ManageGenresModal;
