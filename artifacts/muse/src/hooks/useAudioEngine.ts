import { useEffect, useRef, useCallback } from 'react';
import { useMuseStore } from '../store';

// Singleton audio element — created once for the lifetime of the page
let _audio: HTMLAudioElement | null = null;
function getSharedAudio(): HTMLAudioElement {
  if (!_audio) {
    _audio = new Audio();
    _audio.preload = 'auto';
    _audio.crossOrigin = 'anonymous';
  }
  return _audio;
}

export function useAudioEngine() {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);

  // Eagerly ensure audio element exists
  const audioRef = useRef<HTMLAudioElement>(getSharedAudio());

  const getAudio = useCallback((): HTMLAudioElement => {
    return getSharedAudio();
  }, []);

  const initAudioCtx = useCallback(async () => {
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state === 'suspended') {
        await audioCtxRef.current.resume();
      }
      return;
    }
    const audio = getSharedAudio();
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;

    try {
      const source = ctx.createMediaElementSource(audio);
      sourceRef.current = source;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, ctx.currentTime);
      compressor.knee.setValueAtTime(10, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.25, ctx.currentTime);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1.0, ctx.currentTime);
      source.connect(compressor);
      compressor.connect(gain);
      gain.connect(ctx.destination);
    } catch (_) {
      // If createMediaElementSource fails (already connected), just resume
    }
  }, []);

  const loadAndPlay = useCallback(async (qIdx: number, autoplay = true) => {
    const { queue, tracks, currentBlobUrl, setCurrentBlobUrl, setIdx } = useMuseStore.getState();
    if (qIdx < 0 || qIdx >= queue.length) return;

    const audio = getSharedAudio();
    await initAudioCtx();

    if (currentBlobUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(currentBlobUrl);
    }

    const trackIdx = queue[qIdx];
    const track = tracks[trackIdx];
    if (!track) return;

    const blobUrl = URL.createObjectURL(track.file);
    setCurrentBlobUrl(blobUrl);
    setIdx(qIdx);

    audio.pause();
    audio.src = blobUrl;
    audio.load();

    if (autoplay) {
      try {
        await audio.play();
      } catch (_) {}
    }

    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: [{ src: track.artwork || track.thumbUrl, sizes: '512x512', type: 'image/webp' }],
      });
      navigator.mediaSession.setActionHandler('play', () => audio.play().catch(() => {}));
      navigator.mediaSession.setActionHandler('pause', () => audio.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack());
    }
  }, [initAudioCtx]);

  const nextTrack = useCallback(() => {
    const { idx: curIdx, queue: q, mode: m } = useMuseStore.getState();
    let n = curIdx + 1;
    if (n >= q.length) {
      if (m === 'all' || m === 'shuffle') n = 0;
      else return;
    }
    loadAndPlay(n);
  }, [loadAndPlay]);

  const prevTrack = useCallback(() => {
    const audio = getSharedAudio();
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    const { idx: curIdx, queue: q, mode: m } = useMuseStore.getState();
    let p = curIdx - 1;
    if (p < 0) {
      if (m === 'all' || m === 'shuffle') p = q.length - 1;
      else return;
    }
    loadAndPlay(p);
  }, [loadAndPlay]);

  const togglePlay = useCallback(() => {
    const audio = getSharedAudio();
    const { idx: curIdx, queue: q } = useMuseStore.getState();
    if (curIdx === -1 && q.length > 0) { loadAndPlay(0); return; }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  }, [loadAndPlay]);

  const setMuted = useCallback((m: boolean) => {
    const audio = getSharedAudio();
    audio.muted = m;
    useMuseStore.getState().setMuted(m);
  }, []);

  useEffect(() => {
    const audio = getSharedAudio();
    const { setPlaying } = useMuseStore.getState();
    const onPlay = () => useMuseStore.getState().setPlaying(true);
    const onPause = () => useMuseStore.getState().setPlaying(false);
    const onEnded = () => {
      const { mode: m } = useMuseStore.getState();
      if (m === 'one') { audio.currentTime = 0; audio.play().catch(() => {}); }
      else nextTrack();
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    void setPlaying;
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, [nextTrack]);

  return { audioRef, getAudio, loadAndPlay, togglePlay, nextTrack, prevTrack, setMuted };
}
