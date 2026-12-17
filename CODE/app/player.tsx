import { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  PanResponder,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../constants/theme';
import { s } from '../styles/bootstrap';
import { useAudio } from '../context/AudioContext';
import { useTheme } from '../context/ThemeContext';
import QueueList from '../components/QueueList';
import { GenreChip } from '../components/GenreChip';
import { ManageGenresModal } from '../components/ManageGenresModal';
import { DEFAULT_GENRE_COLOR, assignGenreColor } from '../constants/genres';
import type { TrackGenre } from '../types/track';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

// ---------------------------------------------------------------------------
// Inline Slider (PanResponder based)
// ---------------------------------------------------------------------------
interface SliderProps {
  value: number;        // 0–1
  onValueChange?: (v: number) => void;
  onSlidingComplete: (v: number) => void;
  thumbColor?: string;
  trackColor?: string;
  activeTrackColor?: string;
}

function Slider({
  value,
  onValueChange,
  onSlidingComplete,
  thumbColor = Colors.primary,
  trackColor = Colors.border,
  activeTrackColor = Colors.primary,
}: SliderProps) {
  const [trackWidth, setTrackWidth] = useState(1);
  const [sliding, setSliding] = useState(false);
  const [slideValue, setSlideValue] = useState(value);

  const trackWidthRef = useRef(1);
  const slidingRef = useRef(false);
  const slideValueRef = useRef(value);
  const startValRef = useRef(0);
  const onValueChangeRef = useRef(onValueChange);
  const onSlidingCompleteRef = useRef(onSlidingComplete);
  const releaseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    trackWidthRef.current = trackWidth;
  }, [trackWidth]);

  useEffect(() => {
    onValueChangeRef.current = onValueChange;
    onSlidingCompleteRef.current = onSlidingComplete;
  });

  // When not actively dragging, keep slideValue synced with external value
  useEffect(() => {
    if (!slidingRef.current) {
      setSlideValue(value);
      slideValueRef.current = value;
    }
  }, [value]);

  useEffect(() => {
    return () => {
      if (releaseTimeoutRef.current) {
        clearTimeout(releaseTimeoutRef.current);
      }
    };
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          if (releaseTimeoutRef.current) {
            clearTimeout(releaseTimeoutRef.current);
            releaseTimeoutRef.current = null;
          }
          slidingRef.current = true;
          setSliding(true);

          const w = Math.max(1, trackWidthRef.current);
          const locX = clamp(evt.nativeEvent.locationX, 0, w);
          const initialVal = clamp(locX / w, 0, 1);

          startValRef.current = initialVal;
          slideValueRef.current = initialVal;
          setSlideValue(initialVal);
          onValueChangeRef.current?.(initialVal);
        },
        onPanResponderMove: (_, gestureState) => {
          const w = Math.max(1, trackWidthRef.current);
          const nextVal = clamp(startValRef.current + gestureState.dx / w, 0, 1);
          slideValueRef.current = nextVal;
          setSlideValue(nextVal);
          onValueChangeRef.current?.(nextVal);
        },
        onPanResponderRelease: () => {
          const finalVal = slideValueRef.current;
          onSlidingCompleteRef.current?.(finalVal);

          // Delay clearing sliding state to prevent visual snap-back while player seeks
          releaseTimeoutRef.current = setTimeout(() => {
            slidingRef.current = false;
            setSliding(false);
          }, 300);
        },
        onPanResponderTerminate: () => {
          slidingRef.current = false;
          setSliding(false);
        },
      }),
    []
  );

  const displayValue = sliding ? slideValue : value;

  return (
    <View
      style={sliderStyles.trackContainer}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0) {
          setTrackWidth(w);
          trackWidthRef.current = w;
        }
      }}
      hitSlop={{ top: 12, bottom: 12, left: 0, right: 0 }}
      {...panResponder.panHandlers}
    >
      <View
        pointerEvents="none"
        style={[sliderStyles.trackBg, { backgroundColor: trackColor }]}
      />
      <View
        pointerEvents="none"
        style={[
          sliderStyles.trackFill,
          { width: `${clamp(displayValue, 0, 1) * 100}%`, backgroundColor: activeTrackColor },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          sliderStyles.thumb,
          { left: `${clamp(displayValue, 0, 1) * 100}%`, backgroundColor: thumbColor },
        ]}
      />
    </View>
  );
}

