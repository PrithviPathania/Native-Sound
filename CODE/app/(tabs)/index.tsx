import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Image,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Radii, THEME_OPTIONS } from '../../constants/theme';
import {
  DEFAULT_GENRE_COLOR,
  DEFAULT_SORT_CONFIG,
  UNCATEGORIZED_LABEL,
  assignGenreColor,
} from '../../constants/genres';
import { s } from '../../styles/bootstrap';
import {
  getAllGenres,
  getAllTracks,
  getSortPreference,
  setSortPreference,
} from '../../services/database';
import { useAudio } from '../../context/AudioContext';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NativeSoundLogo from '../../components/NativeSoundLogo';
import { GenreChip } from '../../components/GenreChip';
import { SortControlBar } from '../../components/SortControlBar';
import { GenreFilterBar } from '../../components/GenreFilterBar';
import { ManageGenresModal } from '../../components/ManageGenresModal';
import type { Genre, SortConfig, Track, TrackGenre } from '../../types/track';

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0 || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function LibraryPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, colors, fonts, isBW, themeMode, setThemeMode } = useTheme();
  const [themeMenuVisible, setThemeMenuVisible] = useState(false);
  const activeThemeOption =
    THEME_OPTIONS.find((opt) => opt.key === themeMode) ?? THEME_OPTIONS[0];
  const {
    playTrack,
    currentTrack,
    isPlaying,
    toggleLike,
    removeTrack,
    syncTrackGenres,
    tracks: allContextTracks,
    refreshTracks,
    playAll,
    shuffleAll,
  } = useAudio();

  const [refreshing, setRefreshing] = useState(false);
  const [sortConfig, setSortConfig] = useState<SortConfig>(DEFAULT_SORT_CONFIG);
  const [sortLoaded, setSortLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [availableGenres, setAvailableGenres] = useState<Genre[]>([]);
  const [selectedGenreIds, setSelectedGenreIds] = useState<number[]>([]);
  const [filterBarVisible, setFilterBarVisible] = useState(false);
  const [displayedTracks, setDisplayedTracks] = useState<Track[]>([]);
  const [genreModalVisible, setGenreModalVisible] = useState(false);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);

  const sortUserChangedRef = useRef(false);

  // Hydrate persisted Library sort preference once on mount
  useEffect(() => {
    let cancelled = false;
    getSortPreference('library')
      .then((saved) => {
        if (!cancelled && !sortUserChangedRef.current) {
          setSortConfig(saved);
        }
      })
      .catch((err) => console.warn('[Library] Failed loading sort preference:', err))
      .finally(() => {
        if (!cancelled) setSortLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadGenres = useCallback(async () => {
    try {
      const genres = await getAllGenres();
      setAvailableGenres(genres);
      // Drop any selected filter IDs that were globally deleted
      const validIds = new Set(genres.map((g) => g.id));
      setSelectedGenreIds((prev) => {
        const next = prev.filter((id) => validIds.has(id));
        return next.length === prev.length ? prev : next;
      });
    } catch (err) {
      console.warn('[Library] Failed loading genres:', err);
    }
  }, []);

  const queryDisplayedTracks = useCallback(async () => {
    try {
      const queried = await getAllTracks({
        sortBy: sortConfig.sortBy,
        sortDir: sortConfig.sortDir,
        genreIds: selectedGenreIds,
        searchQuery,
      });
      setDisplayedTracks(queried);
    } catch (err) {
      console.error('[Library] Failed querying tracks:', err);
    }
  }, [sortConfig.sortBy, sortConfig.sortDir, selectedGenreIds, searchQuery]);

  // Re-query SQLite whenever sort, genre filters, search query, or underlying tracks change
  useEffect(() => {
    if (!sortLoaded) return;
    queryDisplayedTracks();
  }, [sortLoaded, queryDisplayedTracks, allContextTracks]);

  useFocusEffect(
    useCallback(() => {
      refreshTracks();
      loadGenres();
      queryDisplayedTracks();
    }, [refreshTracks, loadGenres, queryDisplayedTracks])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshTracks(), loadGenres(), queryDisplayedTracks()]);
    setRefreshing(false);
  }, [refreshTracks, loadGenres, queryDisplayedTracks]);

  const handleSortChange = useCallback(async (next: SortConfig) => {
    sortUserChangedRef.current = true;
    setSortConfig(next);
    await setSortPreference('library', next);
  }, []);

  const handleToggleFilterGenre = useCallback((genreId: number) => {
    setSelectedGenreIds((prev) =>
      prev.includes(genreId)
        ? prev.filter((id) => id !== genreId)
        : [...prev, genreId]
    );
  }, []);

  const handleClearGenreFilters = useCallback(() => {
    setSelectedGenreIds([]);
  }, []);

  const handleClearSearchAndFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedGenreIds([]);
  }, []);

  const openPlayer = () => {
    if (typeof (router as any).navigate === 'function') {
      (router as any).navigate('/player');
    } else {
      router.push('/player');
    }
  };

  const handleTrackPress = (track: Track) => {
    playTrack(track, { queueTracks: displayedTracks });
    openPlayer();
  };

  const handlePlayAll = async () => {
    if (displayedTracks.length === 0) return;
    await playAll(displayedTracks);
    openPlayer();
  };

  const handleShuffleAll = async () => {
    if (displayedTracks.length === 0) return;
    await shuffleAll(displayedTracks);
    openPlayer();
  };

  const handleOpenTrackTags = (track: Track) => {
    setEditingTrack(track);
    setGenreModalVisible(true);
  };

  const handleOpenGlobalManageGenres = () => {
    setEditingTrack(null);
    setGenreModalVisible(true);
  };

  const handleTrackGenresChanged = useCallback(
    async (trackId: number, updatedGenres: TrackGenre[]) => {
      syncTrackGenres(trackId, updatedGenres);
      await queryDisplayedTracks();
      await loadGenres();
    },
    [syncTrackGenres, queryDisplayedTracks, loadGenres]
  );

  const handleGlobalGenresChanged = useCallback(async () => {
    await loadGenres();
    await queryDisplayedTracks();
    await refreshTracks();
  }, [loadGenres, queryDisplayedTracks, refreshTracks]);

  const handleDelete = (track: Track) => {
    Alert.alert(
      'Remove Song',
      `Remove "${track.title}" from your library?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeTrack(track.id),
        },
      ]
    );
  };

  const hasActiveSearchOrFilter =
    searchQuery.trim().length > 0 || selectedGenreIds.length > 0;
  const hasAnyLibraryTracks =
    allContextTracks.length > 0 || displayedTracks.length > 0;

  const renderTrack = ({ item, index }: { item: Track; index: number }) => {
    const isActive = currentTrack?.id === item.id;
    const isLiked = item.liked || item.isLiked;
    const primaryGenreName = item.primaryGenre?.trim() || null;
    const primaryGenreColor =
      item.primaryGenreColor ||
      (primaryGenreName ? assignGenreColor(primaryGenreName) : DEFAULT_GENRE_COLOR);
    const extraGenreCount = Math.max(0, (item.genreDetails?.length ?? 0) - 1);

    // Optional clean group header divider when sorting by Genre
    const currentGroupLabel = primaryGenreName ?? UNCATEGORIZED_LABEL;
    const prevItem = index > 0 ? displayedTracks[index - 1] : null;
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
            testID={`genre-group-header-${currentGroupLabel.toLowerCase().replace(/\s+/g, '-')}`}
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
          testID={`library-track-row-${item.id}`}
          style={[
            styles.trackRow,
            s.flexRow,
            s.alignItemsCenter,
            s.p2,
            s.mb2,
            s.rounded,
            isActive && { backgroundColor: colors.activeRowBg },
          ]}
          activeOpacity={0.7}
          onPress={() => handleTrackPress(item)}
        >
          {/* 48x48 Thumbnail with rounded-2 */}
          <View
            style={[
              styles.trackThumb,
              s.rounded,
              s.alignItemsCenter,
              s.justifyContentCenter,
              { backgroundColor: colors.surface, borderColor: colors.border },
              isActive && {
                backgroundColor: colors.activeTint,
                borderColor: colors.primary,
              },
            ]}
          >
            {item.artworkUri ? (
              <Image source={{ uri: item.artworkUri }} style={styles.trackThumbImage} />
            ) : (
              <Ionicons
                name={isActive && isPlaying ? 'play' : 'musical-note'}
                size={20}
                color={colors.iconColor}
              />
            )}
          </View>

          {/* Track Title, Artist & Primary Genre Chip */}
          <View style={[s.flex1, styles.trackInfo]}>
            <Text
              style={[
                styles.trackTitle,
                {
                  fontFamily: fonts.familyBold,
                  color: colors.textPrimary,
                  fontSize: 16,
                  lineHeight: Math.round(16 * fonts.lineHeightMultiplier),
                  letterSpacing: fonts.letterSpacing,
                  fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                  marginBottom: isBW ? 4 : 2,
                },
                isActive && { color: colors.primary },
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

          {/* Duration */}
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

          {/* Edit Tags CTA */}
          <TouchableOpacity
            testID={`edit-tags-btn-${item.id}`}
            style={styles.actionIconBtn}
            onPress={(e) => {
              e.stopPropagation();
              handleOpenTrackTags(item);
            }}
            activeOpacity={0.7}
            accessibilityLabel={`Edit tags for ${item.title}`}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Ionicons
              name={primaryGenreName ? 'pricetag' : 'pricetag-outline'}
              size={18}
              color={primaryGenreName ? primaryGenreColor : colors.textMuted}
            />
          </TouchableOpacity>

          {/* Heart CTA trailing */}
          <TouchableOpacity
            style={styles.actionIconBtn}
            onPress={(e) => {
              e.stopPropagation();
              toggleLike(item.id);
            }}
            activeOpacity={0.7}
            accessibilityLabel={isLiked ? 'Unlike track' : 'Like track'}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={19}
              color={isLiked ? colors.danger : colors.heartOutlineColor}
            />
          </TouchableOpacity>

          {/* Trash CTA trailing */}
          <TouchableOpacity
            style={styles.actionIconBtn}
            onPress={(e) => {
              e.stopPropagation();
              handleDelete(item);
            }}
            activeOpacity={0.7}
            accessibilityLabel="Remove track"
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Ionicons name="trash-outline" size={19} color={colors.trashIconColor} />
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
      {/* Header with Theme Switcher */}
      <View
        style={[
          styles.header,
          s.flexRow,
          s.alignItemsCenter,
          s.justifyContentBetween,
          isBW && { paddingTop: 12, paddingBottom: 18 },
        ]}
      >
        <View style={[s.flexRow, s.alignItemsCenter, { flex: 1, flexShrink: 1, marginRight: 8 }]}>
          <NativeSoundLogo
            size={isBW ? 36 : 34}
            color={colors.headerIconColor}
            style={styles.headerIcon}
          />
          <Text
            style={[
              styles.headerTitle,
              {
                fontFamily: fonts.familyBold,
                color: colors.textPrimary,
                fontSize: fonts.headerFontSize,
                lineHeight: Math.round(fonts.headerFontSize * fonts.lineHeightMultiplier),
                letterSpacing: fonts.letterSpacing,
                fontWeight: fonts.disableSyntheticBold ? undefined : '700',
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            Your Library
          </Text>
        </View>

        {/* Theme Dropdown Trigger Wrapper */}
        <View style={styles.themeDropdownWrapper}>
          <TouchableOpacity
            style={[
              styles.themePill,
              { borderColor: colors.dropdownBorder, backgroundColor: colors.surface },
              isBW && { paddingHorizontal: 12, paddingVertical: 6 },
            ]}
            onPress={() => setThemeMenuVisible((prev) => !prev)}
            activeOpacity={0.7}
            accessibilityLabel={`Current theme: ${theme.displayName}. Tap to choose theme.`}
          >
            <Ionicons
              name={activeThemeOption.icon}
              size={isBW ? 16 : 14}
              color={colors.dropdownIconColor}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.themePillText,
                {
                  fontFamily: fonts.familyBold,
                  color: colors.textPrimary,
                  fontSize: 11,
                  letterSpacing: fonts.disableSyntheticBold ? fonts.letterSpacing : 0.8,
                  fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                },
              ]}
              numberOfLines={1}
            >
              {theme.pillLabel}
            </Text>
            <Ionicons
              name="chevron-down"
              size={12}
              color={colors.textMuted}
              style={{ marginLeft: 5 }}
            />
          </TouchableOpacity>

          {/* Theme Dropdown Menu anchored right below the pill */}
          {themeMenuVisible && (
            <View
              style={[
                styles.dropdownMenu,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.dropdownBorder,
                },
              ]}
            >
              {THEME_OPTIONS.map((opt) => {
                const isSelected = themeMode === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.dropdownItem,
                      isSelected && { backgroundColor: colors.activeRowBg },
                    ]}
                    onPress={() => {
                      setThemeMode(opt.key);
                      setThemeMenuVisible(false);
                    }}
                    activeOpacity={0.7}
                    accessibilityLabel={`Switch to ${opt.label} theme`}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={16}
                      color={isSelected ? colors.primary : opt.accent}
                      style={{ marginRight: 10 }}
                    />
                    <Text
                      style={[
                        styles.dropdownItemText,
                        {
                          fontFamily: fonts.familyBold,
                          color: isSelected ? colors.primary : colors.textPrimary,
                          fontSize: 13,
                          letterSpacing: fonts.letterSpacing,
                          fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                    {isSelected && (
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color={colors.primary}
                        style={{ marginLeft: 'auto' }}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Backdrop to dismiss dropdown on outside tap */}
      {themeMenuVisible && (
        <TouchableOpacity
          style={styles.backdropOverlay}
          activeOpacity={1}
          onPress={() => setThemeMenuVisible(false)}
        />
      )}

      {/* Navigation CTAs — Row 1: Import & Liked Songs */}
      <View style={[styles.ctaRow, s.flexRow, s.mb3]}>
        <TouchableOpacity
          style={[
            styles.ctaCard,
            s.flex1,
            s.rounded,
            s.alignItemsCenter,
            s.justifyContentCenter,
            { backgroundColor: colors.surface, borderColor: colors.border },
            isBW ? { paddingVertical: 12, paddingHorizontal: 12 } : s.p3,
          ]}
          activeOpacity={0.7}
          onPress={() => router.push('/(tabs)/import')}
          accessibilityLabel="Import Songs"
        >
          <View
            style={[
              styles.ctaIconContainer,
              s.roundedCircle,
              s.alignItemsCenter,
              s.justifyContentCenter,
              s.mb2,
              { backgroundColor: colors.cardIconBg },
            ]}
          >
            <Ionicons name="cloud-upload" size={24} color={colors.cardIconColor} />
          </View>
          <Text
            style={[
              styles.ctaTitle,
              s.mb1,
              {
                fontFamily: fonts.familyBold,
                color: colors.textPrimary,
                fontSize: isBW ? 16 : 15,
                lineHeight: Math.round((isBW ? 16 : 15) * fonts.lineHeightMultiplier),
                letterSpacing: fonts.letterSpacing,
                fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                marginBottom: isBW ? 4 : 2,
              },
            ]}
          >
            Import Songs
          </Text>
          <Text
            style={[
              styles.ctaSubtitle,
              {
                fontFamily: fonts.family,
                color: colors.textMuted,
                fontSize: isBW ? 13 : 12,
                lineHeight: Math.round((isBW ? 13 : 12) * fonts.lineHeightMultiplier),
                letterSpacing: fonts.letterSpacing,
              },
            ]}
          >
            Add from local storage
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.ctaCard,
            s.flex1,
            s.rounded,
            s.alignItemsCenter,
            s.justifyContentCenter,
            { backgroundColor: colors.surface, borderColor: colors.border },
            isBW ? { paddingVertical: 12, paddingHorizontal: 12 } : s.p3,
          ]}
          activeOpacity={0.7}
          onPress={() => router.push('/(tabs)/liked')}
          accessibilityLabel="Liked Songs"
        >
          <View
            style={[
              styles.ctaIconContainer,
              s.roundedCircle,
              s.alignItemsCenter,
              s.justifyContentCenter,
              s.mb2,
              { backgroundColor: colors.cardIconLikedBg },
            ]}
          >
            <Ionicons name="heart" size={24} color={colors.cardIconLikedColor} />
          </View>
          <Text
            style={[
              styles.ctaTitle,
              s.mb1,
              {
                fontFamily: fonts.familyBold,
                color: colors.textPrimary,
                fontSize: isBW ? 16 : 15,
                lineHeight: Math.round((isBW ? 16 : 15) * fonts.lineHeightMultiplier),
                letterSpacing: fonts.letterSpacing,
                fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                marginBottom: isBW ? 4 : 2,
              },
            ]}
          >
            Liked Songs
          </Text>
          <Text
            style={[
              styles.ctaSubtitle,
              {
                fontFamily: fonts.family,
                color: colors.textMuted,
                fontSize: isBW ? 13 : 12,
                lineHeight: Math.round((isBW ? 13 : 12) * fonts.lineHeightMultiplier),
                letterSpacing: fonts.letterSpacing,
              },
            ]}
          >
            View favorites →
          </Text>
        </TouchableOpacity>
      </View>

      {/* Navigation CTAs — Row 2: Play All & Shuffle All (Only shown when tracks exist) */}
      {hasAnyLibraryTracks && (
        <View style={[styles.ctaRow, s.flexRow, s.mb3]}>
          <TouchableOpacity
            style={[
              styles.ctaCardCompact,
              s.flex1,
              s.flexRow,
              s.rounded,
              s.alignItemsCenter,
              s.justifyContentCenter,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            activeOpacity={0.7}
            onPress={handlePlayAll}
            disabled={displayedTracks.length === 0}
          >
            <View
              style={[
                styles.ctaIconSmall,
                s.roundedCircle,
                s.alignItemsCenter,
                s.justifyContentCenter,
                { backgroundColor: colors.cardIconBg },
              ]}
            >
              <Ionicons name="play" size={18} color={colors.cardIconColor} />
            </View>
            <View>
              <Text
                style={[
                  styles.ctaTitleCompact,
                  {
                    fontFamily: fonts.familyBold,
                    color: colors.textPrimary,
                    letterSpacing: fonts.letterSpacing,
                    fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                  },
                ]}
              >
                Play All
              </Text>
              <Text
                style={[
                  styles.ctaSubtitleCompact,
                  {
                    fontFamily: fonts.family,
                    color: colors.textMuted,
                    letterSpacing: fonts.letterSpacing,
                  },
                ]}
              >
                Start from top
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.ctaCardCompact,
              s.flex1,
              s.flexRow,
              s.rounded,
              s.alignItemsCenter,
              s.justifyContentCenter,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            activeOpacity={0.7}
            onPress={handleShuffleAll}
            disabled={displayedTracks.length === 0}
          >
            <View
              style={[
                styles.ctaIconSmall,
                s.roundedCircle,
                s.alignItemsCenter,
                s.justifyContentCenter,
                { backgroundColor: colors.cardIconBg },
              ]}
            >
              <Ionicons name="shuffle" size={18} color={colors.cardIconColor} />
            </View>
            <View>
              <Text
                style={[
                  styles.ctaTitleCompact,
                  {
                    fontFamily: fonts.familyBold,
                    color: colors.textPrimary,
                    letterSpacing: fonts.letterSpacing,
                    fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                  },
                ]}
              >
                Shuffle All
              </Text>
              <Text
                style={[
                  styles.ctaSubtitleCompact,
                  {
                    fontFamily: fonts.family,
                    color: colors.textMuted,
                    letterSpacing: fonts.letterSpacing,
                  },
                ]}
              >
                Random order
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Title-Only Search Bar */}
      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: colors.surface,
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
          testID="library-title-search-input"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search song titles..."
          placeholderTextColor={colors.textMuted}
          style={[
            styles.searchInput,
            {
              color: colors.textPrimary,
              fontFamily: fonts.family,
              letterSpacing: fonts.letterSpacing,
            },
          ]}
          autoCorrect={false}
          clearButtonMode="never"
          accessibilityLabel="Search song titles"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            testID="clear-search-btn"
            onPress={() => setSearchQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Sorting, Genre Filter & Manage Tags Toolbar */}
      <View style={styles.toolbarRow}>
        <SortControlBar
          sortConfig={sortConfig}
          onChangeSort={handleSortChange}
          testIDPrefix="library-sort"
        />

        <View style={styles.toolbarRight}>
          <TouchableOpacity
            testID="toggle-genre-filter-btn"
            style={[
              styles.toolPill,
              {
                backgroundColor:
                  filterBarVisible || selectedGenreIds.length > 0
                    ? colors.activeRowBg
                    : colors.surface,
                borderColor:
                  filterBarVisible || selectedGenreIds.length > 0
                    ? colors.primary
                    : colors.border,
              },
            ]}
            activeOpacity={0.75}
            onPress={() => setFilterBarVisible((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel="Filter by genre tags"
          >
            <Ionicons
              name="funnel-outline"
              size={13}
              color={
                filterBarVisible || selectedGenreIds.length > 0
                  ? colors.primary
                  : colors.iconColor
              }
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.toolPillText,
                {
                  color:
                    filterBarVisible || selectedGenreIds.length > 0
                      ? colors.primary
                      : colors.textPrimary,
                  fontFamily: fonts.familyBold,
                  fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                },
              ]}
            >
              {selectedGenreIds.length > 0
                ? `Filter (${selectedGenreIds.length})`
                : 'Filter'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="open-manage-genres-btn"
            style={[
              styles.toolPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            activeOpacity={0.75}
            onPress={handleOpenGlobalManageGenres}
            accessibilityRole="button"
            accessibilityLabel="Manage Genres"
          >
            <Ionicons
              name="pricetags-outline"
              size={13}
              color={colors.iconColor}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.toolPillText,
                {
                  color: colors.textPrimary,
                  fontFamily: fonts.familyBold,
                  fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                },
              ]}
            >
              Tags
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Multi-Tag Genre Filter Bar */}
      {(filterBarVisible || selectedGenreIds.length > 0) && availableGenres.length > 0 && (
        <GenreFilterBar
          genres={availableGenres}
          selectedGenreIds={selectedGenreIds}
          onToggleGenre={handleToggleFilterGenre}
          onClearFilters={handleClearGenreFilters}
        />
      )}

      {/* Track list / empty states */}
      {!hasAnyLibraryTracks ? (
        <View style={[styles.emptyState, s.flex1, s.alignItemsCenter, s.justifyContentCenter]}>
          <View
            style={[
              styles.emptyIconContainer,
              s.roundedCircle,
              s.alignItemsCenter,
              s.justifyContentCenter,
              s.mb3,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="musical-notes-outline" size={36} color={colors.headerIconColor} />
          </View>
          <Text
            style={[
              styles.emptyTitle,
              s.mb1,
              {
                fontFamily: fonts.familyBold,
                color: colors.textPrimary,
                letterSpacing: fonts.letterSpacing,
                fontWeight: fonts.disableSyntheticBold ? undefined : '600',
              },
            ]}
          >
            No songs yet
          </Text>
          <Text
            style={[
              styles.emptySubtitle,
              {
                fontFamily: fonts.family,
                color: colors.textMuted,
                letterSpacing: fonts.letterSpacing,
              },
            ]}
          >
            Import your first track to get started
          </Text>
        </View>
      ) : displayedTracks.length === 0 ? (
        <View
          testID="library-no-matches-state"
          style={[styles.emptyState, s.flex1, s.alignItemsCenter, s.justifyContentCenter]}
        >
          <View
            style={[
              styles.emptyIconContainer,
              s.roundedCircle,
              s.alignItemsCenter,
              s.justifyContentCenter,
              s.mb3,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search-outline" size={32} color={colors.textMuted} />
          </View>
          <Text
            style={[
              styles.emptyTitle,
              s.mb1,
              {
                fontFamily: fonts.familyBold,
                color: colors.textPrimary,
                letterSpacing: fonts.letterSpacing,
                fontWeight: fonts.disableSyntheticBold ? undefined : '600',
              },
            ]}
          >
            No matching songs
          </Text>
          <Text
            style={[
              styles.emptySubtitle,
              s.mb3,
              {
                fontFamily: fonts.family,
                color: colors.textMuted,
                letterSpacing: fonts.letterSpacing,
              },
            ]}
          >
            {searchQuery.trim()
              ? `No song titles match "${searchQuery.trim()}"`
              : 'No songs match the selected genre tags'}
          </Text>
          {hasActiveSearchOrFilter && (
            <TouchableOpacity
              testID="reset-search-filters-btn"
              style={[
                styles.clearEmptyBtn,
                { backgroundColor: colors.activeRowBg, borderColor: colors.primary },
              ]}
              onPress={handleClearSearchAndFilters}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.clearEmptyBtnText,
                  {
                    color: colors.primary,
                    fontFamily: fonts.familyBold,
                    fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                  },
                ]}
              >
                Clear Search & Filters
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={displayedTracks}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderTrack}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        />
      )}

      {/* Manage Genres / Edit Tags Sheet */}
      <ManageGenresModal
        visible={genreModalVisible}
        track={editingTrack}
        onClose={() => setGenreModalVisible(false)}
        onTrackGenresChanged={handleTrackGenresChanged}
        onGlobalGenresChanged={handleGlobalGenresChanged}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 14,
    zIndex: 1000,
  },
  headerIcon: { marginRight: 10 },
  headerTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
  },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  themePillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  ctaRow: {
    gap: 12,
  },
  ctaCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 112,
  },
  ctaCardCompact: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  ctaIconContainer: {
    width: 42,
    height: 42,
    backgroundColor: 'rgba(13, 110, 253, 0.15)',
  },
  ctaIconSmall: {
    width: 34,
    height: 34,
    backgroundColor: 'rgba(13, 110, 253, 0.15)',
  },
  ctaTitleCompact: {
    fontSize: 14,
  },
  ctaSubtitleCompact: {
    fontSize: 11,
  },
  themeDropdownWrapper: {
    position: 'relative',
    zIndex: 1001,
    flexShrink: 0,
  },
  backdropOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  dropdownMenu: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 1,
    width: 200,
    borderRadius: Radii.large,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 12,
    zIndex: 9999,
    paddingVertical: 4,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dropdownItemText: {
    fontSize: 14,
  },
  ctaTitle: {
    textAlign: 'center',
    fontSize: 15,
    fontFamily: 'Inter-Bold',
    fontWeight: '600',
  },
  ctaSubtitle: {
    textAlign: 'center',
    fontSize: 12,
    fontFamily: 'Inter',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.standard,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.standard,
    borderWidth: 1,
  },
  toolPillText: {
    fontSize: 12,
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
    paddingBottom: 60,
  },
  emptyIconContainer: {
    width: 72,
    height: 72,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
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
  clearEmptyBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radii.standard,
    borderWidth: 1,
  },
  clearEmptyBtnText: {
    fontSize: 13,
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
  trackArtist: {
    fontSize: 14,
    fontFamily: 'Inter',
  },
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
  actionIconBtn: {
    minWidth: 34,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
