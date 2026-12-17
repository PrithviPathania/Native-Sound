import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import QueueList, {
  shouldActivateHorizontalSwipe,
  shouldActivateVerticalReorder,
  getSwipeRemovalThreshold,
  shouldCommitSwipeRemoval,
  computeReorderTargetIndex,
  computeSiblingShift,
} from '../components/QueueList';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { resetInMemoryDb } from './setup';
import type { Track } from '../types/track';

const mockTracks: Track[] = [
  {
    id: 1,
    title: 'Alpha Track',
    artist: 'Artist A',
    album: 'Album 1',
    uri: 'file:///songs/1.mp3',
    fileUri: 'file:///songs/1.mp3',
    duration: 185,
    liked: false,
  },
  {
    id: 2,
    title: 'Beta Track',
    artist: 'Artist B',
    album: 'Album 1',
    uri: 'file:///songs/2.mp3',
    fileUri: 'file:///songs/2.mp3',
    duration: 210,
    liked: false,
  },
  {
    id: 3,
    title: 'Gamma Track',
    artist: 'Artist C',
    album: 'Album 1',
    uri: 'file:///songs/3.mp3',
    fileUri: 'file:///songs/3.mp3',
    duration: 160,
    liked: false,
  },
];

function ThemeSwitcher({ target }: { target: 'default' | 'bw' }) {
  const { setThemeMode } = useTheme();
  React.useEffect(() => {
    setThemeMode(target);
  }, [target, setThemeMode]);
  return null;
}

describe('Queue Gesture Helpers', () => {
  it('activates horizontal swipe only for clear leftward gestures, not vertical scrolls or taps', () => {
    // Clear left swipe
    expect(shouldActivateHorizontalSwipe(-12, 2)).toBe(true);
    expect(shouldActivateHorizontalSwipe(-10, -6)).toBe(true);
    expect(shouldActivateHorizontalSwipe(-5, 2)).toBe(true);

    // Tiny tap jitter should not activate
    expect(shouldActivateHorizontalSwipe(-3, 0)).toBe(false);

    // Rightward swipe should not activate
    expect(shouldActivateHorizontalSwipe(20, 0)).toBe(false);

    // Vertical scroll should not activate horizontal swipe
    expect(shouldActivateHorizontalSwipe(-10, 15)).toBe(false);
    expect(shouldActivateHorizontalSwipe(-10, -10)).toBe(false);
  });

  it('activates vertical reorder only for vertical drags and lets leftward swipes pass through', () => {
    // Clear vertical drags up or down
    expect(shouldActivateVerticalReorder(0, 6)).toBe(true);
    expect(shouldActivateVerticalReorder(-2, -5)).toBe(true);

    // Tiny jitter should not activate
    expect(shouldActivateVerticalReorder(0, 2)).toBe(false);

    // Horizontal left swipe over the handle should NOT activate vertical reorder
    expect(shouldActivateVerticalReorder(-10, 2)).toBe(false);
    expect(shouldActivateVerticalReorder(-8, -4)).toBe(false);
  });

  it('uses a forgiving swipe removal threshold based on distance or quick flick', () => {
    // Distance threshold scales sensibly and caps at 72px
    expect(getSwipeRemovalThreshold(360)).toBe(72);
    expect(getSwipeRemovalThreshold(250)).toBe(60);

    // Past distance threshold commits even at low velocity
    expect(shouldCommitSwipeRemoval(-75, -0.05, 360)).toBe(true);

    // Quick leftward flick commits at a shorter distance
    expect(shouldCommitSwipeRemoval(-36, -0.45, 360)).toBe(true);

    // Shallow slow swipe cancels cleanly
    expect(shouldCommitSwipeRemoval(-40, -0.1, 360)).toBe(false);
    expect(shouldCommitSwipeRemoval(-20, -0.8, 360)).toBe(false);
  });

  it('computes multi-slot reorder target indices and clamps to queue bounds', () => {
    // Moving item 0 down by 2 rows (rowHeight = 60)
    expect(computeReorderTargetIndex(0, 120, 60, 4)).toBe(2);
    // Crossing midpoint of next row shifts target immediately
    expect(computeReorderTargetIndex(0, 35, 60, 4)).toBe(1);
    // Moving item 3 up by 2 rows
    expect(computeReorderTargetIndex(3, -118, 60, 4)).toBe(1);
    // Clamps at top and bottom bounds
    expect(computeReorderTargetIndex(0, -300, 60, 4)).toBe(0);
    expect(computeReorderTargetIndex(2, 400, 60, 4)).toBe(3);
  });

  it('computes responsive sibling shifts when dragging up or down', () => {
    const H = 60;

    // Dragging item 0 down to index 2: items 1 and 2 shift UP (-60), item 3 stays at 0
    expect(computeSiblingShift(0, 0, 2, H)).toBe(0);
    expect(computeSiblingShift(1, 0, 2, H)).toBe(-H);
    expect(computeSiblingShift(2, 0, 2, H)).toBe(-H);
    expect(computeSiblingShift(3, 0, 2, H)).toBe(0);

    // Dragging item 3 up to index 1: items 1 and 2 shift DOWN (+60), item 0 stays at 0
    expect(computeSiblingShift(0, 3, 1, H)).toBe(0);
    expect(computeSiblingShift(1, 3, 1, H)).toBe(H);
    expect(computeSiblingShift(2, 3, 1, H)).toBe(H);
    expect(computeSiblingShift(3, 3, 1, H)).toBe(0);

    // No shift when target equals origin
    expect(computeSiblingShift(1, 2, 2, H)).toBe(0);
  });
});

