import { useRef, useCallback, useState } from 'react';
import { useMuseStore } from '../store';
import { Track } from '../types';

interface Props {
  onPlayTrack: (qIdx: number) => void;
  playing: boolean;
  currentTrackIdx: number;
}

function EqBars() {
  return (
    <div className="eq">
      <span /><span /><span />
    </div>
  );
}

function TrackCard({
  track,
  isNowPlaying,
  isPlaying,
  onPlay,
  onRemove,
}: {
  track: Track;
  isNowPlaying: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onRemove: (id: string) => void;
}) {
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didLongPress = useRef(false);
  const [pressing, setPressing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const startPress = useCallback(() => {
    didLongPress.current = false;
    setPressing(true);
    longPressTimer.current = setTimeout(() => {
      didLongPress.current = true;
      setPressing(false);
      setDeleting(true);
    }, 600);
  }, []);

  const endPress = useCallback(() => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    setPressing(false);
  }, []);

  const handleClick = useCallback(() => {
    if (!didLongPress.current) onPlay();
  }, [onPlay]);

  const confirmDelete = useCallback(() => {
    onRemove(track.id);
  }, [onRemove, track.id]);

  const cancelDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleting(false);
    didLongPress.current = false;
  }, []);

  if (deleting) {
    return (
      <div className="card card-deleting">
        <div className="card-art">
          <img src={track.artwork || track.thumbUrl} alt={track.title} />
        </div>
        <div className="card-body">
          <div className="card-title">{track.title}</div>
          <div className="card-artist">{track.artist}</div>
        </div>
        <div className="card-delete-confirm">
          <div className="card-delete-msg">Remove track?</div>
          <div className="card-delete-btns">
            <button className="card-del-btn cancel" onClick={cancelDelete}>Keep</button>
            <button className="card-del-btn confirm" onClick={confirmDelete}>Remove</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`card${isNowPlaying ? ' now-playing' : ''}${pressing ? ' pressing' : ''}`}
      onClick={handleClick}
      onPointerDown={startPress}
      onPointerUp={endPress}
      onPointerLeave={endPress}
      onPointerCancel={endPress}
    >
      <div className="card-art">
        <img
          src={track.artwork || track.thumbUrl}
          alt={track.title}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="card-body">
        <div className="card-title">{track.title}</div>
        <div className="card-artist">{track.artist}</div>
      </div>
      <div className="card-foot">
        {isNowPlaying && isPlaying ? <EqBars /> : (
          <div className="card-hint">hold to remove</div>
        )}
      </div>
    </div>
  );
}

const SORT_LABELS: Record<string, string> = {
  added: 'Date Added',
  title: 'Title A–Z',
  artist: 'Artist A–Z',
};

export function LibraryView({ onPlayTrack, playing, currentTrackIdx }: Props) {
  const {
    tracks, displayOrder, queue, idx,
    search, sort, setSort, setSearch,
    queueImport, removeTrack,
    importing, importProgress,
  } = useMuseStore();

  const [searchOpen, setSearchOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleImportFiles = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) queueImport(e.target.files);
    e.target.value = '';
  }, [queueImport]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files.length) queueImport(e.dataTransfer.files);
  }, [queueImport]);

  const toggleSearch = useCallback(() => {
    const next = !searchOpen;
    setSearchOpen(next);
    if (!next) setSearch('');
    else setTimeout(() => searchInputRef.current?.focus(), 280);
  }, [searchOpen, setSearch]);

  const currentQueueTrack = idx >= 0 && idx < queue.length ? queue[idx] : -1;

  const filtered = displayOrder.filter((ti) => {
    if (!search) return true;
    const t = tracks[ti];
    const q = search.toLowerCase();
    return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q);
  });

  void currentTrackIdx;

  return (
    <div
      className="view-lib"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onClick={() => { if (sortOpen) setSortOpen(false); }}
    >
      <div className="lib-header">
        <div className="wordmark">mu<em>s</em>e</div>
        <div className="hdr-actions">
          {importing && <span className="import-progress">{importProgress}</span>}

          <button
            className={`icon-btn${searchOpen || search ? ' active' : ''}`}
            onClick={toggleSearch}
            aria-label="Search"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>

          <div style={{ position: 'relative' }}>
            <button
              className={`icon-btn${sortOpen ? ' active' : ''}`}
              onClick={(e) => { e.stopPropagation(); setSortOpen(!sortOpen); }}
              aria-label={`Sort: ${SORT_LABELS[sort]}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9l5 4M6 9h12M13 19l5-4-5-4M18 15H6" />
              </svg>
            </button>
            {sortOpen && (
              <div className="sort-popover" onClick={(e) => e.stopPropagation()}>
                {(['added', 'title', 'artist'] as const).map((s) => (
                  <button
                    key={s}
                    className={`sort-item${sort === s ? ' active' : ''}`}
                    onClick={() => { setSort(s); setSortOpen(false); }}
                  >
                    {SORT_LABELS[s]}
                    {sort === s && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button className="icon-btn" onClick={() => fileInputRef.current?.click()} aria-label="Import">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
      </div>

      <div className={`search-wrap${searchOpen ? ' open' : ''}`}>
        <input
          ref={searchInputRef}
          type="text"
          className="search-input"
          placeholder="Search title or artist…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="lib-scroll">
        <div className="lib-meta">{filtered.length} TRACK{filtered.length !== 1 ? 'S' : ''}</div>
        {tracks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
              </svg>
            </div>
            <div className="empty-title">No tracks yet</div>
            <div className="empty-sub">Tap + to import audio files, or drag and drop</div>
            <button className="empty-btn" onClick={() => fileInputRef.current?.click()}>
              Import Music
            </button>
          </div>
        ) : (
          <div className="grid">
            {filtered.map((ti) => (
              <TrackCard
                key={tracks[ti].id}
                track={tracks[ti]}
                isNowPlaying={ti === currentQueueTrack}
                isPlaying={playing}
                onPlay={() => {
                  const qIdx = queue.indexOf(ti);
                  onPlayTrack(qIdx >= 0 ? qIdx : 0);
                }}
                onRemove={removeTrack}
              />
            ))}
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        accept=".mp3,.mp4,.m4a,.wav,.flac,.ogg,.aac,.opus,.webm,.mov,audio/*,video/*"
        onChange={handleImportFiles}
      />
    </div>
  );
}
