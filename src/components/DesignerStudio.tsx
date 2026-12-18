import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Database,
  ExternalLink,
  Film,
  Globe,
  Image as ImageIcon,
  Music,
  Plus,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { removeChapter, saveChapter, seedStarterChapters } from '../lib/storage';
import {
  ABJAD_SYMBOLS,
  DIAL_LABELS,
  FINISH_OPTIONS,
  randomCombo,
  sanitizeDestinationUrl,
  type Chapter,
  type DestinationType,
  type Difficulty,
  type MetalFinish,
  type UploadedAsset,
} from '../types/puzzle';
import { ProceduralArtwork } from './ProceduralArtwork';

interface DesignerStudioProps {
  chapters: Chapter[];
  user: User | null;
  isAdmin: boolean;
  onRefreshChapters: () => Promise<void>;
  onOpenChapterInPuzzle: (chapter: Chapter) => void;
  onSignIn: () => void;
}

function createEmptyChapter(nextOrder: number): Chapter {
  const id = `chapter-${nextOrder}-${Date.now().toString(36).slice(-4)}`;
  return {
    id,
    order: nextOrder,
    title: `Chapter ${nextOrder}: New Seal`,
    subtitle: 'Align the four double-ring Abjad dials to unlock this destination.',
    historicalNote: '',
    hint: '',
    difficulty: 'medium',
    metalFinish: 'brass',
    published: true,
    destinationType: 'url',
    destinationUrl: '',
    destinationTitle: '',
    destinationCaption: '',
    targetCombo: randomCombo(),
    initialCombo: randomCombo(),
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DesignerStudio({
  chapters,
  user,
  isAdmin,
  onRefreshChapters,
  onOpenChapterInPuzzle,
  onSignIn,
}: DesignerStudioProps) {
  const [selectedId, setSelectedId] = useState<string>(chapters[0]?.id || '');
  const [draft, setDraft] = useState<Chapter>(() => chapters[0] || createEmptyChapter(1));
  const [isNewDraft, setIsNewDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [assets, setAssets] = useState<UploadedAsset[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isNewDraft && chapters.length > 0) {
      const match = chapters.find((c) => c.id === selectedId);
      if (match) {
        setDraft(structuredClone(match));
      } else {
        setSelectedId(chapters[0].id);
        setDraft(structuredClone(chapters[0]));
      }
    }
  }, [chapters, selectedId, isNewDraft]);

  const loadAssets = async () => {
    try {
      const res = await fetch('/api/uploads');
      if (!res.ok) return;
      const data = (await res.json()) as { files?: UploadedAsset[] };
      setAssets(data.files || []);
    } catch {
      // ignore offline list error
    }
  };

  useEffect(() => {
    loadAssets();
  }, []);

  if (!user) {
    return (
      <div className="h-full overflow-y-auto bg-[#0d0a07] px-4 pt-24 pb-16 flex items-start justify-center">
        <div className="max-w-lg w-full rounded-xl bg-[#16110c] border border-[#d4a656]/30 p-8 text-center">
          <p className="text-xs text-[#d4a656] mb-2">Puzzle Designer Studio</p>
          <h1 className="font-display text-2xl font-semibold text-[#f5ede0] mb-3">
            Sign In to Manage Chapters
          </h1>
          <p className="text-sm text-[#b9a88e] leading-relaxed mb-6">
            Authenticate with your administrator Google account to create new lockbox chapters, set secret Abjad combinations, and upload audio, video, or artwork destinations.
          </p>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTap(680);
              onSignIn();
            }}
            className="px-5 py-2.5 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-sm font-semibold transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="h-full overflow-y-auto bg-[#0d0a07] px-4 pt-24 pb-16 flex items-start justify-center">
        <div className="max-w-lg w-full rounded-xl bg-[#16110c] border border-[#d4a656]/30 p-8 text-center">
          <p className="text-xs text-[#d4a656] mb-2">Restricted Access</p>
          <h1 className="font-display text-2xl font-semibold text-[#f5ede0] mb-3">
            Administrator Role Required
          </h1>
          <p className="text-sm text-[#b9a88e] leading-relaxed">
            You are signed in as <span className="text-[#f5ede0]">{user.email}</span>. Only authorized puzzle designers can publish or modify lockbox chapters and destinations.
          </p>
        </div>
      </div>
    );
  }

  const handleSelectChapter = (chapter: Chapter) => {
    soundEngine.playUiTap(620);
    setSelectedId(chapter.id);
    setDraft(structuredClone(chapter));
    setIsNewDraft(false);
    setNotice(null);
  };

  const handleCreateNew = () => {
    soundEngine.playUiTap(760);
    const nextOrder = chapters.length > 0 ? Math.max(...chapters.map((c) => c.order)) + 1 : 1;
    const blank = createEmptyChapter(nextOrder);
    setSelectedId(blank.id);
    setDraft(blank);
    setIsNewDraft(true);
    setNotice(null);
  };

  const handleSave = async () => {
    if (!draft.title.trim()) {
      setNotice({ kind: 'error', text: 'Please enter a chapter title.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await saveChapter(draft, user, isNewDraft);
      soundEngine.playUiTap(860);
      setIsNewDraft(false);
      await onRefreshChapters();
      setNotice({ kind: 'ok', text: `Saved "${draft.title}" to the live database.` });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Failed to save chapter.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isNewDraft) {
      if (chapters[0]) handleSelectChapter(chapters[0]);
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await removeChapter(draft.id);
      soundEngine.playUiTap(420);
      await onRefreshChapters();
      setNotice({ kind: 'ok', text: 'Chapter deleted.' });
      setIsNewDraft(false);
    } catch (error) {
      setNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Failed to delete chapter.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSeedStarters = async () => {
    setSeeding(true);
    setNotice(null);
    try {
      await seedStarterChapters(user);
      await onRefreshChapters();
      soundEngine.playUnlockSequence();
      setNotice({ kind: 'ok', text: 'Loaded 3 starter chapters into Firestore.' });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not seed starter chapters.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    setNotice(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: form,
      });
      const data = (await res.json()) as {
        error?: string;
        url?: string;
        mediaType?: 'audio' | 'video' | 'art';
        originalName?: string;
      };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Upload failed.');
      }
      setDraft((prev) => ({
        ...prev,
        destinationType: data.mediaType || prev.destinationType,
        destinationUrl: data.url!,
        destinationTitle: prev.destinationTitle || data.originalName?.replace(/\.[^/.]+$/, '') || prev.title,
      }));
      soundEngine.playUiTap(880);
      setNotice({ kind: 'ok', text: `Uploaded ${data.originalName || 'asset'} and attached to chapter.` });
      await loadAssets();
    } catch (error) {
      setNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'File upload failed.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  };

  const handleDeleteAsset = async (filename: string) => {
    try {
      await fetch(`/api/uploads/${encodeURIComponent(filename)}`, { method: 'DELETE' });
      soundEngine.playUiTap(420);
      await loadAssets();
    } catch {
      // ignore delete error
    }
  };

  const safePreviewUrl = sanitizeDestinationUrl(draft.destinationUrl);

  const updateCombo = (
    field: 'targetCombo' | 'initialCombo',
    dialIdx: number,
    ring: 'outer' | 'inner',
    val: number,
  ) => {
    setDraft((prev) => {
      const next = prev[field].map((p) => ({ ...p })) as Chapter['targetCombo'];
      next[dialIdx][ring] = val;
      return { ...prev, [field]: next };
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0d0a07] px-4 sm:px-8 pt-20 pb-16">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#d4a656]/18">
          <div>
            <p className="text-xs text-[#d4a656] mb-1.5">Puzzle Designer Studio</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#f5ede0] tracking-wide">
              Chapters &amp; Destination Manager
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSeedStarters}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d4a656]/30 text-[#f5ede0] hover:bg-white/5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Seeding...' : 'Load Starter Chapters'}</span>
            </button>
            <button
              type="button"
              onClick={handleCreateNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Chapter</span>
            </button>
          </div>
        </div>

        {notice && (
          <div
            className={`mt-5 px-4 py-3 rounded-lg text-sm border ${
              notice.kind === 'ok'
                ? 'bg-[#1a180e] border-[#d4a656]/45 text-[#ecc77d]'
                : 'bg-[#211110] border-red-500/40 text-red-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="mt-7 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
          {/* Chapter List Rail */}
          <aside className="rounded-xl bg-[#15100b] border border-[#d4a656]/18 p-3 space-y-1.5">
            <div className="px-2 py-1 text-xs text-[#8b7b65]">
              All Chapters ({chapters.length})
            </div>
            {chapters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSelectChapter(ch)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  !isNewDraft && selectedId === ch.id
                    ? 'bg-[#261c12] text-[#f5ede0] border border-[#d4a656]/45'
                    : 'text-[#b9a88e] hover:bg-white/5 border border-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#8b7b65] mb-0.5">
                  <span className="tabular-nums">Chapter {ch.order}</span>
                  <span>{ch.published ? 'Live' : 'Draft'}</span>
                </div>
                <div className="text-sm font-medium truncate">{ch.title}</div>
                <div className="text-xs text-[#8b7b65] mt-0.5">{ch.destinationType.toUpperCase()}</div>
              </button>
            ))}
            {isNewDraft && (
              <div className="px-3 py-2.5 rounded-lg bg-[#261c12] text-[#ecc77d] border border-[#d4a656]/45 text-sm font-medium">
                New Chapter (Unsaved)
              </div>
            )}
          </aside>

          {/* Chapter Editor Form */}
          <div className="rounded-xl bg-[#15100b] border border-[#d4a656]/18 p-5 sm:p-7 space-y-7">
            {/* Section 1: Metadata */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-semibold text-[#f5ede0]">
                  Chapter Details
                </h2>
                <label className="inline-flex items-center gap-2 text-xs text-[#f5ede0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.published}
                    onChange={(e) => setDraft({ ...draft, published: e.target.checked })}
                    className="accent-[#d4a656] w-4 h-4"
                  />
                  <span>Published for players</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-3">
                  <label className="block text-xs text-[#b9a88e] mb-1.5">Title</label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm text-[#f5ede0] focus:outline-none focus:border-[#d4a656]"
                    maxLength={120}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#b9a88e] mb-1.5">Order</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={draft.order}
                    onChange={(e) => setDraft({ ...draft, order: Number(e.target.value) || 1 })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm font-mono-tabular text-[#f5ede0] focus:outline-none focus:border-[#d4a656]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#b9a88e] mb-1.5">Short Prompt / Subtitle</label>
                <input
                  type="text"
                  value={draft.subtitle}
                  onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm text-[#f5ede0] focus:outline-none focus:border-[#d4a656]"
                  maxLength={220}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#b9a88e] mb-1.5">Difficulty</label>
                  <select
                    value={draft.difficulty}
                    onChange={(e) => setDraft({ ...draft, difficulty: e.target.value as Difficulty })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm text-[#f5ede0] focus:outline-none focus:border-[#d4a656]"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#b9a88e] mb-1.5">Casket Metal Finish</label>
                  <div className="flex items-center gap-2">
                    {FINISH_OPTIONS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setDraft({ ...draft, metalFinish: f.id as MetalFinish })}
                        className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          draft.metalFinish === f.id
                            ? 'bg-[#261c12] border-[#d4a656] text-[#f5ede0]'
                            : 'bg-[#0d0a07] border-[#d4a656]/20 text-[#b9a88e]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: f.swatch }}
                        />
                        <span>{f.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#b9a88e] mb-1.5">Hint Text</label>
                <input
                  type="text"
                  value={draft.hint}
                  onChange={(e) => setDraft({ ...draft, hint: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm text-[#f5ede0] focus:outline-none focus:border-[#d4a656]"
                  maxLength={300}
                />
              </div>

              <div>
                <label className="block text-xs text-[#b9a88e] mb-1.5">Historical Note</label>
                <textarea
                  rows={2}
                  value={draft.historicalNote}
                  onChange={(e) => setDraft({ ...draft, historicalNote: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm text-[#f5ede0] focus:outline-none focus:border-[#d4a656]"
                  maxLength={800}
                />
              </div>
            </div>

            {/* Section 2: Secret 4-Dial Combination */}
            <div className="pt-6 border-t border-[#d4a656]/18 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#f5ede0]">
                    Combination Dials
                  </h2>
                  <p className="text-xs text-[#8b7b65]">
                    Select target Abjad letters and scrambled starting positions for all 8 rings.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playScramble();
                      setDraft({ ...draft, initialCombo: randomCombo() });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4a656]/28 text-xs text-[#f5ede0] hover:bg-white/5 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Scramble Start</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTap(720);
                      setDraft({ ...draft, targetCombo: randomCombo() });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4a656]/28 text-xs text-[#ecc77d] hover:bg-white/5 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Randomize Target</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {DIAL_LABELS.map((label, dIdx) => (
                  <div
                    key={label}
                    className="rounded-lg bg-[#0d0a07] border border-[#d4a656]/20 p-3 space-y-2.5"
                  >
                    <div className="text-xs font-medium text-[#ecc77d]">{label}</div>
                    <div>
                      <div className="text-[11px] text-[#8b7b65] mb-1">Target Outer / Inner</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label={`${label} target outer`}
                          value={draft.targetCombo[dIdx].outer}
                          onChange={(e) =>
                            updateCombo('targetCombo', dIdx, 'outer', Number(e.target.value))
                          }
                          className="px-2 py-1.5 rounded bg-[#18120d] border border-[#d4a656]/30 text-sm text-[#f5ede0]"
                        >
                          {ABJAD_SYMBOLS.map((sym) => (
                            <option key={sym.index} value={sym.index}>
                              {sym.char} ({sym.name})
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`${label} target inner`}
                          value={draft.targetCombo[dIdx].inner}
                          onChange={(e) =>
                            updateCombo('targetCombo', dIdx, 'inner', Number(e.target.value))
                          }
                          className="px-2 py-1.5 rounded bg-[#18120d] border border-[#d4a656]/30 text-sm text-[#f5ede0]"
                        >
                          {ABJAD_SYMBOLS.map((sym) => (
                            <option key={sym.index} value={sym.index}>
                              {sym.char} ({sym.name})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#8b7b65] mb-1">Start Outer / Inner</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label={`${label} start outer`}
                          value={draft.initialCombo[dIdx].outer}
                          onChange={(e) =>
                            updateCombo('initialCombo', dIdx, 'outer', Number(e.target.value))
                          }
                          className="px-2 py-1.5 rounded bg-[#14100c] border border-white/10 text-sm text-[#b9a88e]"
                        >
                          {ABJAD_SYMBOLS.map((sym) => (
                            <option key={sym.index} value={sym.index}>
                              {sym.char} ({sym.name})
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`${label} start inner`}
                          value={draft.initialCombo[dIdx].inner}
                          onChange={(e) =>
                            updateCombo('initialCombo', dIdx, 'inner', Number(e.target.value))
                          }
                          className="px-2 py-1.5 rounded bg-[#14100c] border border-white/10 text-sm text-[#b9a88e]"
                        >
                          {ABJAD_SYMBOLS.map((sym) => (
                            <option key={sym.index} value={sym.index}>
                              {sym.char} ({sym.name})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 3: Destination URL or Media Upload */}
            <div className="pt-6 border-t border-[#d4a656]/18 space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#f5ede0]">
                Unlock Destination
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'url', label: 'Webpage URL', Icon: Globe },
                    { id: 'audio', label: 'Audio File', Icon: Music },
                    { id: 'video', label: 'Video File', Icon: Film },
                    { id: 'art', label: 'Artwork / Image', Icon: ImageIcon },
                  ] as Array<{ id: DestinationType; label: string; Icon: typeof Globe }>
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTap(640);
                      setDraft({ ...draft, destinationType: id });
                    }}
                    className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      draft.destinationType === id
                        ? 'bg-[#261c12] border-[#d4a656] text-[#ecc77d]'
                        : 'bg-[#0d0a07] border-[#d4a656]/20 text-[#b9a88e]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="whitespace-nowrap">{label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#b9a88e] mb-1.5">Destination Title</label>
                  <input
                    type="text"
                    value={draft.destinationTitle}
                    onChange={(e) => setDraft({ ...draft, destinationTitle: e.target.value })}
                    placeholder="Shown upon unlocking"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm text-[#f5ede0] focus:outline-none focus:border-[#d4a656]"
                    maxLength={160}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#b9a88e] mb-1.5">
                    Destination URL or Uploaded Path
                  </label>
                  <input
                    type="text"
                    value={draft.destinationUrl}
                    onChange={(e) => setDraft({ ...draft, destinationUrl: e.target.value })}
                    placeholder="https://... or upload a file below"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm font-mono-tabular text-[#ecc77d] focus:outline-none focus:border-[#d4a656]"
                    maxLength={1000}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#b9a88e] mb-1.5">Reveal Caption</label>
                <textarea
                  rows={2}
                  value={draft.destinationCaption}
                  onChange={(e) => setDraft({ ...draft, destinationCaption: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/28 text-sm text-[#f5ede0] focus:outline-none focus:border-[#d4a656]"
                  maxLength={600}
                />
              </div>

              {/* Drag-and-Drop File Uploader */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`rounded-xl border border-dashed p-5 text-center transition-colors ${
                  dragActive
                    ? 'border-[#d4a656] bg-[#241b11]'
                    : 'border-[#d4a656]/35 bg-[#0f0b08]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,audio/*,video/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Upload className="w-6 h-6 text-[#d4a656] mx-auto mb-2" />
                <p className="text-sm text-[#f5ede0] mb-1">
                  {uploading
                    ? 'Uploading media asset...'
                    : 'Upload audio, video, or artwork file (up to 25 MB)'}
                </p>
                <p className="text-xs text-[#8b7b65] mb-3">
                  Supports MP3, WAV, OGG, MP4, WebM, PNG, JPG, WebP, and SVG.
                </p>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-lg border border-[#d4a656]/40 text-xs font-medium text-[#ecc77d] hover:bg-white/5 cursor-pointer disabled:opacity-50"
                >
                  Choose File
                </button>
              </div>

              {/* Uploaded Library Quick Picker */}
              {assets.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs text-[#8b7b65]">Uploaded Media Library</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                    {assets.map((asset) => (
                      <div
                        key={asset.filename}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0d0a07] border border-white/10 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiTap(680);
                            setDraft((prev) => ({
                              ...prev,
                              destinationType: asset.mediaType,
                              destinationUrl: asset.url,
                            }));
                          }}
                          className="text-left min-w-0 flex-1 hover:text-[#ecc77d] cursor-pointer"
                        >
                          <div className="truncate text-[#f5ede0]">{asset.filename}</div>
                          <div className="text-[#8b7b65]">
                            {asset.mediaType} · {formatBytes(asset.size)}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAsset(asset.filename)}
                          className="p-1.5 text-[#8b7b65] hover:text-red-300 cursor-pointer"
                          aria-label={`Delete ${asset.filename}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Destination Preview */}
              {safePreviewUrl && (
                <div className="p-4 rounded-lg bg-[#0d0a07] border border-white/10 space-y-2">
                  <div className="text-xs text-[#8b7b65]">Live Preview</div>
                  {draft.destinationType === 'art' &&
                    (safePreviewUrl.startsWith('procedural://') ? (
                      <ProceduralArtwork title={draft.destinationTitle} className="max-h-56" />
                    ) : (
                      <img
                        src={safePreviewUrl}
                        alt={draft.destinationTitle || 'Destination preview'}
                        referrerPolicy="no-referrer"
                        className="max-h-48 rounded-lg object-contain"
                      />
                    ))}
                  {draft.destinationType === 'audio' &&
                    !safePreviewUrl.startsWith('procedural://') && (
                      <audio controls src={safePreviewUrl} className="w-full" />
                    )}
                  {draft.destinationType === 'audio' &&
                    safePreviewUrl.startsWith('procedural://') && (
                      <div className="text-xs text-[#ecc77d]">
                        Uses built-in synthesized Maqam Hijaz performance.
                      </div>
                    )}
                  {draft.destinationType === 'video' &&
                    !safePreviewUrl.startsWith('procedural://') && (
                      <video controls src={safePreviewUrl} className="max-h-48 rounded-lg" />
                    )}
                  {draft.destinationType === 'url' && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tabular text-[#ecc77d] truncate">
                        {safePreviewUrl}
                      </span>
                      <a
                        href={safePreviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#f5ede0] hover:text-[#ecc77d] whitespace-nowrap"
                      >
                        Test <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Save / Delete / Test Bar */}
            <div className="pt-5 border-t border-[#d4a656]/18 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-500/30 text-red-200 hover:bg-red-950/40 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isNewDraft ? 'Discard' : 'Delete Chapter'}</span>
                </button>
                {!isNewDraft && (
                  <button
                    type="button"
                    onClick={() => onOpenChapterInPuzzle(draft)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d4a656]/30 text-[#f5ede0] hover:bg-white/5 text-xs font-medium cursor-pointer"
                  >
                    <span>Test in 3D</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Chapter'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
