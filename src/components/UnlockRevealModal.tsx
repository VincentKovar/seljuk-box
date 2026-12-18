import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Copy,
  Check,
  ExternalLink,
  Music,
  Play,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  formatDuration,
  sanitizeDestinationUrl,
  type Chapter,
} from '../types/puzzle';
import { ProceduralArtwork } from './ProceduralArtwork';

interface UnlockRevealModalProps {
  open: boolean;
  chapter: Chapter;
  nextChapter: Chapter | null;
  moves: number;
  durationSec: number;
  hintsUsed: number;
  autoSolved: boolean;
  onClose: () => void;
  onRelock: () => void;
  onNextChapter: (chapter: Chapter) => void;
}

export function UnlockRevealModal({
  open,
  chapter,
  nextChapter,
  moves,
  durationSec,
  hintsUsed,
  autoSolved,
  onClose,
  onRelock,
  onNextChapter,
}: UnlockRevealModalProps) {
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [isPlayingSynth, setIsPlayingSynth] = useState(false);

  const safeUrl = sanitizeDestinationUrl(chapter.destinationUrl);
  const isProceduralAudio = safeUrl.startsWith('procedural://') && chapter.destinationType === 'audio';
  const isProceduralArt = safeUrl.startsWith('procedural://') && chapter.destinationType === 'art';

  useEffect(() => {
    setImgFailed(false);
    setCopied(false);
    if (!open) {
      soundEngine.stopAmbientMelody();
      setIsPlayingSynth(false);
    }
  }, [open, chapter.id]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!safeUrl || safeUrl.startsWith('procedural://')) return;
    try {
      await navigator.clipboard.writeText(safeUrl);
      setCopied(true);
      soundEngine.playUiTap(820);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const toggleSynthAudio = () => {
    if (isPlayingSynth) {
      soundEngine.stopAmbientMelody();
      setIsPlayingSynth(false);
    } else {
      soundEngine.playUiTap(720);
      setIsPlayingSynth(true);
      soundEngine.startHijazMelody(() => setIsPlayingSynth(false));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070503]/85"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-modal-title"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-[#16110c] border border-[#d4a656]/45 p-6 shadow-2xl">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiTap(480);
            onClose();
          }}
          className="absolute top-4 right-4 p-2 rounded-lg text-[#b9a88e] hover:text-[#f5ede0] hover:bg-white/5 transition-colors cursor-pointer"
          aria-label="Close reveal"
        >
          <X className="w-5 h-5" />
        </button>

        <p className="text-xs text-[#d4a656] mb-1">
          Chapter {chapter.order} · Unlocked
        </p>
        <h2
          id="unlock-modal-title"
          className="font-display text-2xl sm:text-3xl font-semibold text-[#f5ede0] tracking-wide mb-2 pr-8"
        >
          {chapter.destinationTitle || chapter.title}
        </h2>
        <p className="text-sm text-[#b9a88e] leading-relaxed mb-5">
          {chapter.destinationCaption || chapter.subtitle}
        </p>

        {/* Completion stats bar (unboxed hairline typography) */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3 mb-5 border-y border-[#d4a656]/18 text-xs text-[#b9a88e]">
          <span>
            Moves <strong className="font-mono-tabular text-[#f5ede0] ml-1">{moves}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Time <strong className="font-mono-tabular text-[#f5ede0] ml-1">{formatDuration(durationSec)}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Hints <strong className="font-mono-tabular text-[#f5ede0] ml-1">{hintsUsed}</strong>
          </span>
          {autoSolved && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#d4a656]">Auto-solved</span>
            </>
          )}
        </div>

        {/* Media Destination Viewer */}
        <div className="mb-6">
          {chapter.destinationType === 'art' && (
            <div className="space-y-3">
              {!isProceduralArt && safeUrl && !imgFailed ? (
                <img
                  src={safeUrl}
                  alt={chapter.destinationTitle || 'Unlocked artwork'}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full max-h-[380px] object-contain rounded-lg bg-[#0b0806] border border-[#d4a656]/25"
                />
              ) : (
                <ProceduralArtwork title={chapter.destinationTitle} />
              )}
            </div>
          )}

          {chapter.destinationType === 'audio' && (
            <div className="p-5 rounded-lg bg-[#0f0b08] border border-[#d4a656]/25">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-lg bg-[#241b12] border border-[#d4a656]/35 flex items-center justify-center shrink-0">
                    <Music className="w-5 h-5 text-[#ecc77d]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#f5ede0] truncate">
                      {chapter.destinationTitle || 'Audio Reward'}
                    </div>
                    <div className="text-xs text-[#8b7b65]">
                      {isProceduralAudio ? 'Synthesized Maqam Hijaz performance' : 'Chapter audio file'}
                    </div>
                  </div>
                </div>
                {isProceduralAudio && (
                  <button
                    type="button"
                    onClick={toggleSynthAudio}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isPlayingSynth ? (
                      <>
                        <Square className="w-4 h-4 fill-current" />
                        <span>Stop Audio</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>Play Audio</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              {!isProceduralAudio && safeUrl && (
                <audio controls src={safeUrl} className="w-full mt-4" preload="metadata">
                  Your browser does not support audio playback.
                </audio>
              )}
            </div>
          )}

          {chapter.destinationType === 'video' && (
            <div className="rounded-lg overflow-hidden bg-[#0b0806] border border-[#d4a656]/25">
              {safeUrl && !safeUrl.startsWith('procedural://') ? (
                <video controls playsInline src={safeUrl} className="w-full max-h-[380px]">
                  Your browser does not support video playback.
                </video>
              ) : (
                <div className="p-8 text-center text-sm text-[#8b7b65]">
                  No video file or URL has been assigned to this chapter yet.
                </div>
              )}
            </div>
          )}

          {chapter.destinationType === 'url' && (
            <div className="p-4 rounded-lg bg-[#0f0b08] border border-[#d4a656]/25 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[#8b7b65] mb-1">Destination Webpage</div>
                <div className="font-mono-tabular text-xs text-[#ecc77d] break-all">
                  {safeUrl || 'No destination URL configured'}
                </div>
              </div>
              {safeUrl && !safeUrl.startsWith('procedural://') && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4a656]/35 text-[#f5ede0] hover:bg-white/5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#ecc77d]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>Open Page</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playScramble();
              onRelock();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#d4a656]/30 text-[#f5ede0] hover:bg-white/5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Replay Chapter</span>
          </button>

          {nextChapter ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTap(760);
                onNextChapter(nextChapter);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Next: {nextChapter.title}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTap(620);
                onClose();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Inspect Open Box</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
