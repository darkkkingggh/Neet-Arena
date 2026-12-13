import React, { useMemo, useState } from 'react';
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Weak-Point Engine & Weightage
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            100% on-device diagnostic analytics · Minimum 5 attempts required to confirm a weakness
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
          {(
            [
              { key: 'weakpoints', label: 'Weak Points' },
              { key: 'heatmap', label: 'Weightage Heatmap' },
              { key: 'concepts', label: 'Repeated Concepts' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === t.key
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: WEAK POINTS & PATTERNS */}
      {tab === 'weakpoints' && (
        <div className="space-y-6">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-slate-500">Overall Accuracy</p>
              <p className="font-scoreboard text-3xl font-bold text-slate-900 dark:text-white mt-1">
                {snapshot.overallAccuracyPct}%
              </p>
              <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                {snapshot.totalAttempts} attempts
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-slate-500">Avg Time / Question</p>
              <p className="font-scoreboard text-3xl font-bold text-slate-900 dark:text-white mt-1">
                {snapshot.overallAvgTimeSec}s
              </p>
              <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                P {snapshot.subjectAvgTimeSec.Physics}s · C {snapshot.subjectAvgTimeSec.Chemistry}s · B {snapshot.subjectAvgTimeSec.Biology}s
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-slate-500">Blind Spots (Sure + Wrong)</p>
              <p className="font-scoreboard text-3xl font-bold text-rose-500 mt-1">
                {snapshot.blindSpots.length}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                High-confidence errors
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-slate-500">Right → Wrong Switches</p>
              <p className="font-scoreboard text-3xl font-bold text-orange-500 mt-1">
                {snapshot.rightToWrongSwitches}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Second-guessing penalty
              </p>
            </div>
          </div>

          {/* 2x2 Time & Correctness Matrix (Section 7) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#7C5CFF]" />
              Time vs Correctness Matrix (vs Target Pace)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/8 p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    Mastered
                  </p>
                  <p className="text-xs text-slate-500">Right & within target time</p>
                </div>
                <span className="font-scoreboard text-3xl font-bold text-emerald-500">
                  {snapshot.quadCounts.mastered}
                </span>
              </div>

              <div className="rounded-xl border border-[#7C5CFF]/35 bg-[#7C5CFF]/8 p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-[#7C5CFF]">Shaky: needs speed</p>
                  <p className="text-xs text-slate-500">Right, but over target time</p>
                </div>
                <span className="font-scoreboard text-3xl font-bold text-[#7C5CFF]">
                  {snapshot.quadCounts.shaky_needs_speed}
                </span>
              </div>

              <div className="rounded-xl border border-orange-500/35 bg-orange-500/8 p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-orange-600 dark:text-orange-400">
                    Careless or overconfident
                  </p>
                  <p className="text-xs text-slate-500">Wrong & fast (within target)</p>
                </div>
                <span className="font-scoreboard text-3xl font-bold text-orange-500">
                  {snapshot.quadCounts.careless_or_overconfident}
                </span>
              </div>

              <div className="rounded-xl border border-rose-500/35 bg-rose-500/8 p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                    Concept gap
                  </p>
                  <p className="text-xs text-slate-500">Wrong & slow (over target)</p>
                </div>
                <span className="font-scoreboard text-3xl font-bold text-rose-500">
                  {snapshot.quadCounts.concept_gap}
                </span>
              </div>
            </div>
          </section>

          {/* Ranked Plain-Language Weak Points with 1-Tap Drill Button (Section 7) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-rose-500" />
              Ranked Weak Points
            </h3>

            {snapshot.weakPoints.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                Attempt questions in Practice or Mock Tests to populate personalized weak-point insights.
              </p>
            ) : (
              <div className="space-y-3">
                {snapshot.weakPoints.slice(0, 8).map((wp) => (
                  <div
                    key={wp.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {wp.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            wp.confidenceStatus === 'confirmed'
                              ? 'font-semibold text-rose-500'
                              : 'font-semibold text-[#7C5CFF]'
                          }
                        >
                          {wp.confidenceStatus === 'confirmed'
                            ? 'Confirmed (5+ attempts)'
                            : 'Early signal (<5 attempts)'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                        {wp.summary}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onPracticeSet(`Weak Point: ${wp.label}`, wp.questionIds)}
                      className="min-h-[42px] px-4 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Practice These ({wp.questionIds.length})
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Pattern Detectors Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Weak Question Types */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#7C5CFF]" />
                Accuracy by Question Type
              </h3>
              {snapshot.weakQuestionTypes.length === 0 ? (
                <p className="text-xs text-slate-500">No question-type data recorded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {snapshot.weakQuestionTypes.map((wt) => (
                    <div key={wt.type}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {wt.type} ({wt.confidenceStatus === 'confirmed' ? 'Confirmed' : 'Early signal'})
                        </span>
                        <span className="font-mono-num text-slate-500">
                          {wt.accuracyPct}% · {wt.avgTimeSec}s · {wt.attempts} Qs
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            wt.accuracyPct >= 75 ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                          style={{ width: `${wt.accuracyPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Distractor Habits, Fatigue, Difficulty & Avoided Chapters */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-500" />
                  Behavioral & Fatigue Signals
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">
                  {snapshot.fatigueAlert.message}
                </p>
              </div>

              {snapshot.distractorHabits.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-slate-500 mb-1.5">
                    Most Frequent Distractor Traps
                  </p>
                  <div className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {snapshot.distractorHabits.slice(0, 4).map((d) => (
                      <div key={d.distractorType} className="flex justify-between">
                        <span className="capitalize">
                          {d.distractorType.replace(/_/g, ' ')}
                        </span>
                        <span className="font-mono-num font-bold">{d.count}×</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-bold text-slate-500 mb-1.5">
                  Accuracy by Difficulty
                </p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {(['easy', 'medium', 'hard'] as const).map((d) => (
                    <div
                      key={d}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5"
                    >
                      <p className="text-[11px] capitalize text-slate-500">{d}</p>
                      <p className="font-scoreboard text-xl font-bold text-slate-900 dark:text-white">
                        {snapshot.difficultyAccuracy[d].accuracyPct}%
                      </p>
                      <p className="text-[10px] font-mono-num text-slate-400">
                        {snapshot.difficultyAccuracy[d].attempts} Qs
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {snapshot.avoidedChapters.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-slate-500 mb-1.5">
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

      {/* TAB 2: CHAPTER WEIGHTAGE HEATMAP (Section 12) */}
      {tab === 'heatmap' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Grid className="w-4 h-4 text-[#7C5CFF]" />
                Chapter Weightage Heatmap (Computed Live from Bank)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Questions per chapter per year — high-yield chapters sorted to the top.
              </p>
            </div>
            <select
              aria-label="Filter heatmap by subject"
              value={heatmapSubject}
              onChange={(e) => setHeatmapSubject(e.target.value as Subject | 'All')}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200"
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
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="text-left py-2 pr-4 font-semibold">Chapter</th>
                  {heatmap.years.map((yr) => (
                    <th key={yr} className="text-center px-2 py-2 font-mono-num font-semibold">
                      {yr}
                    </th>
                  ))}
                  <th className="text-right pl-3 py-2 font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {heatmap.rows.slice(0, 25).map((row) => (
                  <tr key={row.chapter_id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {row.name}
                      <span className="ml-2 text-[10px] text-slate-400">{row.subject}</span>
                    </td>
                    {heatmap.years.map((yr) => {
                      const val = row.countsByYear[yr] ?? 0;
                      const intensity =
                        val === 0
                          ? 'bg-slate-100 dark:bg-slate-900 text-slate-400'
                          : val === 1
                            ? 'bg-[#7C5CFF]/25 text-[#6344F5] dark:text-[#C4B5FD]'
                            : val === 2
                              ? 'bg-[#7C5CFF]/55 text-white'
                              : 'bg-[#7C5CFF] text-white';
                      return (
                        <td key={yr} className="px-1 py-1.5 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-md font-mono-num font-bold ${intensity}`}
                          >
                            {val > 0 ? val : '·'}
                          </span>
                        </td>
                      );
                    })}
                    <td className="pl-3 py-2 text-right font-scoreboard text-base font-bold text-slate-900 dark:text-white">
                      {row.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: REPEATED CONCEPT CLUSTERS (Section 12) */}
      {tab === 'concepts' && (
        <section className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Questions testing the exact same recurring NCERT concept across multiple years. Near-duplicates are flagged for review in Profile → Data Pipeline, never auto-merged.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {conceptClusters.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-semibold text-[#7C5CFF] flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5" /> {c.subject} · {c.questionIds.length} Qs
                  </p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                    {c.label}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-mono-num">
                    Years: {Array.from(new Set(c.years)).sort().join(', ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onPracticeSet(`Repeated Concept: ${c.label}`, c.questionIds)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Practice Set
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
