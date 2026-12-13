import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
      metaTheme.setAttribute('content', isDark ? '#0B1020' : '#F8FAFC');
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

      // Update SRS metadata for non-skipped attempts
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

      // Update daily study log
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

      // Check chapter completion milestone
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1020] text-[#0F172A] dark:text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 p-4 justify-between">
        <div className="space-y-6">
          {/* Brand Emblem */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#7C5CFF] flex items-center justify-center text-white font-scoreboard font-extrabold text-lg shrink-0">
                N
              </div>
              <div className="min-w-0">
                <div className="font-scoreboard font-bold text-lg leading-tight tracking-tight truncate">
                  NEET PYQ Arena
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {gamification.rankTier} · Lv.{gamification.level}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              {state.settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="space-y-1">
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
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#7C5CFF]/15 text-[#7C5CFF] dark:bg-[#7C5CFF]/20 dark:text-[#A78BFA]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Overall Progress & Install */}
        <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span>Syllabus Progress</span>
              <span className="inline-flex items-center gap-1 font-semibold text-orange-500">
                <Flame className="w-3.5 h-3.5" />
                {gamification.dailyStreak}d
              </span>
            </div>
            <CounterBadge counter={overallCounter} size="sm" />
          </div>
          <PWAInstallButton compact />
        </div>
      </aside>

      {/* Mobile Compact Top Header (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] flex items-center justify-between px-4 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#7C5CFF] flex items-center justify-center text-white font-scoreboard font-extrabold text-sm shrink-0">
            N
          </div>
          <span className="font-scoreboard font-bold text-base tracking-tight truncate">
            NEET PYQ Arena
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-mono-num font-bold text-slate-700 dark:text-slate-200">
            <Flame className="w-3.5 h-3.5 text-orange-500" />
            {gamification.dailyStreak}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            {state.settings.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 min-w-0 w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-8">
        {!hydrated ? (
          <div className="py-20 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading offline question bank...
          </div>
        ) : (
          <>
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
          </>
        )}
      </main>

      {/* Mobile Fixed Bottom 5-Tab Bar (60px -> total sticky chrome 112px < 15% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[60px] bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 px-1"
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
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-xl transition-colors ${
                isActive
                  ? 'text-[#7C5CFF] dark:text-[#A78BFA]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[11px] font-semibold leading-none truncate">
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
          className="fixed top-16 lg:top-5 right-4 z-50 rounded-xl bg-emerald-600 text-white px-4 py-3 text-sm font-semibold shadow-xl flex items-center gap-2"
        >
          <span>✓</span>
          <span>{chapterToast}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
