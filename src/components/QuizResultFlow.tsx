import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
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
          x: 28 + (speedRatio / 2.2) * 544,
          y: a.is_correct ? 42 + (idx % 3) * 11 : 114 + (idx % 3) * 11,
          isCorrect: a.is_correct,
        };
      });
  }, [sessionAttempts, qMap, targetTimes]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden text-[#0B1221] dark:text-[#F1F5F9]">
      {/* Living Aurora Backdrop inside Result Modal */}
      <div className="aurora-backdrop" aria-hidden="true">
        <div className="aurora-ribbon aurora-ribbon-1" />
        <div className="aurora-ribbon aurora-ribbon-2" />
        <div className="aurora-ribbon aurora-ribbon-3" />
      </div>

      <header className="relative z-10 shrink-0 h-15 px-4 sm:px-6 liquid-glass-bar border-b flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-bold truncate">
          {session.title}
        </h2>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close results"
          className="w-9 h-9 rounded-xl liquid-btn-secondary flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* Frosted Liquid 3-Step Segmented Switcher */}
      <div className="relative z-10 shrink-0 px-4 py-3">
        <div className="max-w-3xl mx-auto rounded-2xl liquid-segment-track p-1 grid grid-cols-3 gap-1">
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
              className={`min-h-[38px] rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                step === tab.n
                  ? 'bg-white/90 dark:bg-white/[0.16] text-[#0B1221] dark:text-white shadow-[0_4px_14px_-2px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1221] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <main className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 py-4">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl mx-auto space-y-5 pb-10"
        >
          {/* STEP 1: SCOREBOARD */}
          {step === 1 && (
            <>
              <section className="liquid-hero-deck rounded-3xl p-6 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="font-mono-num text-xs font-semibold text-sky-300">
                      Final Score · +4 / -1 Marking
                    </p>
                    <div className="flex items-baseline gap-2.5 mt-2">
                      <span className="font-scoreboard text-5xl sm:text-6xl font-bold text-white leading-none">
                        {session.score}
                      </span>
                      <span className="font-mono-num text-2xl font-semibold text-slate-300">
                        / {session.max_score}
                      </span>
                    </div>
                    {analysis.previousBestScore !== null && (
                      <p className="font-mono-num text-xs text-slate-300 mt-2">
                        Personal best on this set:{' '}
                        <strong className="text-white">
                          {analysis.previousBestScore}
                        </strong>{' '}
                        {session.score > analysis.previousBestScore
                          ? '· New Personal Best!'
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        downloadScoreboardCardPng(session, accuracyPct, avgTimeSec, rankTier)
                      }
                      className="min-h-[42px] px-4 rounded-2xl border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap transition-colors backdrop-blur-md"
                    >
                      <Download className="w-4 h-4" />
                      Share Card PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => onGhostRaceReplay(session)}
                      className="min-h-[42px] px-5 rounded-2xl liquid-btn-primary text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Ghost Race Replay
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-6 pt-5 border-t border-white/15">
                  <div>
                    <p className="text-xs text-slate-300">Correct</p>
                    <p className="font-mono-num text-2xl font-bold text-emerald-300">
                      {session.correct_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-300">Wrong</p>
                    <p className="font-mono-num text-2xl font-bold text-rose-300">
                      {session.wrong_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-300">Skipped</p>
                    <p className="font-mono-num text-2xl font-bold text-slate-300">
                      {session.skipped_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-300">Accuracy</p>
                    <p className="font-mono-num text-2xl font-bold text-sky-300">
                      {accuracyPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-300">Avg Pace · Attempt</p>
                    <p className="font-mono-num text-2xl font-bold text-white">
                      {avgTimeSec}s · {attemptRatePct}%
                    </p>
                  </div>
                </div>
              </section>

              {/* Subject Breakdown Bars */}
              {subjectBreakdown.length > 0 && (
                <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3.5">
                  <h3 className="font-display text-base font-bold text-[#0B1221] dark:text-[#F8FAFC]">
                    Subject Accuracy Breakdown
                  </h3>
                  {subjectBreakdown.map((b) => (
                    <div key={b.subject}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#0B1221] dark:text-[#F8FAFC]">
                          {b.subject}
                        </span>
                        <span className="font-mono-num font-medium text-slate-500 dark:text-slate-400">
                          {b.correct}/{b.total} ({b.pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900/[0.08] dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            b.pct >= 75
                              ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
                              : 'bg-gradient-to-r from-sky-400 to-indigo-500'
                          }`}
                          style={{ width: `${b.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {/* Speed vs Accuracy Scatter Plot */}
              <section className="glass-panel rounded-3xl p-5 sm:p-6">
                <h3 className="font-display text-base font-bold text-[#0B1221] dark:text-[#F8FAFC] mb-2">
                  Speed vs Accuracy Quadrant
                </h3>
                <svg
                  viewBox="0 0 600 170"
                  className="w-full h-44"
                  role="img"
                  aria-label="Speed versus accuracy chart"
                >
                  <line
                    x1="275"
                    y1="14"
                    x2="275"
                    y2="156"
                    stroke="currentColor"
                    strokeDasharray="4 4"
                    className="text-slate-400/50"
                  />
                  <line
                    x1="14"
                    y1="86"
                    x2="586"
                    y2="86"
                    stroke="currentColor"
                    className="text-slate-400/30"
                  />
                  <text x="18" y="26" fontSize="11" fill="#059669" fontWeight="700">
                    Mastered (Fast & Right)
                  </text>
                  <text x="290" y="26" fontSize="11" fill="#0284C7" fontWeight="700">
                    Shaky (Slow & Right)
                  </text>
                  <text x="18" y="156" fontSize="11" fill="#D97706" fontWeight="700">
                    Careless (Fast & Wrong)
                  </text>
                  <text x="290" y="156" fontSize="11" fill="#E11D48" fontWeight="700">
                    Concept Gap (Slow & Wrong)
                  </text>
                  {scatterPoints.map((pt) => (
                    <circle
                      key={pt.idx}
                      cx={pt.x}
                      cy={pt.y}
                      r="6"
                      fill={pt.isCorrect ? '#10B981' : '#F43F5E'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>
              </section>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[44px] px-6 rounded-2xl liquid-btn-primary text-sm font-semibold inline-flex items-center gap-2"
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
                <div className="glass-panel rounded-3xl p-5">
                  <p className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                    Blind Spots (Sure + Wrong)
                  </p>
                  <p className="font-mono-num text-3xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                    {analysis.blindSpotQuestionIds.length}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    Questions you marked Sure but missed. Highest priority to re-check NCERT facts.
                  </p>
                </div>

                <div className="glass-panel rounded-3xl p-5">
                  <p className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                    Negative-Marking Guess Cost
                  </p>
                  <p
                    className={`font-mono-num text-3xl font-bold mt-1 ${
                      analysis.guessNegativeMarksLost > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {analysis.guessNegativeMarksLost > 0
                      ? `-${analysis.guessNegativeMarksLost} marks`
                      : '0 marks'}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {analysis.guessWrongCount > 0 ? (
                      <>
                        {analysis.guessWrongCount} wrong guesses. Skipping them would have scored{' '}
                        <strong className="text-[#0B1221] dark:text-white">
                          {analysis.scoreIfGuessesSkipped}
                        </strong>
                        .
                      </>
                    ) : (
                      'Zero negative marks lost to guesses in this session.'
                    )}
                  </p>
                </div>

                <div className="glass-panel rounded-3xl p-5">
                  <p className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                    Careless vs Concept Gaps
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1">
                    {analysis.carelessCount} Careless · {analysis.conceptGapCount} Concept Gaps
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    Fast misses indicate haste/misreading; slow misses indicate conceptual revision needed.
                  </p>
                </div>

                <div className="glass-panel rounded-3xl p-5">
                  <p className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                    Time Sinks & Skipped Solvable
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1">
                    {analysis.timeSinkQuestionIds.length} Time Sinks ·{' '}
                    {analysis.skippedButSolvableIds.length} Skipped Solvable
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    Time sinks took over 2× target pace. Skipped solvable were answered right before.
                  </p>
                </div>
              </div>

              {/* Strong vs Weak Chapters */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <section className="glass-panel rounded-3xl p-5">
                  <h3 className="font-display text-base font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2 mb-3">
                    <Award className="w-4 h-4" /> Strong Chapters
                  </h3>
                  {analysis.strongChapters.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Hit ≥80% accuracy within target pace in a chapter to earn Strong status.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {analysis.strongChapters.map((c) => (
                        <li key={c.chapterId} className="flex justify-between gap-2">
                          <span className="font-medium text-[#0B1221] dark:text-[#F8FAFC] truncate">
                            {c.name}
                          </span>
                          <span className="font-mono-num text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                            {c.accuracyPct}% · {c.avgTimeSec}s
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="glass-panel rounded-3xl p-5">
                  <h3 className="font-display text-base font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2 mb-3">
                    <TrendingUp className="w-4 h-4" /> Weak Chapters (by Marks Lost)
                  </h3>
                  {analysis.weakChapters.length === 0 ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                      Clean sweep — zero weak chapters in this session!
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {analysis.weakChapters.map((c) => (
                        <li key={c.chapterId} className="flex justify-between gap-2">
                          <span className="font-medium text-[#0B1221] dark:text-[#F8FAFC] truncate">
                            {c.name}
                          </span>
                          <span className="font-mono-num text-xs font-semibold text-rose-600 dark:text-rose-400 shrink-0">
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
                  className="min-h-[44px] px-6 rounded-2xl liquid-btn-primary text-sm font-semibold inline-flex items-center gap-2"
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
                <div className="rounded-3xl glass-panel border-emerald-400/50 bg-emerald-500/10 p-6 text-center">
                  <h3 className="font-display text-xl font-bold text-emerald-700 dark:text-emerald-300">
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
                  const pct = Math.min(
                    100,
                    Math.round((ch.currentAccuracyPct / ch.targetAccuracyPct) * 100)
                  );
                  return (
                    <div
                      key={ch.chapterId}
                      className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                            {ch.subject} Mastery Plan
                          </p>
                          <h3 className="font-display text-xl font-bold text-[#0B1221] dark:text-[#F8FAFC]">
                            {ch.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Target className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                          <span className="font-mono-num text-lg font-bold text-sky-600 dark:text-sky-300">
                            {ch.currentAccuracyPct}% / {ch.targetAccuracyPct}%
                          </span>
                        </div>
                      </div>

                      <div className="h-2 rounded-full bg-slate-900/[0.08] dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <p className="font-semibold text-[#0B1221] dark:text-[#F8FAFC] mb-1.5">
                            1. NCERT Topics to Revise
                          </p>
                          {ch.ncertRefsToRevise.length === 0 ? (
                            <p className="text-slate-500 dark:text-slate-400">
                              Focus on speed drills for this chapter.
                            </p>
                          ) : (
                            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                              {ch.ncertRefsToRevise.map((ref) => (
                                <li key={ref}>{ref}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-[#0B1221] dark:text-[#F8FAFC] mb-1.5">
                            2. Target Benchmark
                          </p>
                          <p className="text-slate-700 dark:text-slate-300">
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
                        className="min-h-[42px] px-5 rounded-2xl liquid-btn-primary text-xs font-semibold inline-flex items-center gap-2"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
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
                  className="min-h-[44px] px-6 rounded-2xl liquid-btn-secondary text-sm font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
};
