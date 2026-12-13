import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Flame,
  FolderOpen,
  Layers,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ArenaDataState,
  Difficulty,
  QuestionRecord,
  QuestionType,
  Subject,
} from '../types';
import {
  BIOLOGY_GROUPS,
  CHAPTER_BY_ID,
  CHEMISTRY_GROUPS,
  getChaptersByGroup,
  getChaptersBySubject,
  SUBJECTS,
} from '../config/syllabus';
import {
  computeChapterCounter,
  computeCounter,
  computeGroupCounter,
  computeSubjectCounter,
  getQuestionTileState,
  getRemovedChapterQuestions,
  groupAttemptsByQuestion,
} from '../core/counters';
import { computeGamification, formatLocalDate } from '../core/marking';
import { getDueRevisionQuestionIds } from '../core/analytics';
import { CounterBadge } from './CounterBadge';
import { MathText } from './MathText';

interface PracticeViewProps {
  state: ArenaDataState;
  onStartQuiz: (config: {
    title: string;
    mode: 'chapter_practice' | 'daily_challenge' | 'mistake_retry';
    setKey: string;
    questionIds: string[];
    startIndex?: number;
    chapterId?: string;
  }) => void;
  onOpenFlashcards: () => void;
}

type DrillState =
  | { level: 'home' }
  | { level: 'groups'; subject: 'Chemistry' | 'Biology' }
  | { level: 'chapters'; subject: Subject; group: string | null }
  | { level: 'chapter_detail'; subject: Subject; group: string | null; chapterId: string }
  | { level: 'oos_folder'; subject: Subject };

