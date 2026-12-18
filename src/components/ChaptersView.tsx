import { ArrowRight, CheckCircle2, Film, Globe, Image as ImageIcon, Lock, Music } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  ABJAD_SYMBOLS,
  formatDuration,
  type Chapter,
  type DestinationType,
  type UserProgress,
} from '../types/puzzle';

interface ChaptersViewProps {
  chapters: Chapter[];
  activeChapterId: string;
  progressMap: Record<string, UserProgress>;
  isSignedIn: boolean;
  onSelectChapter: (chapter: Chapter) => void;
  onSignIn: () => void;
}

const DESTINATION_LABELS: Record<DestinationType, string> = {
  url: 'Webpage Link',
  audio: 'Audio Piece',
  video: 'Video Film',
  art: 'Artwork Plate',
};

function DestinationIcon({ type }: { type: DestinationType }) {
  if (type === 'audio') return <Music className="w-4 h-4 text-[#d4a656]" />;
  if (type === 'video') return <Film className="w-4 h-4 text-[#d4a656]" />;
  if (type === 'art') return <ImageIcon className="w-4 h-4 text-[#d4a656]" />;
  return <Globe className="w-4 h-4 text-[#d4a656]" />;
}

export function ChaptersView({
  chapters,
  activeChapterId,
  progressMap,
  isSignedIn,
  onSelectChapter,
  onSignIn,
}: ChaptersViewProps) {
  const completedCount = chapters.filter((c) => progressMap[c.id]?.status === 'completed').length;
  const pct = chapters.length > 0 ? Math.round((completedCount / chapters.length) * 100) : 0;

  return (
    <div className="h-full overflow-y-auto bg-[#0d0a07] px-4 sm:px-8 pt-20 pb-14">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#d4a656]/18">
          <div>
            <p className="text-xs text-[#d4a656] mb-1.5">Campaign Progression</p>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#f5ede0] tracking-wide">
              Lockbox Chapters
            </h1>
            <p className="text-sm text-[#b9a88e] mt-2 max-w-2xl">
              Each chapter configures a distinct historical metallic finish, secret Abjad combination, and unlocked destination asset.
            </p>
          </div>
          <div className="shrink-0 md:text-right">
            <div className="font-mono-tabular text-xl font-semibold text-[#ecc77d]">
              {completedCount} / {chapters.length} Solved ({pct}%)
            </div>
            <div className="w-48 h-1.5 bg-[#241b12] rounded-full overflow-hidden mt-2 md:ml-auto">
              <div
                className="h-full bg-[#d4a656] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        {!isSignedIn && (
          <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-4 rounded-lg bg-[#17120d] border border-[#d4a656]/25 text-sm">
            <span className="text-[#b9a88e]">
              Progress is currently saved on this device. Sign in to sync completions across devices.
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTap(680);
                onSignIn();
              }}
              className="px-4 py-2 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Sign In with Google
            </button>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {chapters.map((chapter) => {
            const prog = progressMap[chapter.id];
            const isCompleted = prog?.status === 'completed';
            const isActive = chapter.id === activeChapterId;

            return (
              <article
                key={chapter.id}
                className={`flex flex-col rounded-xl p-5 bg-[#15100b] border transition-colors ${
                  isActive
                    ? 'border-[#d4a656]/70'
                    : 'border-[#d4a656]/18 hover:border-[#d4a656]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#8b7b65] mb-3">
                  <span className="tabular-nums">
                    Chapter {chapter.order} · {chapter.difficulty} · {chapter.metalFinish}
                  </span>
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 text-[#ecc77d]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Solved
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#8b7b65]">
                      <Lock className="w-3.5 h-3.5" />
                      Sealed
                    </span>
                  )}
                </div>

                <h2 className="font-display text-xl font-semibold text-[#f5ede0] mb-1.5">
                  {chapter.title}
                </h2>
                <p className="text-sm text-[#b9a88e] leading-relaxed mb-4 flex-1">
                  {chapter.subtitle}
                </p>

                {/* Preview of the 4-dial Abjad seal if completed */}
                <div className="py-3 border-t border-white/5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-[#b9a88e]">
                    <DestinationIcon type={chapter.destinationType} />
                    <span>{DESTINATION_LABELS[chapter.destinationType]}</span>
                  </span>
                  {isCompleted && prog ? (
                    <span className="font-mono-tabular text-[#ecc77d]">
                      {prog.bestMoves} moves · {formatDuration(prog.bestTimeSec)}
                    </span>
                  ) : (
                    <span className="font-amiri text-sm text-[#8b7b65]">
                      {isCompleted
                        ? chapter.targetCombo.map((c) => ABJAD_SYMBOLS[c.outer].char).join(' · ')
                        : '4 Concentric Dials'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTap(720);
                    onSelectChapter(chapter);
                  }}
                  className={`mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07]'
                      : 'bg-[#211a13] hover:bg-[#2c2218] text-[#f5ede0] border border-[#d4a656]/28'
                  }`}
                >
                  <span>{isCompleted ? 'Replay Chapter' : isActive ? 'Continue Puzzle' : 'Open Chapter'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
