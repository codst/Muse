import { useMuseStore } from '../store';

interface Props {
  onOpen: () => void;
  togglePlay: () => void;
  playing: boolean;
}

const PLAY_ICON = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);
const PAUS_ICON = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
  </svg>
);

export function MiniPlayer({ onOpen, togglePlay, playing }: Props) {
  const { tracks, queue, idx } = useMuseStore();
  const track = idx >= 0 && idx < queue.length ? tracks[queue[idx]] : null;
  if (!track) return null;

  return (
    <div className="mini" onClick={onOpen}>
      <div className="mini-art">
        <img src={track.artwork || track.thumbUrl} alt={track.title} />
      </div>
      <div className="mini-info">
        <div className="mini-title">{track.title}</div>
        <div className="mini-artist">{track.artist}</div>
      </div>
      <button
        className="ctrl"
        style={{ width: 44, height: 44, flexShrink: 0 }}
        onClick={(e) => { e.stopPropagation(); togglePlay(); }}
        aria-label={playing ? 'Pause' : 'Play'}
      >
        {playing ? PAUS_ICON : PLAY_ICON}
      </button>
    </div>
  );
}
