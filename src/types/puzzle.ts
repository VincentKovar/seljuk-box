export interface AbjadSymbol {
  index: number;
  char: string;
  val: number;
  name: string;
}

export const ABJAD_SYMBOLS: AbjadSymbol[] = [
  { index: 0, char: 'ا', val: 1, name: 'Alif' },
  { index: 1, char: 'ب', val: 2, name: 'Ba' },
  { index: 2, char: 'ج', val: 3, name: 'Jim' },
  { index: 3, char: 'د', val: 4, name: 'Dal' },
  { index: 4, char: 'ه', val: 5, name: 'Ha' },
  { index: 5, char: 'و', val: 6, name: 'Waw' },
  { index: 6, char: 'ز', val: 7, name: 'Zayn' },
  { index: 7, char: 'ح', val: 8, name: 'Haʼ' },
  { index: 8, char: 'ط', val: 9, name: 'Ta' },
  { index: 9, char: 'ي', val: 10, name: 'Ya' },
  { index: 10, char: 'ك', val: 20, name: 'Kaf' },
  { index: 11, char: 'ل', val: 30, name: 'Lam' },
  { index: 12, char: 'م', val: 40, name: 'Mim' },
  { index: 13, char: 'ن', val: 50, name: 'Nun' },
  { index: 14, char: 'س', val: 60, name: 'Sin' },
  { index: 15, char: 'ع', val: 70, name: 'Ayn' },
];

export const DIAL_LABELS = ['Dial I', 'Dial II', 'Dial III', 'Dial IV'] as const;
export const DIAL_POSITIONS = ['Top-Left', 'Top-Right', 'Bottom-Left', 'Bottom-Right'] as const;
export const ARABIC_DIAL_NUMERALS = ['١', '٢', '٣', '٤'] as const;

export type Difficulty = 'easy' | 'medium' | 'hard';
export type MetalFinish = 'brass' | 'bronze' | 'silver';
export type DestinationType = 'url' | 'audio' | 'video' | 'art';
export type CameraPreset = 'hero' | 'top' | 'side' | 'interior';
export type AppView = 'puzzle' | 'chapters' | 'designer' | 'analytics';

export interface DialPair {
  outer: number; // 0..15
  inner: number; // 0..15
}

