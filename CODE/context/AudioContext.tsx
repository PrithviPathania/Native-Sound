// Native Sound — Global Audio Context
// Provides a single AudioPlayer instance and global playback state.
// Manages playback, shuffle, repeat, volume, seeking, SQLite tracks, sorted/filtered queue sync, and upcoming queue.

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer, AudioStatus } from 'expo-audio';
import type { Track, TrackGenre } from '../types/track';
import { getAllTracks, toggleLikeTrack, deleteTrack } from '../services/database';

export type RepeatMode = 'off' | 'all' | 'one';

export interface PlayTrackOptions {
  preserveCustomQueue?: boolean;
  /** Explicit ordered track list (e.g., sorted/filtered Library or Liked Songs) to synchronize playback queue */
  queueTracks?: Track[];
}

export interface AudioContextValue {
  currentTrack: Track | null;
  tracks: Track[];
  queue: Track[];
  isPlaying: boolean;
  currentTime: number;   // seconds
  duration: number;      // seconds (0 when unknown)
  volume: number;        // 0.0–1.0
  isShuffled: boolean;
  repeatMode: RepeatMode;
  playTrack: (track: Track, options?: PlayTrackOptions) => Promise<void>;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => Promise<void>;
  setVolume: (vol: number) => void;
  playNext: () => Promise<void>;
  playPrevious: () => Promise<void>;
  refreshTracks: () => Promise<void>;
  toggleLike: (trackId: number) => Promise<boolean>;
  removeTrack: (trackId: number) => Promise<void>;
  syncTrackGenres: (trackId: number, genreDetails: TrackGenre[]) => void;
  likedTracks: Track[];
  playAll: (queueTracks?: Track[]) => Promise<void>;
  shuffleAll: (queueTracks?: Track[]) => Promise<void>;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  removeFromQueue: (index: number) => void;
}

const AudioContext = createContext<AudioContextValue | null>(null);

