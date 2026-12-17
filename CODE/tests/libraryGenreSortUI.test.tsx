/**
 * End-to-End UI Integration Tests for ADR 10 (Genre Tagging), ADR 11 (Library Sorting),
 * Title-Only Search, and Playback Queue Synchronization.
 */

import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import LibraryScreen from '../app/(tabs)/index';
import LikedSongsScreen from '../app/(tabs)/liked';
import PlayerScreen from '../app/player';
import { ThemeProvider } from '../context/ThemeContext';
import { AudioProvider, useAudio } from '../context/AudioContext';
import {
  initDatabase,
  insertTrack,
  getAllGenres,
  addGenreToTrack,
  toggleLikeTrack,
  getSortPreference,
} from '../db/database';
import { resetInMemoryDb, setMockPathname } from './setup';

function QueueInspector() {
  const { currentTrack, queue, playNext, playPrevious } = useAudio();
  return (
    <div>
      <span data-testid="ctx-current">{currentTrack?.title ?? 'none'}</span>
      <span data-testid="ctx-queue">{queue.map((t) => t.title).join(',')}</span>
      <button data-testid="ctx-next" onClick={() => playNext()}>
        next
      </button>
      <button data-testid="ctx-prev" onClick={() => playPrevious()}>
        prev
      </button>
    </div>
  );
}