export interface Chapter {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  historicalNote: string;
  hint: string;
  difficulty: Difficulty;
  metalFinish: MetalFinish;
  published: boolean;
  destinationType: DestinationType;
  destinationUrl: string;
  destinationTitle: string;
  destinationCaption: string;
  targetCombo: [DialPair, DialPair, DialPair, DialPair];
  initialCombo: [DialPair, DialPair, DialPair, DialPair];
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProgress {
  userId: string;
  chapterId: string;
  status: 'started' | 'completed';
  attempts: number;
  bestMoves: number;
  bestTimeSec: number;
  hintsUsed: number;
  autoSolved: boolean;
  completedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AnalyticsEventType =
  | 'chapter_started'
  | 'chapter_completed'
  | 'hint_used'
  | 'auto_solve_used';

export interface AnalyticsEvent {
  id?: string;
  userId: string;
  chapterId: string;
  eventType: AnalyticsEventType;
  moves: number;
  durationSec: number;
  hintsUsed: number;
  autoSolved: boolean;
  createdAt?: unknown;
}

export interface UploadedAsset {
  filename: string;
  url: string;
  size: number;
  createdAt: number;
  mediaType: 'audio' | 'video' | 'art';
}

export const ADMIN_EMAIL = 'vravok@gmail.com';

export const DEFAULT_CHAPTERS: Chapter[] = [
  {
    id: 'chapter-1-asturlabi',
    order: 1,
    title: 'The Asturlabi Seal',
    subtitle: 'Align the four double-ring Abjad dials dated 597 AH (1200 AD).',
    historicalNote:
      'Attributed to Muhammad ibn Hamid al-Asturlabi al-Isfahani, the surviving Seljuk brass casket combines inlaid silver calligraphy with eight notched locking cylinders offering 16⁸ permutations.',
    hint: 'Dial I: ه / ط · Dial II: ز / ا · Dial III: م / ح · Dial IV: ك / ن',
    difficulty: 'easy',
    metalFinish: 'brass',
    published: true,
    destinationType: 'url',
    destinationUrl: 'https://www.davidmus.dk/en/collections/islamic/materials/metal/art/1-1984',
    destinationTitle: 'The David Collection — Casket 1/1984',
    destinationCaption:
      'Proceed to the archival catalogue entry documenting the surviving 1200 AD brass and silver-inlaid combination casket from Isfahan.',
    targetCombo: [
      { outer: 4, inner: 8 },
      { outer: 6, inner: 0 },
      { outer: 12, inner: 7 },
      { outer: 10, inner: 13 },
    ],
    initialCombo: [
      { outer: 3, inner: 8 },
      { outer: 6, inner: 15 },
      { outer: 12, inner: 6 },
      { outer: 9, inner: 13 },
    ],
  },
  {
    id: 'chapter-2-echoes-isfahan',
    order: 2,
    title: 'Echoes of Isfahan',
    subtitle: 'Unlock a resonant Hijaz chamber chime composed for the second seal.',
    historicalNote:
      'Bronze-cast acoustic chambers inside Persian workshops tuned spring latches so the locksmith could hear each cylinder seat precisely in dim lamplight.',
    hint: 'Each outer ring sits one notch before Alif–Dal–Ha–Waw? Inspect the Cipher Key in the dock to verify exact glyphs.',
    difficulty: 'medium',
    metalFinish: 'bronze',
    published: true,
    destinationType: 'audio',
    destinationUrl: 'procedural://hijaz-chime',
    destinationTitle: 'Nocturne in Maqam Hijaz',
    destinationCaption:
      'An interactive acoustic piece synthesized live in the Hijaz scale, evoking bronze resonance and courtyard chimes.',
    targetCombo: [
      { outer: 0, inner: 12 },
      { outer: 3, inner: 7 },
      { outer: 9, inner: 2 },
      { outer: 14, inner: 5 },
    ],
    initialCombo: [
      { outer: 14, inner: 10 },
      { outer: 1, inner: 7 },
      { outer: 7, inner: 0 },
      { outer: 12, inner: 4 },
    ],
  },
  {
    id: 'chapter-3-chamber-of-stars',
    order: 3,
    title: 'Chamber of Stars',
    subtitle: 'Reveal the illuminated twelve-fold rosette hidden beneath the silver lid.',
    historicalNote:
      'Seljuk master geometricians built interlocking girih tilings using only compass and straightedge, projecting celestial symmetry directly onto brass caskets and glazed domes.',
    hint: 'Notice how the four corner bosses mirror four cardinal Abjad values: Alif, Ya, Mim, and Ayn.',
    difficulty: 'hard',
    metalFinish: 'silver',
    published: true,
    destinationType: 'art',
    destinationUrl: 'procedural://seljuk-rosette',
    destinationTitle: 'Twelve-Fold Girih Rosette Plate',
    destinationCaption:
      'High-resolution geometric study reconstructed from Seljuk brasswork and Kashan luster tile symmetry.',
    targetCombo: [
      { outer: 0, inner: 15 },
      { outer: 9, inner: 4 },
      { outer: 12, inner: 1 },
      { outer: 15, inner: 8 },
    ],
    initialCombo: [
      { outer: 13, inner: 12 },
      { outer: 6, inner: 2 },
      { outer: 10, inner: 14 },
      { outer: 11, inner: 5 },
    ],
  },
];

export const FINISH_OPTIONS: { id: MetalFinish; label: string; swatch: string }[] = [
  { id: 'brass', label: 'Brass', swatch: '#c8963e' },
  { id: 'bronze', label: 'Bronze', swatch: '#8b5e3c' },
  { id: 'silver', label: 'Silver', swatch: '#c3cbd6' },
];

export function sanitizeDestinationUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('procedural://')) return trimmed;
  if (trimmed.startsWith('/uploads/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatComboCode(combo: DialPair[]): string {
  return combo
    .map((pair) => `${pair.outer.toString(16).toUpperCase()}${pair.inner.toString(16).toUpperCase()}`)
    .join('-');
}

export function randomCombo(): [DialPair, DialPair, DialPair, DialPair] {
  return [
    { outer: Math.floor(Math.random() * 16), inner: Math.floor(Math.random() * 16) },
    { outer: Math.floor(Math.random() * 16), inner: Math.floor(Math.random() * 16) },
    { outer: Math.floor(Math.random() * 16), inner: Math.floor(Math.random() * 16) },
    { outer: Math.floor(Math.random() * 16), inner: Math.floor(Math.random() * 16) },
  ];
}
