import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Download,
  Play,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AttemptRecord,
  QuestionRecord,
  QuizSessionSummary,
  Subject,
} from '../types';
import { computeQuizFullAnalysis } from '../core/analytics';
import { downloadScoreboardCardPng } from '../utils/shareCard';

interface QuizResultFlowProps {
  session: QuizSessionSummary;
  sessionAttempts: AttemptRecord[];
  allAttempts: AttemptRecord[];
  allSessions: QuizSessionSummary[];
  questions: QuestionRecord[];
  targetTimes: Record<Subject, number>;
  rankTier: string;
  onPracticeWeakSet: (title: string, questionIds: string[]) => void;
  onGhostRaceReplay: (session: QuizSessionSummary) => void;
  onClose: () => void;
}

export const QuizResultFlow: React.FC<QuizResultFlowProps> = ({
  session,
  sessionAttempts,
  allAttempts,
  allSessions,
  questions,
  targetTimes,
  rankTier,
  onPracticeWeakSet,
  onGhostRaceReplay,
  onClose,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const qMap = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);

  const analysis = useMemo(
    () =>
      computeQuizFullAnalysis(
        session,
        sessionAttempts,
        allAttempts,
        allSessions,
        questions,
        targetTimes
      ),
    [session, sessionAttempts, allAttempts, allSessions, questions, targetTimes]
  );

  const attemptedCount = session.correct_count + session.wrong_count;
  const accuracyPct =
    attemptedCount > 0 ? Math.round((session.correct_count / attemptedCount) * 100) : 0;
  const attemptRatePct =
    session.question_ids.length > 0
      ? Math.round((attemptedCount / session.question_ids.length) * 100)
      : 0;
  const avgTimeSec =
    session.question_ids.length > 0
      ? Math.round(session.total_time_sec / session.question_ids.length)
      : 0;

  // Subject breakdown bars
  const subjectBreakdown = useMemo(() => {
    const agg: Record<Subject, { correct: number; total: number }> = {
      Physics: { correct: 0, total: 0 },
      Chemistry: { correct: 0, total: 0 },
      Biology: { correct: 0, total: 0 },
    };
    for (const att of sessionAttempts) {
      const q = qMap.get(att.question_id);
      if (!q || att.is_skipped) continue;
      agg[q.subject].total += 1;
      if (att.is_correct) agg[q.subject].correct += 1;
    }
    return (['Physics', 'Chemistry', 'Biology'] as Subject[])
      .filter((s) => agg[s].total > 0)
      .map((s) => ({
        subject: s,
        correct: agg[s].correct,
        total: agg[s].total,
        pct: Math.round((agg[s].correct / agg[s].total) * 100),
      }));
  }, [sessionAttempts, qMap]);

  // Speed vs Accuracy scatter points
  const scatterPoints = useMemo(() => {
    return sessionAttempts
      .filter((a) => !a.is_skipped)
      .map((a, idx) => {
        const q = qMap.get(a.question_id);
        const target = q ? targetTimes[q.subject] : 60;
        const speedRatio = Math.min(2.2, a.time_spent_sec / Math.max(1, target));
        return {
          idx: idx + 1,
          x: 24 + (speedRatio / 2.2) * 290,
          y: a.is_correct ? 32 + (idx % 3) * 10 : 108 + (idx % 3) * 10,
          isCorrect: a.is_correct,
        };
      });
  }, [sessionAttempts, qMap, targetTimes]);

  return (
    <div className="fixed inset-0 z-50 bg-[#F6F8FC] dark:bg-[#090D16] flex flex-col overflow-hidden">
      <header className="shrink-0 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
            {session.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close results"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* 3-Step Segmented Stepper (Section 9) */}
      <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] px-4 py-2.5">
        <div className="max-w-3xl mx-auto grid grid-cols-3 gap-2">
          {(
            [
              { n: 1, label: '1. Scoreboard' },
              { n: 2, label: '2. Full Analysis' },
              { n: 3, label: '3. Mastery Plan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.n}
              type="button"
              onClick={() => setStep(tab.n)}
              className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                step === tab.n
                  ? 'bg-[#7C5CFF] text-white'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-3xl mx-auto space-y-5 pb-10">
          {/* STEP 1: SCOREBOARD */}
          {step === 1 && (
            <>
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Final Score (+4 / -1)
                    </p>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="font-scoreboard text-6xl font-bold text-slate-900 dark:text-white leading-none">
                        {session.score}
                      </span>
                      <span className="font-scoreboard text-2xl font-bold text-slate-400">
                        / {session.max_score}
                      </span>
                    </div>
                    {analysis.previousBestScore !== null && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                        Personal best on this set:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {analysis.previousBestScore}
                        </strong>{' '}
                        {session.score > analysis.previousBestScore
                          ? '· New Personal Best!'
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadScoreboardCardPng(session, accuracyPct, avgTimeSec, rankTier)
                      }
                      className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#7C5CFF] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      Share Card PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => onGhostRaceReplay(session)}
                      className="min-h-[44px] px-4 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Play className="w-4 h-4" />
                      Ghost Race Replay
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="text-xs text-slate-500">Correct</p>
                    <p className="font-scoreboard text-2xl font-bold text-emerald-500">
                      {session.correct_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Wrong</p>
                    <p className="font-scoreboard text-2xl font-bold text-rose-500">
                      {session.wrong_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Skipped</p>
                    <p className="font-scoreboard text-2xl font-bold text-slate-500">
                      {session.skipped_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Accuracy</p>
                    <p className="font-scoreboard text-2xl font-bold text-[#7C5CFF]">
                      {accuracyPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Avg Pace · Attempt</p>
                    <p className="font-scoreboard text-2xl font-bold text-slate-900 dark:text-white">
                      {avgTimeSec}s · {attemptRatePct}%
                    </p>
                  </div>
                </div>
              </section>

              {/* Subject Breakdown Bars */}
              {subjectBreakdown.length > 0 && (
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Subject Accuracy Breakdown
                  </h3>
                  {subjectBreakdown.map((b) => (
                    <div key={b.subject}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {b.subject}
                        </span>
                        <span className="font-mono-num text-slate-500">
                          {b.correct}/{b.total} ({b.pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            b.pct >= 75 ? 'bg-emerald-500' : 'bg-[#7C5CFF]'
                          }`}
                          style={{ width: `${b.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {/* Speed vs Accuracy Scatter Plot */}
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
                  Speed vs Accuracy Quadrant
                </h3>
                <svg viewBox="0 0 340 160" className="w-full h-40" role="img" aria-label="Speed versus accuracy chart">
                  {/* Target pace vertical line at 1.0x */}
                  <line x1="156" y1="14" x2="156" y2="142" stroke="currentColor" strokeDasharray="4 4" className="text-slate-400" />
                  <line x1="16" y1="78" x2="326" y2="78" stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
                  <text x="20" y="24" fontSize="10" fill="#10B981" fontWeight="600">Mastered (Fast & Right)</text>
                  <text x="164" y="24" fontSize="10" fill="#7C5CFF" fontWeight="600">Shaky (Slow & Right)</text>
                  <text x="20" y="146" fontSize="10" fill="#F97316" fontWeight="600">Careless (Fast & Wrong)</text>
                  <text x="164" y="146" fontSize="10" fill="#F43F5E" fontWeight="600">Concept Gap (Slow & Wrong)</text>
                  {scatterPoints.map((pt) => (
                    <circle
                      key={pt.idx}
                      cx={pt.x}
                      cy={pt.y}
                      r="5.5"
                      fill={pt.isCorrect ? '#10B981' : '#F43F5E'}
                      fillOpacity="0.85"
                    />
                  ))}
                </svg>
              </section>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[46px] px-5 rounded-xl bg-[#7C5CFF] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  Next: Full Analysis <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {/* STEP 2: FULL ANALYSIS */}
          {step === 2 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <p className="text-xs font-medium text-slate-500">Blind Spots (Sure + Wrong)</p>
                  <p className="font-scoreboard text-3xl font-bold text-rose-500 mt-1">
                    {analysis.blindSpotQuestionIds.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Questions you marked Sure but missed. Highest priority to re-check NCERT facts.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <p className="text-xs font-medium text-slate-500">Negative-Marking Guess Cost</p>
                  <p
                    className={`font-scoreboard text-3xl font-bold mt-1 ${
                      analysis.guessNegativeMarksLost > 0 ? 'text-rose-500' : 'text-emerald-500'
                    }`}
                  >
                    {analysis.guessNegativeMarksLost > 0
                      ? `-${analysis.guessNegativeMarksLost} marks`
                      : '0 marks'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {analysis.guessWrongCount > 0 ? (
                      <>
                        {analysis.guessWrongCount} wrong guesses. Skipping them would have scored{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {analysis.scoreIfGuessesSkipped}
                        </strong>
                        .
                      </>
                    ) : (
                      'Zero negative marks lost to guesses in this session.'
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <p className="text-xs font-medium text-slate-500">Careless vs Concept Gaps</p>
                  <p className="font-scoreboard text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {analysis.carelessCount} Careless · {analysis.conceptGapCount} Concept Gaps
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Fast misses indicate haste/misreading; slow misses indicate conceptual revision needed.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <p className="text-xs font-medium text-slate-500">Time Sinks & Skipped Solvable</p>
                  <p className="font-scoreboard text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {analysis.timeSinkQuestionIds.length} Time Sinks ·{' '}
                    {analysis.skippedButSolvableIds.length} Skipped Solvable
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Time sinks took over 2× target pace. Skipped solvable were answered right before.
                  </p>
                </div>
              </div>

              {/* Strong vs Weak Chapters */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2 mb-3">
                    <Award className="w-4 h-4" /> Strong Chapters
                  </h3>
                  {analysis.strongChapters.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Hit ≥80% accuracy within target pace in a chapter to earn Strong status.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {analysis.strongChapters.map((c) => (
                        <li key={c.chapterId} className="flex justify-between gap-2">
                          <span className="text-slate-800 dark:text-slate-200 truncate">{c.name}</span>
                          <span className="font-mono-num text-xs text-emerald-500 shrink-0">
                            {c.accuracyPct}% · {c.avgTimeSec}s
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
                  <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2 mb-3">
                    <TrendingUp className="w-4 h-4" /> Weak Chapters (by Marks Lost)
                  </h3>
                  {analysis.weakChapters.length === 0 ? (
                    <p className="text-xs text-emerald-500 font-medium">
                      Clean sweep — zero weak chapters in this session!
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {analysis.weakChapters.map((c) => (
                        <li key={c.chapterId} className="flex justify-between gap-2">
                          <span className="text-slate-800 dark:text-slate-200 truncate">{c.name}</span>
                          <span className="font-mono-num text-xs text-rose-500 shrink-0">
                            -{c.marksLost} pts · {c.missedQuestionIds.length} missed
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="min-h-[46px] px-5 rounded-xl bg-[#7C5CFF] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  Next: Mastery Plan <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {/* STEP 3: MASTERY PLAN */}
          {step === 3 && (
            <div className="space-y-4">
              {analysis.weakChapters.length === 0 ? (
                <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center">
                  <h3 className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    All Chapters On Target
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                    No weak chapters detected in this session. Try a higher-volume Mock Paper or Quiz Sprint next.
                  </p>
                </div>
              ) : (
                analysis.weakChapters.map((ch) => {
                  const drillIds = Array.from(
                    new Set([...ch.missedQuestionIds, ...ch.slowQuestionIds])
                  );
                  const pct = Math.min(100, Math.round((ch.currentAccuracyPct / ch.targetAccuracyPct) * 100));
                  return (
                    <div
                      key={ch.chapterId}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs text-slate-500">{ch.subject} Mastery Plan</p>
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                            {ch.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Target className="w-4 h-4 text-[#7C5CFF]" />
                          <span className="font-scoreboard text-lg font-bold text-[#7C5CFF]">
                            {ch.currentAccuracyPct}% / {ch.targetAccuracyPct}%
                          </span>
                        </div>
                      </div>

                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#7C5CFF]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white mb-1.5">
                            1. NCERT Topics to Revise
                          </p>
                          {ch.ncertRefsToRevise.length === 0 ? (
                            <p className="text-slate-500">
                              Focus on speed drills for this chapter.
                            </p>
                          ) : (
                            <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                              {ch.ncertRefsToRevise.map((ref) => (
                                <li key={ref}>{ref}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white mb-1.5">
                            2. Target Benchmark
                          </p>
                          <p className="text-slate-600 dark:text-slate-300">
                            Hit <strong>{ch.targetAccuracyPct}% accuracy</strong> at ≤
                            {targetTimes[ch.subject]}s/Q across two sessions ({drillIds.length}{' '}
                            missed/slow Qs queued).
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onPracticeWeakSet(`Mastery Drill: ${ch.name}`, drillIds)
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] text-white text-xs font-semibold inline-flex items-center gap-2"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Practice Missed & Slow Set ({drillIds.length} Qs)
                      </button>
                    </div>
                  );
                })
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] px-5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-sm font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
