import { useCallback, useEffect, useRef, useState } from 'react';
import { useMuseStore } from '../store';
import { PlayMode } from '../types';
import { Scrubber } from './Scrubber';

const PLAY_ICON = (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);
const PAUS_ICON = (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
  </svg>
);
const PREV_ICON = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
  </svg>
);
const NEXT_ICON = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="M6 18l8.5-6L6 6v12zm8.5-6v6h2V6h-2v6z" />
  </svg>
);
const MUTE_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="1" y1="1" x2="23" y2="23" />
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
  </svg>
);
const VOL_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
  </svg>
);
const SHUFFLE_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M16 3h5v5" /><path d="M4 20L21 3" />
    <path d="M21 16v5h-5" /><path d="M15 15l6 6" /><path d="M4 4l5 5" />
  </svg>
);
const REPEAT_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17 1l4 4-4 4" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <path d="M7 23l-4-4 4-4" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
  </svg>
);
const REPEAT_ONE_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17 1l4 4-4 4" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <path d="M7 23l-4-4 4-4" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    <text x="12" y="16.5" fontSize="7" fill="currentColor" stroke="none" textAnchor="middle" fontWeight="700">1</text>
  </svg>
);

const MODE_CYCLE: PlayMode[] = ['none', 'all', 'one', 'shuffle'];

function getModeIcon(mode: PlayMode) {
  if (mode === 'shuffle') return SHUFFLE_ICON;
  if (mode === 'one') return REPEAT_ONE_ICON;
  return REPEAT_ICON;
}

interface Props {
  getAudio: () => HTMLAudioElement;
  onBack: () => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  loadAndPlay: (qIdx: number) => void;
  setMuted: (m: boolean) => void;
}

function UpNext({ onPlay }: { onPlay: (qIdx: number) => void }) {
  const { tracks, queue, idx } = useMuseStore();
  const upcoming = queue.slice(idx + 1, idx + 9);
  if (!upcoming.length) return null;
  return (
    <div className="up-next">
      <div className="up-next-label">Up Next</div>
      <div className="up-next-scroll">
        {upcoming.map((ti, i) => {
          const t = tracks[ti];
          if (!t) return null;
          return (
            <div key={t.id} className="next-item" onClick={() => onPlay(idx + 1 + i)}>
              <img src={t.artwork || t.thumbUrl} alt={t.title} />
              <div className="next-item-title">{t.title}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PlayerView({ getAudio, onBack, togglePlay, nextTrack, prevTrack, loadAndPlay, setMuted }: Props) {
  const { tracks, queue, idx, playing, mode, muted, setMode } = useMuseStore();
  const [artKey, setArtKey] = useState(0);
  const [artVisible, setArtVisible] = useState(true);
  const swipeStartX = useRef<number | null>(null);
  const swipeStartY = useRef<number | null>(null);
  const prevTrackId = useRef<string | null>(null);

  const track = idx >= 0 && idx < queue.length ? tracks[queue[idx]] : null;

  // Animate art crossfade when track changes
  useEffect(() => {
    const id = track?.id ?? null;
    if (id !== prevTrackId.current) {
      prevTrackId.current = id;
      setArtVisible(false);
      const t = setTimeout(() => { setArtKey(k => k + 1); setArtVisible(true); }, 180);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [track?.id]);

  const cycleMode = useCallback(() => {
    const next = MODE_CYCLE[(MODE_CYCLE.indexOf(mode) + 1) % MODE_CYCLE.length];
    setMode(next);
  }, [mode, setMode]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    swipeStartX.current = e.touches[0].clientX;
    swipeStartY.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (swipeStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - swipeStartX.current;
    const dy = e.changedTouches[0].clientY - (swipeStartY.current ?? 0);
    swipeStartX.current = null;
    swipeStartY.current = null;
    if (Math.abs(dy) > Math.abs(dx) || Math.abs(dx) < 60) return;
    if (dx < 0) nextTrack();
    else prevTrack();
  }, [nextTrack, prevTrack]);

  return (
    <div
      className="view-player"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="player-hdr">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <span className="player-lbl">Now Playing</span>
        <div style={{ width: 40 }} />
      </div>

      <div className="art-zone">
        <div className={`art-wrap${playing ? ' pumped' : ''}`}>
          <div className={`art-inner${artVisible ? ' art-visible' : ' art-hidden'}`} key={artKey}>
            {track ? (
              <img
                src={track.artwork || track.thumbUrl}
                alt={track.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <div className="art-placeholder">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--text2)" strokeWidth="1">
                  <path d="M9 18V5l12-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="16" r="3" />
                </svg>
              </div>
            )}
          </div>
          {/* Vinyl spin ring when playing */}
          {playing && <div className="vinyl-ring" />}
        </div>
      </div>

      <div className="player-main">
        <div className="player-meta">
          <div className="p-title" key={`title-${artKey}`}>{track?.title ?? '—'}</div>
          <div className="p-artist" key={`artist-${artKey}`}>{track?.artist ?? '—'}</div>
        </div>

        <Scrubber getAudio={getAudio} />

        <div className="transport">
          <button
            className={`ctrl secondary${mode !== 'none' ? ' active' : ''}`}
            onClick={cycleMode}
            aria-label={`Mode: ${mode}`}
            title={`Mode: ${mode}`}
          >
            {getModeIcon(mode)}
          </button>
          <button className="ctrl" onClick={prevTrack} aria-label="Previous">
            {PREV_ICON}
          </button>
          <button className={`ctrl primary${playing ? ' playing' : ''}`} onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? PAUS_ICON : PLAY_ICON}
          </button>
          <button className="ctrl" onClick={nextTrack} aria-label="Next">
            {NEXT_ICON}
          </button>
          <button
            className={`ctrl secondary${muted ? ' active' : ''}`}
            onClick={() => setMuted(!muted)}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? MUTE_ICON : VOL_ICON}
          </button>
        </div>

        <UpNext onPlay={loadAndPlay} />
      </div>
    </div>
  );
}
