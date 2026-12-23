import React, { useState, useRef, useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  ChevronDown,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Music,
} from 'lucide-react';

export const HeaderAudioControl = ({ audio }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const playlists = audio?.playlists || [];
  const activePlaylist = audio?.activePlaylist || playlists[0] || null;
  const tracks = activePlaylist?.tracks || [];
  const activeTrack = audio?.activeTrack || null;
  const isAudiblyPlaying = Boolean(audio?.isPlaying && !audio?.isMuted);
  const displayVolume = audio?.isMuted ? 0 : Math.round((audio?.volume ?? 0.35) * 100);

  return (
    <div ref={containerRef} className="relative shrink-0">
      {/* Compact Split Pill */}
      <div
        className={`inline-flex items-center rounded-full border bg-walnut/85 transition-colors duration-state-change ${
          isAudiblyPlaying
            ? 'border-burnished-brass/70 shadow-[0_0_12px_rgba(200,155,60,0.18)]'
            : 'border-outline-variant/80 hover:border-burnished-brass/50'
        }`}
      >
        <button
          type="button"
          onClick={() => audio?.togglePlay?.()}
          aria-pressed={isAudiblyPlaying}
          aria-label={isAudiblyPlaying ? 'Pause ambient sound' : 'Play ambient sound'}
          title={
            activeTrack
              ? `${isAudiblyPlaying ? 'Pause' : 'Play'}: ${activeTrack.title}`
              : 'Toggle ambient sound'
          }
          className="flex items-center gap-1.5 pl-2.5 pr-2 py-1.5 rounded-l-full text-sand hover:text-parchment transition-colors cursor-pointer"
        >
          {isAudiblyPlaying ? (
            <Volume2 size={15} className="text-burnished-brass shrink-0" />
          ) : (
            <VolumeX size={15} className="text-sand/85 shrink-0" />
          )}
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isAudiblyPlaying ? 'bg-burnished-brass animate-pulse' : 'bg-outline'
            }`}
            aria-hidden="true"
          />
        </button>

        <span className="w-px h-4 bg-outline-variant/70 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label="Open volume and song selector"
          title="Volume, playlist & song picker"
          className="flex items-center justify-center pl-1.5 pr-2.5 py-1.5 rounded-r-full text-sand hover:text-parchment transition-colors cursor-pointer"
        >
          <ChevronDown
            size={14}
            className={`transition-transform duration-150 ${open ? 'rotate-180 text-burnished-brass' : ''}`}
          />
        </button>
      </div>

      {/* Dropdown Popover */}
      {open && (
        <div
          role="dialog"
          aria-label="Ambient sound controls"
          className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] bg-walnut border border-burnished-brass/45 rounded-md shadow-[0_18px_44px_rgba(0,0,0,0.65)] z-50 overflow-hidden"
        >
          {/* Section 1: Now Playing & Transport */}
          <div className="px-3.5 py-3 bg-espresso/70 border-b border-outline-variant/60 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-sand">
                Ambient Sound
              </span>
              <span
                className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded-xs border tracking-wider uppercase ${
                  isAudiblyPlaying
                    ? 'border-burnished-brass/50 bg-walnut text-burnished-brass'
                    : 'border-outline-variant text-sand/75'
                }`}
              >
                {audio?.isPlaying
                  ? audio?.isMuted
                    ? 'Muted'
                    : audio?.usingFallback
                      ? 'Synth Fallback'
                      : 'Playing'
                  : 'Paused'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-headline text-[16px] leading-snug text-parchment truncate">
                  {activeTrack?.title || 'No song selected'}
                </p>
                {activeTrack?.artist && (
                  <p className="font-body text-[12px] text-sand truncate">
                    {activeTrack.artist}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => audio?.prevTrack?.()}
                  disabled={tracks.length < 2}
                  aria-label="Previous song"
                  title="Previous song"
                  className="w-7 h-7 rounded-full border border-outline-variant/70 flex items-center justify-center text-sand hover:text-parchment hover:border-burnished-brass disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <SkipBack size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => audio?.togglePlay?.()}
                  aria-label={isAudiblyPlaying ? 'Pause' : 'Play'}
                  title={isAudiblyPlaying ? 'Pause' : 'Play'}
                  className="w-8 h-8 rounded-full bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isAudiblyPlaying ? (
                    <Pause size={14} />
                  ) : (
                    <Play size={14} className="translate-x-[1px]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => audio?.nextTrack?.()}
                  disabled={tracks.length < 2}
                  aria-label="Next song"
                  title="Next song"
                  className="w-7 h-7 rounded-full border border-outline-variant/70 flex items-center justify-center text-sand hover:text-parchment hover:border-burnished-brass disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <SkipForward size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Section 2: Volume Slider */}
          <div className="px-3.5 py-2.5 border-b border-outline-variant/60 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => audio?.toggleMute?.()}
              aria-label={audio?.isMuted ? 'Unmute' : 'Mute'}
              title={audio?.isMuted ? 'Unmute' : 'Mute'}
              className="text-sand hover:text-burnished-brass transition-colors shrink-0 cursor-pointer"
            >
              {audio?.isMuted || (audio?.volume ?? 0) === 0 ? (
                <VolumeX size={15} />
              ) : (
                <Volume2 size={15} className="text-burnished-brass" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={audio?.isMuted ? 0 : (audio?.volume ?? 0.35)}
              onChange={(e) => audio?.setVolume?.(parseFloat(e.target.value))}
              aria-label="Ambient volume"
              className="atelier-slider flex-1"
            />
            <span className="font-mono text-[10.5px] text-sand w-8 text-right shrink-0">
              {displayVolume}%
            </span>
          </div>

          {/* Section 3: Playlist & Song Picker */}
          <div className="px-3.5 py-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-sand/85 shrink-0">
                Playlist
              </span>
              {playlists.length > 1 ? (
                <select
                  aria-label="Choose playlist"
                  value={activePlaylist?.id || ''}
                  onChange={(e) => audio?.selectPlaylist?.(e.target.value, false)}
                  className="bg-espresso border border-outline-variant rounded-sm px-2 py-1 font-body text-[12px] text-parchment focus:border-burnished-brass outline-none max-w-[190px] truncate"
                >
                  {playlists.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.name} ({pl.tracks?.length || 0})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-mono text-[10.5px] text-burnished-brass truncate">
                  {activePlaylist?.name || 'None'}
                </span>
              )}
            </div>

            {tracks.length > 0 ? (
              <ul className="max-h-52 overflow-y-auto atelier-scroll flex flex-col gap-1 pr-0.5">
                {tracks.map((track) => {
                  const isActive = track.id === activeTrack?.id;
                  return (
                    <li key={track.id}>
                      <button
                        type="button"
                        onClick={() => audio?.selectTrack?.(track.id, activePlaylist.id, true)}
                        className={`w-full text-left px-2.5 py-2 rounded-sm border flex items-center gap-2.5 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-espresso border-burnished-brass/60 text-burnished-brass'
                            : 'bg-espresso/40 border-transparent hover:border-outline-variant hover:bg-espresso/75 text-parchment'
                        }`}
                      >
                        <Music
                          size={13}
                          className={`shrink-0 ${isActive ? 'text-burnished-brass' : 'text-sand/65'}`}
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`font-body text-[12.5px] leading-snug truncate ${
                              isActive ? 'text-burnished-brass font-medium' : 'text-parchment'
                            }`}
                          >
                            {track.title}
                          </p>
                          {track.artist && (
                            <p className="font-mono text-[10px] text-sand/75 truncate">
                              {track.artist}
                            </p>
                          )}
                        </div>
                        {isActive && isAudiblyPlaying && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-burnished-brass animate-pulse shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="py-4 px-2 text-center rounded-sm bg-espresso/40 border border-outline-variant/50">
                <p className="font-body text-[12px] text-sand">
                  No songs in this playlist yet. Add songs in Site Manager.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
