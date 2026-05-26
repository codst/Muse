import { useEffect, useRef, useCallback } from 'react';
import { useMuseStore } from '../store';

export function useAudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const {
    tracks, queue, idx, mode,
    setPlaying, setIdx, setCurrentBlobUrl, currentBlobUrl,
  } = useMuseStore();

  const initAudioCtx = useCallback(() => {
    if (!audioRef.current || audioCtxRef.current) return;
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const source = ctx.createMediaElementSource(audioRef.current);
    sourceRef.current = source;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, ctx.currentTime);
    compressor.knee.setValueAtTime(10, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.25, ctx.currentTime);
    compressorRef.current = compressor;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1.0, ctx.currentTime);
    gainRef.current = gain;

    source.connect(compressor);
    compressor.connect(gain);
    gain.connect(ctx.destination);
  }, []);

  const getAudio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      audioRef.current = el;
    }
    return audioRef.current;
  }, []);

  const loadAndPlay = useCallback(async (qIdx: number, autoplay = true) => {
    if (qIdx < 0 || qIdx >= queue.length) return;
    const audio = getAudio();
    initAudioCtx();
    if (audioCtxRef.current?.state === 'suspended') {
      await audioCtxRef.current.resume();
    }

    if (currentBlobUrl && currentBlobUrl.startsWith('blob:')) {
      URL.revokeObjectURL(currentBlobUrl);
    }

    const trackIdx = queue[qIdx];
    const track = tracks[trackIdx];
    if (!track) return;

    const blobUrl = URL.createObjectURL(track.file);
    setCurrentBlobUrl(blobUrl);
    setIdx(qIdx);
    audio.src = blobUrl;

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
  }, [queue, tracks, currentBlobUrl, setCurrentBlobUrl, setIdx, initAudioCtx, getAudio]);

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
    const audio = getAudio();
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    const { idx: curIdx, queue: q, mode: m } = useMuseStore.getState();
    let p = curIdx - 1;
    if (p < 0) {
      if (m === 'all' || m === 'shuffle') p = q.length - 1;
      else return;
    }
    loadAndPlay(p);
  }, [loadAndPlay, getAudio]);

  const togglePlay = useCallback(() => {
    const audio = getAudio();
    const { idx: curIdx, queue: q } = useMuseStore.getState();
    if (curIdx === -1 && q.length > 0) { loadAndPlay(0); return; }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  }, [loadAndPlay, getAudio]);

  useEffect(() => {
    const audio = getAudio();
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      const { mode: m } = useMuseStore.getState();
      if (m === 'one') { audio.currentTime = 0; audio.play().catch(() => {}); }
      else nextTrack();
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, [nextTrack, setPlaying, getAudio]);

  useEffect(() => {
    const audio = getAudio();
    const { muted } = useMuseStore.getState();
    audio.muted = muted;
  });

  return { audioRef, getAudio, loadAndPlay, togglePlay, nextTrack, prevTrack };
}
