import { useState, useEffect, useCallback } from 'react';
import { useMuseStore, PendingTrack } from '../store';

function TrackRow({
  item,
  index,
  onChange,
}: {
  item: PendingTrack;
  index: number;
  onChange: (index: number, field: 'title' | 'artist', value: string) => void;
}) {
  return (
    <div className="im-row">
      {item.artwork ? (
        <img className="im-art" src={item.artwork} alt="" />
      ) : (
        <div className="im-art im-art-blank">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
          </svg>
        </div>
      )}
      <div className="im-fields">
        <input
          className="im-input"
          placeholder="Song title"
          value={item.title}
          onChange={(e) => onChange(index, 'title', e.target.value)}
          autoComplete="off"
        />
        <input
          className="im-input im-input-sm"
          placeholder="Artist name"
          value={item.artist}
          onChange={(e) => onChange(index, 'artist', e.target.value)}
          autoComplete="off"
        />
      </div>
    </div>
  );
}

export function ImportModal() {
  const { pendingImport, confirmImport, cancelImport, importing, importProgress } = useMuseStore();

  const [rows, setRows] = useState<{ title: string; artist: string }[]>([]);

  useEffect(() => {
    if (pendingImport) {
      setRows(pendingImport.map((p) => ({ title: p.title, artist: p.artist })));
    }
  }, [pendingImport]);

  const handleChange = useCallback((i: number, field: 'title' | 'artist', value: string) => {
    setRows((prev) => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
  }, []);

  const handleConfirm = useCallback(async () => {
    await confirmImport(rows);
  }, [confirmImport, rows]);

  if (importing && !pendingImport) {
    return (
      <div className="im-overlay">
        <div className="im-sheet">
          <div className="im-loading">
            <div className="im-spinner" />
            <span>{importProgress}</span>
          </div>
        </div>
      </div>
    );
  }

  if (!pendingImport) return null;

  return (
    <div className="im-overlay" onClick={(e) => { if (e.target === e.currentTarget) cancelImport(); }}>
      <div className="im-sheet">
        <div className="im-hdr">
          <span className="im-title">Add {pendingImport.length} track{pendingImport.length > 1 ? 's' : ''}</span>
          <button className="im-close" onClick={cancelImport} aria-label="Cancel">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="im-scroll">
          {pendingImport.map((item, i) => (
            <TrackRow
              key={i}
              item={{ ...item, title: rows[i]?.title ?? item.title, artist: rows[i]?.artist ?? item.artist }}
              index={i}
              onChange={handleChange}
            />
          ))}
        </div>

        <div className="im-footer">
          <button className="im-btn-cancel" onClick={cancelImport}>Cancel</button>
          <button className="im-btn-add" onClick={handleConfirm}>
            Add {pendingImport.length > 1 ? `${pendingImport.length} tracks` : 'track'}
          </button>
        </div>
      </div>
    </div>
  );
}
