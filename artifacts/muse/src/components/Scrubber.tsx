import { useRef, useCallback, useEffect, useState } from 'react';

interface Props {
  getAudio: () => HTMLAudioElement;
}

function fmtTime(s: number) {
  if (!isFinite(s) || isNaN(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sc = Math.floor(s % 60);
  return `${m}:${sc.toString().padStart(2, '0')}`;
}

export function Scrubber({ getAudio }: Props) {
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);
  const [hovering, setHovering] = useState(false);
  const scrubbingRef = useRef(false);
  const scrubRef = useRef<HTMLDivElement>(null);
  const scrubValRef = useRef(0);

  useEffect(() => {
    const audio = getAudio();

    const onTime = () => {
      if (!scrubbingRef.current) setCur(audio.currentTime);
    };
    const onMeta = () => {
      setDur(isFinite(audio.duration) ? audio.duration : 0);
      setCur(0);
    };
    const onLoad = () => { setCur(0); setDur(0); };
    const onDurationChange = () => {
      if (isFinite(audio.duration)) setDur(audio.duration);
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('loadstart', onLoad);
    audio.addEventListener('durationchange', onDurationChange);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('loadstart', onLoad);
      audio.removeEventListener('durationchange', onDurationChange);
    };
  }, [getAudio]);

  const getPct = useCallback((clientX: number) => {
    const el = scrubRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubbingRef.current = true;
    const pct = getPct(e.clientX);
    scrubValRef.current = pct;
    setCur((dur || 0) * pct);
  }, [getPct, dur]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!scrubbingRef.current) return;
    const pct = getPct(e.clientX);
    scrubValRef.current = pct;
    setCur((dur || 0) * pct);
  }, [getPct, dur]);

  const onPointerUp = useCallback(() => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    const audio = getAudio();
    if (dur > 0) {
      audio.currentTime = scrubValRef.current * dur;
    }
  }, [getAudio, dur]);

  const pct = dur > 0 ? (cur / dur) * 100 : 0;

  return (
    <div
      className="scrub-zone"
      ref={scrubRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <div className={`scrub-track${hovering ? ' hovered' : ''}`}>
        <div className="scrub-fill" style={{ width: `${pct}%` }}>
          <div className="scrub-glow" />
        </div>
        <div className={`scrub-thumb${hovering || scrubbingRef.current ? ' visible' : ''}`} style={{ left: `${pct}%` }} />
      </div>
      <div className="scrub-times">
        <span>{fmtTime(cur)}</span>
        <span>{fmtTime(dur)}</span>
      </div>
    </div>
  );
}
