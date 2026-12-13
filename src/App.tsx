import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Flame,
  Moon,
  Sun,
  Trophy,
  User,
} from 'lucide-react';
import {
  ArenaDataState,
  AttemptRecord,
  ErrorReason,
  QuestionRecord,
  QuizSessionSummary,
  SyllabusStatus,
  UserSettings,
} from './types';
import { SAMPLE_QUESTIONS } from './data/sampleQuestions';
import {
  localArenaRepository,
  createInitialState,
  loadBundledQuestionBank,
} from './storage/repository';
import {
  computeChapterCounter,
  computeCounter,
  groupAttemptsByQuestion,
} from './core/counters';
import { computeGamification, formatLocalDate } from './core/marking';
import { computeNextSrsState } from './core/analytics';
import { validateQuestionBank } from './core/validation';
import { playFeedbackTone, triggerChapterConfetti } from './utils/soundAndHaptics';
import { PracticeView } from './components/PracticeView';
import { ModesHub } from './components/ModesHub';
import { AnalysisView } from './components/AnalysisView';
import { MistakeBookView } from './components/MistakeBookView';
import { ProfileAndToolsView } from './components/ProfileAndToolsView';
import { ActiveQuizConfig, QuestionArena } from './components/QuestionArena';
import { QuizResultFlow } from './components/QuizResultFlow';
import { CounterBadge } from './components/CounterBadge';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type MainTab = 'practice' | 'modes' | 'analysis' | 'mistakes' | 'profile';

const NAV_ITEMS: Array<{
  id: MainTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'practice', label: 'Practice', shortLabel: 'Practice', icon: BookOpen },
  { id: 'modes', label: 'Mock Tests', shortLabel: 'Mocks', icon: Trophy },
  { id: 'analysis', label: 'Analysis', shortLabel: 'Analysis', icon: BarChart3 },
  { id: 'mistakes', label: 'Mistake Book', shortLabel: 'Mistakes', icon: BookMarked },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: User },
];

