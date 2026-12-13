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

  // Custom Test Builder state (Section 5)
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

  // Papers that currently have questions in the DB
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
    // Targets 45 Physics, 45 Chemistry, 90 Biology prioritizing unattempted & missed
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Competitive Quiz & Mock Arena
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          All 7 timed practice & exam modes with paper-metadata marking and Ghost Race
        </p>
      </div>

      {/* Quick Competitive Cards: Sprint, Smart Mock, Mistake Retry, Daily 10 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Mode 2: Quiz Sprint */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#7C5CFF] text-xs font-bold">
              <Zap className="w-4 h-4" /> Quiz Sprint
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
              Countdown Sprint with Streak & Combo
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Instant feedback after every answer with live combo multipliers.
            </p>

            <div className="flex flex-wrap items-center gap-2 mt-4">
              {([10, 20, 30] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setSprintCount(cnt)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold border ${
                    sprintCount === cnt
                      ? 'bg-[#7C5CFF] border-[#7C5CFF] text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cnt} Qs
                </button>
              ))}
              <select
                aria-label="Sprint subject"
                value={sprintSubject}
                onChange={(e) => setSprintSubject(e.target.value as Subject | 'All')}
                className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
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
            className="w-full min-h-[46px] rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" /> Start {sprintCount}-Q Sprint
          </button>
        </section>

        {/* Mode 5: Mock Paper */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-500 text-xs font-bold">
              <Flame className="w-4 h-4" /> Smart Mock Paper
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
              180-Q Exam Format (45P · 45C · 90B)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Drawn automatically from unattempted and weak-chapter questions. Distraction-free exam mode with deferred results. Currently draws up to{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {Math.min(180, eligibleQuestions.length)} Qs
              </strong>{' '}
              from your loaded bank.
            </p>
          </div>
          <button
            type="button"
            disabled={eligibleQuestions.length === 0}
            onClick={launchMockPaper}
            className="w-full min-h-[46px] rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-90 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" /> Launch Mock Paper
          </button>
        </section>

        {/* Mode 6: Mistake Retry */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-rose-500 text-xs font-bold">
              <RotateCcw className="w-4 h-4" /> Mistake Retry
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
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
            className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-slate-200 disabled:dark:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {mistakeIds.length > 0 ? 'Retry Now' : 'No Mistakes'}
          </button>
        </section>

        {/* Mode 7: Daily Challenge */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#7C5CFF] text-xs font-bold">
              <Sparkles className="w-4 h-4" /> Daily Challenge
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
              10 Adaptive Weak & Due Questions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {dueIds.length} SRS due today · Auto-balanced for daily streak
            </p>
          </div>
          <button
            type="button"
            onClick={launchDailyChallenge}
            className="min-h-[44px] px-4 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Start 10 Qs
          </button>
        </section>
      </div>

      {/* Mode 3: Full Year Papers (from Paper Metadata table) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#7C5CFF]" />
              Past Year Papers (Real Pattern & Deferred Feedback)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Reads duration, marking scheme, and pattern directly from paper metadata.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {papersWithCounts.map(({ paper, questions: pQs }) => (
            <div
              key={paper.paper_id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {paper.title}
                  </span>
                  <span className="font-mono-num text-xs text-slate-500">
                    {pQs.length}/{paper.total_questions} Qs
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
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
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#7C5CFF] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5 text-[#7C5CFF]" />
                Attempt Paper ({pQs.length} loaded)
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Mode 4: Custom Test Builder */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#7C5CFF]" />
              Custom Test Builder
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Filter by subject, chapter, year, exam, difficulty, and attempt status
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-[#7C5CFF]">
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
            className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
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
            className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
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
            className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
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
            className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">NEET + AIPMT</option>
            <option value="NEET-UG">NEET-UG</option>
            <option value="AIPMT">AIPMT</option>
          </select>

          <select
            aria-label="Custom test difficulty"
            value={customDiff}
            onChange={(e) => setCustomDiff(e.target.value as Difficulty | 'all')}
            className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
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
            className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">Any Status</option>
            <option value="not_attempted">Not Attempted</option>
            <option value="wrong_before">Wrong Before</option>
            <option value="bookmarked">Bookmarked</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-4 flex-wrap text-xs text-slate-600 dark:text-slate-300">
            <label className="inline-flex items-center gap-2">
              <span>Questions:</span>
              <input
                type="number"
                min={1}
                max={180}
                value={customCount}
                onChange={(e) => setCustomCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 min-h-[38px] px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono-num text-center"
              />
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={customDeferred}
                onChange={(e) => setCustomDeferred(e.target.checked)}
                className="rounded border-slate-300 text-[#7C5CFF] focus:ring-[#7C5CFF]"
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
            className="min-h-[44px] px-5 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Build & Start ({Math.min(customCount, customMatches.length)} Qs)
          </button>
        </div>
      </section>

      {/* Ghost Race History (Section 12) */}
      {state.sessions.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Ghost className="w-4 h-4 text-[#7C5CFF]" />
            Ghost Race · Replay Against Your Own Pace
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.sessions.slice(0, 5).map((sess) => (
              <div
                key={sess.session_id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {sess.title}
                  </p>
                  <p className="text-xs text-slate-500 font-mono-num">
                    Score {sess.score}/{sess.max_score} · {sess.total_time_sec}s total ·{' '}
                    {new Date(sess.completed_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => launchGhostRace(sess)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#7C5CFF]/50 text-[#7C5CFF] hover:bg-[#7C5CFF]/10 text-xs font-semibold whitespace-nowrap shrink-0"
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
