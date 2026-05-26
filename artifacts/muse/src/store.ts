import { create } from 'zustand';
import { Track, PlayMode, SortMode } from './types';
import { parseID3 } from './utils/id3Parser';
import { generateThumb } from './utils/thumbGenerator';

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
  importFiles: (files: FileList | File[]) => Promise<void>;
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

  importFiles: async (files) => {
    const list = Array.from(files).filter(
      (f) =>
        f.type.startsWith('audio/') ||
        f.type.startsWith('video/') ||
        /\.(mp3|m4a|flac|wav|mp4|mov|webm|ogg|aac|opus)$/i.test(f.name)
    );
    if (!list.length) return;
    set({ importing: true, importProgress: `Parsing 0/${list.length}` });
    const batchSize = 6;
    const newTracks: Track[] = [];
    for (let i = 0; i < list.length; i += batchSize) {
      const batch = list.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (file) => {
          const meta = await parseID3(file);
          const title = meta.title || file.name.replace(/\.[^/.]+$/, '');
          const thumb = await generateThumb(file.name + file.size, title);
          newTracks.push({
            id: crypto.randomUUID(),
            file,
            title,
            artist: meta.artist || 'Unknown Artist',
            album: meta.album || (file.type.startsWith('video/') ? 'Video' : 'Unknown Album'),
            artwork: meta.artwork,
            thumbUrl: thumb,
            added: Date.now() + i,
          });
          set({ importProgress: `Parsing ${newTracks.length}/${list.length}` });
        })
      );
    }
    set((s) => ({ tracks: [...s.tracks, ...newTracks], importing: false, importProgress: '' }));
    get().rebuildOrder();
  },

  removeTrack: (id) => {
    set((s) => {
      const tracks = s.tracks.filter((t) => t.id !== id);
      return { tracks };
    });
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
