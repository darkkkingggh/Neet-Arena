import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Flame,
  Ghost,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  ArenaDataState,
  Difficulty,
  QuizSessionSummary,
  Subject,
} from '../types';
import { CHAPTERS, SUBJECTS } from '../config/syllabus';
import { PAPER_ARCHIVE } from '../config/examConfig';
import { groupAttemptsByQuestion, isQuestionCountable } from '../core/counters';
import { getDueRevisionQuestionIds } from '../core/analytics';
import { formatLocalDate } from '../core/marking';
import { ActiveQuizConfig } from './QuestionArena';

interface ModesHubProps {
  state: ArenaDataState;
  onStartQuiz: (config: ActiveQuizConfig) => void;
}

export const ModesHub: React.FC<ModesHubProps> = ({ state, onStartQuiz }) => {
  const [sprintCount, setSprintCount] = useState<10 | 20 | 30>(10);
  const [sprintSubject, setSprintSubject] = useState<Subject | 'All'>('All');

  // Custom Test Builder state
  const [customSubject, setCustomSubject] = useState<Subject | 'All'>('All');
  const [customChapter, setCustomChapter] = useState<string>('all');
  const [customYear, setCustomYear] = useState<string>('all');
  const [customExam, setCustomExam] = useState<string>('all');
  const [customDiff, setCustomDiff] = useState<Difficulty | 'all'>('all');
  const [customStatus, setCustomStatus] = useState<
    'all' | 'not_attempted' | 'wrong_before' | 'bookmarked'
  >('all');
  const [customCount, setCustomCount] = useState<number>(15);
  const [customDeferred, setCustomDeferred] = useState<boolean>(true);

  const includeOos = state.settings.include_out_of_syllabus;
  const attemptsByQ = useMemo(
    () => groupAttemptsByQuestion(state.attempts),
    [state.attempts]
  );

  const eligibleQuestions = useMemo(
    () => state.questions.filter((q) => isQuestionCountable(q, includeOos)),
    [state.questions, includeOos]
  );

  const mistakeIds = useMemo(() => {
    const ids: string[] = [];
    for (const [qId, list] of attemptsByQ.entries()) {
      if (list.some((a) => !a.is_correct)) {
        ids.push(qId);
      }
    }
    return ids;
  }, [attemptsByQ]);

  const dueIds = useMemo(
    () => getDueRevisionQuestionIds(state.questionMeta, state.questions, includeOos),
    [state.questionMeta, state.questions, includeOos]
  );

  const papersWithCounts = useMemo(() => {
    return PAPER_ARCHIVE.map((p) => {
      const qs = state.questions.filter(
        (q) =>
          q.exam === p.exam &&
          q.year === p.year &&
          q.paper_variant === p.paper_variant
      );
      return { paper: p, questions: qs };
    }).filter((entry) => entry.questions.length > 0);
  }, [state.questions]);

  const availableYears = useMemo(
    () =>
      Array.from(new Set(eligibleQuestions.map((q) => q.year))).sort((a, b) => b - a),
    [eligibleQuestions]
  );

  const customMatches = useMemo(() => {
    return eligibleQuestions.filter((q) => {
      if (customSubject !== 'All' && q.subject !== customSubject) return false;
      if (customChapter !== 'all' && q.chapter_id !== customChapter) return false;
      if (customYear !== 'all' && String(q.year) !== customYear) return false;
      if (customExam !== 'all' && q.exam !== customExam) return false;
      if (customDiff !== 'all' && q.difficulty !== customDiff) return false;

      const list = attemptsByQ.get(q.id) ?? [];
      if (customStatus === 'not_attempted' && list.length > 0) return false;
      if (customStatus === 'wrong_before' && !list.some((a) => !a.is_correct)) return false;
      if (customStatus === 'bookmarked' && !state.questionMeta[q.id]?.bookmarked) return false;
      return true;
    });
  }, [
    eligibleQuestions,
    customSubject,
    customChapter,
    customYear,
    customExam,
    customDiff,
    customStatus,
    attemptsByQ,
    state.questionMeta,
  ]);

  const launchSprint = () => {
    const pool =
      sprintSubject === 'All'
        ? eligibleQuestions
        : eligibleQuestions.filter((q) => q.subject === sprintSubject);
    const ids = pool.slice(0, sprintCount).map((q) => q.id);
    if (ids.length === 0) return;
    const perQSec =
      sprintSubject === 'All' ? 55 : state.settings.target_times_sec[sprintSubject];
    onStartQuiz({
      title: `Quiz Sprint · ${ids.length} Qs (${sprintSubject})`,
      mode: 'quiz_sprint',
      setKey: `sprint-${sprintSubject}-${ids.length}`,
      questionIds: ids,
      totalCountdownSec: ids.length * perQSec,
      deferredFeedback: false,
    });
  };

  const launchMockPaper = () => {
    const pickForSubject = (subj: Subject, quota: number) => {
      const pool = eligibleQuestions.filter((q) => q.subject === subj);
      const prioritized = [...pool].sort((a, b) => {
        const aList = attemptsByQ.get(a.id) ?? [];
        const bList = attemptsByQ.get(b.id) ?? [];
        const aScore = aList.length === 0 ? 0 : aList[aList.length - 1].is_correct ? 2 : 1;
        const bScore = bList.length === 0 ? 0 : bList[bList.length - 1].is_correct ? 2 : 1;
        return aScore - bScore;
      });
      return prioritized.slice(0, quota);
    };

    const selected = [
      ...pickForSubject('Physics', 45),
      ...pickForSubject('Chemistry', 45),
      ...pickForSubject('Biology', 90),
    ];

    onStartQuiz({
      title: `Smart Mock Paper (${selected.length} Qs)`,
      mode: 'mock_paper',
      setKey: `mock-${formatLocalDate(new Date())}`,
      questionIds: selected.map((q) => q.id),
      totalCountdownSec: selected.length * 60,
      deferredFeedback: true,
    });
  };

  const launchDailyChallenge = () => {
    const priorityIds = Array.from(
      new Set([
        ...dueIds,
        ...mistakeIds,
        ...eligibleQuestions.map((q) => q.id),
      ])
    ).slice(0, 10);

    onStartQuiz({
      title: 'Daily Challenge (10 Qs)',
      mode: 'daily_challenge',
      setKey: `daily-${formatLocalDate(new Date())}`,
      questionIds: priorityIds,
      totalCountdownSec: priorityIds.length * 60,
      deferredFeedback: false,
    });
  };

  const launchGhostRace = (prevSession: QuizSessionSummary) => {
    onStartQuiz({
      title: `Ghost Race · ${prevSession.title}`,
      mode: prevSession.mode,
      setKey: prevSession.set_key,
      questionIds: prevSession.question_ids,
      deferredFeedback: prevSession.mode === 'year_paper' || prevSession.mode === 'mock_paper',
      ghostSession: prevSession,
    });
  };

  const selectClass =
    'min-h-[40px] px-3 rounded-xl liquid-input text-xs font-semibold text-[#0B1221] dark:text-[#F8FAFC]';

  return (
    <div className="space-y-7">
      <header>
        <p className="font-mono-num text-xs font-semibold text-sky-600 dark:text-sky-300">
          Exam Simulator & Timed Drills
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1 leading-tight">
          Mock Tests
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          7 timed practice & exam modes with official marking metadata and Ghost Race
        </p>
      </header>

      {/* Quick Competitive Glass Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Quiz Sprint */}
        <section className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-xs font-semibold text-sky-600 dark:text-sky-300">
              <Zap className="w-4 h-4" /> Quiz Sprint
            </div>
            <h2 className="font-display text-xl font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1.5">
              Countdown Sprint with Streak & Combo
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Instant feedback after every answer with live combo multipliers.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 mt-4">
              <div className="inline-flex p-1 rounded-2xl liquid-segment-track gap-1">
                {([10, 20, 30] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setSprintCount(cnt)}
                    className={`min-h-[34px] px-3.5 rounded-xl font-mono-num text-xs font-semibold transition-all ${
                      sprintCount === cnt
                        ? 'bg-white/90 dark:bg-white/[0.16] text-[#0B1221] dark:text-white shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_0_rgba(255,255,255,0.95)]'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cnt} Qs
                  </button>
                ))}
              </div>
              <select
                aria-label="Sprint subject"
                value={sprintSubject}
                onChange={(e) => setSprintSubject(e.target.value as Subject | 'All')}
                className={selectClass}
              >
                <option value="All">All Subjects</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={launchSprint}
            className="w-full min-h-[46px] rounded-2xl liquid-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Start {sprintCount}-Q Sprint
          </button>
        </section>

        {/* Smart Mock Paper (Liquid Aurora Chamber Anchor) */}
        <section className="liquid-hero-deck rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-xs font-semibold text-emerald-300">
              <Flame className="w-4 h-4" /> Smart Mock Paper
            </div>
            <h2 className="font-display text-xl font-bold text-white mt-1.5">
              180-Q Exam Format (45P · 45C · 90B)
            </h2>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Drawn automatically from unattempted and weak-chapter questions. Distraction-free
              exam mode with deferred results. Draws up to{' '}
              <strong className="text-white font-mono-num">
                {Math.min(180, eligibleQuestions.length)} Qs
              </strong>{' '}
              from your loaded bank.
            </p>
          </div>
          <button
            type="button"
            disabled={eligibleQuestions.length === 0}
            onClick={launchMockPaper}
            className="w-full min-h-[46px] rounded-2xl liquid-btn-emerald disabled:opacity-40 text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Launch Mock Paper
          </button>
        </section>

        {/* Mistake Retry */}
        <section className="glass-panel rounded-3xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 font-mono-num text-xs font-semibold text-rose-600 dark:text-rose-300">
              <RotateCcw className="w-3.5 h-3.5" /> Mistake Retry
            </div>
            <h3 className="font-display text-base font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1">
              Retry Previously Missed Questions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mistakeIds.length} question{mistakeIds.length === 1 ? '' : 's'} in your Mistake Book
            </p>
          </div>
          <button
            type="button"
            disabled={mistakeIds.length === 0}
            onClick={() =>
              onStartQuiz({
                title: `Mistake Retry (${mistakeIds.length} Qs)`,
                mode: 'mistake_retry',
                setKey: 'mistake-retry-all',
                questionIds: mistakeIds,
                deferredFeedback: false,
              })
            }
            className="min-h-[40px] px-4 rounded-xl liquid-btn-primary disabled:opacity-40 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {mistakeIds.length > 0 ? 'Retry Now' : 'No Mistakes'}
          </button>
        </section>

        {/* Daily Challenge */}
        <section className="glass-panel rounded-3xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 font-mono-num text-xs font-semibold text-indigo-600 dark:text-indigo-300">
              <Sparkles className="w-3.5 h-3.5" /> Daily Challenge
            </div>
            <h3 className="font-display text-base font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1">
              10 Adaptive Weak & Due Questions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {dueIds.length} SRS due today · Auto-balanced for daily streak
            </p>
          </div>
          <button
            type="button"
            onClick={launchDailyChallenge}
            className="min-h-[40px] px-4 rounded-xl liquid-btn-secondary text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Start 10 Qs
          </button>
        </section>
      </div>

      {/* Past Year Papers Archive */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1221] dark:text-[#F8FAFC] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-sky-500" />
            Past Year Papers
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Authentic duration, marking scheme, and deferred feedback read directly from paper metadata
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {papersWithCounts.map(({ paper, questions: pQs }) => (
            <div
              key={paper.paper_id}
              className="rounded-2xl bg-white/50 dark:bg-white/[0.04] border border-white/75 dark:border-white/12 p-4 flex flex-col justify-between gap-3 backdrop-blur-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#0B1221] dark:text-[#F8FAFC]">
                    {paper.title}
                  </span>
                  <span className="font-mono-num text-xs font-semibold text-sky-600 dark:text-sky-300">
                    {pQs.length}/{paper.total_questions}
                  </span>
                </div>
                <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {paper.duration_minutes} min · +{paper.marking.correct}/{paper.marking.wrong} ·{' '}
                  {paper.pattern_notes}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onStartQuiz({
                    title: paper.title,
                    mode: 'year_paper',
                    setKey: `paper-${paper.paper_id}`,
                    questionIds: pQs.map((q) => q.id),
                    totalCountdownSec: Math.min(
                      paper.duration_minutes * 60,
                      Math.max(pQs.length * 60, 180)
                    ),
                    deferredFeedback: true,
                    paperMeta: paper,
                  })
                }
                className="w-full min-h-[38px] rounded-xl liquid-btn-secondary text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                Attempt ({pQs.length} loaded)
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Custom Test Builder */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0B1221] dark:text-[#F8FAFC] flex items-center gap-2">
              <Sliders className="w-5 h-5 text-indigo-500" />
              Custom Test Builder
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Filter by subject, chapter, year, exam, difficulty, and attempt status
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-sky-600 dark:text-sky-300">
            {customMatches.length} matching Qs
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select
            aria-label="Custom test subject"
            value={customSubject}
            onChange={(e) => {
              setCustomSubject(e.target.value as Subject | 'All');
              setCustomChapter('all');
            }}
            className={selectClass}
          >
            <option value="All">All Subjects</option>
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Custom test chapter"
            value={customChapter}
            onChange={(e) => setCustomChapter(e.target.value)}
            className={selectClass}
          >
            <option value="all">All Chapters</option>
            {CHAPTERS.filter(
              (c) => customSubject === 'All' || c.subject === customSubject
            ).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Custom test year"
            value={customYear}
            onChange={(e) => setCustomYear(e.target.value)}
            className={selectClass}
          >
            <option value="all">All Years</option>
            {availableYears.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Custom test exam"
            value={customExam}
            onChange={(e) => setCustomExam(e.target.value)}
            className={selectClass}
          >
            <option value="all">NEET + AIPMT</option>
            <option value="NEET-UG">NEET-UG</option>
            <option value="AIPMT">AIPMT</option>
          </select>

          <select
            aria-label="Custom test difficulty"
            value={customDiff}
            onChange={(e) => setCustomDiff(e.target.value as Difficulty | 'all')}
            className={selectClass}
          >
            <option value="all">All Difficulty</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <select
            aria-label="Custom test status filter"
            value={customStatus}
            onChange={(e) =>
              setCustomStatus(
                e.target.value as 'all' | 'not_attempted' | 'wrong_before' | 'bookmarked'
              )
            }
            className={selectClass}
          >
            <option value="all">Any Status</option>
            <option value="not_attempted">Not Attempted</option>
            <option value="wrong_before">Wrong Before</option>
            <option value="bookmarked">Bookmarked</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-4 flex-wrap text-xs font-medium text-slate-600 dark:text-slate-300">
            <label className="inline-flex items-center gap-2">
              <span>Questions:</span>
              <input
                type="number"
                min={1}
                max={180}
                value={customCount}
                onChange={(e) => setCustomCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 min-h-[38px] px-2 rounded-xl liquid-input font-mono-num font-bold text-center text-[#0B1221] dark:text-[#F8FAFC]"
              />
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={customDeferred}
                onChange={(e) => setCustomDeferred(e.target.checked)}
                className="w-4 h-4 rounded accent-sky-500"
              />
              <span>Exam mode (feedback at end)</span>
            </label>
          </div>

          <button
            type="button"
            disabled={customMatches.length === 0}
            onClick={() => {
              const picked = customMatches.slice(0, customCount);
              onStartQuiz({
                title: `Custom Test (${picked.length} Qs)`,
                mode: 'custom_test',
                setKey: `custom-${customSubject}-${customChapter}-${picked.length}`,
                questionIds: picked.map((q) => q.id),
                totalCountdownSec: picked.length * 60,
                deferredFeedback: customDeferred,
              });
            }}
            className="min-h-[42px] px-5 rounded-2xl liquid-btn-primary disabled:opacity-40 text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Build & Start ({Math.min(customCount, customMatches.length)} Qs)
          </button>
        </div>
      </section>

      {/* Ghost Race History */}
      {state.sessions.length > 0 && (
        <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#0B1221] dark:text-[#F8FAFC] flex items-center gap-2">
            <Ghost className="w-5 h-5 text-indigo-500" />
            Ghost Race · Replay Against Your Own Pace
          </h2>
          <div className="divide-y divide-slate-200/60 dark:divide-white/10">
            {state.sessions.slice(0, 5).map((sess) => (
              <div
                key={sess.session_id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0B1221] dark:text-[#F8FAFC] truncate">
                    {sess.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    Score {sess.score}/{sess.max_score} · {sess.total_time_sec}s total ·{' '}
                    {new Date(sess.completed_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => launchGhostRace(sess)}
                  className="min-h-[38px] px-4 rounded-xl liquid-btn-secondary text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Race Ghost
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
