import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  KeyRound,
  LogOut,
  RotateCcw,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { ChaptersView } from './components/ChaptersView';
import { DesignerStudio } from './components/DesignerStudio';
import { SeljukCanvas, type LockState } from './components/SeljukCanvas';
import { UnlockRevealModal } from './components/UnlockRevealModal';
import { auth, signInWithGoogle, signOutUser, testConnection } from './lib/firebase';
import {
  checkAdminStatus,
  fetchChapters,
  fetchUserProgress,
  isUserAdmin,
  loadLocalProgress,
  recordAnalyticsEvent,
  recordChapterProgress,
  saveLocalProgress,
  syncUserProfile,
} from './lib/storage';
import {
  ABJAD_SYMBOLS,
  DEFAULT_CHAPTERS,
  DIAL_LABELS,
  FINISH_OPTIONS,
  formatDuration,
  randomCombo,
  type AppView,
  type CameraPreset,
  type Chapter,
  type DialPair,
  type MetalFinish,
  type UserProgress,
} from './types/puzzle';

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0d0a07] text-[#f5ede0] p-6">
          <div className="max-w-md w-full rounded-xl bg-[#16110c] border border-[#d4a656]/35 p-6 text-center">
            <h1 className="font-display text-xl font-semibold text-[#ecc77d] mb-2">
              Something went wrong
            </h1>
            <p className="text-xs text-[#b9a88e] mb-4 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#d4a656] text-[#140e07] text-sm font-semibold cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function cloneCombo(combo: [DialPair, DialPair, DialPair, DialPair]): [DialPair, DialPair, DialPair, DialPair] {
  return combo.map((p) => ({ outer: p.outer, inner: p.inner })) as [DialPair, DialPair, DialPair, DialPair];
}

