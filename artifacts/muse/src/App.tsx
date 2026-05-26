import { useCallback, useEffect, useRef } from 'react';
import { useMuseStore } from './store';
import { LibraryView } from './components/LibraryView';
import { PlayerView } from './components/PlayerView';
import { MiniPlayer } from './components/MiniPlayer';
import { useAudioEngine } from './hooks/useAudioEngine';

export default function App() {
  const { view, setView, idx, queue, tracks, playing } = useMuseStore();
  const { audioRef, getAudio, loadAndPlay, togglePlay, nextTrack, prevTrack } = useAudioEngine();
  const dropRef = useRef<HTMLDivElement>(null);
  const dragCount = useRef(0);

  const handlePlayTrack = useCallback((qIdx: number) => {
    loadAndPlay(qIdx);
    setView('player');
  }, [loadAndPlay, setView]);

  useEffect(() => {
    const audio = getAudio();
    audio.muted = useMuseStore.getState().muted;
  });

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCount.current++;
    if (dropRef.current) dropRef.current.style.display = 'flex';
  }, []);

  const handleDragLeave = useCallback(() => {
    dragCount.current--;
    if (dragCount.current <= 0) {
      dragCount.current = 0;
      if (dropRef.current) dropRef.current.style.display = 'none';
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCount.current = 0;
    if (dropRef.current) dropRef.current.style.display = 'none';
    const { importFiles } = useMuseStore.getState();
    if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files);
  }, []);

  const currentTrackIdx = idx >= 0 && idx < queue.length ? queue[idx] : -1;
  const hasTrack = idx >= 0 && tracks.length > 0;

  return (
    <div
      className="app-root"
      onDragEnter={handleDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={`view view-lib-wrap${view === 'lib' ? ' active' : ' exit-left'}`}>
        <LibraryView
          onPlayTrack={handlePlayTrack}
          playing={playing}
          currentTrackIdx={currentTrackIdx}
        />
        {hasTrack && view === 'lib' && (
          <MiniPlayer
            onOpen={() => setView('player')}
            togglePlay={togglePlay}
            playing={playing}
          />
        )}
      </div>

      <div className={`view view-player-wrap${view === 'player' ? ' active' : ' enter-right'}`}>
        <PlayerView
          audioRef={audioRef}
          onBack={() => setView('lib')}
          togglePlay={togglePlay}
          nextTrack={nextTrack}
          prevTrack={prevTrack}
          loadAndPlay={loadAndPlay}
        />
      </div>

      <div
        ref={dropRef}
        className="drop-zone"
        style={{ display: 'none' }}
      >
        <div style={{ textAlign: 'center' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.5" style={{ margin: '0 auto 12px' }}>
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <div style={{ color: 'var(--accent)', fontWeight: 700, fontSize: 16 }}>Drop Audio Files</div>
        </div>
      </div>
    </div>
  );
}
