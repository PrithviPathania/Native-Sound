import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Image,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
  type ViewProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { s } from '../styles/bootstrap';
import type { Track } from '../types/track';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const DEFAULT_ROW_HEIGHT = 60;
const DEFAULT_ROW_WIDTH = 320;
const ITEM_MARGIN_BOTTOM = 4;

// ---------------------------------------------------------------------------
// Pure Gesture Helpers (exported for unit testing)
// ---------------------------------------------------------------------------
function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${m}:${sec < 10 ? '0' : ''}${sec}`;
}

export function shouldActivateHorizontalSwipe(dx: number, dy: number): boolean {
  return dx < -4 && Math.abs(dx) > Math.abs(dy);
}

export function shouldActivateVerticalReorder(dx: number, dy: number): boolean {
  return Math.abs(dy) > 3 && Math.abs(dy) >= Math.abs(dx);
}

export function getSwipeRemovalThreshold(rowWidth: number): number {
  const effectiveWidth = Math.max(200, rowWidth);
  return Math.min(72, effectiveWidth * 0.24);
}

export function shouldCommitSwipeRemoval(
  dx: number,
  vx: number,
  rowWidth: number
): boolean {
  const distanceThreshold = getSwipeRemovalThreshold(rowWidth);
  return dx <= -distanceThreshold || (dx <= -32 && vx <= -0.3);
}

export function computeReorderTargetIndex(
  fromIndex: number,
  dy: number,
  itemHeight: number,
  totalCount: number
): number {
  if (totalCount <= 1 || itemHeight <= 0) return fromIndex;
  const slotOffset = Math.round(dy / itemHeight);
  return clamp(fromIndex + slotOffset, 0, totalCount - 1);
}

export function computeSiblingShift(
  index: number,
  fromIndex: number,
  targetIndex: number,
  itemHeight: number
): number {
  if (index === fromIndex) return 0;
  if (fromIndex < targetIndex && index > fromIndex && index <= targetIndex) {
    return -itemHeight;
  }
  if (fromIndex > targetIndex && index >= targetIndex && index < fromIndex) {
    return itemHeight;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Drag Context for Stable FlatList CellRendererComponent
// ---------------------------------------------------------------------------
interface DragState {
  fromIndex: number;
  targetIndex: number;
  itemHeight: number;
}

const DragIndexContext = createContext<number | null>(null);

interface QueueCellRendererProps extends ViewProps {
  index: number;
  children?: React.ReactNode;
}

function QueueCellRenderer({ index, style, children, ...props }: QueueCellRendererProps) {
  const draggedIndex = useContext(DragIndexContext);
  const isDragged = draggedIndex === index;

  return (
    <View
      {...props}
      style={[
        style,
        isDragged
          ? { zIndex: 100, elevation: 8, overflow: 'visible' }
          : { zIndex: 1, elevation: 0 },
      ]}
    >
      {children}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Queue Item Row (Swipe Left to Remove + Vertical Drag to Reorder)
// ---------------------------------------------------------------------------
type ActiveGestureKind = 'none' | 'swipe' | 'reorder';

interface QueueItemRowProps {
  item: Track;
  index: number;
  totalCount: number;
  isRepeatingCurrent: boolean;
  dragState: DragState | null;
  activeGestureRef: React.MutableRefObject<ActiveGestureKind>;
  onPlay: (track: Track) => void;
  onRemove: (index: number) => void;
  onDragStart: (fromIndex: number, itemHeight: number) => void;
  onDragTargetChange: (targetIndex: number) => void;
  onDragEnd: (fromIndex: number, targetIndex: number) => void;
  onDragCancel: () => void;
}

const QueueItemRow = React.memo(function QueueItemRow({
  item,
  index,
  totalCount,
  isRepeatingCurrent,
  dragState,
  activeGestureRef,
  onPlay,
  onRemove,
  onDragStart,
  onDragTargetChange,
  onDragEnd,
  onDragCancel,
}: QueueItemRowProps) {
  const { colors, fonts, isBW } = useTheme();

  const [isDragging, setIsDragging] = useState(false);
  const [isPastRemoveThreshold, setIsPastRemoveThreshold] = useState(false);

  const swipeX = useRef(new Animated.Value(0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const shiftY = useRef(new Animated.Value(0)).current;
  const dragScale = useRef(new Animated.Value(1)).current;

  const rowWidthRef = useRef(DEFAULT_ROW_WIDTH);
  const rowHeightRef = useRef(DEFAULT_ROW_HEIGHT);
  const isRemovingRef = useRef(false);
  const isSwipingThisRowRef = useRef(false);
  const isDraggingThisRowRef = useRef(false);
  const pastThresholdRef = useRef(false);
  const dragTargetRef = useRef(index);

  // Keep latest props in a ref so PanResponders are NEVER recreated mid-gesture
  const propsRef = useRef({
    item,
    index,
    totalCount,
    onPlay,
    onRemove,
    onDragStart,
    onDragTargetChange,
    onDragEnd,
    onDragCancel,
  });
  propsRef.current = {
    item,
    index,
    totalCount,
    onPlay,
    onRemove,
    onDragStart,
    onDragTargetChange,
    onDragEnd,
    onDragCancel,
  };

  // Reset animated values if this row is recycled for a different item/index while idle
  useLayoutEffect(() => {
    if (!isSwipingThisRowRef.current && !isRemovingRef.current) {
      swipeX.setValue(0);
      pastThresholdRef.current = false;
      setIsPastRemoveThreshold(false);
    }
    if (!isDraggingThisRowRef.current) {
      dragY.setValue(0);
      dragScale.setValue(1);
    }
  }, [item.id, index, swipeX, dragY, dragScale]);

  // Animate sibling rows smoothly out of the way during another row's drag
  useLayoutEffect(() => {
    if (!dragState) {
      shiftY.stopAnimation();
      shiftY.setValue(0);
      return;
    }

    const targetShift = computeSiblingShift(
      index,
      dragState.fromIndex,
      dragState.targetIndex,
      dragState.itemHeight
    );

    if (process.env.NODE_ENV === 'test') {
      shiftY.setValue(targetShift);
      return;
    }

    Animated.spring(shiftY, {
      toValue: targetShift,
      damping: 22,
      stiffness: 280,
      mass: 0.7,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [dragState, index, shiftY]);

  // Cleanup active gesture flag if row unmounts mid-gesture
  useEffect(() => {
    return () => {
      if (isSwipingThisRowRef.current || isDraggingThisRowRef.current) {
        activeGestureRef.current = 'none';
      }
    };
  }, [activeGestureRef]);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0) rowWidthRef.current = width;
    if (height > 0) rowHeightRef.current = height + ITEM_MARGIN_BOTTOM;
  }, []);

  const triggerRemove = useCallback(() => {
    if (isRemovingRef.current) return;
    isRemovingRef.current = true;
    const { index: currentIndex, onRemove: removeCb } = propsRef.current;

    const finish = () => {
      isSwipingThisRowRef.current = false;
      activeGestureRef.current = 'none';
      removeCb(currentIndex);
      // Reset in case the row stays mounted at the same key
      isRemovingRef.current = false;
      pastThresholdRef.current = false;
      setIsPastRemoveThreshold(false);
      swipeX.setValue(0);
    };

    if (process.env.NODE_ENV === 'test') {
      finish();
      return;
    }

    Animated.timing(swipeX, {
      toValue: -Math.max(rowWidthRef.current + 24, 360),
      duration: 160,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(finish);
  }, [activeGestureRef, swipeX]);

  // ── Horizontal Swipe-to-Remove PanResponder (stable, never recreated) ──
  // Does not toggle FlatList scrollEnabled mid-touch so native touch delivery
  // is never cancelled; relies on terminationRequest=false & blockNativeResponder=true.
  const swipeRemovePanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponderCapture: (_, gestureState) => {
          if (isRemovingRef.current) return false;
          if (activeGestureRef.current !== 'none' && !isSwipingThisRowRef.current) {
            return false;
          }
          return shouldActivateHorizontalSwipe(gestureState.dx, gestureState.dy);
        },
        onMoveShouldSetPanResponder: (_, gestureState) => {
          if (isRemovingRef.current) return false;
          if (activeGestureRef.current !== 'none' && !isSwipingThisRowRef.current) {
            return false;
          }
          return shouldActivateHorizontalSwipe(gestureState.dx, gestureState.dy);
        },
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          activeGestureRef.current = 'swipe';
          isSwipingThisRowRef.current = true;
          swipeX.stopAnimation();
        },
        onPanResponderMove: (_, gestureState) => {
          const clampedX = Math.min(0, gestureState.dx);
          swipeX.setValue(clampedX);

          const threshold = getSwipeRemovalThreshold(rowWidthRef.current);
          const nowPast = clampedX <= -threshold;
          if (nowPast !== pastThresholdRef.current) {
            pastThresholdRef.current = nowPast;
            setIsPastRemoveThreshold(nowPast);
          }
        },
        onPanResponderRelease: (_, gestureState) => {
          if (shouldCommitSwipeRemoval(gestureState.dx, gestureState.vx, rowWidthRef.current)) {
            triggerRemove();
          } else {
            isSwipingThisRowRef.current = false;
            activeGestureRef.current = 'none';
            pastThresholdRef.current = false;
            setIsPastRemoveThreshold(false);

            if (process.env.NODE_ENV === 'test') {
              swipeX.setValue(0);
              return;
            }
            Animated.spring(swipeX, {
              toValue: 0,
              damping: 20,
              stiffness: 260,
              mass: 0.8,
              useNativeDriver: USE_NATIVE_DRIVER,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          isSwipingThisRowRef.current = false;
          activeGestureRef.current = 'none';
          pastThresholdRef.current = false;
          setIsPastRemoveThreshold(false);

          if (process.env.NODE_ENV === 'test') {
            swipeX.setValue(0);
            return;
          }
          Animated.spring(swipeX, {
            toValue: 0,
            damping: 20,
            stiffness: 260,
            mass: 0.8,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start();
        },
      }),
    [activeGestureRef, swipeX, triggerRemove]
  );

  // ── Vertical Drag-to-Reorder PanResponder (attached to handle, stable) ──
  // Claims vertical movement on the handle without stealing horizontal left swipes.
  const reorderPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponderCapture: (_, gestureState) => {
          if (isRemovingRef.current) return false;
          if (activeGestureRef.current !== 'none' && !isDraggingThisRowRef.current) {
            return false;
          }
          return shouldActivateVerticalReorder(gestureState.dx, gestureState.dy);
        },
        onMoveShouldSetPanResponder: (_, gestureState) => {
          if (isRemovingRef.current) return false;
          if (activeGestureRef.current !== 'none' && !isDraggingThisRowRef.current) {
            return false;
          }
          return shouldActivateVerticalReorder(gestureState.dx, gestureState.dy);
        },
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          const { index: fromIndex, onDragStart: startCb } = propsRef.current;
          activeGestureRef.current = 'reorder';
          isDraggingThisRowRef.current = true;
          dragTargetRef.current = fromIndex;
          dragY.stopAnimation();
          dragY.setValue(0);
          swipeX.setValue(0);
          setIsDragging(true);
          startCb(fromIndex, rowHeightRef.current);

          if (process.env.NODE_ENV !== 'test') {
            Animated.spring(dragScale, {
              toValue: 1.02,
              damping: 18,
              stiffness: 300,
              useNativeDriver: USE_NATIVE_DRIVER,
            }).start();
          }
        },
        onPanResponderMove: (_, gestureState) => {
          if (!isDraggingThisRowRef.current) return;
          const { index: fromIndex, totalCount: count, onDragTargetChange: targetCb } =
            propsRef.current;
          const itemH = rowHeightRef.current;
          const minDy = -fromIndex * itemH;
          const maxDy = (count - 1 - fromIndex) * itemH;
          const clampedDy = clamp(gestureState.dy, minDy, maxDy);

          dragY.setValue(clampedDy);

          const nextTarget = computeReorderTargetIndex(fromIndex, clampedDy, itemH, count);
          if (nextTarget !== dragTargetRef.current) {
            dragTargetRef.current = nextTarget;
            targetCb(nextTarget);
          }
        },
        onPanResponderRelease: () => {
          if (!isDraggingThisRowRef.current) return;
          const { index: fromIndex, onDragEnd: endCb } = propsRef.current;
          const finalTarget = dragTargetRef.current;

          isDraggingThisRowRef.current = false;
          activeGestureRef.current = 'none';
          setIsDragging(false);

          if (fromIndex !== finalTarget) {
            // Commit immediately in the same frame so there is no pause or jump-back pop.
            dragScale.setValue(1);
            endCb(fromIndex, finalTarget);
            return;
          }

          endCb(fromIndex, finalTarget);
          if (process.env.NODE_ENV === 'test') {
            dragY.setValue(0);
            dragScale.setValue(1);
            return;
          }

          Animated.parallel([
            Animated.spring(dragY, {
              toValue: 0,
              damping: 22,
              stiffness: 280,
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
            Animated.timing(dragScale, {
              toValue: 1,
              duration: 100,
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
          ]).start();
        },
        onPanResponderTerminate: () => {
          if (!isDraggingThisRowRef.current) return;
          const { onDragCancel: cancelCb } = propsRef.current;

          isDraggingThisRowRef.current = false;
          activeGestureRef.current = 'none';
          setIsDragging(false);
          cancelCb();

          if (process.env.NODE_ENV === 'test') {
            dragY.setValue(0);
            dragScale.setValue(1);
            return;
          }

          Animated.parallel([
            Animated.spring(dragY, {
              toValue: 0,
              damping: 20,
              stiffness: 260,
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
            Animated.timing(dragScale, {
              toValue: 1,
              duration: 100,
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
          ]).start();
        },
      }),
    [activeGestureRef, dragScale, dragY, swipeX]
  );

  // Smoothly reveal the delete action behind the swiped row
  const deleteBgOpacity = swipeX.interpolate({
    inputRange: [-72, -14, 0],
    outputRange: [1, 0.45, 0],
    extrapolate: 'clamp',
  });

  const deleteContentScale = swipeX.interpolate({
    inputRange: [-84, -36, 0],
    outputRange: [1.05, 0.92, 0.78],
    extrapolate: 'clamp',
  });

  // Theme-aware styling for delete background and active drag state
  const deleteBgStyle = isBW
    ? isPastRemoveThreshold
      ? { backgroundColor: colors.primary, borderColor: colors.primary }
      : { backgroundColor: 'rgba(255, 255, 255, 0.08)', borderColor: 'rgba(255, 255, 255, 0.18)' }
    : isPastRemoveThreshold
      ? { backgroundColor: colors.danger, borderColor: colors.danger }
      : { backgroundColor: 'rgba(220, 53, 69, 0.18)', borderColor: 'rgba(220, 53, 69, 0.35)' };

  const deleteContentColor = isBW
    ? isPastRemoveThreshold
      ? '#000000'
      : colors.textMuted
    : isPastRemoveThreshold
      ? '#ffffff'
      : '#ff6b7a';

  // Opaque lifted row surface when dragging so underlying rows never bleed through
  const draggedRowBg = isBW ? '#242424' : '#242d3d';

  const handlePressPlay = useCallback(() => {
    if (activeGestureRef.current !== 'none' || isRemovingRef.current) return;
    propsRef.current.onPlay(propsRef.current.item);
  }, [activeGestureRef]);

  return (
    <Animated.View
      onLayout={handleLayout}
      style={[
        styles.queueItemOuter,
        s.mb1,
        {
          transform: [
            { translateY: isDragging ? dragY : shiftY },
            { scale: dragScale },
          ],
        },
        isDragging && styles.queueItemContainerDragging,
      ]}
    >
      <View style={styles.queueItemContainer}>
        {/* Background delete action revealed on swipe left */}
      <Animated.View
        style={[
          styles.queueItemDeleteBackground,
          deleteBgStyle,
          { opacity: deleteBgOpacity },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.deleteActionBtn,
            s.flexRow,
            s.alignItemsCenter,
            s.justifyContentEnd,
            s.px3,
          ]}
          onPress={triggerRemove}
          activeOpacity={0.8}
          accessibilityLabel={`Remove ${item.title} from queue`}
        >
          <Animated.View
            style={[
              s.flexRow,
              s.alignItemsCenter,
              { transform: [{ scale: deleteContentScale }] },
            ]}
          >
            <Ionicons
              name="trash-outline"
              size={18}
              color={deleteContentColor}
              style={styles.deleteIcon}
            />
            <Text
              style={[
                styles.deleteText,
                {
                  color: deleteContentColor,
                  fontFamily: isPastRemoveThreshold ? fonts.familyBold : fonts.family,
                },
              ]}
            >
              Remove
            </Text>
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>

      {/* Foreground queue row */}
      <Animated.View
        {...swipeRemovePanResponder.panHandlers}
        style={[
          styles.queueItemRow,
          s.flexRow,
          s.alignItemsCenter,
          s.py2,
          s.px2,
          {
            backgroundColor: isDragging ? draggedRowBg : colors.surface,
            borderColor: isDragging ? colors.primary : 'transparent',
            borderWidth: 1,
          },
          {
            transform: [{ translateX: swipeX }],
          },
        ]}
      >
        <TouchableOpacity
          style={[s.flex1, s.flexRow, s.alignItemsCenter]}
          onPress={handlePressPlay}
          activeOpacity={0.7}
          accessibilityLabel={`Play ${item.title}`}
        >
          <View style={[styles.queueIndexBox, s.alignItemsCenter, s.justifyContentCenter]}>
            {isRepeatingCurrent ? (
              <Ionicons name="repeat" size={14} color={colors.primary} />
            ) : (
              <Text
                style={[
                  styles.queueIndexText,
                  { color: colors.textMuted, fontFamily: fonts.family },
                ]}
              >
                {index + 1}
              </Text>
            )}
          </View>

          <View
            style={[
              styles.queueItemArt,
              s.alignItemsCenter,
              s.justifyContentCenter,
              s.mr2,
              { backgroundColor: colors.background },
            ]}
          >
            {item.artworkUri ? (
              <Image source={{ uri: item.artworkUri }} style={styles.queueItemArtImage} />
            ) : (
              <Ionicons name="musical-note" size={16} color={colors.textMuted} />
            )}
          </View>

          <View style={[s.flex1, s.mr2]}>
            <Text
              style={[
                styles.queueItemTitle,
                {
                  fontFamily: fonts.familyBold,
                  color: colors.textPrimary,
                  fontSize: 14,
                  letterSpacing: isBW ? 0.2 : 0,
                  fontWeight: isBW ? undefined : '600',
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <Text
              style={[
                styles.queueItemArtist,
                {
                  fontFamily: fonts.family,
                  color: colors.textMuted,
                  fontSize: 12,
                  letterSpacing: isBW ? 0.2 : 0,
                },
              ]}
              numberOfLines={1}
            >
              {item.artist || 'Unknown Artist'}
            </Text>
          </View>

          {item.duration ? (
            <Text
              style={[
                styles.queueItemDuration,
                {
                  fontFamily: fonts.family,
                  color: colors.textMuted,
                  fontSize: 12,
                  letterSpacing: isBW ? 0.2 : 0,
                },
                s.mr2,
              ]}
            >
              {formatTime(item.duration)}
            </Text>
          ) : null}
        </TouchableOpacity>

        {/* Drag handle to reorder up or down */}
        <View
          {...reorderPanResponder.panHandlers}
          style={styles.reorderHandle}
          accessibilityLabel={`Reorder ${item.title}`}
          accessibilityRole="button"
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
        >
          <Ionicons
            name="reorder-three-outline"
            size={24}
            color={isDragging ? colors.primary : colors.textMuted}
          />
        </View>
      </Animated.View>
      </View>
    </Animated.View>
  );
});

// ---------------------------------------------------------------------------
// QueueList Container
// ---------------------------------------------------------------------------
export interface QueueListProps {
  queue: Track[];
  currentTrackId: number | null;
  repeatMode: 'off' | 'all' | 'one';
  onPlayTrack: (track: Track) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (index: number) => void;
}

export const QueueList = React.memo(function QueueList({
  queue,
  currentTrackId,
  repeatMode,
  onPlayTrack,
  onReorder,
  onRemove,
}: QueueListProps) {
  const { colors, fonts } = useTheme();
  const [dragState, setDragState] = useState<DragState | null>(null);

  const activeGestureRef = useRef<ActiveGestureKind>('none');

  const handleDragStart = useCallback((fromIndex: number, itemHeight: number) => {
    setDragState({ fromIndex, targetIndex: fromIndex, itemHeight });
  }, []);

  const handleDragTargetChange = useCallback((targetIndex: number) => {
    setDragState((prev) =>
      prev && prev.targetIndex !== targetIndex ? { ...prev, targetIndex } : prev
    );
  }, []);

  const handleDragEnd = useCallback(
    (fromIndex: number, targetIndex: number) => {
      if (fromIndex !== targetIndex) {
        onReorder(fromIndex, targetIndex);
      }
      setDragState(null);
    },
    [onReorder]
  );

  const handleDragCancel = useCallback(() => {
    setDragState(null);
  }, []);

  const renderItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => {
      const isRepeatingCurrent =
        repeatMode === 'one' && index === 0 && item.id === currentTrackId;

      return (
        <QueueItemRow
          item={item}
          index={index}
          totalCount={queue.length}
          isRepeatingCurrent={isRepeatingCurrent}
          dragState={dragState}
          activeGestureRef={activeGestureRef}
          onPlay={onPlayTrack}
          onRemove={onRemove}
          onDragStart={handleDragStart}
          onDragTargetChange={handleDragTargetChange}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        />
      );
    },
    [
      repeatMode,
      currentTrackId,
      queue.length,
      dragState,
      onPlayTrack,
      onRemove,
      handleDragStart,
      handleDragTargetChange,
      handleDragEnd,
      handleDragCancel,
    ]
  );

  const renderEmptyQueue = useCallback(
    () => (
      <View
        style={[
          styles.emptyQueueContainer,
          s.alignItemsCenter,
          s.justifyContentCenter,
          s.py4,
        ]}
      >
        <Ionicons name="file-tray-outline" size={32} color={colors.textMuted} />
        <Text
          style={[
            styles.emptyQueueTitle,
            { fontFamily: fonts.familyBold, color: colors.textPrimary },
            s.mt2,
          ]}
        >
          End of Queue
        </Text>
        <Text
          style={[
            styles.emptyQueueSubtext,
            { fontFamily: fonts.family, color: colors.textMuted },
            s.mt1,
          ]}
        >
          Enable Repeat to loop, or add more songs to your library.
        </Text>
      </View>
    ),
    [colors.textMuted, colors.textPrimary, fonts.family, fonts.familyBold]
  );

  const keyExtractor = useCallback(
    (item: Track, index: number) => `${item.id}-${index}`,
    []
  );

  return (
    <DragIndexContext.Provider value={dragState ? dragState.fromIndex : null}>
      <View
        style={[
          styles.queueListContainer,
          s.flex1,
          s.w100,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
          },
        ]}
      >
        <FlatList
          data={queue}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          CellRendererComponent={QueueCellRenderer}
          ListEmptyComponent={renderEmptyQueue}
          scrollEnabled={dragState === null}
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={true}
          contentContainerStyle={
            queue.length === 0 ? { flex: 1, justifyContent: 'center' } : { padding: 4 }
          }
        />
      </View>
    </DragIndexContext.Provider>
  );
});

export default QueueList;

const styles = StyleSheet.create({
  queueListContainer: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  queueItemOuter: {
    borderRadius: 8,
  },
  queueItemContainer: {
    position: 'relative',
    borderRadius: 8,
    overflow: 'hidden',
  },
  queueItemContainerDragging: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  queueItemDeleteBackground: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 8,
    borderWidth: 1,
  },
  deleteActionBtn: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  deleteIcon: {
    marginRight: 6,
  },
  deleteText: {
    fontWeight: '500',
    fontSize: 13,
  },
  queueItemRow: {
    borderRadius: 8,
    position: 'relative',
  },
  reorderHandle: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  queueIndexBox: {
    width: 24,
    height: 24,
    marginRight: 8,
  },
  queueIndexText: {
    fontSize: 12,
    fontWeight: '600',
  },
  queueItemArt: {
    width: 40,
    height: 40,
    borderRadius: 6,
    overflow: 'hidden',
    marginRight: 12,
  },
  queueItemArtImage: {
    width: '100%',
    height: '100%',
  },
  queueItemTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  queueItemArtist: {
    fontSize: 12,
  },
  queueItemDuration: {
    fontSize: 12,
  },
  emptyQueueContainer: {
    padding: 24,
  },
  emptyQueueTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  emptyQueueSubtext: {
    fontSize: 12,
    textAlign: 'center',
  },
});
