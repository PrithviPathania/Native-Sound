import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Radii } from '../../constants/theme';
import {
  DEFAULT_GENRE_COLOR,
  DEFAULT_SORT_CONFIG,
  UNCATEGORIZED_LABEL,
  assignGenreColor,
} from '../../constants/genres';
import { s } from '../../styles/bootstrap';
import {
  getLikedTracks,
  getSortPreference,
  setSortPreference,
} from '../../services/database';
import { useAudio } from '../../context/AudioContext';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SortControlBar } from '../../components/SortControlBar';
import { GenreChip } from '../../components/GenreChip';
import { ManageGenresModal } from '../../components/ManageGenresModal';
import type { SortConfig, Track, TrackGenre } from '../../types/track';

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0 || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function LikedSongsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { playTrack, currentTrack, isPlaying, toggleLike, syncTrackGenres } = useAudio();
  const { colors, fonts, isBW } = useTheme();

  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortConfig, setSortConfig] = useState<SortConfig>(DEFAULT_SORT_CONFIG);
  const [sortLoaded, setSortLoaded] = useState(false);
  const [genreModalVisible, setGenreModalVisible] = useState(false);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);

  const sortUserChangedRef = useRef(false);

  // Hydrate persisted Liked Songs sort preference independently from Library
  useEffect(() => {
    let cancelled = false;
    getSortPreference('liked')
      .then((saved) => {
        if (!cancelled && !sortUserChangedRef.current) {
          setSortConfig(saved);
        }
      })
      .catch((err) => console.warn('[Liked] Failed loading sort preference:', err))
      .finally(() => {
        if (!cancelled) setSortLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadLikedTracks = useCallback(async () => {
    try {
      const liked = await getLikedTracks({
        sortBy: sortConfig.sortBy,
        sortDir: sortConfig.sortDir,
      });
      setTracks(liked);
    } catch (err) {
      console.error('[Liked] Failed to load:', err);
    } finally {
      setLoading(false);
    }
  }, [sortConfig.sortBy, sortConfig.sortDir]);

  // Reload whenever sort preference finishes loading or changes
  useEffect(() => {
    if (!sortLoaded) return;
    loadLikedTracks();
  }, [sortLoaded, loadLikedTracks]);

  // Reload liked tracks every time this screen is focused.
  useFocusEffect(
    useCallback(() => {
      if (!sortLoaded) return;
      loadLikedTracks();
    }, [sortLoaded, loadLikedTracks])
  );

  const handleSortChange = useCallback(async (next: SortConfig) => {
    sortUserChangedRef.current = true;
    setSortConfig(next);
    await setSortPreference('liked', next);
  }, []);

  const openPlayer = () => {
    if (typeof (router as any).navigate === 'function') {
      (router as any).navigate('/player');
    } else {
      router.push('/player');
    }
  };

  const handleBackToLibrary = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (typeof (router as any).navigate === 'function') {
      (router as any).navigate('/(tabs)/');
    } else {
      router.replace('/(tabs)/');
    }
  };

  const handleTrackPress = (track: Track) => {
    playTrack(track, { queueTracks: tracks });
    openPlayer();
  };

  const handleUnlike = async (track: Track) => {
    try {
      setTracks((prev) => prev.filter((t) => t.id !== track.id));
      await toggleLike(track.id);
    } catch (err) {
      setTracks((prev) => [track, ...prev]);
      Alert.alert('Error', 'Could not update liked status.');
    }
  };

  const handleOpenTrackTags = (track: Track) => {
    setEditingTrack(track);
    setGenreModalVisible(true);
  };

  const handleTrackGenresChanged = useCallback(
    async (trackId: number, updatedGenres: TrackGenre[]) => {
      syncTrackGenres(trackId, updatedGenres);
      await loadLikedTracks();
    },
    [syncTrackGenres, loadLikedTracks]
  );

  const renderTrack = ({ item, index }: { item: Track; index: number }) => {
    const isActive = currentTrack?.id === item.id;
    const primaryGenreName = item.primaryGenre?.trim() || null;
    const primaryGenreColor =
      item.primaryGenreColor ||
      (primaryGenreName ? assignGenreColor(primaryGenreName) : DEFAULT_GENRE_COLOR);
    const extraGenreCount = Math.max(0, (item.genreDetails?.length ?? 0) - 1);

    const currentGroupLabel = primaryGenreName ?? UNCATEGORIZED_LABEL;
    const prevItem = index > 0 ? tracks[index - 1] : null;
    const prevGroupLabel = prevItem
      ? prevItem.primaryGenre?.trim() || UNCATEGORIZED_LABEL
      : null;
    const showGenreHeader =
      sortConfig.sortBy === 'genre' &&
      (index === 0 ||
        currentGroupLabel.toLowerCase() !== (prevGroupLabel ?? '').toLowerCase());

    return (
      <View>
        {showGenreHeader && (
          <View
            style={[
              styles.genreGroupHeader,
              { borderBottomColor: colors.border },
            ]}
          >
            {primaryGenreName ? (
              <View
                style={[
                  styles.genreGroupDot,
                  { backgroundColor: primaryGenreColor },
                ]}
              />
            ) : null}
            <Text
              style={[
                styles.genreGroupTitle,
                {
                  color: primaryGenreName ? colors.textPrimary : colors.textMuted,
                  fontFamily: fonts.familyBold,
                  fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                  letterSpacing: fonts.letterSpacing,
                },
              ]}
            >
              {currentGroupLabel}
            </Text>
          </View>
        )}

        <TouchableOpacity
          testID={`liked-track-row-${item.id}`}
          style={[
            styles.trackRow,
            s.flexRow,
            s.alignItemsCenter,
            s.p2,
            s.mb2,
            s.rounded,
            isBW && { minHeight: 58, paddingVertical: 10 },
            isActive && { backgroundColor: colors.activeRowBg },
          ]}
          activeOpacity={0.7}
          onPress={() => handleTrackPress(item)}
        >
          <View
            style={[
              styles.trackThumb,
              s.rounded,
              s.alignItemsCenter,
              s.justifyContentCenter,
              { backgroundColor: colors.surface, borderColor: colors.border },
              isActive && { backgroundColor: colors.activeRowBg, borderColor: colors.primary },
            ]}
          >
            {item.artworkUri ? (
              <Image source={{ uri: item.artworkUri }} style={styles.trackThumbImage} />
            ) : (
              <Ionicons
                name={isActive && isPlaying ? 'play' : 'musical-note'}
                size={20}
                color={isActive ? colors.primary : colors.iconColor}
              />
            )}
          </View>
          <View style={[s.flex1, styles.trackInfo]}>
            <Text
              style={[
                styles.trackTitle,
                {
                  fontFamily: fonts.familyBold,
                  color: isActive ? colors.primary : colors.textPrimary,
                  fontSize: 16,
                  lineHeight: Math.round(16 * fonts.lineHeightMultiplier),
                  letterSpacing: fonts.letterSpacing,
                  fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                  marginBottom: isBW ? 4 : 2,
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <Text
              style={[
                styles.trackArtist,
                {
                  fontFamily: fonts.family,
                  color: colors.textMuted,
                  fontSize: isBW ? 13 : 14,
                  lineHeight: Math.round((isBW ? 13 : 14) * fonts.lineHeightMultiplier),
                  letterSpacing: fonts.letterSpacing,
                },
              ]}
              numberOfLines={1}
            >
              {item.artist}
            </Text>

            {primaryGenreName && (
              <View style={styles.trackTagRow}>
                <GenreChip
                  name={primaryGenreName}
                  color={primaryGenreColor}
                  isPrimary
                  size="sm"
                  onPress={() => handleOpenTrackTags(item)}
                  accessibilityLabel={`Genre ${primaryGenreName}. Tap to edit tags for ${item.title}`}
                />
                {extraGenreCount > 0 && (
                  <Text
                    style={[
                      styles.extraGenreBadge,
                      { color: colors.textMuted, fontFamily: fonts.family },
                    ]}
                  >
                    +{extraGenreCount}
                  </Text>
                )}
              </View>
            )}
          </View>
          <Text
            style={[
              styles.trackDuration,
              {
                fontFamily: fonts.family,
                color: colors.textMuted,
                fontSize: isBW ? 13 : 12,
                letterSpacing: fonts.letterSpacing,
                marginRight: isBW ? 8 : 6,
              },
            ]}
          >
            {formatDuration(item.duration)}
          </Text>

          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              handleOpenTrackTags(item);
            }}
            style={styles.actionBtn}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            accessibilityLabel={`Edit tags for ${item.title}`}
          >
            <Ionicons
              name={primaryGenreName ? 'pricetag' : 'pricetag-outline'}
              size={18}
              color={primaryGenreName ? primaryGenreColor : colors.textMuted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              handleUnlike(item);
            }}
            style={styles.actionBtn}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            accessibilityLabel={`Unlike ${item.title}`}
          >
            <Ionicons name="heart" size={20} color={colors.danger} />
          </TouchableOpacity>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View
      style={[
        styles.container,
        s.flex1,
        s.px3,
        { backgroundColor: colors.background, paddingTop: Math.max(insets.top, 16) },
      ]}
    >
      {/* Back to Library CTA Box */}
      <TouchableOpacity
        style={[
          styles.libraryCard,
          s.flexRow,
          s.alignItemsCenter,
          { backgroundColor: colors.surface, borderColor: colors.border },
          isBW && { paddingHorizontal: 14, paddingVertical: 9, marginBottom: 16 },
        ]}
        activeOpacity={0.7}
        onPress={handleBackToLibrary}
        accessibilityLabel="Back to Library"
      >
        <View
          style={[
            styles.libraryIconContainer,
            s.roundedCircle,
            s.alignItemsCenter,
            s.justifyContentCenter,
            { backgroundColor: colors.activeRowBg, marginRight: isBW ? 10 : 8 },
          ]}
        >
          <Ionicons name="chevron-back" size={16} color={colors.primary} />
        </View>
        <Text
          style={[
            styles.libraryCardTitle,
            {
              fontFamily: fonts.familyBold,
              color: colors.textPrimary,
              fontSize: 14,
              letterSpacing: fonts.letterSpacing,
              fontWeight: fonts.disableSyntheticBold ? undefined : '600',
            },
          ]}
        >
          Library
        </Text>
      </TouchableOpacity>

      {/* Page header with independent Sort Control */}
      <View
        style={[
          styles.header,
          s.flexRow,
          s.alignItemsCenter,
          s.justifyContentBetween,
          isBW && { paddingTop: 8, paddingBottom: 16 },
        ]}
      >
        <Text
          style={[
            styles.pageTitle,
            {
              fontFamily: fonts.familyBold,
              color: colors.textPrimary,
              fontSize: isBW ? 26 : 25,
              lineHeight: Math.round((isBW ? 26 : 25) * fonts.lineHeightMultiplier),
              letterSpacing: fonts.letterSpacing,
              fontWeight: fonts.disableSyntheticBold ? undefined : '700',
            },
          ]}
          numberOfLines={1}
        >
          Liked Songs
        </Text>

        <SortControlBar
          sortConfig={sortConfig}
          onChangeSort={handleSortChange}
          testIDPrefix="liked-sort"
        />
      </View>

      {/* Content */}
      {loading ? (
        <View style={[s.flex1, s.alignItemsCenter, s.justifyContentCenter]}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : tracks.length === 0 ? (
        <View style={[styles.emptyState, s.flex1, s.alignItemsCenter, s.justifyContentCenter]}>
          <View
            style={[
              styles.emptyIconContainer,
              s.roundedCircle,
              s.alignItemsCenter,
              s.justifyContentCenter,
              s.mb3,
              { backgroundColor: colors.cardIconLikedBg, borderColor: colors.badgeBorder },
            ]}
          >
            <Ionicons name="heart" size={32} color={colors.cardIconLikedColor} />
          </View>
          <Text
            style={[
              styles.emptyTitle,
              {
                fontFamily: fonts.familyBold,
                color: colors.textPrimary,
                fontSize: 20,
                lineHeight: Math.round(20 * fonts.lineHeightMultiplier),
                letterSpacing: fonts.letterSpacing,
                fontWeight: fonts.disableSyntheticBold ? undefined : '600',
              },
              s.mb1,
            ]}
          >
            No liked songs yet
          </Text>
          <Text
            style={[
              styles.emptySubtitle,
              {
                fontFamily: fonts.family,
                color: colors.textMuted,
                fontSize: 14,
                lineHeight: Math.round(14 * fonts.lineHeightMultiplier),
                letterSpacing: fonts.letterSpacing,
              },
            ]}
          >
            Tap the heart on any track to save it here
          </Text>
        </View>
      ) : (
        <FlatList
          data={tracks}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderTrack}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Manage Genres / Edit Tags Sheet */}
      <ManageGenresModal
        visible={genreModalVisible}
        track={editingTrack}
        onClose={() => setGenreModalVisible(false)}
        onTrackGenresChanged={handleTrackGenresChanged}
        onGlobalGenresChanged={loadLikedTracks}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background,
  },
  libraryCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.standard,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 4,
    marginBottom: 12,
  },
  libraryIconContainer: {
    width: 28,
    height: 28,
    backgroundColor: 'rgba(13, 110, 253, 0.15)',
    marginRight: 8,
  },
  libraryCardTitle: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
    fontWeight: '600',
  },
  header: {
    paddingTop: 4,
    paddingBottom: 14,
    gap: 8,
  },
  pageTitle: {
    fontSize: 26,
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    flexShrink: 1,
  },
  genreGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 4,
    marginTop: 4,
    marginBottom: 6,
    borderBottomWidth: 1,
  },
  genreGroupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 7,
  },
  genreGroupTitle: {
    fontSize: 12,
    textTransform: 'uppercase',
  },
  emptyState: {
    paddingBottom: 80,
  },
  emptyIconContainer: {
    width: 72,
    height: 72,
    backgroundColor: 'rgba(220, 53, 69, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(220, 53, 69, 0.3)',
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    fontWeight: '600',
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Inter',
    textAlign: 'center',
  },
  listContent: { paddingBottom: 16 },
  trackRow: {
    minHeight: 54,
    backgroundColor: 'transparent',
  },
  trackThumb: {
    width: 48,
    height: 48,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 12,
    overflow: 'hidden',
  },
  trackThumbImage: {
    width: '100%',
    height: '100%',
  },
  trackInfo: { marginRight: 6 },
  trackTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    fontWeight: '600',
    marginBottom: 2,
  },
  trackArtist: { fontSize: 14, fontFamily: 'Inter' },
  trackTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 5,
  },
  extraGenreBadge: {
    fontSize: 10,
  },
  trackDuration: {
    fontSize: 12,
    fontFamily: 'Inter',
    marginRight: 6,
  },
  actionBtn: {
    minWidth: 36,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