export const PracticeView: React.FC<PracticeViewProps> = ({
  state,
  onStartQuiz,
  onOpenFlashcards,
}) => {
  const [drill, setDrill] = useState<DrillState>({ level: 'home' });
  const [searchQuery, setSearchQuery] = useState('');

  // Chapter question grid filters (Section 4)
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [examFilter, setExamFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [diffFilter, setDiffFilter] = useState<string>('all');

  const attemptsByQ = useMemo(
    () => groupAttemptsByQuestion(state.attempts),
    [state.attempts]
  );

  const includeOos = state.settings.include_out_of_syllabus;

  const gamification = useMemo(
    () =>
      computeGamification(
        state.questions,
        state.attempts,
        state.sessions,
        state.studyLog,
        includeOos
      ),
    [state.questions, state.attempts, state.sessions, state.studyLog, includeOos]
  );

  const dueIds = useMemo(
    () => getDueRevisionQuestionIds(state.questionMeta, state.questions, includeOos),
    [state.questionMeta, state.questions, includeOos]
  );

  const todayKey = formatLocalDate(new Date());
  const todayLog = state.studyLog[todayKey] ?? {
    date: todayKey,
    minutes: 0,
    questions_done: 0,
  };
  const dailyGoal = Math.max(1, state.settings.daily_goal_questions);
  const dailyPct = Math.min(100, Math.round((todayLog.questions_done / dailyGoal) * 100));

  const overallCounter = useMemo(
    () => computeCounter(state.questions, attemptsByQ, includeOos),
    [state.questions, attemptsByQ, includeOos]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return state.questions
      .filter((item) => {
        if (item.text.toLowerCase().includes(q)) return true;
        if (item.topic.toLowerCase().includes(q)) return true;
        if (item.key_concept.toLowerCase().includes(q)) return true;
        if (item.options.some((o) => o.explanation.toLowerCase().includes(q) || o.text.toLowerCase().includes(q))) {
          return true;
        }
        return false;
      })
      .slice(0, 12);
  }, [searchQuery, state.questions]);

  const resetFilters = () => {
    setYearFilter('all');
    setExamFilter('all');
    setStatusFilter('all');
    setTypeFilter('all');
    setDiffFilter('all');
  };

  const openSubject = (subject: Subject) => {
    if (subject === 'Physics') {
      setDrill({ level: 'chapters', subject: 'Physics', group: null });
    } else {
      setDrill({ level: 'groups', subject });
    }
  };

  // HOME SCREEN
  if (drill.level === 'home') {
    const ringRadius = 26;
    const circumference = 2 * Math.PI * ringRadius;
    const strokeDashoffset = circumference - (dailyPct / 100) * circumference;

    return (
      <div className="space-y-6">
        {/* Top Hero Strip: Daily Goal Ring, Streak/Rank, Due Today */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  className="text-slate-200 dark:text-slate-800"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke={dailyPct >= 100 ? '#10B981' : '#7C5CFF'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-scoreboard text-lg font-bold text-slate-900 dark:text-white">
                {dailyPct}%
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Daily Practice Goal
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="font-scoreboard text-2xl font-bold text-slate-900 dark:text-white">
                  {todayLog.questions_done}/{dailyGoal} Qs
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  · {todayLog.minutes}m today
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Overall bank: {overallCounter.attempted}/{overallCounter.total} attempted
                {overallCounter.accuracyPct > 0 ? ` · ${overallCounter.accuracyPct}% acc` : ''}
              </p>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Arena Rank · Level {gamification.level}
              </p>
              <p className="font-scoreboard text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                {gamification.rankTier}
              </p>
              <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-mono-num">
                  <Flame className="w-3.5 h-3.5 text-orange-500" />
                  {gamification.dailyStreak}d streak
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{gamification.xp} XP</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenFlashcards}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#7C5CFF] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Layers className="w-4 h-4 text-[#7C5CFF]" />
              Flashcards
            </button>
          </div>

          <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Revisions Due Today
              </span>
              <span className="font-scoreboard text-2xl font-bold text-[#7C5CFF]">
                {dueIds.length}
              </span>
            </div>
            <button
              type="button"
              disabled={dueIds.length === 0}
              onClick={() =>
                onStartQuiz({
                  title: 'Due Revisions (Spaced Repetition)',
                  mode: 'mistake_retry',
                  setKey: `due-${todayKey}`,
                  questionIds: dueIds,
                })
              }
              className="mt-3 w-full min-h-[44px] rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] disabled:bg-slate-200 disabled:dark:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {dueIds.length > 0 ? `Review ${dueIds.length} Due Qs` : 'All caught up'}
            </button>
          </div>
        </section>

        {/* Global Keyword Search across questions & explanations (Section 12) */}
        <section className="relative">
          <label htmlFor="arena-keyword-search" className="sr-only">
            Search questions, topics, and explanations
          </label>
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none" />
            <input
              id="arena-keyword-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search questions, formulas, NCERT topics, or explanations..."
              className="w-full min-h-[46px] pl-11 pr-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {searchQuery.trim().length >= 2 && (
            <div className="mt-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {searchResults.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">
                  No matching questions found for &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                searchResults.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() =>
                      onStartQuiz({
                        title: `Search: ${q.topic}`,
                        mode: 'chapter_practice',
                        setKey: `search-${q.id}`,
                        questionIds: [q.id],
                      })
                    }
                    className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {q.subject} · {CHAPTER_BY_ID[q.chapter_id]?.name} · {q.exam} {q.year}
                        {q.syllabus_status === 'out_of_2026' ? ' · Out of 2026 Syllabus' : ''}
                      </p>
                      <p className="text-sm text-slate-900 dark:text-slate-100 line-clamp-2 mt-1">
                        <MathText text={q.text} />
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  </button>
                ))
              )}
            </div>
          )}
        </section>

        {/* Three Subject Cards (Section 4) */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Chapter-Wise PYQ Bank
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              94 chapters · {includeOos ? 'Including out-of-syllabus' : 'NEET 2026 syllabus'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SUBJECTS.map((subject) => {
              const counter = computeSubjectCounter(
                subject,
                state.questions,
                attemptsByQ,
                includeOos
              );
              const pct =
                counter.total > 0
                  ? Math.round((counter.attempted / counter.total) * 100)
                  : 0;
              const subtitle =
                subject === 'Physics'
                  ? '28 chapters · Direct list'
                  : subject === 'Chemistry'
                    ? '30 chapters · Physical · Inorganic · Organic'
                    : '36 chapters · Botany · Zoology';

              return (
                <button
                  key={subject}
                  type="button"
                  onClick={() => openSubject(subject)}
                  className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-[#7C5CFF] p-5 transition-all flex flex-col justify-between min-h-[164px]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                        {subject}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {subtitle}
                      </p>
                    </div>
                    <CounterBadge counter={counter} size="lg" />
                  </div>

                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                      <span>{pct}% attempted</span>
                      <span>
                        {counter.attempted > 0
                          ? `${counter.accuracyPct}% accuracy`
                          : 'Tap to open'}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          counter.isComplete ? 'bg-emerald-500' : 'bg-[#7C5CFF]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Quick 10-Q Daily Challenge Banner */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#7C5CFF]">Daily Arena Challenge</p>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              10-Question Adaptive Set from Weak Areas & Due Revisions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Timed per subject target ({state.settings.target_times_sec.Physics}s Phy ·{' '}
              {state.settings.target_times_sec.Chemistry}s Chem ·{' '}
              {state.settings.target_times_sec.Biology}s Bio)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const eligible = state.questions.filter(
                (q) => includeOos || q.syllabus_status !== 'out_of_2026'
              );
              const priority = [
                ...dueIds,
                ...eligible
                  .filter((q) => {
                    const list = attemptsByQ.get(q.id);
                    return !list || list.length === 0 || !list[list.length - 1].is_correct;
                  })
                  .map((q) => q.id),
              ];
              const unique = Array.from(new Set(priority)).slice(0, 10);
              const finalIds =
                unique.length >= 10
                  ? unique
                  : [
                      ...unique,
                      ...eligible
                        .map((q) => q.id)
                        .filter((id) => !unique.includes(id)),
                    ].slice(0, 10);
              onStartQuiz({
                title: 'Daily Challenge (10 Qs)',
                mode: 'daily_challenge',
                setKey: `daily-${todayKey}`,
                questionIds: finalIds,
              });
            }}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Start Daily 10
          </button>
        </section>
      </div>
    );
  }

  // GROUP SELECTION (Chemistry -> Physical/Inorganic/Organic; Biology -> Botany/Zoology)
  if (drill.level === 'groups') {
    const groups = drill.subject === 'Chemistry' ? CHEMISTRY_GROUPS : BIOLOGY_GROUPS;
    const subjectCounter = computeSubjectCounter(
      drill.subject,
      state.questions,
      attemptsByQ,
      includeOos
    );
    const removedOos = getRemovedChapterQuestions(drill.subject, state.questions);

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDrill({ level: 'home' })}
            className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
            Subjects
          </button>
          <CounterBadge counter={subjectCounter} size="lg" />
        </div>

        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            {drill.subject}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Select a sub-discipline to open its chapters
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {groups.map((grp) => {
            const counter = computeGroupCounter(
              drill.subject,
              grp,
              state.questions,
              attemptsByQ,
              includeOos
            );
            const chaptersCount = getChaptersByGroup(drill.subject, grp).length;
            const pct =
              counter.total > 0
                ? Math.round((counter.attempted / counter.total) * 100)
                : 0;

            return (
              <button
                key={grp}
                type="button"
                onClick={() =>
                  setDrill({ level: 'chapters', subject: drill.subject, group: grp })
                }
                className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-[#7C5CFF] p-5 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {grp} {drill.subject === 'Chemistry' ? 'Chemistry' : ''}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {chaptersCount} chapters
                    </p>
                  </div>
                  <CounterBadge counter={counter} size="md" />
                </div>

                <div className="mt-4 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      counter.isComplete ? 'bg-emerald-500' : 'bg-[#7C5CFF]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {removedOos.length > 0 && (
          <button
            type="button"
            onClick={() => setDrill({ level: 'oos_folder', subject: drill.subject })}
            className="w-full text-left rounded-2xl border oos-surface p-4 flex items-center justify-between gap-3 transition-opacity hover:opacity-90"
          >
            <div className="flex items-center gap-3 min-w-0">
              <FolderOpen className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">
                  Out of syllabus ({drill.subject} legacy chapters)
                </p>
                <p className="text-xs opacity-85">
                  Not in the NEET 2026 syllabus · Safe to skip · {removedOos.length} question
                  {removedOos.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        )}
      </div>
    );
  }

  // CHAPTER LIST
  if (drill.level === 'chapters') {
    const chapters =
      drill.group === null
        ? getChaptersBySubject(drill.subject)
        : getChaptersByGroup(drill.subject, drill.group);
    const parentCounter =
      drill.group === null
        ? computeSubjectCounter(drill.subject, state.questions, attemptsByQ, includeOos)
        : computeGroupCounter(
            drill.subject,
            drill.group,
            state.questions,
            attemptsByQ,
            includeOos
          );
    const removedOos =
      drill.subject === 'Physics'
        ? getRemovedChapterQuestions('Physics', state.questions)
        : [];

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              drill.subject === 'Physics'
                ? setDrill({ level: 'home' })
                : setDrill({ level: 'groups', subject: drill.subject })
            }
            className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
            {drill.subject === 'Physics' ? 'Subjects' : drill.subject}
          </button>
          <CounterBadge counter={parentCounter} size="lg" />
        </div>

        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            {drill.group ? `${drill.group} (${drill.subject})` : drill.subject}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {chapters.length} chapters from NCERT Class 11 & 12
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {chapters.map((ch, idx) => {
            const counter = computeChapterCounter(
              ch.id,
              state.questions,
              attemptsByQ,
              includeOos
            );
            const allInChapter = state.questions.filter((q) => q.chapter_id === ch.id);
            const hasOosInChapter = allInChapter.some(
              (q) => q.syllabus_status === 'out_of_2026'
            );
            const resumeIdx = state.chapterResumeIndex[ch.id] ?? 0;
            const actionLabel =
              counter.attempted > 0 && counter.attempted < counter.total
                ? 'Resume'
                : 'Start';

            return (
              <div
                key={ch.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => {
                    resetFilters();
                    setDrill({
                      level: 'chapter_detail',
                      subject: drill.subject,
                      group: drill.group,
                      chapterId: ch.id,
                    });
                  }}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num text-xs text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {ch.name}
                    </span>
                    {hasOosInChapter && (
                      <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded border oos-surface">
                        Has Out-of-2026 Qs
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Class {ch.classLevel}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">·</span>
                    <div className="flex-1 max-w-[180px] h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          counter.accuracyPct >= 75
                            ? 'bg-emerald-500'
                            : counter.accuracyPct > 0
                              ? 'bg-[#7C5CFF]'
                              : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                        style={{
                          width: `${
                            counter.attempted > 0 ? Math.max(8, counter.accuracyPct) : 0
                          }%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      {counter.attempted > 0 ? `${counter.accuracyPct}% acc` : 'Not started'}
                    </span>
                  </div>
                </button>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <CounterBadge counter={counter} size="md" />
                  <button
                    type="button"
                    disabled={allInChapter.length === 0}
                    onClick={() => {
                      const playable = allInChapter.filter(
                        (q) => includeOos || q.syllabus_status !== 'out_of_2026'
                      );
                      const list = playable.length > 0 ? playable : allInChapter;
                      onStartQuiz({
                        title: ch.name,
                        mode: 'chapter_practice',
                        setKey: `chapter-${ch.id}`,
                        questionIds: list.map((q) => q.id),
                        startIndex: Math.min(resumeIdx, Math.max(0, list.length - 1)),
                        chapterId: ch.id,
                      });
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-[#7C5CFF] hover:opacity-90 disabled:opacity-35 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-opacity"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {allInChapter.length === 0 ? 'No Qs' : actionLabel}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Out-of-syllabus legacy chapter folder at bottom of Physics */}
        {removedOos.length > 0 && (
          <button
            type="button"
            onClick={() => setDrill({ level: 'oos_folder', subject: drill.subject })}
            className="w-full text-left rounded-2xl border oos-surface p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <FolderOpen className="w-5 h-5 shrink-0" />
              <div>
                <p className="text-sm font-bold">
                  Out of syllabus ({drill.subject} removed chapters)
                </p>
                <p className="text-xs opacity-85">
                  Not in the NEET 2026 syllabus · Safe to skip · {removedOos.length} question
                  {removedOos.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        )}
      </div>
    );
  }

  // OUT-OF-SYLLABUS LEGACY FOLDER
  if (drill.level === 'oos_folder') {
    const removed = getRemovedChapterQuestions(drill.subject, state.questions);
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() =>
            drill.subject === 'Physics'
              ? setDrill({ level: 'chapters', subject: 'Physics', group: null })
              : setDrill({ level: 'groups', subject: drill.subject })
          }
          className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {drill.subject}
        </button>

        <div className="rounded-2xl border oos-surface p-4">
          <h2 className="text-lg font-bold">
            Out of Syllabus · {drill.subject} Removed Chapters
          </h2>
          <p className="text-xs mt-1 opacity-90">
            Not in the NEET 2026 syllabus. Safe to skip. Excluded from progress counters and weak-point analytics by default.
          </p>
        </div>

        <div className="space-y-3">
          {removed.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() =>
                onStartQuiz({
                  title: `Out of Syllabus: ${CHAPTER_BY_ID[q.chapter_id]?.name ?? q.topic}`,
                  mode: 'chapter_practice',
                  setKey: `oos-${q.id}`,
                  questionIds: [q.id],
                })
              }
              className="w-full text-left rounded-2xl border oos-surface p-4 flex items-center justify-between gap-4 hover:opacity-90"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold">
                  {q.exam} {q.year} · {CHAPTER_BY_ID[q.chapter_id]?.name}
                </p>
                <p className="text-sm mt-1 line-clamp-2">
                  <MathText text={q.text} />
                </p>
              </div>
              <Play className="w-4 h-4 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  // CHAPTER DETAIL: NUMBERED QUESTION GRID + 5 FILTERS
  const chapter = CHAPTER_BY_ID[drill.chapterId];
  const chapterQuestions = state.questions.filter((q) => q.chapter_id === drill.chapterId);
  const counter = computeChapterCounter(
    drill.chapterId,
    state.questions,
    attemptsByQ,
    includeOos
  );

  const years = Array.from(new Set(chapterQuestions.map((q) => q.year))).sort((a, b) => b - a);
  const filteredQuestions = chapterQuestions.filter((q) => {
    if (yearFilter !== 'all' && String(q.year) !== yearFilter) return false;
    if (examFilter === 'NEET-UG' && q.exam !== 'NEET-UG') return false;
    if (examFilter === 'AIPMT' && q.exam !== 'AIPMT') return false;
    if (examFilter === 're-exam' && q.paper_variant !== 're-exam') return false;
    if (typeFilter !== 'all' && q.question_type !== (typeFilter as QuestionType)) return false;
    if (diffFilter !== 'all' && q.difficulty !== (diffFilter as Difficulty)) return false;

    const tileState = getQuestionTileState(q.id, attemptsByQ);
    const meta = state.questionMeta[q.id];
    if (statusFilter === 'not_attempted' && tileState !== 'unattempted') return false;
    if (statusFilter === 'wrong' && tileState !== 'wrong') return false;
    if (statusFilter === 'bookmarked' && !meta?.bookmarked) return false;

    return true;
  });

  const resumeIndex = state.chapterResumeIndex[drill.chapterId] ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() =>
            setDrill({
              level: 'chapters',
              subject: drill.subject,
              group: drill.group,
            })
          }
          className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          Chapters
        </button>
        <CounterBadge counter={counter} size="lg" />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {chapter?.subject} {chapter?.group ? `· ${chapter.group}` : ''} · Class{' '}
            {chapter?.classLevel}
          </p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            {chapter?.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Target pace: {state.settings.target_times_sec[drill.subject]}s / question ·{' '}
            {counter.attempted > 0 ? `${counter.accuracyPct}% accuracy` : 'Ready to start'}
          </p>
        </div>

        <button
          type="button"
          disabled={filteredQuestions.length === 0}
          onClick={() =>
            onStartQuiz({
              title: chapter?.name ?? 'Chapter Practice',
              mode: 'chapter_practice',
              setKey: `chapter-${drill.chapterId}`,
              questionIds: filteredQuestions.map((q) => q.id),
              startIndex: Math.min(resumeIndex, Math.max(0, filteredQuestions.length - 1)),
              chapterId: drill.chapterId,
            })
          }
          className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Play className="w-4 h-4" />
          {counter.attempted > 0 && counter.attempted < counter.total
            ? 'Resume Chapter'
            : 'Practice Chapter'}
        </button>
      </div>

      {/* Filters bar (Section 4: year, exam type, status, question type, difficulty) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <select
          aria-label="Filter by year"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <option value="all">All Years</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by exam type"
          value={examFilter}
          onChange={(e) => setExamFilter(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <option value="all">All Exams</option>
          <option value="NEET-UG">NEET-UG</option>
          <option value="AIPMT">AIPMT</option>
          <option value="re-exam">Re-exam</option>
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <option value="all">All Status</option>
          <option value="not_attempted">Not Attempted</option>
          <option value="wrong">Wrong</option>
          <option value="bookmarked">Bookmarked</option>
        </select>

        <select
          aria-label="Filter by question type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <option value="all">All Types</option>
          <option value="direct-NCERT">Direct NCERT</option>
          <option value="statement-based">Statement-based</option>
          <option value="assertion-reason">Assertion-Reason</option>
          <option value="match-the-column">Match Column</option>
          <option value="numerical">Numerical</option>
          <option value="diagram">Diagram</option>
          <option value="application">Application</option>
        </select>

        <select
          aria-label="Filter by difficulty"
          value={diffFilter}
          onChange={(e) => setDiffFilter(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200 col-span-2 sm:col-span-1"
        >
          <option value="all">All Difficulty</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700" />
          Not attempted
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-500/20 border border-emerald-500" />
          Correct 1st try
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-500/20 border border-rose-500" />
          Wrong
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#7C5CFF]/25 border border-[#7C5CFF]" />
          Recovered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border oos-surface" />
          Out of 2026 syllabus
        </span>
      </div>

      {/* Numbered Question Grid */}
      {filteredQuestions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
            {chapterQuestions.length === 0
              ? 'No questions imported for this chapter yet. Import official paper batches from Profile → Data Pipeline.'
              : 'No questions match the selected filters.'}
          </p>
          {chapterQuestions.length > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C5CFF]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2.5">
            {filteredQuestions.map((q, idx) => {
              const tile = getQuestionTileState(q.id, attemptsByQ);
              const isOos = q.syllabus_status === 'out_of_2026';

              let tileClass =
                'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200';
              if (isOos) {
                tileClass = 'oos-surface';
              } else if (tile === 'clean_first') {
                tileClass =
                  'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300';
              } else if (tile === 'wrong') {
                tileClass =
                  'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300';
              } else if (tile === 'recovered') {
                tileClass =
                  'bg-[#7C5CFF]/20 border-[#7C5CFF] text-[#6344F5] dark:text-[#C4B5FD]';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() =>
                    onStartQuiz({
                      title: chapter?.name ?? 'Chapter Practice',
                      mode: 'chapter_practice',
                      setKey: `chapter-${drill.chapterId}`,
                      questionIds: filteredQuestions.map((item) => item.id),
                      startIndex: idx,
                      chapterId: drill.chapterId,
                    })
                  }
                  className={`min-h-[48px] rounded-xl border font-scoreboard text-lg font-bold flex flex-col items-center justify-center transition-transform active:scale-95 ${tileClass}`}
                  aria-label={`Question ${idx + 1}, ${q.exam} ${q.year}, ${tile}`}
                >
                  <span>{idx + 1}</span>
                  <span className="text-[10px] font-sans font-medium opacity-75">
                    {q.year}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Preview list beneath grid */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800">
            {filteredQuestions.map((q, idx) => (
              <button
                key={q.id}
                type="button"
                onClick={() =>
                  onStartQuiz({
                    title: chapter?.name ?? 'Chapter Practice',
                    mode: 'chapter_practice',
                    setKey: `chapter-${drill.chapterId}`,
                    questionIds: filteredQuestions.map((item) => item.id),
                    startIndex: idx,
                    chapterId: drill.chapterId,
                  })
                }
                className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono-num font-semibold">Q{idx + 1}</span>
                    <span>·</span>
                    <span>
                      {q.exam} {q.year}
                      {q.paper_variant !== 'main' ? ` (${q.paper_variant})` : ''}
                    </span>
                    <span>·</span>
                    <span>{q.question_type}</span>
                    {q.is_sample && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-[#7C5CFF]">SAMPLE</span>
                      </>
                    )}
                    {q.syllabus_status === 'out_of_2026' && (
                      <span className="px-1.5 py-0.5 rounded border oos-surface font-semibold">
                        Out of 2026 Syllabus
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-900 dark:text-slate-100 mt-1 line-clamp-2">
                    <MathText text={q.text} />
                  </p>
                </div>
                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