describe('Library, Liked Songs, Player & Queue Sync Integration', () => {
  beforeEach(async () => {
    resetInMemoryDb();
    vi.clearAllMocks();
    setMockPathname('/');
    await initDatabase();
  });

  async function seedLibraryTracks() {
    const genres = await getAllGenres();
    const rock = genres.find((g) => g.name === 'Rock')!;
    const ambient = genres.find((g) => g.name === 'Ambient')!;

    const t1 = await insertTrack({
      title: 'Zebra Song',
      artist: 'Bravo Band',
      album: 'Album Alpha',
      fileUri: 'file:///songs/zebra.mp3',
      dateAdded: '2026-01-01T10:00:00.000Z',
    });
    const t2 = await insertTrack({
      title: 'Alpha Groove',
      artist: 'Charlie Beats',
      album: 'Album Beta',
      fileUri: 'file:///songs/alpha.mp3',
      dateAdded: '2026-01-02T10:00:00.000Z',
    });
    const t3 = await insertTrack({
      title: 'Middle Drift',
      artist: 'Aaron Wave',
      album: 'Album Gamma',
      fileUri: 'file:///songs/middle.mp3',
      dateAdded: '2026-01-03T10:00:00.000Z',
    });

    await addGenreToTrack(t1.id, rock.id, { source: 'user', makePrimary: true });
    await addGenreToTrack(t2.id, ambient.id, { source: 'user', makePrimary: true });

    return { t1, t2, t3, rock, ambient };
  }

  it('supports title-only search with clear button and empty state in Library', async () => {
    await seedLibraryTracks();

    await act(async () => {
      render(
        <ThemeProvider>
          <AudioProvider>
            <LibraryScreen />
          </AudioProvider>
        </ThemeProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Alpha Groove')).toBeDefined();
      expect(screen.getByText('Zebra Song')).toBeDefined();
      expect(screen.getByText('Middle Drift')).toBeDefined();
    });

    const searchInput = screen.getByTestId('library-title-search-input');

    // Partial case-insensitive title search matches only Alpha Groove
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'groove' } });
    });

    await waitFor(() => {
      expect(screen.getByText('Alpha Groove')).toBeDefined();
      expect(screen.queryByText('Zebra Song')).toBeNull();
      expect(screen.queryByText('Middle Drift')).toBeNull();
    });

    // Searching by artist ("Charlie Beats") returns empty state — title-only!
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Charlie' } });
    });

    await waitFor(() => {
      expect(screen.getByTestId('library-no-matches-state')).toBeDefined();
      expect(screen.queryByText('Alpha Groove')).toBeNull();
    });

    // Searching by genre ("Rock") returns empty state — title-only!
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Rock' } });
    });

    await waitFor(() => {
      expect(screen.getByTestId('library-no-matches-state')).toBeDefined();
    });

    // Clicking clear search restores all tracks
    const clearBtn = screen.getByTestId('clear-search-btn');
    await act(async () => {
      fireEvent.click(clearBtn);
    });

    await waitFor(() => {
      expect(screen.getByText('Alpha Groove')).toBeDefined();
      expect(screen.getByText('Zebra Song')).toBeDefined();
      expect(screen.getByText('Middle Drift')).toBeDefined();
    });
  });

  it('synchronizes playback queue with active sorted and filtered Library order', async () => {
    const { t2, rock } = await seedLibraryTracks();

    await act(async () => {
      render(
        <ThemeProvider>
          <AudioProvider>
            <LibraryScreen />
            <QueueInspector />
          </AudioProvider>
        </ThemeProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Alpha Groove')).toBeDefined();
    });

    // Open sort selector and choose Title (A–Z): Alpha Groove, Middle Drift, Zebra Song
    await act(async () => {
      fireEvent.click(screen.getByTestId('library-sort-selector-btn'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('library-sort-option-title'));
    });

    await waitFor(async () => {
      expect(await getSortPreference('library')).toEqual({ sortBy: 'title', sortDir: 'asc' });
    });

    // Tap Alpha Groove (first in Title A-Z order)
    await act(async () => {
      fireEvent.click(screen.getByText('Alpha Groove'));
    });

    expect(screen.getByTestId('ctx-current').textContent).toBe('Alpha Groove');
    // Upcoming queue MUST follow Title A-Z order (Middle Drift, Zebra Song), NOT default Date Added order!
    expect(screen.getByTestId('ctx-queue').textContent).toBe('Middle Drift,Zebra Song');

    // Next advances to Middle Drift
    await act(async () => {
      fireEvent.click(screen.getByTestId('ctx-next'));
    });
    expect(screen.getByTestId('ctx-current').textContent).toBe('Middle Drift');

    // Previous returns to Alpha Groove
    await act(async () => {
      fireEvent.click(screen.getByTestId('ctx-prev'));
    });
    expect(screen.getByTestId('ctx-current').textContent).toBe('Alpha Groove');

    // Now filter by Rock only -> only Zebra Song should be in playback queue
    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-genre-filter-btn'));
    });
    await waitFor(() => {
      expect(screen.getByTestId('filter-genre-chip-rock')).toBeDefined();
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('filter-genre-chip-rock'));
    });

    await waitFor(() => {
      expect(screen.getByText('Zebra Song')).toBeDefined();
      expect(screen.queryByTestId(`library-track-row-${t2.id}`)).toBeNull();
    });

    await act(async () => {
      fireEvent.click(screen.getByText('Zebra Song'));
    });

    expect(screen.getByTestId('ctx-current').textContent).toBe('Zebra Song');
    expect(screen.getByTestId('ctx-queue').textContent).toBe('');
    expect(rock.name).toBe('Rock');
  });

  it('creates a global custom tag in Manage Genres modal and assigns it to multiple tracks', async () => {
    const { t1, t3 } = await seedLibraryTracks();

    await act(async () => {
      render(
        <ThemeProvider>
          <AudioProvider>
            <LibraryScreen />
          </AudioProvider>
        </ThemeProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId(`edit-tags-btn-${t1.id}`)).toBeDefined();
    });

    // Open Edit Tags sheet on Track 1
    await act(async () => {
      fireEvent.click(screen.getByTestId(`edit-tags-btn-${t1.id}`));
    });

    await waitFor(() => {
      expect(screen.getByTestId('genre-search-input')).toBeDefined();
    });

    // Type a new custom tag and click Create Tag
    await act(async () => {
      fireEvent.change(screen.getByTestId('genre-search-input'), {
        target: { value: 'Midnight Drive' },
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('create-tag-btn')).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('create-tag-btn'));
    });

    // Custom tag appears in Custom Tags and is assigned to Track 1
    await waitFor(() => {
      expect(screen.getByTestId('assigned-genre-midnight-drive')).toBeDefined();
      expect(screen.getByTestId('custom-genre-chip-midnight-drive')).toBeDefined();
    });

    // Close modal and open Edit Tags on Track 3 (different song)
    await act(async () => {
      fireEvent.click(screen.getByLabelText('Close manage genres'));
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId(`edit-tags-btn-${t3.id}`));
    });

    // The custom tag created on Track 1 is immediately available on Track 3!
    await waitFor(() => {
      expect(screen.getByTestId('custom-genre-chip-midnight-drive')).toBeDefined();
    });

    // Assign Midnight Drive to Track 3
    await act(async () => {
      fireEvent.click(screen.getByTestId('custom-genre-chip-midnight-drive'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('assigned-genre-midnight-drive')).toBeDefined();
    });

    // Remove Midnight Drive from Track 3 -> global custom tag MUST still remain in Custom Tags!
    await act(async () => {
      fireEvent.click(screen.getByLabelText('Remove Midnight Drive tag'));
    });

    await waitFor(() => {
      expect(screen.queryByTestId('assigned-genre-midnight-drive')).toBeNull();
      expect(screen.getByTestId('custom-genre-chip-midnight-drive')).toBeDefined();
    });

    // Globally delete custom tag -> removed from Custom Tags list
    await act(async () => {
      fireEvent.click(screen.getByTestId('delete-custom-genre-midnight-drive'));
    });

    await waitFor(() => {
      expect(screen.queryByTestId('custom-genre-chip-midnight-drive')).toBeNull();
    });
  });

  it('combines title-only search with multi-tag genre filtering in Library', async () => {
    const { t1, t2 } = await seedLibraryTracks();

    await act(async () => {
      render(
        <ThemeProvider>
          <AudioProvider>
            <LibraryScreen />
          </AudioProvider>
        </ThemeProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId(`library-track-row-${t1.id}`)).toBeDefined();
      expect(screen.getByTestId(`library-track-row-${t2.id}`)).toBeDefined();
    });

    // Enable Rock filter -> only Zebra Song (t1) matches
    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-genre-filter-btn'));
    });
    await waitFor(() => {
      expect(screen.getByTestId('filter-genre-chip-rock')).toBeDefined();
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('filter-genre-chip-rock'));
    });

    await waitFor(() => {
      expect(screen.getByTestId(`library-track-row-${t1.id}`)).toBeDefined();
      expect(screen.queryByTestId(`library-track-row-${t2.id}`)).toBeNull();
    });

    // Now also type "Alpha" into title search -> no Rock track has "Alpha" in title -> empty state
    await act(async () => {
      fireEvent.change(screen.getByTestId('library-title-search-input'), {
        target: { value: 'Alpha' },
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('library-no-matches-state')).toBeDefined();
    });

    // Now add Ambient to the multi-tag filter -> Alpha Groove (Ambient + title "Alpha") matches!
    await act(async () => {
      fireEvent.click(screen.getByTestId('filter-genre-chip-ambient'));
    });

    await waitFor(() => {
      expect(screen.getByTestId(`library-track-row-${t2.id}`)).toBeDefined();
      expect(screen.queryByTestId(`library-track-row-${t1.id}`)).toBeNull();
    });
  });

  it('persists independent sort preference on Liked Songs and syncs playback queue', async () => {
    const { t1, t2 } = await seedLibraryTracks();
    await toggleLikeTrack(t1.id);
    await toggleLikeTrack(t2.id);

    await act(async () => {
      render(
        <ThemeProvider>
          <AudioProvider>
            <LikedSongsScreen />
            <QueueInspector />
          </AudioProvider>
        </ThemeProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Alpha Groove')).toBeDefined();
      expect(screen.getByText('Zebra Song')).toBeDefined();
    });

    // Change Liked Songs sort to Artist (A–Z): Bravo Band (Zebra Song) before Charlie Beats (Alpha Groove)
    await act(async () => {
      fireEvent.click(screen.getByTestId('liked-sort-selector-btn'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('liked-sort-option-artist'));
    });

    await waitFor(async () => {
      expect(await getSortPreference('liked')).toEqual({ sortBy: 'artist', sortDir: 'asc' });
      // Library preference remains untouched default!
      expect(await getSortPreference('library')).toEqual({ sortBy: 'date_added', sortDir: 'desc' });
    });

    // Tap Zebra Song (first in Artist A-Z) -> Alpha Groove is Up Next
    await act(async () => {
      fireEvent.click(screen.getByText('Zebra Song'));
    });

    expect(screen.getByTestId('ctx-current').textContent).toBe('Zebra Song');
    expect(screen.getByTestId('ctx-queue').textContent).toBe('Alpha Groove');
  });

  it('shows genre chips and Edit Tags trigger in PlayerScreen', async () => {
    const { t1 } = await seedLibraryTracks();
    setMockPathname('/player');

    function AutoPlay({ track }: { track: any }) {
      const { playTrack, refreshTracks } = useAudio();
      const ran = React.useRef(false);
      React.useEffect(() => {
        if (!ran.current) {
          ran.current = true;
          refreshTracks().then(() => playTrack(track));
        }
      }, [playTrack, refreshTracks, track]);
      return null;
    }

    await act(async () => {
      render(
        <ThemeProvider>
          <AudioProvider>
            <AutoPlay track={{ ...t1, primaryGenre: 'Rock', primaryGenreColor: '#E03E3E' }} />
            <PlayerScreen />
          </AudioProvider>
        </ThemeProvider>
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('player-edit-tags-btn')).toBeDefined();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('player-edit-tags-btn'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('genre-search-input')).toBeDefined();
    });
  });
});