describe('QueueList Component & Theme Compatibility', () => {
  beforeEach(() => {
    resetInMemoryDb();
    vi.clearAllMocks();
  });

  it('renders tracks and handles play and remove actions in Default theme', async () => {
    const onPlayTrack = vi.fn();
    const onReorder = vi.fn();
    const onRemove = vi.fn();

    await act(async () => {
      render(
        <ThemeProvider>
          <ThemeSwitcher target="default" />
          <QueueList
            queue={mockTracks}
            currentTrackId={null}
            repeatMode="off"
            onPlayTrack={onPlayTrack}
            onReorder={onReorder}
            onRemove={onRemove}
          />
        </ThemeProvider>
      );
    });

    expect(screen.getByText('Alpha Track')).toBeDefined();
    expect(screen.getByText('Beta Track')).toBeDefined();
    expect(screen.getByText('Gamma Track')).toBeDefined();

    // Tap to play
    await act(async () => {
      fireEvent.click(screen.getByLabelText('Play Beta Track'));
    });
    expect(onPlayTrack).toHaveBeenCalledWith(mockTracks[1]);

    // Trigger remove action
    await act(async () => {
      fireEvent.click(screen.getByLabelText('Remove Alpha Track from queue'));
    });
    expect(onRemove).toHaveBeenCalledWith(0);
  });

  it('renders cleanly in BW theme with monochrome typography and reorder handles', async () => {
    const onPlayTrack = vi.fn();
    const onReorder = vi.fn();
    const onRemove = vi.fn();

    await act(async () => {
      render(
        <ThemeProvider>
          <ThemeSwitcher target="bw" />
          <QueueList
            queue={mockTracks}
            currentTrackId={1}
            repeatMode="one"
            onPlayTrack={onPlayTrack}
            onReorder={onReorder}
            onRemove={onRemove}
          />
        </ThemeProvider>
      );
    });

    const alphaTitle = screen.getByText('Alpha Track');
    expect(alphaTitle).toBeDefined();
    expect(alphaTitle.style.fontFamily).toContain('Junge-Regular');

    // Reorder handles exist for every item
    expect(screen.getByLabelText('Reorder Alpha Track')).toBeDefined();
    expect(screen.getByLabelText('Reorder Beta Track')).toBeDefined();
    expect(screen.getByLabelText('Reorder Gamma Track')).toBeDefined();

    // Repeat icon renders for repeating first item
    expect(screen.getByTestId('icon-repeat')).toBeDefined();
  });

  it('renders empty state when queue is empty', async () => {
    await act(async () => {
      render(
        <ThemeProvider>
          <QueueList
            queue={[]}
            currentTrackId={null}
            repeatMode="off"
            onPlayTrack={vi.fn()}
            onReorder={vi.fn()}
            onRemove={vi.fn()}
          />
        </ThemeProvider>
      );
    });

    expect(screen.getByText('End of Queue')).toBeDefined();
  });
});
