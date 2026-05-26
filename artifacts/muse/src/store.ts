import { create } from 'zustand';
import { Track, PlayMode, SortMode } from './types';
import { parseID3 } from './utils/id3Parser';
import { generateThumb } from './utils/thumbGenerator';
import { dbSaveTrack, dbLoadAllTracks, dbDeleteTrack } from './utils/db';

export interface PendingTrack {
  file: File;
  title: string;
  artist: string;
  artwork: string | undefined;
}

interface MuseState {
  tracks: Track[];
  displayOrder: number[];
  queue: number[];
  idx: number;
  playing: boolean;
  mode: PlayMode;
  muted: boolean;
  search: string;
  sort: SortMode;
  importing: boolean;
  importProgress: string;
  pendingImport: PendingTrack[] | null;
  loading: boolean;
  view: 'lib' | 'player';
  currentBlobUrl: string | null;

  setView: (v: 'lib' | 'player') => void;
  setPlaying: (p: boolean) => void;
  setIdx: (i: number) => void;
  setMode: (m: PlayMode) => void;
  setMuted: (m: boolean) => void;
  setSearch: (s: string) => void;
  setSort: (s: SortMode) => void;
  setCurrentBlobUrl: (url: string | null) => void;
  loadPersistedTracks: () => Promise<void>;
  queueImport: (files: FileList | File[]) => Promise<void>;
  confirmImport: (metadata: { title: string; artist: string }[]) => Promise<void>;
  cancelImport: () => void;
  removeTrack: (id: string) => void;
  rebuildOrder: () => void;
}

export const useMuseStore = create<MuseState>((set, get) => ({
  tracks: [],
  displayOrder: [],
  queue: [],
  idx: -1,
  playing: false,
  mode: (localStorage.getItem('muse-mode') as PlayMode) || 'none',
  muted: false,
  search: '',
  sort: 'added',
  importing: false,
  importProgress: '',
  pendingImport: null,
  loading: true,
  view: 'lib',
  currentBlobUrl: null,

  setView: (v) => set({ view: v }),
  setPlaying: (p) => set({ playing: p }),
  setIdx: (i) => set({ idx: i }),
  setMode: (m) => {
    localStorage.setItem('muse-mode', m);
    set({ mode: m });
    get().rebuildOrder();
  },
  setMuted: (m) => set({ muted: m }),
  setSearch: (s) => set({ search: s }),
  setSort: (s) => {
    set({ sort: s });
    get().rebuildOrder();
  },
  setCurrentBlobUrl: (url) => set({ currentBlobUrl: url }),

  loadPersistedTracks: async () => {
    try {
      const stored = await dbLoadAllTracks();
      if (!stored.length) { set({ loading: false }); return; }
      // Sort by added time so order is consistent
      stored.sort((a, b) => a.added - b.added);
      const tracks: Track[] = stored.map((s) => ({
        id: s.id,
        file: new File([s.fileData], s.fileName, { type: s.fileType }),
        title: s.title,
        artist: s.artist,
        album: s.album,
        artwork: s.artwork,
        thumbUrl: s.thumbUrl,
        added: s.added,
      }));
      set({ tracks, loading: false });
      get().rebuildOrder();
    } catch (err) {
      console.warn('Failed to load persisted tracks:', err);
      set({ loading: false });
    }
  },

  queueImport: async (files) => {
    const list = Array.from(files).filter(
      (f) =>
        f.type.startsWith('audio/') ||
        f.type.startsWith('video/') ||
        /\.(mp3|m4a|flac|wav|mp4|mov|webm|ogg|aac|opus)$/i.test(f.name)
    );
    if (!list.length) return;
    set({ importing: true, importProgress: `Reading ${list.length} file${list.length > 1 ? 's' : ''}…` });
    const pending = await Promise.all(
      list.map(async (file) => {
        const meta = await parseID3(file);
        return {
          file,
          title: meta.title || file.name.replace(/\.[^/.]+$/, ''),
          artist: meta.artist || '',
          artwork: meta.artwork ?? undefined,
        };
      })
    );
    set({ importing: false, importProgress: '', pendingImport: pending });
  },

  confirmImport: async (metadata) => {
    const { pendingImport } = get();
    if (!pendingImport) return;
    set({ importing: true, importProgress: 'Importing…', pendingImport: null });
    const newTracks: Track[] = [];
    for (let i = 0; i < pendingImport.length; i++) {
      const { file, artwork } = pendingImport[i];
      const title = (metadata[i]?.title || '').trim() || file.name.replace(/\.[^/.]+$/, '');
      const artist = (metadata[i]?.artist || '').trim() || 'Unknown Artist';
      const thumb = await generateThumb(file.name + file.size, title);
      const track: Track = {
        id: crypto.randomUUID(),
        file,
        title,
        artist,
        album: file.type.startsWith('video/') ? 'Video' : 'Unknown Album',
        artwork: artwork ?? null,
        thumbUrl: thumb,
        added: Date.now() + i,
      };
      newTracks.push(track);
      set({ importProgress: `Saving ${i + 1}/${pendingImport.length}…` });

      // Persist to IndexedDB in the background (don't block UI)
      const fileData = await file.arrayBuffer();
      dbSaveTrack({
        id: track.id,
        fileName: file.name,
        fileType: file.type || 'audio/mpeg',
        fileData,
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: track.artwork,
        thumbUrl: track.thumbUrl,
        added: track.added,
      }).catch((err) => console.warn('Failed to persist track:', err));
    }
    set((s) => ({ tracks: [...s.tracks, ...newTracks], importing: false, importProgress: '' }));
    get().rebuildOrder();
  },

  cancelImport: () => set({ pendingImport: null }),

  removeTrack: (id) => {
    set((s) => ({ tracks: s.tracks.filter((t) => t.id !== id) }));
    dbDeleteTrack(id).catch((err) => console.warn('Failed to delete track from DB:', err));
    get().rebuildOrder();
  },

  rebuildOrder: () => {
    const { tracks, sort, mode } = get();
    let sorted = tracks.map((_, i) => i);
    if (sort === 'title') sorted.sort((a, b) => tracks[a].title.localeCompare(tracks[b].title));
    else if (sort === 'artist') sorted.sort((a, b) => tracks[a].artist.localeCompare(tracks[b].artist));
    else sorted.sort((a, b) => tracks[b].added - tracks[a].added);
    const displayOrder = sorted;
    let queue: number[];
    if (mode === 'shuffle') {
      queue = [...sorted];
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    } else {
      queue = [...sorted];
    }
    set({ displayOrder, queue });
  },
}));
