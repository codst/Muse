import { useRef, useCallback, useEffect, useState } from 'react';

interface Props {
  audioRef: React.MutableRefObject<HTMLAudioElement | null>;
}

function fmtTime(s: number) {
  if (!isFinite(s) || isNaN(s)) return '0:00';
  const m = Math.floor(s / 60);
  const sc = Math.floor(s % 60);
  return `${m}:${sc.toString().padStart(2, '0')}`;
}

export function Scrubber({ audioRef }: Props) {
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const scrubRef = useRef<HTMLDivElement>(null);
  const scrubValRef = useRef(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => { if (!scrubbing) setCur(audio.currentTime); };
    const onMeta = () => setDur(audio.duration || 0);
    const onLoad = () => { setCur(0); setDur(0); };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('loadstart', onLoad);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('loadstart', onLoad);
    };
  }, [audioRef, scrubbing]);

  const getPct = useCallback((e: { clientX: number } | { touches: TouchList }) => {
    const el = scrubRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as { clientX: number }).clientX;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrubbing(true);
    const pct = getPct({ clientX: e.clientX });
    scrubValRef.current = pct;
    setCur((dur || 0) * pct);
  }, [getPct, dur]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!scrubbing) return;
    const pct = getPct({ clientX: e.clientX });
    scrubValRef.current = pct;
    setCur((dur || 0) * pct);
  }, [scrubbing, getPct, dur]);

  const onPointerUp = useCallback(() => {
    if (!scrubbing) return;
    setScrubbing(false);
    const audio = audioRef.current;
    if (audio && dur > 0) {
      audio.currentTime = scrubValRef.current * dur;
    }
  }, [scrubbing, audioRef, dur]);

  const pct = dur > 0 ? (cur / dur) * 100 : 0;

  return (
    <div className="scrub-zone"
      ref={scrubRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <div className="scrub-track">
        <div className="scrub-fill" style={{ width: `${pct}%` }} />
        <div className="scrub-thumb" style={{ left: `${pct}%` }} />
      </div>
      <div className="scrub-times">
        <span>{fmtTime(cur)}</span>
        <span>{fmtTime(dur)}</span>
      </div>
    </div>
  );
}
