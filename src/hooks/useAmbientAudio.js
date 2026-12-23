import { useState, useRef, useEffect, useCallback } from 'react';

// Gentle fallback arpeggio modeled on Bach Cello Suite No. 1 (Prelude in G major, BWV 1007)
// Used quietly only if the remote HTML5 <audio> track is unreachable/offline.
const PRELUDE_MOTIF_HZ = [
  98.0, 146.83, 246.94, 220.0, 246.94, 146.83, 246.94, 146.83,
  98.0, 164.81, 261.63, 246.94, 261.63, 164.81, 261.63, 164.81,
  98.0, 185.0, 261.63, 246.94, 261.63, 185.0, 261.63, 185.0,
  98.0, 196.0, 246.94, 220.0, 246.94, 196.0, 246.94, 196.0,
];

export function useAmbientAudio(audioUrl = '') {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState(0.35);
  const [usingFallback, setUsingFallback] = useState(false);

  const synthCtxRef = useRef(null);
  const synthGainRef = useRef(null);
  const synthTimerRef = useRef(null);
  const noteIdxRef = useRef(0);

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

  const startSynth = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      if (!synthCtxRef.current) {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = volume * 0.22;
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
      synthGainRef.current.gain.setTargetAtTime(volume * 0.22, ctx.currentTime, 0.12);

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
  }, [volume]);

  const setVolume = useCallback((next) => {
    const v = Math.max(0, Math.min(1, Number(next)));
    setVolumeState(v);
    if (audioRef.current) {
      audioRef.current.volume = v;
    }
    if (synthGainRef.current && synthCtxRef.current) {
      try {
        synthGainRef.current.gain.setTargetAtTime(v * 0.22, synthCtxRef.current.currentTime, 0.05);
      } catch {
        // ignore
      }
    }
  }, []);

  const togglePlay = useCallback(async () => {
    if (isPlaying) {
      if (audioRef.current) audioRef.current.pause();
      stopSynth();
      setIsPlaying(false);
      return;
    }

    const el = audioRef.current;
    if (el && audioUrl) {
      try {
        el.volume = volume;
        await el.play();
        setUsingFallback(false);
        setIsPlaying(true);
        return;
      } catch {
        // Remote audio blocked or offline — fall back softly to Web Audio arpeggio
      }
    }

    const ok = startSynth();
    if (ok) setIsPlaying(true);
  }, [isPlaying, audioUrl, volume, startSynth, stopSynth]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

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
    isPlaying,
    volume,
    usingFallback,
    togglePlay,
    setVolume,
  };
}
