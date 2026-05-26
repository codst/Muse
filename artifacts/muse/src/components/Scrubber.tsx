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
  const [active, setActive] = useState(false);
  const scrubbingRef = useRef(false);
  const scrubRef = useRef<HTMLDivElement>(null);
  const scrubValRef = useRef(0);

  // Subscribe to audio events
  useEffect(() => {
    const audio = getAudio();
    const onTime = () => { if (!scrubbingRef.current) setCur(audio.currentTime); };
    const onMeta = () => { setDur(isFinite(audio.duration) ? audio.duration : 0); setCur(0); };
    const onLoad = () => { setCur(0); setDur(0); };
    const onDur = () => { if (isFinite(audio.duration)) setDur(audio.duration); };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('loadstart', onLoad);
    audio.addEventListener('durationchange', onDur);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('loadstart', onLoad);
      audio.removeEventListener('durationchange', onDur);
    };
  }, [getAudio]);

  // Non-passive touch listeners so we can prevent scroll while scrubbing
  useEffect(() => {
    const el = scrubRef.current;
    if (!el) return;

    const getPct = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    };

    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      scrubbingRef.current = true;
      setActive(true);
      const pct = getPct(e.touches[0].clientX);
      scrubValRef.current = pct;
      setCur((d) => {
        const dur = d;
        return dur * pct;
      });
      // Use current dur from closure via a ref
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!scrubbingRef.current) return;
      e.preventDefault();
      const pct = getPct(e.touches[0].clientX);
      scrubValRef.current = pct;
      // update displayed time optimistically — use state setter form
      setCur((prev) => {
        void prev;
        return scrubValRef.current * durRef.current;
      });
    };

    const onTouchEnd = () => {
      if (!scrubbingRef.current) return;
      scrubbingRef.current = false;
      setActive(false);
      const audio = getAudio();
      if (durRef.current > 0) {
        audio.currentTime = scrubValRef.current * durRef.current;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [getAudio]);

  // Keep a stable ref to dur so touch handlers can read it
  const durRef = useRef(0);
  useEffect(() => { durRef.current = dur; }, [dur]);

  const getPct = useCallback((clientX: number) => {
    const el = scrubRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  // Pointer events for mouse
  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return; // handled by touch listeners
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubbingRef.current = true;
    setActive(true);
    const pct = getPct(e.clientX);
    scrubValRef.current = pct;
    setCur(dur * pct);
  }, [getPct, dur]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (!scrubbingRef.current) return;
    const pct = getPct(e.clientX);
    scrubValRef.current = pct;
    setCur(dur * pct);
  }, [getPct, dur]);

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    setActive(false);
    const audio = getAudio();
    if (dur > 0) audio.currentTime = scrubValRef.current * dur;
  }, [getAudio, dur]);

  const pct = dur > 0 ? (cur / dur) * 100 : 0;

  return (
    <div
      className={`scrub-zone${active ? ' scrubbing' : ''}`}
      ref={scrubRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <div className="scrub-track">
        <div className="scrub-fill" style={{ width: `${pct}%` }} />
        <div className={`scrub-thumb${active ? ' visible' : ''}`} style={{ left: `${pct}%` }} />
      </div>
      <div className="scrub-times">
        <span>{fmtTime(cur)}</span>
        <span>{fmtTime(dur)}</span>
      </div>
    </div>
  );
}