function shuffleArray<T>(arr: T[]): T[] {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function buildShuffleQueue(allTracks: Track[], startWith?: Track | null): Track[] {
  if (allTracks.length === 0) return [];
  if (!startWith) {
    return shuffleArray(allTracks);
  }
  const remaining = allTracks.filter((t) => t.id !== startWith.id);
  return [startWith, ...shuffleArray(remaining)];
}

export function getUpcomingQueue({
  currentTrack,
  tracks,
  isShuffled,
  shuffleQueue,
  repeatMode,
}: {
  currentTrack: Track | null;
  tracks: Track[];
  isShuffled: boolean;
  shuffleQueue: Track[];
  repeatMode: RepeatMode;
}): Track[] {
  if (!currentTrack || tracks.length === 0) return [];

  const sourceList = isShuffled
    ? (shuffleQueue.length > 0 ? shuffleQueue : tracks)
    : tracks;

  const currentIndex = sourceList.findIndex((t) => t.id === currentTrack.id);

  if (repeatMode === 'one') {
    const afterCurrent = currentIndex !== -1 ? sourceList.slice(currentIndex + 1) : [];
    return [currentTrack, ...afterCurrent];
  }

  if (currentIndex === -1) {
    return sourceList.filter((t) => t.id !== currentTrack.id);
  }

  const afterCurrent = sourceList.slice(currentIndex + 1);

  if (repeatMode === 'all') {
    const beforeCurrent = sourceList.slice(0, currentIndex);
    return [...afterCurrent, ...beforeCurrent];
  }

  return afterCurrent;
}

function applyGenresToTrack(track: Track, genreDetails: TrackGenre[]): Track {
  const primary = genreDetails.find((g) => g.isPrimary) ?? genreDetails[0] ?? null;
  return {
    ...track,
    primaryGenre: primary?.name ?? null,
    primaryGenreColor: primary?.color ?? null,
    genres: genreDetails.map((g) => g.name),
    genreDetails,
  };
}

export function AudioProvider({ children }: { children: ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playbackSource, setPlaybackSource] = useState<Track[] | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(1.0);

  // Shuffle & Repeat state
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [shuffleQueue, setShuffleQueue] = useState<Track[]>([]);
  const [customQueue, setCustomQueue] = useState<Track[] | null>(null);
  const customQueueRef = useRef<Track[] | null>(null);
  const playbackSourceRef = useRef<Track[] | null>(null);

  // Shuffle queue tracking ref
  const shuffleQueueRef = useRef<Track[]>([]);
  const shuffleIndexRef = useRef<number>(0);

  // Audio player singleton ref
  const playerRef = useRef<AudioPlayer | null>(null);
  const playNextRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const currentTimeRef = useRef<number>(0);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  const activeTracks = useMemo(
    () => (playbackSource !== null ? playbackSource : tracks),
    [playbackSource, tracks]
  );

  // One-time audio session configuration
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    });

    getAllTracks()
      .then(setTracks)
      .catch((err) => console.error('[AudioContext] Failed to load tracks:', err));

    return () => {
      if (playerRef.current) {
        playerRef.current.remove();
        playerRef.current = null;
      }
    };
  }, []);

  const refreshTracks = useCallback(async () => {
    try {
      const latest = await getAllTracks();
      setTracks(latest);

      // Keep metadata (genres, likes) synced for currentTrack and playbackSource
      const byId = new Map(latest.map((t) => [t.id, t]));
      setCurrentTrack((prev) => (prev && byId.has(prev.id) ? byId.get(prev.id)! : prev));
      setPlaybackSource((prev) => {
        if (!prev) return null;
        const updated = prev
          .filter((t) => byId.has(t.id))
          .map((t) => byId.get(t.id)!);
        playbackSourceRef.current = updated;
        return updated;
      });
    } catch (err) {
      console.error('[AudioContext] refreshTracks error:', err);
    }
  }, []);

  // Status listener
  const subscribeToPlayer = useCallback((player: AudioPlayer) => {
    const subscription = player.addListener(
      'playbackStatusUpdate',
      (status: AudioStatus) => {
        setIsPlaying(status.playing);
        setCurrentTime(status.currentTime ?? 0);
        setDuration(status.duration ?? 0);

        // Auto-advance when track finishes
        if (status.didJustFinish) {
          setIsPlaying(false);
          setCurrentTime(0);
          playNextRef.current?.();
        }

        if (status.error) {
          console.error('[AudioContext] Playback error:', status.error);
          Alert.alert('Playback Error', 'Unable to play this track.');
          setIsPlaying(false);
        }
      }
    );
    return subscription;
  }, []);

  // playTrack
  const playTrack = useCallback(
    async (track: Track, options?: PlayTrackOptions) => {
      try {
        const trackUri = track.uri || track.fileUri;
        if (!trackUri) {
          Alert.alert('Playback Error', 'This track has no valid file path.');
          return;
        }

        // If caller passes an explicit sorted/filtered queue context, adopt it
        let effectiveSource = playbackSourceRef.current ?? tracks;
        if (options?.queueTracks) {
          const nextSource = [...options.queueTracks];
          playbackSourceRef.current = nextSource;
          setPlaybackSource(nextSource);
          effectiveSource = nextSource;
        }

        if (playerRef.current) {
          playerRef.current.replace({ uri: trackUri });
          playerRef.current.volume = volume;
          playerRef.current.play();
        } else {
          const player = createAudioPlayer(
            { uri: trackUri },
            { updateInterval: 250 }
          );
          player.volume = volume;
          playerRef.current = player;
          subscribeToPlayer(player);
          player.play();
        }

        setCurrentTrack(track);
        setCurrentTime(0);
        setDuration(track.duration ?? 0);
        setIsPlaying(true);

        if (options?.queueTracks && !options?.preserveCustomQueue) {
          customQueueRef.current = null;
          setCustomQueue(null);
        } else if (!options?.preserveCustomQueue) {
          setCustomQueue((prev) => {
            if (!prev) {
              customQueueRef.current = null;
              return null;
            }
            const idx = prev.findIndex((t) => t.id === track.id);
            if (idx !== -1) {
              const nextRemaining = prev.slice(idx + 1);
              const res = nextRemaining.length > 0 ? nextRemaining : null;
              customQueueRef.current = res;
              return res;
            }
            customQueueRef.current = null;
            return null;
          });
        }

        if (isShuffled) {
          if (options?.queueTracks) {
            const newQueue = buildShuffleQueue(effectiveSource, track);
            shuffleQueueRef.current = newQueue;
            shuffleIndexRef.current = 0;
            setShuffleQueue(newQueue);
          } else {
            const idx = shuffleQueueRef.current.findIndex((t) => t.id === track.id);
            if (idx !== -1) {
              shuffleIndexRef.current = idx;
            } else {
              const newQueue = buildShuffleQueue(effectiveSource, track);
              shuffleQueueRef.current = newQueue;
              shuffleIndexRef.current = 0;
              setShuffleQueue(newQueue);
            }
          }
        }
      } catch (err) {
        console.error('[AudioContext] playTrack error:', err);
        Alert.alert('Playback Error', 'Failed to load the audio file.');
      }
    },
    [volume, subscribeToPlayer, isShuffled, tracks]
  );

  const togglePlayPause = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;

    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  }, [isPlaying]);

  const seekTo = useCallback(async (seconds: number) => {
    const player = playerRef.current;
    if (!player) return;
    try {
      await player.seekTo(seconds);
      setCurrentTime(seconds);
    } catch (err) {
      console.error('[AudioContext] seekTo error:', err);
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (playerRef.current) {
      playerRef.current.volume = clamped;
    }
  }, []);

  // toggleShuffle
  const toggleShuffle = useCallback(() => {
    customQueueRef.current = null;
    setCustomQueue(null);
    const source = playbackSourceRef.current ?? tracks;
    setIsShuffled((prev) => {
      const nextState = !prev;
      if (nextState && source.length > 0) {
        const newQueue = buildShuffleQueue(source, currentTrack);
        shuffleQueueRef.current = newQueue;
        shuffleIndexRef.current = 0;
        setShuffleQueue(newQueue);
      } else {
        shuffleQueueRef.current = [];
        setShuffleQueue([]);
      }
      return nextState;
    });
  }, [tracks, currentTrack]);

  // toggleRepeat
  const toggleRepeat = useCallback(() => {
    customQueueRef.current = null;
    setCustomQueue(null);
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  // playAll — plays in exact displayed sorted/filtered order when provided
  const playAll = useCallback(
    async (queueTracks?: Track[]) => {
      const source = queueTracks !== undefined ? [...queueTracks] : tracks;
      if (source.length === 0) return;
      customQueueRef.current = null;
      setCustomQueue(null);
      setIsShuffled(false);
      shuffleQueueRef.current = [];
      setShuffleQueue([]);
      if (queueTracks !== undefined) {
        playbackSourceRef.current = source;
        setPlaybackSource(source);
      } else {
        playbackSourceRef.current = null;
        setPlaybackSource(null);
      }
      await playTrack(source[0], queueTracks !== undefined ? { queueTracks: source } : undefined);
    },
    [tracks, playTrack]
  );

  // shuffleAll — shuffles within the displayed sorted/filtered list when provided
  const shuffleAll = useCallback(
    async (queueTracks?: Track[]) => {
      const source = queueTracks !== undefined ? [...queueTracks] : tracks;
      if (source.length === 0) return;
      customQueueRef.current = null;
      setCustomQueue(null);
      if (queueTracks !== undefined) {
        playbackSourceRef.current = source;
        setPlaybackSource(source);
      } else {
        playbackSourceRef.current = null;
        setPlaybackSource(null);
      }
      const newQueue = buildShuffleQueue(source);
      shuffleQueueRef.current = newQueue;
      shuffleIndexRef.current = 0;
      setShuffleQueue(newQueue);
      setIsShuffled(true);
      await playTrack(newQueue[0]);
    },
    [tracks, playTrack]
  );

  // playNext
  const playNext = useCallback(async () => {
    const source = playbackSourceRef.current ?? tracks;
    if (source.length === 0) return;

    // Repeat one mode
    if (repeatMode === 'one' && currentTrack) {
      await seekTo(0);
      playerRef.current?.play();
      setIsPlaying(true);
      return;
    }

    // Advance from custom reordered queue if present
    if (customQueueRef.current && customQueueRef.current.length > 0) {
      const nextTrack = customQueueRef.current[0];
      const nextRemaining = customQueueRef.current.slice(1);
      const res = nextRemaining.length > 0 ? nextRemaining : null;
      customQueueRef.current = res;
      setCustomQueue(res);
      await playTrack(nextTrack, { preserveCustomQueue: true });
      return;
    }

    if (isShuffled) {
      if (shuffleQueueRef.current.length === 0) {
        const newQueue = buildShuffleQueue(source, currentTrack);
        shuffleQueueRef.current = newQueue;
        shuffleIndexRef.current = 0;
        setShuffleQueue(newQueue);
      }

      let nextIdx = shuffleIndexRef.current + 1;
      if (nextIdx >= shuffleQueueRef.current.length) {
        if (repeatMode === 'all') {
          const newQueue = buildShuffleQueue(source);
          shuffleQueueRef.current = newQueue;
          shuffleIndexRef.current = 0;
          setShuffleQueue(newQueue);
          nextIdx = 0;
        } else {
          setIsPlaying(false);
          return;
        }
      }
      shuffleIndexRef.current = nextIdx;
      await playTrack(shuffleQueueRef.current[nextIdx]);
    } else {
      if (!currentTrack) {
        await playTrack(source[0]);
        return;
      }
      const idx = source.findIndex((t) => t.id === currentTrack.id);
      let nextIdx = idx + 1;

      if (nextIdx >= source.length) {
        if (repeatMode === 'all') {
          nextIdx = 0;
        } else {
          setIsPlaying(false);
          return;
        }
      }
      await playTrack(source[nextIdx]);
    }
  }, [tracks, currentTrack, isShuffled, repeatMode, playTrack, seekTo]);

  // Keep playNextRef up-to-date for auto-advance listener
  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  // playPrevious
  const playPrevious = useCallback(async () => {
    const source = playbackSourceRef.current ?? tracks;
    if (source.length === 0) return;

    // If track has been playing for more than 3 seconds, restart it
    if (currentTimeRef.current > 3) {
      await seekTo(0);
      playerRef.current?.play();
      setIsPlaying(true);
      return;
    }

    if (isShuffled) {
      if (shuffleIndexRef.current > 0) {
        shuffleIndexRef.current -= 1;
        await playTrack(shuffleQueueRef.current[shuffleIndexRef.current]);
      } else if (repeatMode === 'all' && shuffleQueueRef.current.length > 0) {
        shuffleIndexRef.current = shuffleQueueRef.current.length - 1;
        await playTrack(shuffleQueueRef.current[shuffleIndexRef.current]);
      } else {
        await seekTo(0);
      }
    } else {
      if (!currentTrack) {
        await playTrack(source[source.length - 1]);
        return;
      }
      const idx = source.findIndex((t) => t.id === currentTrack.id);
      const prevIdx = idx <= 0 ? (repeatMode === 'all' ? source.length - 1 : 0) : idx - 1;
      await playTrack(source[prevIdx]);
    }
  }, [tracks, currentTrack, isShuffled, repeatMode, playTrack, seekTo]);

  // syncTrackGenres — keeps global playback state reactive when genres change
  const syncTrackGenres = useCallback((trackId: number, genreDetails: TrackGenre[]) => {
    const mapList = (list: Track[]) =>
      list.map((t) => (t.id === trackId ? applyGenresToTrack(t, genreDetails) : t));

    setTracks(mapList);
    setPlaybackSource((prev) => {
      if (!prev) return null;
      const updated = mapList(prev);
      playbackSourceRef.current = updated;
      return updated;
    });
    setShuffleQueue((prev) => {
      const updated = mapList(prev);
      shuffleQueueRef.current = updated;
      return updated;
    });
    setCustomQueue((prev) => {
      if (!prev) return null;
      const updated = mapList(prev);
      customQueueRef.current = updated;
      return updated;
    });
    setCurrentTrack((prev) =>
      prev && prev.id === trackId ? applyGenresToTrack(prev, genreDetails) : prev
    );
  }, []);

  // toggleLike
  const toggleLike = useCallback(async (trackId: number): Promise<boolean> => {
    let newLiked = false;
    const toggleInList = (list: Track[]) =>
      list.map((t) => {
        if (t.id !== trackId) return t;
        newLiked = !(t.liked ?? t.isLiked ?? false);
        return { ...t, liked: newLiked, isLiked: newLiked };
      });

    setTracks(toggleInList);
    setPlaybackSource((prev) => {
      if (!prev) return null;
      const updated = prev.map((t) =>
        t.id === trackId ? { ...t, liked: newLiked, isLiked: newLiked } : t
      );
      playbackSourceRef.current = updated;
      return updated;
    });
    setCurrentTrack((prev) => {
      if (!prev || prev.id !== trackId) return prev;
      newLiked = !(prev.liked ?? prev.isLiked ?? false);
      return { ...prev, liked: newLiked, isLiked: newLiked };
    });

    try {
      const authoritative = await toggleLikeTrack(trackId);
      if (authoritative !== newLiked) {
        const applyAuth = (list: Track[]) =>
          list.map((t) =>
            t.id === trackId
              ? { ...t, liked: authoritative, isLiked: authoritative }
              : t
          );
        setTracks(applyAuth);
        setPlaybackSource((prev) => {
          if (!prev) return null;
          const updated = applyAuth(prev);
          playbackSourceRef.current = updated;
          return updated;
        });
        setCurrentTrack((prev) =>
          prev && prev.id === trackId
            ? { ...prev, liked: authoritative, isLiked: authoritative }
            : prev
        );
      }
      return authoritative;
    } catch (err) {
      console.error('[AudioContext] toggleLike error:', err);
      const rolled = !newLiked;
      const rollback = (list: Track[]) =>
        list.map((t) =>
          t.id === trackId ? { ...t, liked: rolled, isLiked: rolled } : t
        );
      setTracks(rollback);
      setPlaybackSource((prev) => {
        if (!prev) return null;
        const updated = rollback(prev);
        playbackSourceRef.current = updated;
        return updated;
      });
      setCurrentTrack((prev) =>
        prev && prev.id === trackId
          ? { ...prev, liked: rolled, isLiked: rolled }
          : prev
      );
      throw err;
    }
  }, []);

  // removeTrack — deletes from DB + files, then removes from state.
  const removeTrack = useCallback(async (trackId: number) => {
    try {
      await deleteTrack(trackId);
      setTracks((prev) => prev.filter((t) => t.id !== trackId));
      setPlaybackSource((prev) => {
        if (!prev) return null;
        const updated = prev.filter((t) => t.id !== trackId);
        playbackSourceRef.current = updated;
        return updated;
      });
      setShuffleQueue((prev) => prev.filter((t) => t.id !== trackId));
      shuffleQueueRef.current = shuffleQueueRef.current.filter((t) => t.id !== trackId);
      customQueueRef.current = customQueueRef.current
        ? customQueueRef.current.filter((t) => t.id !== trackId)
        : null;
      setCustomQueue((prev) => (prev ? prev.filter((t) => t.id !== trackId) : null));
      setCurrentTrack((prev) => {
        if (prev && prev.id === trackId) {
          playerRef.current?.pause();
          setIsPlaying(false);
          return null;
        }
        return prev;
      });
    } catch (err) {
      console.error('[AudioContext] removeTrack error:', err);
      Alert.alert('Delete Failed', 'Could not remove this track.');
    }
  }, []);

  const reorderQueue = useCallback(
    (fromIndex: number, toIndex: number) => {
      setCustomQueue((prev) => {
        const base =
          prev ??
          getUpcomingQueue({
            currentTrack,
            tracks: activeTracks,
            isShuffled,
            shuffleQueue,
            repeatMode,
          });

        if (
          fromIndex < 0 ||
          fromIndex >= base.length ||
          toIndex < 0 ||
          toIndex >= base.length ||
          fromIndex === toIndex
        ) {
          return prev;
        }

        const updated = [...base];
        const [moved] = updated.splice(fromIndex, 1);
        updated.splice(toIndex, 0, moved);
        customQueueRef.current = updated;
        return updated;
      });
    },
    [currentTrack, activeTracks, isShuffled, shuffleQueue, repeatMode]
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      setCustomQueue((prev) => {
        const base =
          prev ??
          getUpcomingQueue({
            currentTrack,
            tracks: activeTracks,
            isShuffled,
            shuffleQueue,
            repeatMode,
          });

        if (index < 0 || index >= base.length) {
          return prev;
        }

        const updated = [...base];
        updated.splice(index, 1);
        customQueueRef.current = updated;
        return updated;
      });
    },
    [currentTrack, activeTracks, isShuffled, shuffleQueue, repeatMode]
  );

  const queue = useMemo(() => {
    if (customQueue !== null) {
      return customQueue;
    }
    return getUpcomingQueue({
      currentTrack,
      tracks: activeTracks,
      isShuffled,
      shuffleQueue,
      repeatMode,
    });
  }, [customQueue, currentTrack, activeTracks, isShuffled, shuffleQueue, repeatMode]);

  return (
    <AudioContext.Provider
      value={{
        currentTrack,
        tracks,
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
        refreshTracks,
        toggleLike,
        removeTrack,
        syncTrackGenres,
        likedTracks: tracks.filter((t) => t.liked || t.isLiked),
        playAll,
        shuffleAll,
        toggleShuffle,
        toggleRepeat,
        reorderQueue,
        removeFromQueue,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio(): AudioContextValue {
  const ctx = useContext(AudioContext);
  if (!ctx) {
    throw new Error('useAudio must be used within an <AudioProvider>');
  }
  return ctx;
}
