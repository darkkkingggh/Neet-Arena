import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  BarChart3,
  Clock,
  Grid,
  Play,
  Repeat,
  TrendingDown,
} from 'lucide-react';
import { ArenaDataState, Subject } from '../types';
import { SUBJECTS } from '../config/syllabus';
import {
  computeAnalyticsSnapshot,
  computeWeightageHeatmap,
} from '../core/analytics';

interface AnalysisViewProps {
  state: ArenaDataState;
  onPracticeSet: (title: string, questionIds: string[]) => void;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  state,
  onPracticeSet,
}) => {
  const [tab, setTab] = useState<'weakpoints' | 'heatmap' | 'concepts'>('weakpoints');
  const [heatmapSubject, setHeatmapSubject] = useState<Subject | 'All'>('All');

  const snapshot = useMemo(
    () =>
      computeAnalyticsSnapshot(
        state.questions,
        state.attempts,
        state.settings.target_times_sec,
        state.settings.include_out_of_syllabus
      ),
    [
      state.questions,
      state.attempts,
      state.settings.target_times_sec,
      state.settings.include_out_of_syllabus,
    ]
  );

  const heatmap = useMemo(
    () => computeWeightageHeatmap(state.questions, heatmapSubject),
    [state.questions, heatmapSubject]
  );

  const conceptClusters = useMemo(() => {
    const groups = new Map<
      string,
      { id: string; label: string; subject: Subject; questionIds: string[]; years: number[] }
    >();
    for (const q of state.questions) {
      if (!q.concept_group_id) continue;
      const g = groups.get(q.concept_group_id) ?? {
        id: q.concept_group_id,
        label: q.concept_group_label ?? q.topic,
        subject: q.subject,
        questionIds: [],
        years: [],
      };
      g.questionIds.push(q.id);
      g.years.push(q.year);
      groups.set(q.concept_group_id, g);
    }
    return Array.from(groups.values()).filter((g) => g.questionIds.length >= 2);
  }, [state.questions]);

  const reduceMotion = state.settings.reduce_motion;

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-[11px] font-bold uppercase tracking-[0.14em] text-sky-600 dark:text-sky-400">
            On-Device Weak-Point Engine
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1221] dark:text-slate-50 mt-1 leading-tight">
            Analysis
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Minimum 5 attempts to confirm a weakness · Live NCERT weightage index
          </p>
        </div>

        {/* Liquid Glass Segmented Switcher */}
        <div className="liquid-segment-track inline-flex rounded-2xl p-1 gap-1 self-start">
          {(
            [
              { key: 'weakpoints', label: 'Weak Points' },
              { key: 'heatmap', label: 'Heatmap' },
              { key: 'concepts', label: 'Repeated Concepts' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                tab === t.key
                  ? 'bg-white/92 dark:bg-white/[0.16] text-[#0B1221] dark:text-white shadow-[0_2px_10px_-2px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0B1221] dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <motion.div
        key={tab}
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* TAB 1: WEAK POINTS & PATTERNS */}
        {tab === 'weakpoints' && (
          <div className="space-y-5">
            {/* Top Frosted KPI Glass Panes */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glass-panel rounded-3xl p-4 sm:p-5">
                <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Overall Accuracy
                </p>
                <p className="font-scoreboard text-3xl font-extrabold text-[#0B1221] dark:text-slate-50 mt-1.5">
                  {snapshot.overallAccuracyPct}%
                </p>
                <p className="font-mono-num text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {snapshot.totalAttempts} attempts
                </p>
              </div>

              <div className="glass-panel rounded-3xl p-4 sm:p-5">
                <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Avg Time / Q
                </p>
                <p className="font-scoreboard text-3xl font-extrabold text-[#0B1221] dark:text-slate-50 mt-1.5">
                  {snapshot.overallAvgTimeSec}s
                </p>
                <p className="font-mono-num text-xs text-slate-600 dark:text-slate-400 mt-1">
                  P {snapshot.subjectAvgTimeSec.Physics}s · C {snapshot.subjectAvgTimeSec.Chemistry}s · B {snapshot.subjectAvgTimeSec.Biology}s
                </p>
              </div>

              <div className="glass-panel rounded-3xl p-4 sm:p-5">
                <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Blind Spots
                </p>
                <p className="font-scoreboard text-3xl font-extrabold text-rose-600 dark:text-rose-400 mt-1.5">
                  {snapshot.blindSpots.length}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Sure + Wrong errors
                </p>
              </div>

              <div className="glass-panel rounded-3xl p-4 sm:p-5">
                <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Right → Wrong
                </p>
                <p className="font-scoreboard text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1.5">
                  {snapshot.rightToWrongSwitches}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Second-guessing penalty
                </p>
              </div>
            </div>

            {/* 2x2 Time & Correctness Matrix */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                Time vs Correctness Matrix (vs Target Pace)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-2xl bg-emerald-500/[0.11] dark:bg-emerald-500/[0.16] border border-emerald-500/35 backdrop-blur-md p-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                  <div>
                    <p className="font-display text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                      Mastered
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Right & within target time
                    </p>
                  </div>
                  <span className="font-mono-num text-3xl font-bold text-emerald-700 dark:text-emerald-300">
                    {snapshot.quadCounts.mastered}
                  </span>
                </div>

                <div className="rounded-2xl bg-sky-500/[0.11] dark:bg-sky-500/[0.16] border border-sky-500/35 backdrop-blur-md p-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                  <div>
                    <p className="font-display text-base font-extrabold text-sky-700 dark:text-sky-300">
                      Shaky: needs speed
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Right, but over target time
                    </p>
                  </div>
                  <span className="font-mono-num text-3xl font-bold text-sky-700 dark:text-sky-300">
                    {snapshot.quadCounts.shaky_needs_speed}
                  </span>
                </div>

                <div className="rounded-2xl bg-violet-500/[0.11] dark:bg-violet-500/[0.16] border border-violet-500/35 backdrop-blur-md p-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                  <div>
                    <p className="font-display text-base font-extrabold text-violet-700 dark:text-violet-300">
                      Careless or overconfident
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Wrong & fast (within target)
                    </p>
                  </div>
                  <span className="font-mono-num text-3xl font-bold text-violet-700 dark:text-violet-300">
                    {snapshot.quadCounts.careless_or_overconfident}
                  </span>
                </div>

                <div className="rounded-2xl bg-rose-500/[0.11] dark:bg-rose-500/[0.16] border border-rose-500/35 backdrop-blur-md p-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                  <div>
                    <p className="font-display text-base font-extrabold text-rose-700 dark:text-rose-300">
                      Concept gap
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Wrong & slow (over target)
                    </p>
                  </div>
                  <span className="font-mono-num text-3xl font-bold text-rose-700 dark:text-rose-300">
                    {snapshot.quadCounts.concept_gap}
                  </span>
                </div>
              </div>
            </section>

            {/* Ranked Plain-Language Weak Points */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-rose-500 dark:text-rose-400" />
                Ranked Weak Points
              </h2>

              {snapshot.weakPoints.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-400 py-3">
                  Attempt questions in Practice or Mock Tests to populate personalized weak-point insights.
                </p>
              ) : (
                <div className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.1]">
                  {snapshot.weakPoints.slice(0, 8).map((wp) => (
                    <div
                      key={wp.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap font-mono-num text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-bold text-[#0B1221] dark:text-slate-50">
                            {wp.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              wp.confidenceStatus === 'confirmed'
                                ? 'font-bold text-rose-600 dark:text-rose-400'
                                : 'font-bold text-sky-600 dark:text-sky-400'
                            }
                          >
                            {wp.confidenceStatus === 'confirmed'
                              ? 'Confirmed (5+ attempts)'
                              : 'Early signal (<5 attempts)'}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-200 mt-1">
                          {wp.summary}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onPracticeSet(`Weak Point: ${wp.label}`, wp.questionIds)}
                        className="min-h-[40px] px-4 rounded-2xl liquid-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        Practice These ({wp.questionIds.length})
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Pattern Detectors Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Weak Question Types */}
              <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3.5">
                <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  Accuracy by Question Type
                </h2>
                {snapshot.weakQuestionTypes.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    No question-type data recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {snapshot.weakQuestionTypes.map((wt) => (
                      <div key={wt.type}>
                        <div className="flex justify-between text-xs mb-1.5 gap-2">
                          <span className="font-bold text-[#0B1221] dark:text-slate-50">
                            {wt.type} ({wt.confidenceStatus === 'confirmed' ? 'Confirmed' : 'Early signal'})
                          </span>
                          <span className="font-mono-num text-slate-600 dark:text-slate-400 shrink-0">
                            {wt.accuracyPct}% · {wt.avgTimeSec}s · {wt.attempts} Qs
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.1] overflow-hidden shadow-inner">
                          <div
                            className={`h-full rounded-full ${
                              wt.accuracyPct >= 75
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                                : 'bg-gradient-to-r from-rose-500 to-pink-500'
                            }`}
                            style={{ width: `${wt.accuracyPct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Behavioral & Fatigue Signals */}
              <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    Behavioral & Fatigue Signals
                  </h2>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {snapshot.fatigueAlert.message}
                  </p>
                </div>

                {snapshot.distractorHabits.length > 0 && (
                  <div>
                    <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Most Frequent Distractor Traps
                    </p>
                    <div className="space-y-1.5 text-xs text-[#0B1221] dark:text-slate-100">
                      {snapshot.distractorHabits.slice(0, 4).map((d) => (
                        <div key={d.distractorType} className="flex justify-between">
                          <span className="capitalize">
                            {d.distractorType.replace(/_/g, ' ')}
                          </span>
                          <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                            {d.count}×
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Accuracy by Difficulty
                  </p>
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    {(['easy', 'medium', 'hard'] as const).map((d) => (
                      <div
                        key={d}
                        className="glass-panel-sm rounded-2xl p-3"
                      >
                        <p className="font-mono-num text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400">
                          {d}
                        </p>
                        <p className="font-scoreboard text-xl font-extrabold text-[#0B1221] dark:text-slate-50 mt-0.5">
                          {snapshot.difficultyAccuracy[d].accuracyPct}%
                        </p>
                        <p className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                          {snapshot.difficultyAccuracy[d].attempts} Qs
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {snapshot.avoidedChapters.length > 0 && (
                  <div>
                    <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Chapters Not Started Yet
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {snapshot.avoidedChapters
                        .slice(0, 5)
                        .map((c) => c.name)
                        .join(' · ')}
                    </p>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: CHAPTER WEIGHTAGE HEATMAP */}
        {tab === 'heatmap' && (
          <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                  <Grid className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  Chapter Weightage Heatmap (Live from Bank)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Questions per chapter per year — high-yield chapters sorted to the top
                </p>
              </div>
              <select
                aria-label="Filter heatmap by subject"
                value={heatmapSubject}
                onChange={(e) => setHeatmapSubject(e.target.value as Subject | 'All')}
                className="liquid-input min-h-[38px] px-3.5 rounded-xl text-xs font-semibold text-[#0B1221] dark:text-slate-100"
              >
                <option value="All">All Subjects</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-900/12 dark:border-white/15 text-slate-500 dark:text-slate-400">
                    <th className="text-left py-2.5 pr-4 font-bold">Chapter</th>
                    {heatmap.years.map((yr) => (
                      <th key={yr} className="text-center px-2 py-2.5 font-mono-num font-bold">
                        {yr}
                      </th>
                    ))}
                    <th className="text-right pl-3 py-2.5 font-bold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.08]">
                  {heatmap.rows.slice(0, 25).map((row) => (
                    <tr key={row.chapter_id}>
                      <td className="py-2.5 pr-4 font-semibold text-[#0B1221] dark:text-slate-100 whitespace-nowrap">
                        {row.name}
                        <span className="ml-2 font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                          {row.subject}
                        </span>
                      </td>
                      {heatmap.years.map((yr) => {
                        const val = row.countsByYear[yr] ?? 0;
                        const intensity =
                          val === 0
                            ? 'bg-slate-900/[0.04] dark:bg-white/[0.04] text-slate-400 dark:text-slate-600'
                            : val === 1
                              ? 'bg-sky-500/18 text-sky-700 dark:text-sky-300 border border-sky-500/25'
                              : val === 2
                                ? 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm'
                                : 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm';
                        return (
                          <td key={yr} className="px-1 py-1.5 text-center">
                            <span
                              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono-num font-bold ${intensity}`}
                            >
                              {val > 0 ? val : '·'}
                            </span>
                          </td>
                        );
                      })}
                      <td className="pl-3 py-2 text-right font-mono-num text-sm font-bold text-[#0B1221] dark:text-slate-100">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: REPEATED CONCEPT CLUSTERS */}
        {tab === 'concepts' && (
          <section className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400 px-0.5">
              Questions testing the exact same recurring NCERT concept across multiple years. Near-duplicates are flagged for review in Profile → Data Pipeline, never auto-merged.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {conceptClusters.map((c) => (
                <div
                  key={c.id}
                  className="glass-panel liquid-card-interactive rounded-3xl p-5 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-mono-num text-xs font-bold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                      <Repeat className="w-3.5 h-3.5" /> {c.subject} · {c.questionIds.length} Qs
                    </p>
                    <h3 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 mt-1">
                      {c.label}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-mono-num">
                      Years: {Array.from(new Set(c.years)).sort().join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPracticeSet(`Repeated Concept: ${c.label}`, c.questionIds)}
                    className="min-h-[40px] px-4 rounded-2xl liquid-btn-primary text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    Practice Set
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </motion.div>
    </div>
  );
};