const sliderStyles = StyleSheet.create({
  trackContainer: {
    height: 32,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    borderRadius: 2,
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    height: 4,
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    marginLeft: -8,
    top: '50%',
    marginTop: -8,
  },
});

// ---------------------------------------------------------------------------
// Player Modal Screen
// ---------------------------------------------------------------------------
export default function PlayerScreen() {
  const router = useRouter();
  const { colors, fonts, isBW } = useTheme();
  const {
    currentTrack,
    queue,
    isPlaying,
    currentTime,
    duration,
    volume,
    isShuffled,
    repeatMode,
    playTrack,
    togglePlayPause,
    seekTo,
    setVolume,
    playNext,
    playPrevious,
    toggleLike,
    toggleShuffle,
    toggleRepeat,
    reorderQueue,
    removeFromQueue,
    syncTrackGenres,
    refreshTracks,
  } = useAudio();

  const [showQueue, setShowQueue] = useState(false);
  const [genreModalVisible, setGenreModalVisible] = useState(false);

  const handlePlayerGenresChanged = useCallback(
    (trackId: number, updatedGenres: TrackGenre[]) => {
      syncTrackGenres(trackId, updatedGenres);
    },
    [syncTrackGenres]
  );

  // Smooth entrance/transition animations when toggling queue
  const queueAnim = useRef(new Animated.Value(0)).current;
  const standardAnim = useRef(new Animated.Value(1)).current;
  const isInitialMount = useRef(true);

  // Real-time interactive drag & slide-down dismissal animation
  const modalTranslateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (showQueue) {
      queueAnim.setValue(0);
      Animated.timing(queueAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    } else {
      if (isInitialMount.current) {
        isInitialMount.current = false;
        standardAnim.setValue(1);
        return;
      }
      standardAnim.setValue(0);
      Animated.timing(standardAnim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
  }, [showQueue, queueAnim, standardAnim]);

  const queueTranslateY = queueAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });
  const queueOpacity = queueAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const queueScale = queueAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1],
  });

  const standardOpacity = standardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const standardScale = standardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  });

  // Translucent fade during swipe down so the underlying screen is revealed
  const modalOpacity = modalTranslateY.interpolate({
    inputRange: [0, 60, 200, 600],
    outputRange: [1, 0.94, 0.76, 0.1],
    extrapolate: 'clamp',
  });

  const isLiked = currentTrack ? (currentTrack.liked || currentTrack.isLiked || false) : false;
  const title = currentTrack?.title ?? 'No track selected';
  const artist = currentTrack?.artist ?? '—';

  const [scrubRatio, setScrubRatio] = useState<number | null>(null);

  const progress = duration > 0 ? clamp(currentTime / duration, 0, 1) : 0;
  const remaining = duration > 0 ? Math.max(0, duration - currentTime) : 0;

  const displayedTime =
    scrubRatio !== null && duration > 0 ? scrubRatio * duration : currentTime;
  const displayedRemaining =
    scrubRatio !== null && duration > 0
      ? Math.max(0, duration - displayedTime)
      : remaining;

  const dismissPlayer = useCallback(() => {
    if (typeof router.canGoBack === 'function' && router.canGoBack()) {
      router.back();
    } else if (typeof (router as any).dismiss === 'function') {
      try {
        (router as any).dismiss();
      } catch {
        router.back();
      }
    } else if (typeof (router as any).navigate === 'function') {
      (router as any).navigate('/(tabs)');
    } else {
      router.back();
    }
  }, [router]);

  const isDismissingRef = useRef(false);

  const handleDismissWithAnimation = useCallback(() => {
    if (isDismissingRef.current) return;
    isDismissingRef.current = true;
    if (process.env.NODE_ENV === 'test') {
      dismissPlayer();
      return;
    }
    Animated.timing(modalTranslateY, {
      toValue: 900,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      dismissPlayer();
    });
  }, [modalTranslateY, dismissPlayer]);

  // Swipe-to-dismiss gesture responder with real-time drag follow and smooth slide-down
  const swipePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return gestureState.dy > 10 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.2;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          modalTranslateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 60 || gestureState.vy > 0.4) {
          handleDismissWithAnimation();
        } else {
          Animated.spring(modalTranslateY, {
            toValue: 0,
            damping: 18,
            stiffness: 180,
            useNativeDriver: Platform.OS !== 'web',
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(modalTranslateY, {
          toValue: 0,
          damping: 18,
          stiffness: 180,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      },
    })
  ).current;

  const handleProgressComplete = useCallback(
    (normalised: number) => {
      setScrubRatio(null);
      if (duration > 0 && !isNaN(normalised)) {
        const targetSeconds = Math.max(0, Math.min(duration, normalised * duration));
        seekTo(targetSeconds);
      }
    },
    [duration, seekTo]
  );

  const getQueueSubtitle = () => {
    if (repeatMode === 'one') return 'Repeating current track';
    if (isShuffled && repeatMode === 'all') return 'Shuffled & looping';
    if (isShuffled) return 'Shuffled order';
    if (repeatMode === 'all') return 'Looping all tracks';
    return 'Playing in order';
  };

  return (
    <Animated.View
      style={[
        styles.container,
        s.flex1,
        s.flexColumn,
        s.justifyContentBetween,
        s.px3,
        s.pb4,
        {
          backgroundColor: colors.surface,
          opacity: modalOpacity,
          transform: [{ translateY: modalTranslateY }],
        },
      ]}
    >
      {/* ── 1. Dismiss Chevron / Header at top ── */}
      <View
        style={[styles.dismissArea, s.alignItemsCenter, s.py2, s.mb2]}
        {...swipePanResponder.panHandlers}
      >
        <TouchableOpacity
          onPress={handleDismissWithAnimation}
          activeOpacity={0.6}
          accessibilityLabel="Close player"
          style={s.alignItemsCenter}
        >
          <Ionicons name="chevron-down" size={24} color={colors.iconColor} />
          <Text
            style={[
              styles.dismissLabel,
              s.textSecondary,
              {
                fontFamily: fonts.family,
                color: colors.textMuted,
                fontSize: isBW ? 11 : 12,
                letterSpacing: fonts.disableSyntheticBold ? Math.max(0.2, fonts.letterSpacing) : 1.5,
                fontWeight: fonts.disableSyntheticBold ? undefined : 'normal',
              },
            ]}
          >
            Player
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── 2. Middle Content Area (Switches between standard and queue views) ── */}
      {showQueue ? (
        <Animated.View
          style={[
            s.flex1,
            s.flexColumn,
            s.w100,
            s.mb2,
            {
              opacity: queueOpacity,
              transform: [{ translateY: queueTranslateY }, { scale: queueScale }],
            },
          ]}
        >
          {/* Minimized Now Playing Bar */}
          <View
            style={[styles.minimizedHeader, s.flexRow, s.alignItemsCenter, s.w100, s.mb2, { backgroundColor: colors.surface, borderColor: colors.border }]}
            {...swipePanResponder.panHandlers}
          >
            <View style={[styles.minimizedArt, s.alignItemsCenter, s.justifyContentCenter, { backgroundColor: colors.background }]}>
              {currentTrack?.artworkUri ? (
                <Image source={{ uri: currentTrack.artworkUri }} style={styles.minimizedArtImage} />
              ) : (
                <Ionicons name="musical-notes" size={20} color={colors.iconColor} />
              )}
            </View>
            <View style={s.flex1}>
              <Text
                style={[
                  styles.minimizedTitle,
                  {
                    fontFamily: fonts.familyBold,
                    color: colors.textPrimary,
                    fontSize: 15,
                    lineHeight: Math.round(15 * fonts.lineHeightMultiplier),
                    letterSpacing: fonts.letterSpacing,
                    fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                  },
                ]}
                numberOfLines={1}
              >
                {title}
              </Text>
              <Text
                style={[
                  styles.minimizedArtist,
                  {
                    fontFamily: fonts.family,
                    color: colors.textMuted,
                    fontSize: 13,
                    lineHeight: Math.round(13 * fonts.lineHeightMultiplier),
                    letterSpacing: fonts.letterSpacing,
                  },
                ]}
                numberOfLines={1}
              >
                {artist}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.minimizedLikeBtn, s.p1]}
              onPress={() => currentTrack && toggleLike(currentTrack.id)}
              disabled={!currentTrack}
              accessibilityLabel={isLiked ? 'Unlike track' : 'Like track'}
            >
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={20}
                color={isLiked ? colors.danger : colors.iconColor}
              />
            </TouchableOpacity>
          </View>

          {/* Section Header: Up Next + count + mode */}
          <View style={[styles.queueSectionHeader, s.flexRow, s.justifyContentBetween, s.alignItemsCenter, s.w100, s.px1, s.mb2]}>
            <View>
              <Text
                style={[
                  styles.queueSectionTitle,
                  {
                    fontFamily: fonts.familyBold,
                    color: colors.textPrimary,
                    fontSize: isBW ? 17 : 16,
                    lineHeight: Math.round((isBW ? 17 : 16) * fonts.lineHeightMultiplier),
                    letterSpacing: fonts.letterSpacing,
                    fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                  },
                ]}
              >
                Up Next
              </Text>
              <Text
                style={[
                  styles.queueSectionSubtitle,
                  {
                    fontFamily: fonts.family,
                    color: colors.textMuted,
                    fontSize: 12,
                    letterSpacing: fonts.letterSpacing,
                  },
                ]}
              >
                {getQueueSubtitle()}
              </Text>
            </View>
            <View style={[styles.queueBadge, { backgroundColor: colors.badgeBg, borderColor: colors.badgeBorder }]}>
              <Text
                style={[
                  styles.queueBadgeText,
                  {
                    color: colors.badgeText,
                    fontFamily: fonts.familyBold,
                    fontSize: 11,
                    letterSpacing: fonts.letterSpacing,
                    fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                  },
                ]}
              >
                {queue.length} {queue.length === 1 ? 'track' : 'tracks'}
              </Text>
            </View>
          </View>

          {/* Scrollable Queue List */}
          <QueueList
            queue={queue}
            currentTrackId={currentTrack?.id ?? null}
            repeatMode={repeatMode}
            onPlayTrack={playTrack}
            onReorder={reorderQueue}
            onRemove={removeFromQueue}
          />
        </Animated.View>
      ) : (
        <Animated.View
          style={[
            s.flex1,
            s.flexColumn,
            s.justifyContentCenter,
            s.alignItemsCenter,
            s.w100,
            {
              opacity: standardOpacity,
              transform: [{ scale: standardScale }],
            },
          ]}
          {...swipePanResponder.panHandlers}
        >
          {/* Standard View: Large Album Art */}
          <View style={[styles.albumArt, s.alignItemsCenter, s.justifyContentCenter, s.alignSelfCenter, { backgroundColor: colors.background, borderColor: colors.border }]}>
            {currentTrack?.artworkUri ? (
              <Image source={{ uri: currentTrack.artworkUri }} style={styles.albumArtImage} />
            ) : (
              <Ionicons name="musical-notes" size={72} color={colors.iconColor} />
            )}
          </View>

          {/* Standard View: Track Title + Artist */}
          <View style={[styles.trackInfo, s.alignItemsCenter, s.w100]}>
            <Text
              style={[
                styles.trackTitle,
                {
                  fontFamily: fonts.familyBold,
                  color: colors.textPrimary,
                  textAlign: 'center',
                  fontSize: isBW ? 24 : 22,
                  lineHeight: Math.round((isBW ? 24 : 22) * fonts.lineHeightMultiplier),
                  letterSpacing: fonts.letterSpacing,
                  fontWeight: fonts.disableSyntheticBold ? undefined : '700',
                  marginBottom: isBW ? 8 : 6,
                },
              ]}
              numberOfLines={2}
            >
              {title}
            </Text>
            <Text
              style={[
                styles.trackArtist,
                {
                  fontFamily: fonts.family,
                  color: colors.textMuted,
                  textAlign: 'center',
                  fontSize: isBW ? 15 : 16,
                  lineHeight: Math.round((isBW ? 15 : 16) * fonts.lineHeightMultiplier),
                  letterSpacing: fonts.letterSpacing,
                },
              ]}
            >
              {artist}
            </Text>

            {/* Color-Coded Genre Pills & Edit Tags Trigger */}
            {currentTrack && (
              <View style={styles.playerGenreRow}>
                {currentTrack.genreDetails && currentTrack.genreDetails.length > 0 ? (
                  currentTrack.genreDetails.slice(0, 3).map((g) => (
                    <GenreChip
                      key={g.id}
                      name={g.name}
                      color={g.color}
                      isPrimary={g.isPrimary}
                      size="sm"
                      onPress={() => setGenreModalVisible(true)}
                      accessibilityLabel={`Genre ${g.name}. Tap to edit tags`}
                    />
                  ))
                ) : currentTrack.primaryGenre ? (
                  <GenreChip
                    name={currentTrack.primaryGenre}
                    color={
                      currentTrack.primaryGenreColor ||
                      assignGenreColor(currentTrack.primaryGenre) ||
                      DEFAULT_GENRE_COLOR
                    }
                    isPrimary
                    size="sm"
                    onPress={() => setGenreModalVisible(true)}
                    accessibilityLabel={`Genre ${currentTrack.primaryGenre}. Tap to edit tags`}
                  />
                ) : null}

                <TouchableOpacity
                  testID="player-edit-tags-btn"
                  style={[
                    styles.editTagsPill,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setGenreModalVisible(true)}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="Manage track genres"
                >
                  <Ionicons
                    name="pricetag-outline"
                    size={12}
                    color={colors.primary}
                    style={{ marginRight: 4 }}
                  />
                  <Text
                    style={[
                      styles.editTagsText,
                      {
                        color: colors.textPrimary,
                        fontFamily: fonts.familyBold,
                        fontWeight: fonts.disableSyntheticBold ? undefined : '600',
                      },
                    ]}
                  >
                    {currentTrack.primaryGenre || (currentTrack.genreDetails?.length ?? 0) > 0
                      ? 'Edit Tags'
                      : 'Add Tag'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </Animated.View>
      )}

      {/* ── 3. Bottom Controls Area (Always anchored at bottom in both views) ── */}
      <View style={[styles.bottomSection, s.w100]}>
        {/* Progress Slider with Time Labels */}
        <View style={[styles.progressContainer, s.w100, s.mb4]}>
          <Slider
            value={progress}
            onValueChange={(ratio) => setScrubRatio(ratio)}
            onSlidingComplete={handleProgressComplete}
            activeTrackColor={colors.primary}
            trackColor={colors.border}
            thumbColor={colors.primary}
          />
          <View style={[s.flexRow, s.justifyContentBetween, s.alignItemsCenter, s.mt1]}>
            <Text style={[styles.timeText, { fontFamily: fonts.family, color: colors.textMuted, fontSize: 12, letterSpacing: fonts.letterSpacing }]}>{formatTime(displayedTime)}</Text>
            <Text style={[styles.timeText, { fontFamily: fonts.family, color: colors.textMuted, fontSize: 12, letterSpacing: fonts.letterSpacing }]}>-{formatTime(displayedRemaining)}</Text>
          </View>
        </View>

        {/* Playback Controls Row (previous, play/pause, next) */}
        <View style={[styles.playbackControls, s.flexRow, s.alignItemsCenter, s.justifyContentCenter, s.w100, s.mb4]}>
          {/* Previous track */}
          <TouchableOpacity
            style={[styles.controlBtn, s.alignItemsCenter, s.justifyContentCenter]}
            onPress={playPrevious}
            accessibilityLabel="Previous track"
          >
            <Ionicons name="play-skip-back" size={26} color={colors.iconColor} />
          </TouchableOpacity>

          {/* Play / Pause button */}
          <TouchableOpacity
            style={[styles.playBtn, s.roundedCircle, s.alignItemsCenter, s.justifyContentCenter, { backgroundColor: colors.primary }]}
            onPress={togglePlayPause}
            disabled={!currentTrack}
            activeOpacity={0.8}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          >
            <Ionicons name={isPlaying ? 'pause' : 'play'} size={30} color={colors.onPrimary} />
          </TouchableOpacity>

          {/* Next track */}
          <TouchableOpacity
            style={[styles.controlBtn, s.alignItemsCenter, s.justifyContentCenter]}
            onPress={playNext}
            accessibilityLabel="Next track"
          >
            <Ionicons name="play-skip-forward" size={26} color={colors.iconColor} />
          </TouchableOpacity>
        </View>

        {/* Secondary Controls Row (shuffle, like, repeat, queue) */}
        <View style={[styles.secondaryControls, s.flexRow, s.alignItemsCenter, s.justifyContentAround, s.w100, s.mb2]}>
          {/* Shuffle button */}
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              s.alignItemsCenter,
              s.justifyContentCenter,
              isShuffled && { backgroundColor: colors.activeRowBg, borderRadius: 22 },
            ]}
            onPress={toggleShuffle}
            accessibilityLabel="Toggle shuffle"
          >
            <Ionicons
              name="shuffle"
              size={22}
              color={isShuffled ? colors.primary : colors.iconColor}
            />
          </TouchableOpacity>

          {/* Like / Unlike button */}
          <TouchableOpacity
            style={[styles.secondaryBtn, s.alignItemsCenter, s.justifyContentCenter]}
            onPress={() => currentTrack && toggleLike(currentTrack.id)}
            disabled={!currentTrack}
            accessibilityLabel={isLiked ? 'Unlike track' : 'Like track'}
          >
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={22}
              color={isLiked ? colors.danger : colors.iconColor}
            />
          </TouchableOpacity>

          {/* Repeat button with '1' badge when repeatMode === 'one' */}
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              s.alignItemsCenter,
              s.justifyContentCenter,
              repeatMode !== 'off' && { backgroundColor: colors.activeRowBg, borderRadius: 22 },
              { position: 'relative' },
            ]}
            onPress={toggleRepeat}
            accessibilityLabel="Toggle repeat"
          >
            <Ionicons
              name="repeat"
              size={22}
              color={repeatMode !== 'off' ? colors.primary : colors.iconColor}
            />
            {repeatMode === 'one' && (
              <View style={[styles.repeatBadge, { backgroundColor: colors.primary }]}>
                <Text style={[styles.repeatBadgeText, { color: colors.onPrimary, fontFamily: fonts.familyBold }]}>1</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Queue toggle button */}
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              s.alignItemsCenter,
              s.justifyContentCenter,
              showQueue && { backgroundColor: colors.activeRowBg, borderRadius: 22 },
            ]}
            onPress={() => setShowQueue((prev) => !prev)}
            accessibilityLabel="Toggle queue"
          >
            <Ionicons
              name="list"
              size={22}
              color={showQueue ? colors.primary : colors.iconColor}
            />
          </TouchableOpacity>
        </View>

        {/* Bottom Volume Slider */}
        <View style={[styles.volumeRow, s.flexRow, s.alignItemsCenter, s.w100]}>
          <Ionicons name="volume-low-outline" size={20} color={colors.iconColor} />
          <View style={s.flex1}>
            <Slider
              value={volume}
              onValueChange={setVolume}
              onSlidingComplete={setVolume}
              activeTrackColor={colors.textMuted}
              trackColor={colors.border}
              thumbColor={colors.textMuted}
            />
          </View>
          <Ionicons name="volume-high-outline" size={20} color={colors.iconColor} />
        </View>
      </View>

      {/* Manage Genres / Edit Tags Sheet */}
      <ManageGenresModal
        visible={genreModalVisible}
        track={currentTrack}
        onClose={() => setGenreModalVisible(false)}
        onTrackGenresChanged={handlePlayerGenresChanged}
        onGlobalGenresChanged={() => {
          refreshTracks();
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1e1e1e',
    paddingTop: 36,
  },
  dismissArea: {
    paddingTop: 8,
    paddingBottom: 8,
    marginBottom: 12,
  },
  dismissLabel: {
    fontSize: 12,
    fontFamily: 'Inter',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginTop: 2,
  },
  albumArt: {
    width: '88%',
    aspectRatio: 1,
    maxHeight: 280,
    backgroundColor: Colors.background,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginTop: 24,
    marginBottom: 36,
  },
  albumArtImage: {
    width: '100%',
    height: '100%',
  },
  trackInfo: {
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  trackTitle: {
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    marginBottom: 6,
  },
  trackArtist: {
    fontSize: 16,
    fontFamily: 'Inter',
  },
  // Minimized Header Styles in Queue View
  minimizedHeader: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
  },
  minimizedArt: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: Colors.background,
    overflow: 'hidden',
    marginRight: 16,
  },
  minimizedArtImage: {
    width: '100%',
    height: '100%',
  },
  minimizedTitle: {
    fontSize: 15,
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    marginBottom: 3,
  },
  minimizedArtist: {
    fontSize: 13,
    fontFamily: 'Inter',
  },
  minimizedLikeBtn: {
    padding: 6,
  },
  // Queue Section Header
  queueSectionHeader: {
    marginTop: 4,
  },
  queueSectionTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    color: '#ffffff',
  },
  queueSectionSubtitle: {
    fontSize: 12,
    fontFamily: 'Inter',
    color: Colors.textMuted,
    marginTop: 2,
  },
  queueBadge: {
    backgroundColor: 'rgba(13, 110, 253, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(13, 110, 253, 0.3)',
  },
  queueBadgeText: {
    color: Colors.primary,
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    fontWeight: '600',
  },
  // Bottom Controls Section
  bottomSection: {
    paddingTop: 4,
  },
  progressContainer: {
    width: '100%',
  },
  timeText: {
    fontSize: 12,
    fontFamily: 'Inter',
  },
  playbackControls: {
    gap: 28,
  },
  controlBtn: {
    width: 48,
    height: 48,
  },
  playBtn: {
    width: 64,
    height: 64,
    backgroundColor: Colors.primary,
  },
  secondaryControls: {
    paddingHorizontal: 16,
  },
  secondaryBtn: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  secondaryBtnActive: {
    backgroundColor: 'rgba(13, 110, 253, 0.2)',
    borderRadius: 22,
  },
  repeatBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: Colors.primary,
    borderRadius: 6,
    width: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    lineHeight: 10,
  },
  volumeRow: {
    gap: 12,
  },
  playerGenreRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  editTagsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  editTagsText: {
    fontSize: 11,
  },
});