function PuzzleWorkspace() {
  const [view, setView] = useState<AppView>('puzzle');
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [chapters, setChapters] = useState<Chapter[]>(DEFAULT_CHAPTERS);
  const [activeChapterId, setActiveChapterId] = useState<string>(DEFAULT_CHAPTERS[0].id);
  const [progressMap, setProgressMap] = useState<Record<string, UserProgress>>(() => loadLocalProgress());

  const activeChapter = useMemo(() => {
    return chapters.find((c) => c.id === activeChapterId) || chapters[0] || DEFAULT_CHAPTERS[0];
  }, [chapters, activeChapterId]);

  const [currentCombo, setCurrentCombo] = useState<[DialPair, DialPair, DialPair, DialPair]>(() =>
    cloneCombo(DEFAULT_CHAPTERS[0].initialCombo),
  );
  const [metalFinish, setMetalFinish] = useState<MetalFinish>(DEFAULT_CHAPTERS[0].metalFinish);
  const [lockState, setLockState] = useState<LockState>('locked');
  const isUnlocked = lockState === 'open';
  const [revealOpen, setRevealOpen] = useState(false);

  const [selectedDial, setSelectedDial] = useState(0);
  const [selectedRing, setSelectedRing] = useState<'outer' | 'inner'>('outer');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [presetTrigger, setPresetTrigger] = useState(0);

  const [dockOpen, setDockOpen] = useState(true);
  const [showKey, setShowKey] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [moves, setMoves] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [autoSolved, setAutoSolved] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const sessionStartRef = useRef<number>(Date.now());
  const autoSolveTimerRef = useRef<number | null>(null);
  const unlockModalTimerRef = useRef<number | null>(null);
  const hasRecordedStartRef = useRef<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const nextChapter = useMemo(() => {
    const idx = chapters.findIndex((c) => c.id === activeChapter.id);
    return idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : null;
  }, [chapters, activeChapter.id]);

  const alignedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 4; i++) {
      if (currentCombo[i].outer === activeChapter.targetCombo[i].outer) count++;
      if (currentCombo[i].inner === activeChapter.targetCombo[i].inner) count++;
    }
    return count;
  }, [currentCombo, activeChapter.targetCombo]);

  // Load chapters from Firestore (gracefully falling back to built-in starter chapters if empty)
  const refreshChapters = useCallback(async (adminFlag = isAdmin) => {
    try {
      const remote = await fetchChapters(adminFlag);
      if (remote.length > 0) {
        setChapters(remote);
        setActiveChapterId((prev) => (remote.some((c) => c.id === prev) ? prev : remote[0].id));
      } else {
        setChapters(DEFAULT_CHAPTERS);
      }
    } catch {
      // Keep starter chapters visible even before rules/indexes or seeding
      setChapters(DEFAULT_CHAPTERS);
    }
  }, [isAdmin]);

  // Boot Firebase connectivity check & auth subscription
  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const admin = isUserAdmin(nextUser) || (await checkAdminStatus(nextUser));
        setIsAdmin(admin);
        try {
          await syncUserProfile(nextUser);
          const remoteProgress = await fetchUserProgress(nextUser.uid);
          const merged = { ...loadLocalProgress(), ...remoteProgress };
          setProgressMap(merged);
          saveLocalProgress(merged);
        } catch {
          // ignore initial sync warning
        }
        await refreshChapters(admin);
      } else {
        setIsAdmin(false);
        await refreshChapters(false);
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live timer while puzzle is locked
  useEffect(() => {
    if (lockState !== 'locked' || view !== 'puzzle') return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - sessionStartRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [lockState, view, activeChapter.id]);

  // Keyboard shortcut: H to toggle bottom control dock, Arrow keys to step selected dial ring
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const clearTimers = () => {
    if (autoSolveTimerRef.current !== null) {
      window.clearInterval(autoSolveTimerRef.current);
      autoSolveTimerRef.current = null;
    }
    if (unlockModalTimerRef.current !== null) {
      window.clearTimeout(unlockModalTimerRef.current);
      unlockModalTimerRef.current = null;
    }
  };

  useEffect(() => () => clearTimers(), []);

  const loadChapter = useCallback((chapter: Chapter) => {
    clearTimers();
    soundEngine.stopAmbientMelody();
    setActiveChapterId(chapter.id);
    setCurrentCombo(cloneCombo(chapter.initialCombo));
    setMetalFinish(chapter.metalFinish);
    setLockState('locked');
    setRevealOpen(false);
    setMoves(0);
    setHintsUsed(0);
    setAutoSolved(false);
    setElapsedSec(0);
    setShowKey(false);
    sessionStartRef.current = Date.now();
    setCameraPreset('hero');
    setPresetTrigger((n) => n + 1);
    setView('puzzle');

    // Record chapter start event once per switch if signed in & chapter exists in Firestore
    if (user && hasRecordedStartRef.current !== chapter.id) {
      hasRecordedStartRef.current = chapter.id;
      recordChapterProgress(user, chapter.id, {
        completed: false,
        moves: 0,
        durationSec: 0,
        hintsUsed: 0,
        autoSolved: false,
      }).catch(() => {});
      recordAnalyticsEvent(user, chapter.id, 'chapter_started', {
        moves: 0,
        durationSec: 0,
        hintsUsed: 0,
        autoSolved: false,
      }).catch(() => {});
    }
  }, [user]);

  // Called when all 8 rings align: illuminates the blue center gem and awaits user push
  const handlePuzzleSolved = useCallback(
    (finalMoves: number, finalHints: number, usedAutoSolve: boolean) => {
      const durationSec = Math.max(1, (Date.now() - sessionStartRef.current) / 1000);
      setElapsedSec(Math.round(durationSec));
      setLockState('ready_to_open');
      soundEngine.playSolvedReadyCue();

      // Update local progress immediately upon solving
      const prev = progressMap[activeChapter.id];
      const updatedEntry: UserProgress = {
        userId: user?.uid || 'guest',
        chapterId: activeChapter.id,
        status: 'completed',
        attempts: (prev?.attempts || 0) + 1,
        bestMoves:
          prev && prev.bestMoves > 0 ? Math.min(prev.bestMoves, finalMoves) : finalMoves,
        bestTimeSec:
          prev && prev.bestTimeSec > 0 ? Math.min(prev.bestTimeSec, durationSec) : durationSec,
        hintsUsed: Math.max(prev?.hintsUsed || 0, finalHints),
        autoSolved: Boolean(prev?.autoSolved || usedAutoSolve),
      };
      const nextMap = { ...progressMap, [activeChapter.id]: updatedEntry };
      setProgressMap(nextMap);
      saveLocalProgress(nextMap);

      // Persist to Firestore if signed in
      if (user) {
        recordChapterProgress(user, activeChapter.id, {
          completed: true,
          moves: finalMoves,
          durationSec,
          hintsUsed: finalHints,
          autoSolved: usedAutoSolve,
        }).catch(() => {});
        recordAnalyticsEvent(user, activeChapter.id, 'chapter_completed', {
          moves: finalMoves,
          durationSec,
          hintsUsed: finalHints,
          autoSolved: usedAutoSolve,
        }).catch(() => {});
      }
    },
    [activeChapter.id, progressMap, user],
  );

  // Triggered strictly by explicit user push on the illuminated blue center gem
  // (acts as a clean user-gesture permission signal for audio/video playback or navigation)
  const handlePressCenterGem = useCallback(() => {
    if (lockState !== 'ready_to_open') return;
    soundEngine.playGemPress();
    setLockState('open');
    window.setTimeout(() => {
      soundEngine.playUnlockSequence();
    }, 90);
    // Allow hinged lid to swing open cleanly before presenting destination reveal
    unlockModalTimerRef.current = window.setTimeout(() => {
      setRevealOpen(true);
    }, 1550);
  }, [lockState]);

  const comboRef = useRef(currentCombo);
  comboRef.current = currentCombo;
  const movesRef = useRef(moves);
  movesRef.current = moves;
  const hintsRef = useRef(hintsUsed);
  hintsRef.current = hintsUsed;
  const autoSolvedRef = useRef(autoSolved);
  autoSolvedRef.current = autoSolved;

  const rotateRing = useCallback(
    (dialIndex: number, ringType: 'outer' | 'inner', step: 1 | -1, fromAuto = false) => {
      if (lockState !== 'locked') return;
      const next = cloneCombo(comboRef.current);
      const val = (next[dialIndex][ringType] + step + 16) % 16;
      next[dialIndex][ringType] = val;

      const target = activeChapter.targetCombo[dialIndex];
      const isAligned = val === target[ringType];
      const pairComplete =
        next[dialIndex].outer === target.outer && next[dialIndex].inner === target.inner;
      soundEngine.playRingClick(ringType, isAligned, pairComplete);

      const nextMoves = movesRef.current + 1;
      comboRef.current = next;
      movesRef.current = nextMoves;
      setCurrentCombo(next);
      setMoves(nextMoves);

      const allMatched = next.every(
        (pair, idx) =>
          pair.outer === activeChapter.targetCombo[idx].outer &&
          pair.inner === activeChapter.targetCombo[idx].inner,
      );
      if (allMatched) {
        clearTimers();
        handlePuzzleSolved(nextMoves, hintsRef.current, fromAuto || autoSolvedRef.current);
      }
    },
    [lockState, activeChapter.targetCombo, handlePuzzleSolved],
  );

  const handleScramble = () => {
    clearTimers();
    soundEngine.stopAmbientMelody();
    soundEngine.playScramble();
    setLockState('locked');
    setRevealOpen(false);
    setAutoSolved(false);
    setMoves(0);
    setHintsUsed(0);
    setElapsedSec(0);
    sessionStartRef.current = Date.now();
    const fresh = randomCombo();
    comboRef.current = fresh;
    movesRef.current = 0;
    hintsRef.current = 0;
    autoSolvedRef.current = false;
    setCurrentCombo(fresh);
    setCameraPreset('hero');
    setPresetTrigger((n) => n + 1);
  };

  const handleToggleKey = () => {
    const next = !showKey;
    soundEngine.playUiTap(1);
    setShowKey(next);
    if (next) {
      const nextHints = hintsRef.current + 1;
      hintsRef.current = nextHints;
      setHintsUsed(nextHints);
      if (user) {
        recordAnalyticsEvent(user, activeChapter.id, 'hint_used', {
          moves: movesRef.current,
          durationSec: (Date.now() - sessionStartRef.current) / 1000,
          hintsUsed: nextHints,
          autoSolved: autoSolvedRef.current,
        }).catch(() => {});
      }
    }
  };

  const handleAutoSolve = () => {
    if (lockState !== 'locked') return;
    clearTimers();
    autoSolvedRef.current = true;
    setAutoSolved(true);
    soundEngine.playUiTap(760);

    if (user) {
      recordAnalyticsEvent(user, activeChapter.id, 'auto_solve_used', {
        moves: movesRef.current,
        durationSec: (Date.now() - sessionStartRef.current) / 1000,
        hintsUsed: hintsRef.current,
        autoSolved: true,
      }).catch(() => {});
    }

    autoSolveTimerRef.current = window.setInterval(() => {
      const curCombo = comboRef.current;
      let stepped = false;
      for (let d = 0; d < 4; d++) {
        for (const ring of ['outer', 'inner'] as const) {
          const cur = curCombo[d][ring];
          const tgt = activeChapter.targetCombo[d][ring];
          if (cur !== tgt) {
            const diff = (tgt - cur + 16) % 16;
            const step: 1 | -1 = diff <= 8 ? 1 : -1;
            rotateRing(d, ring, step, true);
            stepped = true;
            break;
          }
        }
        if (stepped) break;
      }
      if (!stepped) {
        clearTimers();
      }
    }, 150);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
      soundEngine.playUiTap(820);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    soundEngine.playUiTap(480);
    await signOutUser();
  };

  const handleSelectCamera = (preset: CameraPreset) => {
    soundEngine.playCameraShift();
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    soundEngine.setEnabled(next);
    setSoundEnabled(next);
    if (next) soundEngine.playUiTap(720);
  };

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'puzzle', label: 'Puzzle' },
    { id: 'chapters', label: 'Chapters' },
    { id: 'designer', label: 'Designer' },
    { id: 'analytics', label: 'Analytics' },
  ];

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0d0a07] text-[#f5ede0]">
      {/* Strict 3-Zone Top Bar (solid translucent dark backing — zero backdrop-blur over WebGL) */}
      <header className="fixed top-0 left-0 right-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 bg-[#0d0a07]/92 border-b border-[#d4a656]/18">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiTap(620);
            setView('puzzle');
          }}
          className="font-display text-sm sm:text-base font-semibold tracking-wider text-[#f5ede0] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Isfahan Archive
        </button>

        <nav className="flex items-center gap-3 sm:gap-6 overflow-x-auto no-scrollbar">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playUiTap(660);
                setView(item.id);
              }}
              className={`text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                view === item.id
                  ? 'text-[#ecc77d] border-[#d4a656]'
                  : 'text-[#b9a88e] border-transparent hover:text-[#f5ede0]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4a656]/28 text-xs font-medium text-[#f5ede0] hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={`Signed in as ${user.email}`}
            >
              <LogOut className="w-3.5 h-3.5 text-[#d4a656]" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="px-3.5 py-1.5 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {authError && (
        <div className="fixed top-16 right-4 z-40 max-w-xs px-3.5 py-2 rounded-lg bg-[#241210] border border-red-500/40 text-xs text-red-200">
          {authError}
        </div>
      )}

      {/* VIEW 1: FULL-BLEED 3D SELJUK LOCKBOX */}
      {view === 'puzzle' && (
        <div className="relative w-full h-full">
          {/* Isolated 3D WebGL viewport */}
          <div className="w-full h-full">
            <SeljukCanvas
              currentCombo={currentCombo}
              targetCombo={activeChapter.targetCombo}
              metalFinish={metalFinish}
              lockState={lockState}
              cameraPreset={cameraPreset}
              presetTrigger={presetTrigger}
              selectedDial={selectedDial}
              selectedRing={selectedRing}
              onRotateRing={(d, r, s) => rotateRing(d, r, s, false)}
              onSelectRing={(d, r) => {
                setSelectedDial(d);
                setSelectedRing(r);
              }}
              onPressCenterGem={handlePressCenterGem}
            />
          </div>

          {/* Quiet Top-Left Chapter Spec Readout (no pills, no side clutter) */}
          <div className="fixed top-[68px] left-4 sm:left-6 z-20 pointer-events-none max-w-sm">
            <div className="text-[11px] sm:text-xs text-[#d4a656] tabular-nums">
              Chapter {activeChapter.order} · {alignedCount}/8 rings aligned · {formatDuration(elapsedSec)}
            </div>
            <h1 className="font-display text-lg sm:text-2xl font-semibold text-[#f5ede0] leading-tight mt-0.5">
              {activeChapter.title}
            </h1>
            <p className="hidden sm:block text-xs text-[#b9a88e] mt-1">
              {lockState === 'ready_to_open'
                ? 'Seal aligned — press the glowing blue center gem to open'
                : 'Drag to orbit · Tap any ring to turn · Right-click to reverse'}
            </p>
          </div>

          {/* Action Cue when center blue gem is illuminated & ready to push */}
          {lockState === 'ready_to_open' && (
            <div className="fixed top-[72px] right-4 sm:right-6 z-20">
              <button
                type="button"
                onClick={handlePressCenterGem}
                className="px-4 py-2 rounded-lg bg-[#278ee0] hover:bg-[#3ea7fa] text-[#f5fbff] text-xs font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap border border-[#7dd3ff]/50"
              >
                Push Blue Gem to Open
              </button>
            </div>
          )}

          {/* Floating Reveal Trigger once open & modal dismissed */}
          {isUnlocked && !revealOpen && (
            <div className="fixed top-[72px] right-4 sm:right-6 z-20">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTap(1);
                  setRevealOpen(true);
                }}
                className="px-4 py-2 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-xs font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                View Unlocked Reward
              </button>
            </div>
          )}

          {/* Optional Cipher Key Drawer (anchored above bottom dock, never covers center 3D box) */}
          {showKey && dockOpen && (
            <div className="fixed left-1/2 -translate-x-1/2 bottom-[148px] sm:bottom-[104px] z-20 w-[min(94vw,760px)] rounded-xl bg-[#16110c]/95 border border-[#d4a656]/40 p-3.5 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs">
                <span className="font-medium text-[#ecc77d]">Abjad Alignment Key (12 o&apos;clock pointer)</span>
                <span className="text-[#8b7b65]">{activeChapter.hint}</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                {activeChapter.targetCombo.map((tgt, idx) => {
                  const cur = currentCombo[idx];
                  const oOk = cur.outer === tgt.outer;
                  const iOk = cur.inner === tgt.inner;
                  return (
                    <div
                      key={idx}
                      className={`py-2 px-1 rounded-lg bg-[#0d0a07] border ${
                        oOk && iOk ? 'border-[#d4a656]' : 'border-white/10'
                      }`}
                    >
                      <div className="text-[11px] text-[#8b7b65]">{DIAL_LABELS[idx]}</div>
                      <div className="font-amiri text-lg leading-tight mt-0.5 flex items-center justify-center gap-1.5">
                        <span className={oOk ? 'text-[#ecc77d]' : 'text-[#b9a88e]'}>
                          {ABJAD_SYMBOLS[tgt.outer].char}
                        </span>
                        <span className="text-[#5e4d3a] text-xs">/</span>
                        <span className={iOk ? 'text-[#ecc77d]' : 'text-[#b9a88e]'}>
                          {ABJAD_SYMBOLS[tgt.inner].char}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#8b7b65]">Out / In</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Collapsible Unified Bottom Control Dock */}
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(94vw,920px)]">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTap(580);
                setDockOpen((prev) => !prev);
              }}
              className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#16110c]/92 border border-[#d4a656]/28 text-[11px] text-[#b9a88e] hover:text-[#f5ede0] transition-colors cursor-pointer"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Hide Controls</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Show Controls</span>
                </>
              )}
            </button>

            {dockOpen && (
              <div className="w-full rounded-xl bg-[#16110c]/95 border border-[#d4a656]/32 px-3 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-2.5">
                {/* Mobile-friendly precision dial stepper */}
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Select dial"
                    value={selectedDial}
                    onChange={(e) => setSelectedDial(Number(e.target.value))}
                    className="px-2 py-1.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/25 text-xs text-[#f5ede0]"
                  >
                    {DIAL_LABELS.map((label, idx) => (
                      <option key={label} value={idx}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSelectedRing((r) => (r === 'outer' ? 'inner' : 'outer'))}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/25 text-xs text-[#ecc77d] hover:bg-white/5 cursor-pointer whitespace-nowrap"
                  >
                    {selectedRing === 'outer' ? 'Outer' : 'Inner'}
                  </button>
                  <button
                    type="button"
                    onClick={() => rotateRing(selectedDial, selectedRing, -1)}
                    className="p-1.5 rounded-lg bg-[#211a13] border border-[#d4a656]/28 text-[#f5ede0] hover:bg-[#2f2419] cursor-pointer"
                    aria-label="Rotate ring counter-clockwise"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-amiri text-lg text-[#ecc77d] w-7 text-center select-none">
                    {ABJAD_SYMBOLS[currentCombo[selectedDial][selectedRing]].char}
                  </span>
                  <button
                    type="button"
                    onClick={() => rotateRing(selectedDial, selectedRing, 1)}
                    className="p-1.5 rounded-lg bg-[#211a13] border border-[#d4a656]/28 text-[#f5ede0] hover:bg-[#2f2419] cursor-pointer"
                    aria-label="Rotate ring clockwise"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Camera angle presets */}
                <div className="flex items-center gap-1 bg-[#0d0a07] p-1 rounded-lg border border-white/10">
                  {(
                    [
                      { id: 'hero', label: '3/4' },
                      { id: 'top', label: 'Top' },
                      { id: 'side', label: 'Side' },
                    ] as Array<{ id: CameraPreset; label: string }>
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => handleSelectCamera(cam.id)}
                      className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        cameraPreset === cam.id
                          ? 'bg-[#2a2016] text-[#ecc77d]'
                          : 'text-[#b9a88e] hover:text-[#f5ede0]'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>

                {/* Metal Finish Swatches */}
                <div className="flex items-center gap-1.5">
                  {FINISH_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playUiTap(620);
                        setMetalFinish(f.id);
                      }}
                      title={`Finish: ${f.label}`}
                      aria-label={`Switch finish to ${f.label}`}
                      className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                        metalFinish === f.id
                          ? 'border-[#f5ede0] scale-110'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: f.swatch }}
                    />
                  ))}
                </div>

                {/* Utility Actions */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleKey}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      showKey
                        ? 'bg-[#2b2013] border-[#d4a656] text-[#ecc77d]'
                        : 'bg-[#0d0a07] border-[#d4a656]/25 text-[#f5ede0] hover:bg-white/5'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Key</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleScramble}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/25 text-xs text-[#f5ede0] hover:bg-white/5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Scramble</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoSolve}
                    disabled={lockState !== 'locked'}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-45"
                  >
                    {lockState === 'open' ? <Eye className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{lockState === 'ready_to_open' ? 'Aligned' : 'Solve'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleSound}
                    className="p-1.5 rounded-lg bg-[#0d0a07] border border-[#d4a656]/25 text-[#ecc77d] hover:bg-white/5 cursor-pointer"
                    aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
                  >
                    {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          <UnlockRevealModal
            open={revealOpen}
            chapter={activeChapter}
            nextChapter={nextChapter}
            moves={moves}
            durationSec={elapsedSec}
            hintsUsed={hintsUsed}
            autoSolved={autoSolved}
            onClose={() => setRevealOpen(false)}
            onRelock={handleScramble}
            onNextChapter={loadChapter}
          />
        </div>
      )}

      {/* VIEW 2: MULTI-CHAPTER PROGRESSION */}
      {view === 'chapters' && (
        <ChaptersView
          chapters={chapters}
          activeChapterId={activeChapter.id}
          progressMap={progressMap}
          isSignedIn={Boolean(user)}
          onSelectChapter={loadChapter}
          onSignIn={handleSignIn}
        />
      )}

      {/* VIEW 3: PUZZLE DESIGNER STUDIO */}
      {view === 'designer' && (
        <DesignerStudio
          chapters={chapters}
          user={user}
          isAdmin={isAdmin}
          onRefreshChapters={() => refreshChapters(isAdmin)}
          onOpenChapterInPuzzle={loadChapter}
          onSignIn={handleSignIn}
        />
      )}

      {/* VIEW 4: ANALYTICS DASHBOARD */}
      {view === 'analytics' && (
        <AnalyticsDashboard
          chapters={chapters}
          user={user}
          isAdmin={isAdmin}
          progressMap={progressMap}
          onSignIn={handleSignIn}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PuzzleWorkspace />
    </ErrorBoundary>
  );
}
