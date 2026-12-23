import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { DEFAULT_AUDIO_CONTENT } from '../utils/imagineUtils.js';

// Gentle fallback arpeggio modeled on Bach Cello Suite No. 1 (Prelude in G major, BWV 1007)
// Used quietly only if the remote HTML5 <audio> track is unreachable/offline.
const PRELUDE_MOTIF_HZ = [
  98.0, 146.83, 246.94, 220.0, 246.94, 146.83, 246.94, 146.83,
  98.0, 164.81, 261.63, 246.94, 261.63, 164.81, 261.63, 164.81,
  98.0, 185.0, 261.63, 246.94, 261.63, 185.0, 261.63, 185.0,
  98.0, 196.0, 246.94, 220.0, 246.94, 196.0, 246.94, 196.0,
];

export function useAmbientAudio(audioConfig = null) {
  const audioRef = useRef(null);
  const loadedSrcRef = useRef('');
  const hasUserSelectedRef = useRef(false);

  const playlists = useMemo(() => {
    if (Array.isArray(audioConfig?.playlists)) return audioConfig.playlists;
    return DEFAULT_AUDIO_CONTENT.playlists;
  }, [audioConfig?.playlists]);

  const [activePlaylistId, setActivePlaylistId] = useState(
    () => audioConfig?.activePlaylistId || playlists[0]?.id || ''
  );
  const [activeTrackId, setActiveTrackId] = useState(() => {
    const initialPl =
      playlists.find((p) => p.id === audioConfig?.activePlaylistId) || playlists[0];
    if (
      audioConfig?.activeTrackId &&
      initialPl?.tracks?.some((t) => t.id === audioConfig.activeTrackId)
    ) {
      return audioConfig.activeTrackId;
    }
    return initialPl?.tracks?.[0]?.id || '';
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolumeState] = useState(0.35);
  const [usingFallback, setUsingFallback] = useState(false);

  const synthCtxRef = useRef(null);
  const synthGainRef = useRef(null);
  const synthTimerRef = useRef(null);
  const noteIdxRef = useRef(0);

  const activePlaylist = useMemo(() => {
    return playlists.find((p) => p.id === activePlaylistId) || playlists[0] || null;
  }, [playlists, activePlaylistId]);

  const activeTrack = useMemo(() => {
    const tracks = activePlaylist?.tracks || [];
    return tracks.find((t) => t.id === activeTrackId) || tracks[0] || null;
  }, [activePlaylist, activeTrackId]);

  const applyGain = useCallback((vol, muted) => {
    const effective = muted ? 0 : vol;
    if (audioRef.current) {
      audioRef.current.volume = effective;
      audioRef.current.muted = muted;
    }
    if (synthGainRef.current && synthCtxRef.current) {
      try {
        synthGainRef.current.gain.setTargetAtTime(
          effective * 0.22,
          synthCtxRef.current.currentTime,
          0.05
        );
      } catch {
        // ignore
      }
    }
  }, []);

  const stopSynth = useCallback(() => {
    if (synthTimerRef.current) {
      clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (synthGainRef.current && synthCtxRef.current) {
      try {
        synthGainRef.current.gain.setTargetAtTime(0, synthCtxRef.current.currentTime, 0.08);
      } catch {
        // ignore
      }
    }
  }, []);

  const startSynth = useCallback(
    (vol = volume, muted = isMuted) => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        const effective = muted ? 0 : vol;
        if (!synthCtxRef.current) {
          const ctx = new AudioCtx();
          const master = ctx.createGain();
          master.gain.value = effective * 0.22;
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 620;
          filter.Q.value = 1.1;
          filter.connect(master);
          master.connect(ctx.destination);
          synthCtxRef.current = ctx;
          synthGainRef.current = { node: master, filter, gain: master.gain };
        }
        const ctx = synthCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume();
        synthGainRef.current.gain.setTargetAtTime(effective * 0.22, ctx.currentTime, 0.12);

        if (synthTimerRef.current) clearInterval(synthTimerRef.current);
        const triggerNote = () => {
          const freq = PRELUDE_MOTIF_HZ[noteIdxRef.current % PRELUDE_MOTIF_HZ.length];
          noteIdxRef.current += 1;
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(0.6, now + 0.06);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
          osc.connect(env);
          env.connect(synthGainRef.current.filter);
          osc.start(now);
          osc.stop(now + 0.68);
        };
        triggerNote();
        synthTimerRef.current = setInterval(triggerNote, 430);
        setUsingFallback(true);
        return true;
      } catch {
        return false;
      }
    },
    [volume, isMuted]
  );

  const playTrackUrl = useCallback(
    async (url, nextVolume = volume, nextMuted = isMuted) => {
      const el = audioRef.current;
      const trimmed = typeof url === 'string' ? url.trim() : '';

      if (el && trimmed) {
        try {
          stopSynth();
          if (loadedSrcRef.current !== trimmed) {
            el.src = trimmed;
            loadedSrcRef.current = trimmed;
          }
          el.volume = nextMuted ? 0 : nextVolume;
          el.muted = nextMuted;
          await el.play();
          setUsingFallback(false);
          setIsPlaying(true);
          return;
        } catch {
          // Remote audio blocked or offline — fall back softly to Web Audio arpeggio
        }
      }

      const ok = startSynth(nextVolume, nextMuted);
      if (ok) setIsPlaying(true);
    },
    [volume, isMuted, startSynth, stopSynth]
  );

  // Sync with audioConfig hydration & Site Manager edits
  useEffect(() => {
    if (!hasUserSelectedRef.current && !isPlaying) {
      const cfgPl =
        playlists.find((p) => p.id === audioConfig?.activePlaylistId) || playlists[0] || null;
      if (cfgPl) {
        setActivePlaylistId(cfgPl.id);
        const cfgTrk =
          cfgPl.tracks?.find((t) => t.id === audioConfig?.activeTrackId) ||
          cfgPl.tracks?.[0] ||
          null;
        setActiveTrackId(cfgTrk?.id || '');
      } else {
        setActivePlaylistId('');
        setActiveTrackId('');
      }
      return;
    }

    const currentPl = playlists.find((p) => p.id === activePlaylistId);
    if (!currentPl) {
      const fallbackPl = playlists[0] || null;
      setActivePlaylistId(fallbackPl?.id || '');
      const fallbackTrk = fallbackPl?.tracks?.[0] || null;
      setActiveTrackId(fallbackTrk?.id || '');
      if (!fallbackTrk && isPlaying) {
        if (audioRef.current) audioRef.current.pause();
        stopSynth();
        setIsPlaying(false);
      }
      return;
    }

    const currentTrk = currentPl.tracks?.find((t) => t.id === activeTrackId);
    if (!currentTrk) {
      const fallbackTrk = currentPl.tracks?.[0] || null;
      setActiveTrackId(fallbackTrk?.id || '');
      if (!fallbackTrk && isPlaying) {
        if (audioRef.current) audioRef.current.pause();
        stopSynth();
        setIsPlaying(false);
      }
    }
  }, [
    playlists,
    audioConfig?.activePlaylistId,
    audioConfig?.activeTrackId,
    activePlaylistId,
    activeTrackId,
    isPlaying,
    stopSynth,
  ]);

  const setVolume = useCallback(
    (next) => {
      const v = Math.max(0, Math.min(1, Number(next)));
      setVolumeState(v);
      const nextMuted = v > 0 ? false : isMuted;
      if (v > 0 && isMuted) setIsMuted(false);
      applyGain(v, nextMuted);
    },
    [isMuted, applyGain]
  );

  const toggleMute = useCallback(() => {
    if (isMuted) {
      const nextVol = volume === 0 ? 0.35 : volume;
      setVolumeState(nextVol);
      setIsMuted(false);
      applyGain(nextVol, false);
    } else {
      setIsMuted(true);
      applyGain(volume, true);
    }
  }, [isMuted, volume, applyGain]);

  const togglePlay = useCallback(async () => {
    if (isPlaying && !isMuted) {
      if (audioRef.current) audioRef.current.pause();
      stopSynth();
      setIsPlaying(false);
      return;
    }

    if (isPlaying && isMuted) {
      const nextVol = volume > 0 ? volume : 0.35;
      setVolumeState(nextVol);
      setIsMuted(false);
      applyGain(nextVol, false);
      return;
    }

    const effectiveVol = volume > 0 ? volume : 0.35;
    if (volume === 0) setVolumeState(effectiveVol);
    if (isMuted) setIsMuted(false);
    await playTrackUrl(activeTrack?.url, effectiveVol, false);
  }, [isPlaying, isMuted, volume, activeTrack?.url, applyGain, playTrackUrl, stopSynth]);

  const selectPlaylist = useCallback(
    async (playlistId, autoPlay = false) => {
      hasUserSelectedRef.current = true;
      const targetPl = playlists.find((p) => p.id === playlistId);
      if (!targetPl) return;
      setActivePlaylistId(targetPl.id);
      const firstTrack = targetPl.tracks?.[0] || null;
      setActiveTrackId(firstTrack?.id || '');

      if (!firstTrack) {
        if (audioRef.current) audioRef.current.pause();
        stopSynth();
        setIsPlaying(false);
        return;
      }

      if (autoPlay || isPlaying) {
        const effectiveVol = volume > 0 ? volume : 0.35;
        if (volume === 0) setVolumeState(effectiveVol);
        if (isMuted) setIsMuted(false);
        await playTrackUrl(firstTrack.url, effectiveVol, false);
      }
    },
    [playlists, isPlaying, volume, isMuted, playTrackUrl, stopSynth]
  );

  const selectTrack = useCallback(
    async (trackId, playlistId = activePlaylistId, autoPlay = true) => {
      hasUserSelectedRef.current = true;
      const targetPl = playlists.find((p) => p.id === playlistId) || activePlaylist;
      const targetTrack = targetPl?.tracks?.find((t) => t.id === trackId);
      if (!targetPl || !targetTrack) return;

      setActivePlaylistId(targetPl.id);
      setActiveTrackId(targetTrack.id);

      if (autoPlay || isPlaying) {
        const effectiveVol = volume > 0 ? volume : 0.35;
        if (volume === 0) setVolumeState(effectiveVol);
        if (isMuted) setIsMuted(false);
        if (audioRef.current && loadedSrcRef.current === targetTrack.url.trim()) {
          audioRef.current.currentTime = 0;
        }
        await playTrackUrl(targetTrack.url, effectiveVol, false);
      }
    },
    [playlists, activePlaylistId, activePlaylist, isPlaying, volume, isMuted, playTrackUrl]
  );

  const nextTrack = useCallback(async () => {
    const tracks = activePlaylist?.tracks || [];
    if (tracks.length === 0) return;
    const idx = Math.max(0, tracks.findIndex((t) => t.id === activeTrack?.id));
    const next = tracks[(idx + 1) % tracks.length];
    await selectTrack(next.id, activePlaylist.id, true);
  }, [activePlaylist, activeTrack, selectTrack]);

  const prevTrack = useCallback(async () => {
    const tracks = activePlaylist?.tracks || [];
    if (tracks.length === 0) return;
    const idx = Math.max(0, tracks.findIndex((t) => t.id === activeTrack?.id));
    const prev = tracks[(idx - 1 + tracks.length) % tracks.length];
    await selectTrack(prev.id, activePlaylist.id, true);
  }, [activePlaylist, activeTrack, selectTrack]);

  const handleTrackEnded = useCallback(() => {
    const tracks = activePlaylist?.tracks || [];
    if (tracks.length > 1) {
      nextTrack();
      return;
    }
    if (tracks.length === 1 && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
  }, [activePlaylist, nextTrack]);

  useEffect(() => {
    applyGain(volume, isMuted);
  }, [volume, isMuted, applyGain]);

  useEffect(() => {
    return () => {
      stopSynth();
      if (synthCtxRef.current) {
        synthCtxRef.current.close().catch(() => {});
        synthCtxRef.current = null;
      }
    };
  }, [stopSynth]);

  return {
    audioRef,
    playlists,
    activePlaylist,
    activePlaylistId: activePlaylist?.id || '',
    activeTrack,
    activeTrackId: activeTrack?.id || '',
    isPlaying,
    isMuted,
    volume,
    usingFallback,
    togglePlay,
    toggleMute,
    setVolume,
    selectPlaylist,
    selectTrack,
    nextTrack,
    prevTrack,
    handleTrackEnded,
  };
}
