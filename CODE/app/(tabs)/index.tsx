import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Image,
  RefreshControl,
  Alert,
  Modal,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Radii, THEME_OPTIONS } from '../../constants/theme';
import { s } from '../../styles/bootstrap';
import { useAudio } from '../../context/AudioContext';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NativeSoundLogo from '../../components/NativeSoundLogo';
import type { Track } from '../../types/track';

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0 || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function LibraryPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    theme,
    colors,
    fonts,
    isBW,
    themeMode,
    setThemeMode,
    hasCustomBackground,
    isUpdatingBackground,
    setCustomBackground,
    clearCustomBackground,
  } = useTheme();
  const [themeMenuVisible, setThemeMenuVisible] = useState(false);
  const activeThemeOption = THEME_OPTIONS.find((opt) => opt.key === themeMode) ?? THEME_OPTIONS[0];
  const {
    playTrack,
    currentTrack,
    isPlaying,
    toggleLike,
    removeTrack,
    tracks,
    refreshTracks,
    playAll,
    shuffleAll,
  } = useAudio();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshTracks();
    }, [refreshTracks])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshTracks();
    setRefreshing(false);
  }, [refreshTracks]);

  const openPlayer = () => {
    if (typeof (router as any).navigate === 'function') {
      (router as any).navigate('/player');
    } else {
      router.push('/player');
    }
  };

  const handleTrackPress = (track: Track) => {
    playTrack(track);
    openPlayer();
  };

  const handlePlayAll = async () => {
    await playAll();
    openPlayer();
  };

  const handleShuffleAll = async () => {
    await shuffleAll();
    openPlayer();
  };

  const handleSelectBackground = async () => {
    const status = await setCustomBackground();
    if (status === 'saved') {
      setThemeMenuVisible(false);
    } else if (status === 'error') {
      Alert.alert(
        'Background Image Error',
        'Could not load the selected image. Keeping your current theme.'
      );
    }
  };

  const handleResetBackground = async () => {
    await clearCustomBackground();
    setThemeMenuVisible(false);
  };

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

  const renderTrack = ({ item }: { item: Track }) => {
    const isActive = currentTrack?.id === item.id;
    const isLiked = item.liked || item.isLiked;

    return (
      <TouchableOpacity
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
            isActive && { backgroundColor: colors.activeTint, borderColor: colors.primary },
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

        {/* Track Title & Artist */}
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
              marginRight: isBW ? 10 : 8,
            },
          ]}
        >
          {formatDuration(item.duration)}
        </Text>

        {/* Heart CTA trailing */}
        <TouchableOpacity
          style={styles.heartBtn}
          onPress={(e) => {
            e.stopPropagation();
            toggleLike(item.id);
          }}
          activeOpacity={0.7}
          accessibilityLabel={isLiked ? 'Unlike track' : 'Like track'}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={20}
            color={isLiked ? colors.danger : colors.heartOutlineColor}
          />
        </TouchableOpacity>

        {/* Trash CTA trailing */}
        <TouchableOpacity
          style={styles.heartBtn}
          onPress={(e) => {
            e.stopPropagation();
            handleDelete(item);
          }}
          activeOpacity={0.7}
          accessibilityLabel="Remove track"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="trash-outline" size={20} color={colors.trashIconColor} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, s.flex1, s.px3, { backgroundColor: hasCustomBackground ? 'transparent' : colors.background, paddingTop: Math.max(insets.top, 16) }]}>
      {/* Header with Theme Switcher */}
      <View style={[styles.header, s.flexRow, s.alignItemsCenter, s.justifyContentBetween, isBW && { paddingTop: 12, paddingBottom: 22 }]}>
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
              name={hasCustomBackground ? 'image-outline' : activeThemeOption.icon}
              size={isBW ? 16 : 14}
              color={hasCustomBackground ? colors.primary : colors.dropdownIconColor}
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

          {/* Theme & Appearance Dropdown Menu anchored right below the pill */}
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
              <ScrollView
                style={styles.dropdownScroll}
                bounces={false}
                showsVerticalScrollIndicator={false}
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

                {/* Custom Background Image Section (ADR 06) */}
                <View style={[styles.dropdownDivider, { backgroundColor: colors.border }]} />
                <Text
                  style={[
                    styles.dropdownSectionLabel,
                    {
                      fontFamily: fonts.familyBold,
                      color: colors.textMuted,
                      letterSpacing: Math.max(0.8, fonts.letterSpacing),
                    },
                  ]}
                >
                  BACKGROUND
                </Text>

                <TouchableOpacity
                  style={[
                    styles.dropdownItem,
                    hasCustomBackground && { backgroundColor: colors.activeRowBg },
                  ]}
                  onPress={handleSelectBackground}
                  disabled={isUpdatingBackground}
                  activeOpacity={0.7}
                  accessibilityLabel={
                    hasCustomBackground
                      ? 'Replace custom background image'
                      : 'Upload custom background image'
                  }
                >
                  {isUpdatingBackground ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.primary}
                      style={{ marginRight: 10 }}
                    />
                  ) : (
                    <Ionicons
                      name="image-outline"
                      size={16}
                      color={colors.primary}
                      style={{ marginRight: 10 }}
                    />
                  )}
                  <Text
                    style={[
                      styles.dropdownItemText,
                      {
                        fontFamily: fonts.familyBold,
                        color: hasCustomBackground ? colors.primary : colors.textPrimary,
                        fontSize: 13,
                        letterSpacing: fonts.letterSpacing,
                        fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {hasCustomBackground ? 'Replace Background' : 'Custom Background'}
                  </Text>
                </TouchableOpacity>

                {hasCustomBackground && (
                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={handleResetBackground}
                    disabled={isUpdatingBackground}
                    activeOpacity={0.7}
                    accessibilityLabel="Reset custom background image"
                  >
                    <Ionicons
                      name="refresh-outline"
                      size={16}
                      color={colors.danger}
                      style={{ marginRight: 10 }}
                    />
                    <Text
                      style={[
                        styles.dropdownItemText,
                        {
                          fontFamily: fonts.familyBold,
                          color: colors.danger,
                          fontSize: 13,
                          letterSpacing: fonts.letterSpacing,
                          fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      Reset Background
                    </Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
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
          <View style={[styles.ctaIconContainer, s.roundedCircle, s.alignItemsCenter, s.justifyContentCenter, s.mb2, { backgroundColor: colors.cardIconBg }]}>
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
          <View style={[styles.ctaIconContainer, s.roundedCircle, s.alignItemsCenter, s.justifyContentCenter, s.mb2, { backgroundColor: colors.cardIconLikedBg }]}>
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
      {tracks.length > 0 && (
        <View style={[styles.ctaRow, s.flexRow, s.mb4]}>
          <TouchableOpacity
            style={[
              styles.ctaCard,
              s.flex1,
              s.rounded,
              s.alignItemsCenter,
              s.justifyContentCenter,
              { backgroundColor: colors.surface, borderColor: colors.border },
              isBW && { paddingVertical: 12, paddingHorizontal: 12 },
            ]}
            activeOpacity={0.7}
            onPress={handlePlayAll}
          >
            <View style={[styles.ctaIconContainer, s.roundedCircle, s.alignItemsCenter, s.justifyContentCenter, s.mb2, { backgroundColor: colors.cardIconBg }]}>
              <Ionicons name="play" size={24} color={colors.cardIconColor} />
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
              Play All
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
              Start from top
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
              isBW && { paddingVertical: 12, paddingHorizontal: 12 },
            ]}
            activeOpacity={0.7}
            onPress={handleShuffleAll}
          >
            <View style={[styles.ctaIconContainer, s.roundedCircle, s.alignItemsCenter, s.justifyContentCenter, s.mb2, { backgroundColor: colors.cardIconBg }]}>
              <Ionicons name="shuffle" size={24} color={colors.cardIconColor} />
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
              Shuffle All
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
              Play in random order
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Track list / empty state */}
      {tracks.length === 0 ? (
        <View style={[styles.emptyState, s.flex1, s.alignItemsCenter, s.justifyContentCenter]}>
          <View style={[styles.emptyIconContainer, s.roundedCircle, s.alignItemsCenter, s.justifyContentCenter, s.mb3, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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
      ) : (
        <FlatList
          data={tracks}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 20,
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
    minHeight: 128,
  },
  ctaIconContainer: {
    width: 44,
    height: 44,
    backgroundColor: 'rgba(13, 110, 253, 0.15)',
  },
  ctaIconLiked: {
    backgroundColor: 'rgba(220, 53, 69, 0.15)',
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
    width: 224,
    maxHeight: 460,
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
  dropdownScroll: {
    flexGrow: 0,
  },
  dropdownDivider: {
    height: 1,
    marginVertical: 4,
    marginHorizontal: 10,
  },
  dropdownSectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 2,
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
  emptyState: {
    paddingBottom: 80,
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
  listContent: { paddingBottom: 16 },
  trackRow: {
    minHeight: 48,
    backgroundColor: 'transparent',
  },
  trackRowActive: {
    backgroundColor: 'rgba(13, 110, 253, 0.15)',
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
  trackThumbActive: {
    backgroundColor: 'rgba(13, 110, 253, 0.3)',
    borderColor: Colors.primary,
  },
  trackThumbImage: {
    width: '100%',
    height: '100%',
  },
  trackInfo: { marginRight: 8 },
  trackTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    fontWeight: '600',
    marginBottom: 2,
  },
  trackTitleActive: { color: Colors.primary },
  trackArtist: {
    fontSize: 14,
    fontFamily: 'Inter',
  },
  trackDuration: {
    fontSize: 12,
    fontFamily: 'Inter',
    marginRight: 8,
  },
  heartBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