export default function App() {
  const [state, setState] = useState<ArenaDataState>(() =>
    createInitialState([])
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('practice');
  const [mistakeSubTab, setMistakeSubTab] = useState<
    'mistakes' | 'bookmarks' | 'flashcards'
  >('mistakes');

  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizConfig | null>(null);
  const [finishedResult, setFinishedResult] = useState<{
    session: QuizSessionSummary;
    sessionAttempts: AttemptRecord[];
  } | null>(null);
  const [chapterToast, setChapterToast] = useState<string | null>(null);

  const hydratedRef = useRef(false);

  // Hydrate offline 2,628-question bank + IndexedDB / localStorage user state
  useEffect(() => {
    let mounted = true;
    loadBundledQuestionBank(SAMPLE_QUESTIONS)
      .then((bundledBank) => localArenaRepository.load(bundledBank))
      .then((loaded) => {
        if (!mounted) return;
        setState(loaded);
        hydratedRef.current = true;
        setHydrated(true);
      })
      .catch(() => {
        if (!mounted) return;
        setState(createInitialState(SAMPLE_QUESTIONS));
        hydratedRef.current = true;
        setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist state on every change once hydrated
  useEffect(() => {
    if (!hydratedRef.current) return;
    void localArenaRepository.save(state);
  }, [state]);

  // Sync dark/light theme & reduced-motion classes onto <html>
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.settings.theme === 'dark';
    root.classList.toggle('dark', isDark);
    root.classList.toggle('reduce-motion', state.settings.reduce_motion);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#050914' : '#EFF4FB');
    }
  }, [state.settings.theme, state.settings.reduce_motion]);

  const attemptsByQ = useMemo(
    () => groupAttemptsByQuestion(state.attempts),
    [state.attempts]
  );

  const overallCounter = useMemo(
    () =>
      computeCounter(
        state.questions,
        attemptsByQ,
        state.settings.include_out_of_syllabus
      ),
    [state.questions, attemptsByQ, state.settings.include_out_of_syllabus]
  );

  const gamification = useMemo(
    () =>
      computeGamification(
        state.questions,
        state.attempts,
        state.sessions,
        state.studyLog,
        state.settings.include_out_of_syllabus
      ),
    [
      state.questions,
      state.attempts,
      state.sessions,
      state.studyLog,
      state.settings.include_out_of_syllabus,
    ]
  );

  const handleStartQuiz = useCallback((config: ActiveQuizConfig) => {
    if (!config.questionIds || config.questionIds.length === 0) return;
    setFinishedResult(null);
    setActiveQuiz(config);
  }, []);

  const handlePracticeSet = useCallback(
    (title: string, questionIds: string[]) => {
      if (questionIds.length === 0) return;
      handleStartQuiz({
        title,
        mode: 'mistake_retry',
        setKey: `set:${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        questionIds,
      });
    },
    [handleStartQuiz]
  );

  const handleRecordAttempt = useCallback((attempt: AttemptRecord) => {
    setState((prev) => {
      const q = prev.questions.find((item) => item.id === attempt.question_id);
      const prevAttemptsByQ = groupAttemptsByQuestion(prev.attempts);
      const wasChapterComplete = q
        ? computeChapterCounter(
            q.chapter_id,
            prev.questions,
            prevAttemptsByQ,
            prev.settings.include_out_of_syllabus
          ).isComplete
        : false;

      const nextAttempts = [...prev.attempts, attempt];

      const nextMeta = { ...prev.questionMeta };
      if (!attempt.is_skipped) {
        const currentMeta = nextMeta[attempt.question_id] ?? {
          question_id: attempt.question_id,
          bookmarked: false,
          bookmark_folder: prev.bookmarkFolders[0] ?? 'High Yield',
          note: '',
          srs_stage: 0,
          next_review_due: null,
        };
        const srs = computeNextSrsState(
          currentMeta.srs_stage,
          attempt.is_correct,
          attempt.timestamp
        );
        nextMeta[attempt.question_id] = {
          ...currentMeta,
          srs_stage: srs.srs_stage,
          next_review_due: srs.next_review_due,
        };
      }

      const todayKey = formatLocalDate(new Date(attempt.timestamp));
      const existingDay = prev.studyLog[todayKey] ?? {
        date: todayKey,
        questions_done: 0,
        minutes: 0,
      };
      const addedMinutes = attempt.time_spent_sec / 60;
      const nextStudyLog = {
        ...prev.studyLog,
        [todayKey]: {
          date: todayKey,
          questions_done: existingDay.questions_done + (attempt.is_skipped ? 0 : 1),
          minutes: Math.round((existingDay.minutes + addedMinutes) * 10) / 10,
        },
      };

      if (q && !wasChapterComplete && !attempt.is_skipped) {
        const nextAttemptsByQ = groupAttemptsByQuestion(nextAttempts);
        const nowComplete = computeChapterCounter(
          q.chapter_id,
          prev.questions,
          nextAttemptsByQ,
          prev.settings.include_out_of_syllabus
        ).isComplete;
        if (nowComplete) {
          triggerChapterConfetti(prev.settings.reduce_motion);
          playFeedbackTone('clear', prev.settings.sound_effects);
          setChapterToast('Chapter cleared! All in-syllabus questions attempted.');
          window.setTimeout(() => setChapterToast(null), 4200);
        }
      }

      return {
        ...prev,
        attempts: nextAttempts,
        questionMeta: nextMeta,
        studyLog: nextStudyLog,
      };
    });
  }, []);

  const handleUpdateErrorReason = useCallback(
    (attemptId: string, reason: ErrorReason) => {
      setState((prev) => ({
        ...prev,
        attempts: prev.attempts.map((a) =>
          a.id === attemptId ? { ...a, error_reason: reason } : a
        ),
      }));
    },
    []
  );

  const handleToggleBookmark = useCallback(
    (questionId: string, folder?: string) => {
      setState((prev) => {
        const defaultFolder = prev.bookmarkFolders[0] ?? 'High Yield';
        const current = prev.questionMeta[questionId] ?? {
          question_id: questionId,
          bookmarked: false,
          bookmark_folder: defaultFolder,
          note: '',
          srs_stage: 0,
          next_review_due: null,
        };
        const nextBookmarked = folder ? true : !current.bookmarked;
        return {
          ...prev,
          questionMeta: {
            ...prev.questionMeta,
            [questionId]: {
              ...current,
              bookmarked: nextBookmarked,
              bookmark_folder: nextBookmarked
                ? folder ?? (current.bookmark_folder || defaultFolder)
                : defaultFolder,
            },
          },
        };
      });
    },
    []
  );

  const handleSaveNote = useCallback((questionId: string, note: string) => {
    setState((prev) => {
      const current = prev.questionMeta[questionId] ?? {
        question_id: questionId,
        bookmarked: false,
        bookmark_folder: prev.bookmarkFolders[0] ?? 'High Yield',
        note: '',
        srs_stage: 0,
        next_review_due: null,
      };
      return {
        ...prev,
        questionMeta: {
          ...prev.questionMeta,
          [questionId]: {
            ...current,
            note,
          },
        },
      };
    });
  }, []);

  const handleReportError = useCallback((questionId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      errorReports: [
        {
          id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          question_id: questionId,
          note,
          created_at: Date.now(),
        },
        ...prev.errorReports,
      ],
    }));
  }, []);

  const handleUpdateResumeIndex = useCallback(
    (chapterId: string, index: number) => {
      setState((prev) => ({
        ...prev,
        chapterResumeIndex: {
          ...prev.chapterResumeIndex,
          [chapterId]: index,
        },
      }));
    },
    []
  );

  const handleLaunchConceptCluster = useCallback(
    (groupId: string, label: string) => {
      const ids = state.questions
        .filter((q) => q.concept_group_id === groupId)
        .map((q) => q.id);
      if (ids.length === 0) return;
      handleStartQuiz({
        title: `Concept Cluster: ${label}`,
        mode: 'chapter_practice',
        setKey: `concept:${groupId}`,
        questionIds: ids,
      });
    },
    [state.questions, handleStartQuiz]
  );

  const handleFinishSession = useCallback(
    (summary: QuizSessionSummary, sessionAttempts: AttemptRecord[]) => {
      setState((prev) => ({
        ...prev,
        sessions: [...prev.sessions, summary],
      }));
      setActiveQuiz(null);
      setFinishedResult({ session: summary, sessionAttempts });
    },
    []
  );

  const handleGhostRaceReplay = useCallback(
    (session: QuizSessionSummary) => {
      if (!session.question_ids || session.question_ids.length === 0) return;
      handleStartQuiz({
        title: `Ghost Race · ${session.title}`,
        mode: session.mode,
        setKey: session.set_key,
        questionIds: session.question_ids,
        ghostSession: session,
      });
    },
    [handleStartQuiz]
  );

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const handleAddBookmarkFolder = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) => {
      if (prev.bookmarkFolders.includes(clean)) return prev;
      return {
        ...prev,
        bookmarkFolders: [...prev.bookmarkFolders, clean],
      };
    });
  }, []);

  const handleResetChapterProgress = useCallback((chapterId: string) => {
    setState((prev) => {
      const chapterQIds = new Set(
        prev.questions.filter((q) => q.chapter_id === chapterId).map((q) => q.id)
      );
      const nextAttempts = prev.attempts.filter(
        (a) => !chapterQIds.has(a.question_id)
      );
      const nextMeta = { ...prev.questionMeta };
      for (const qId of chapterQIds) {
        if (nextMeta[qId]) {
          nextMeta[qId] = {
            ...nextMeta[qId],
            srs_stage: 0,
            next_review_due: null,
          };
        }
      }
      const nextResume = { ...prev.chapterResumeIndex };
      delete nextResume[chapterId];
      return {
        ...prev,
        attempts: nextAttempts,
        questionMeta: nextMeta,
        chapterResumeIndex: nextResume,
      };
    });
  }, []);

  const handleImportQuestionsBatch = useCallback(
    (newQuestions: QuestionRecord[]): { added: number; errors: string[] } => {
      const merged = [...state.questions, ...newQuestions];
      const report = validateQuestionBank(merged);
      if (report.errors.length > 0) {
        return {
          added: 0,
          errors: report.errors.slice(0, 8).map((e) => `${e.code}: ${e.message}`),
        };
      }
      setState((prev) => ({
        ...prev,
        questions: [...prev.questions, ...newQuestions],
      }));
      return { added: newQuestions.length, errors: [] };
    },
    [state.questions]
  );

  const handleReviewQuestionUpdate = useCallback(
    (questionId: string, chapterId: string, syllabusStatus: SyllabusStatus) => {
      setState((prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                chapter_id: chapterId,
                syllabus_status: syllabusStatus,
                reviewed: true,
                tag_confidence: 1,
              }
            : q
        ),
      }));
    },
    []
  );

  const handleOpenFlashcards = useCallback(() => {
    setMistakeSubTab('flashcards');
    setActiveTab('mistakes');
  }, []);

  const toggleTheme = useCallback(() => {
    handleUpdateSettings({
      theme: state.settings.theme === 'dark' ? 'light' : 'dark',
    });
  }, [state.settings.theme, handleUpdateSettings]);

  const reduceMotion = state.settings.reduce_motion;

  return (
    <div className="relative min-h-screen text-[#0B1221] dark:text-[#F1F5F9] flex flex-col">
      {/* Living Aurora UI Multi-Ribbon Atmospheric Backdrop */}
      <div className="aurora-backdrop" aria-hidden="true">
        <div className="aurora-ribbon aurora-ribbon-1" />
        <div className="aurora-ribbon aurora-ribbon-2" />
        <div className="aurora-ribbon aurora-ribbon-3" />
      </div>

      {/* Desktop 3-Zone Liquid Glass Navigation Bar */}
      <header className="hidden lg:block sticky top-0 z-30 h-[68px] liquid-glass-bar border-b">
        <div className="max-w-[1180px] mx-auto h-full px-8 flex items-center justify-between gap-8">
          {/* Left Zone: Refractive Liquid Glass Brand Mark + Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('practice')}
            className="flex items-center gap-3 shrink-0 group focus:outline-none"
          >
            <span className="w-9 h-9 rounded-[14px] overflow-hidden border border-white/55 dark:border-white/25 shadow-[0_6px_18px_-4px_rgba(14,165,233,0.45),inset_0_1px_0_rgba(255,255,255,0.6)] bg-[#091229] flex items-center justify-center transition-transform duration-200 group-hover:scale-105 shrink-0">
              <img
                src="/logo-mark.png"
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="font-display font-bold text-[19px] tracking-[-0.025em] text-[#0B1221] dark:text-[#F8FAFC] whitespace-nowrap">
              NEET PYQ Arena
            </span>
          </button>

          {/* Center Zone: 5 Single-Line Tabs inside Frosted Track with Gliding Liquid Glass Lens */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 p-1 rounded-2xl liquid-segment-track"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'mistakes') setMistakeSubTab('mistakes');
                    setActiveTab(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-9 px-4 rounded-xl flex items-center text-[13.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#0B1221] dark:text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1221] dark:hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="liquid-nav-lens"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-white/85 dark:bg-white/[0.14] border border-white/90 dark:border-white/25 shadow-[0_4px_14px_-2px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,0.98)] dark:shadow-[0_4px_16px_-2px_rgba(56,189,248,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Zone: Live Progress Counter + Streak + Liquid Theme Toggle */}
          <div className="flex items-center gap-3.5 shrink-0">
            <div className="flex items-center gap-3 pr-3.5 border-r border-slate-300/60 dark:border-white/15">
              <CounterBadge counter={overallCounter} size="sm" />
              <span
                className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap"
                title="Daily study streak"
              >
                <Flame className="w-3.5 h-3.5" />
                {gamification.dailyStreak}d
              </span>
            </div>
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-10 h-10 rounded-2xl liquid-btn-secondary flex items-center justify-center shrink-0"
            >
              {state.settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-sky-300" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Liquid Glass Top Header (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] flex items-center justify-between px-4 liquid-glass-bar border-b">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl overflow-hidden border border-white/55 dark:border-white/25 shadow-[0_4px_12px_rgba(14,165,233,0.4)] bg-[#091229] flex items-center justify-center shrink-0">
            <img
              src="/logo-mark.png"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </span>
          <span className="font-display font-bold text-[16px] tracking-[-0.025em] text-[#0B1221] dark:text-[#F8FAFC] truncate">
            NEET PYQ Arena
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-sky-600 dark:text-sky-400 px-1">
            <Flame className="w-3.5 h-3.5" />
            {gamification.dailyStreak}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-9 h-9 rounded-xl liquid-btn-secondary flex items-center justify-center"
          >
            {state.settings.theme === 'dark' ? (
              <Sun className="w-4 h-4 text-sky-300" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="relative z-10 flex-1 min-w-0 w-full max-w-[1180px] mx-auto px-4 sm:px-8 py-6 sm:py-8 pb-24 lg:pb-12">
        {!hydrated ? (
          <div className="py-24 text-center font-mono-num text-sm font-semibold text-slate-500 dark:text-slate-400">
            Loading offline question bank...
          </div>
        ) : (
          <motion.div
            key={activeTab}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'practice' && (
              <PracticeView
                state={state}
                onStartQuiz={(cfg) => handleStartQuiz(cfg)}
                onOpenFlashcards={handleOpenFlashcards}
              />
            )}
            {activeTab === 'modes' && (
              <ModesHub state={state} onStartQuiz={handleStartQuiz} />
            )}
            {activeTab === 'analysis' && (
              <AnalysisView state={state} onPracticeSet={handlePracticeSet} />
            )}
            {activeTab === 'mistakes' && (
              <MistakeBookView
                key={mistakeSubTab}
                state={state}
                initialSubTab={mistakeSubTab}
                onPracticeSet={handlePracticeSet}
                onAddBookmarkFolder={handleAddBookmarkFolder}
              />
            )}
            {activeTab === 'profile' && (
              <ProfileAndToolsView
                state={state}
                onUpdateSettings={handleUpdateSettings}
                onRestoreBackup={(restored) => setState(restored)}
                onResetChapterProgress={handleResetChapterProgress}
                onImportQuestionsBatch={handleImportQuestionsBatch}
                onReviewQuestionUpdate={handleReviewQuestionUpdate}
              />
            )}
          </motion.div>
        )}
      </main>

      {/* Mobile Liquid Glass Bottom Dock (60px -> total sticky 112px < 15% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[60px] liquid-glass-bar border-t grid grid-cols-5 px-1.5 pb-safe"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'mistakes') setMistakeSubTab('mistakes');
                setActiveTab(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] my-1 rounded-xl transition-all ${
                isActive
                  ? 'text-sky-600 dark:text-sky-300 bg-white/70 dark:bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-[19px] h-[19px] shrink-0" />
              <span className="text-[10px] font-semibold leading-none tracking-tight truncate">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Active Quiz / Practice Arena Overlay */}
      {activeQuiz && (
        <QuestionArena
          config={activeQuiz}
          questions={state.questions}
          existingAttempts={state.attempts}
          questionMeta={state.questionMeta}
          bookmarkFolders={state.bookmarkFolders}
          settings={state.settings}
          onRecordAttempt={handleRecordAttempt}
          onUpdateErrorReason={handleUpdateErrorReason}
          onToggleBookmark={handleToggleBookmark}
          onSaveNote={handleSaveNote}
          onReportError={handleReportError}
          onUpdateResumeIndex={handleUpdateResumeIndex}
          onLaunchConceptCluster={handleLaunchConceptCluster}
          onFinishSession={handleFinishSession}
          onExit={() => setActiveQuiz(null)}
        />
      )}

      {/* 3-Step End-of-Quiz Scoreboard -> Full Analysis -> Mastery Plan */}
      {finishedResult && !activeQuiz && (
        <QuizResultFlow
          session={finishedResult.session}
          sessionAttempts={finishedResult.sessionAttempts}
          allAttempts={state.attempts}
          allSessions={state.sessions}
          questions={state.questions}
          targetTimes={state.settings.target_times_sec}
          rankTier={gamification.rankTier}
          onPracticeWeakSet={(title, ids) => {
            setFinishedResult(null);
            handlePracticeSet(title, ids);
          }}
          onGhostRaceReplay={(session) => {
            setFinishedResult(null);
            handleGhostRaceReplay(session);
          }}
          onClose={() => setFinishedResult(null)}
        />
      )}

      {/* Chapter Clear Celebration Toast */}
      {chapterToast && (
        <div
          role="status"
          className="fixed top-20 right-4 z-50 rounded-2xl glass-panel px-5 py-3 text-sm font-semibold text-[#0B1221] dark:text-[#F8FAFC] flex items-center gap-2.5"
        >
          <span className="w-5 h-5 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center text-xs font-extrabold shadow-[0_2px_8px_rgba(16,185,129,0.5)]">
            ✓
          </span>
          <span>{chapterToast}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
