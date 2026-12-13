import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Atom,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dna,
  Flame,
  FlaskConical,
  FolderOpen,
  Layers,
  Play,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  ArenaDataState,
  Difficulty,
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

const SUBJECT_VISUALS: Record<
  Subject,
  {
    code: string;
    artworkSrc: string;
    artworkAlt: string;
    artworkClass: string;
    icon: React.ComponentType<{ className?: string }>;
    barGradient: string;
    tintText: string;
    fallbackBg: string;
  }
> = {
  Physics: {
    code: '01 · Physics',
    artworkSrc: '/src/assets/images/liquid_physics_prism_1797184464682.jpg',
    artworkAlt: 'Crystal glass optical prism refracting glacial cyan and sapphire aurora waves',
    artworkClass: 'scale-[1.02] group-hover:scale-[1.07]',
    icon: Atom,
    barGradient: 'bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500',
    tintText: 'text-sky-600 dark:text-sky-300',
    fallbackBg: 'bg-gradient-to-br from-sky-400/25 via-blue-500/20 to-indigo-500/25',
  },
  Chemistry: {
    code: '02 · Chemistry',
    artworkSrc: '/src/assets/images/liquid_chemistry_crystal_1797184467305.jpg',
    artworkAlt: 'Sculptural transparent glass hexagonal benzene lattice with iridescent indigo and teal refractions',
    artworkClass: 'scale-[1.02] group-hover:scale-[1.07]',
    icon: FlaskConical,
    barGradient: 'bg-gradient-to-r from-indigo-400 via-violet-500 to-cyan-400',
    tintText: 'text-indigo-600 dark:text-indigo-300',
    fallbackBg: 'bg-gradient-to-br from-indigo-500/25 via-violet-500/20 to-cyan-400/25',
  },
  Biology: {
    code: '03 · Biology',
    artworkSrc: '/src/assets/images/liquid_biology_helix_1797184467220.jpg',
    artworkAlt: 'Translucent blown glass DNA double helix intertwined with frosted glass botanical leaves in emerald aurora light',
    artworkClass: 'scale-[1.02] group-hover:scale-[1.07]',
    icon: Dna,
    barGradient: 'bg-gradient-to-r from-emerald-400 via-teal-500 to-sky-400',
    tintText: 'text-emerald-700 dark:text-emerald-300',
    fallbackBg: 'bg-gradient-to-br from-emerald-400/25 via-teal-500/20 to-sky-400/25',
  },
};

export const PracticeView: React.FC<PracticeViewProps> = ({
  state,
  onStartQuiz,
  onOpenFlashcards,
}) => {
  const [drill, setDrill] = useState<DrillState>({ level: 'home' });
  const [searchQuery, setSearchQuery] = useState('');
  const [failedArt, setFailedArt] = useState<Record<string, boolean>>({});

  // Chapter question grid filters
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [examFilter, setExamFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [diffFilter, setDiffFilter] = useState<string>('all');

  const reduceMotion = state.settings.reduce_motion;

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
        if (
          item.options.some(
            (o) =>
              o.explanation.toLowerCase().includes(q) ||
              o.text.toLowerCase().includes(q)
          )
        ) {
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

  const launchDailyChallenge = () => {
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
  };

  const drillMotionProps = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const },
      };

  // HOME SCREEN
  if (drill.level === 'home') {
    const ringRadius = 36;
    const circumference = 2 * Math.PI * ringRadius;
    const strokeDashoffset = circumference - (dailyPct / 100) * circumference;

    return (
      <motion.div key="practice-home" {...drillMotionProps} className="space-y-8">
        {/* Asymmetric 12-Column Liquid Glass × Aurora Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left 7 Cols: Refractive Twilight Aurora Liquid Chamber */}
          <div className="lg:col-span-7 liquid-hero-deck rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono-num text-xs font-semibold text-sky-300">
                  {gamification.rankTier} · Level {gamification.level} · {gamification.xp} XP
                </p>
                <h1 className="font-display text-[32px] sm:text-[40px] font-bold tracking-[-0.03em] leading-[1.06] text-white mt-2 text-balance">
                  NEET Practice Deck
                </h1>
                <p className="text-sm text-slate-300 mt-2 max-w-md leading-relaxed">
                  {overallCounter.total.toLocaleString()} {includeOos ? 'archived' : 'NEET 2026'} previous-year questions across 94 NCERT chapters.
                </p>
              </div>

              {/* Liquid Glass Luminous Goal Ring */}
              <div className="relative w-[90px] h-[90px] shrink-0 hidden sm:flex items-center justify-center rounded-full bg-white/[0.06] border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
                <svg className="w-[84px] h-[84px] -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                  <defs>
                    <linearGradient id="auroraGoalRing" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="50%" stopColor="#818CF8" />
                      <stop offset="100%" stopColor="#34D399" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="44"
                    cy="44"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="44"
                    cy="44"
                    r={ringRadius}
                    fill="none"
                    stroke={dailyPct >= 100 ? '#34D399' : 'url(#auroraGoalRing)'}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono-num text-[17px] font-bold text-white leading-none">
                    {dailyPct}%
                  </span>
                  <span className="text-[10px] font-medium text-sky-200/80 mt-1">
                    Goal
                  </span>
                </div>
              </div>
            </div>

            {/* 3-Column Translucent Glass Readout Strip */}
            <div className="grid grid-cols-3 gap-4 py-4 border-y border-white/15">
              <div>
                <p className="text-xs font-medium text-slate-300/85">Daily Target</p>
                <p className="font-mono-num text-lg sm:text-xl font-bold text-white mt-0.5">
                  {todayLog.questions_done}
                  <span className="text-slate-400">/{dailyGoal}</span>
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-300/85">Bank Solved</p>
                <p className="font-mono-num text-lg sm:text-xl font-bold text-white mt-0.5">
                  {overallCounter.attempted.toLocaleString()}
                  <span className="text-slate-400 text-sm">
                    /{overallCounter.total.toLocaleString()}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-300/85">Study Streak</p>
                <p className="font-mono-num text-lg sm:text-xl font-bold text-sky-300 mt-0.5 inline-flex items-center gap-1">
                  <Flame className="w-4 h-4" />
                  {gamification.dailyStreak}d
                </p>
              </div>
            </div>

            {/* Primary Luminous Liquid Launch Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <button
                type="button"
                onClick={launchDailyChallenge}
                className="min-h-[48px] px-6 py-3 rounded-2xl liquid-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Daily 10
              </button>
              <p className="font-mono-num text-[11px] text-slate-300/85 leading-snug">
                Target pace · {state.settings.target_times_sec.Physics}s Phy ·{' '}
                {state.settings.target_times_sec.Chemistry}s Chem ·{' '}
                {state.settings.target_times_sec.Biology}s Bio
              </p>
            </div>
          </div>

          {/* Right 5 Cols: Frosted Glass Search + Revisions / Flashcards */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Instant Keyword Search Glass Pane */}
            <div className="glass-panel rounded-3xl p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label
                    htmlFor="arena-keyword-search"
                    className="font-display text-base font-bold text-[#0B1221] dark:text-[#F8FAFC]"
                  >
                    Search Question Bank
                  </label>
                  <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                    2010–2021
                  </span>
                </div>
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    id="arena-keyword-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Formulas, chapters, or topics..."
                    className="w-full min-h-[44px] pl-10 pr-9 rounded-2xl liquid-input text-sm text-[#0B1221] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                Matches question stems, options, key concepts, and explanations offline.
              </p>
            </div>

            {/* Split 2-Col Frosted Glass Utility Cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Revisions Due
                  </p>
                  <p className="font-mono-num text-3xl font-bold text-sky-600 dark:text-sky-300 mt-1 leading-none">
                    {dueIds.length}
                  </p>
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
                  className="w-full min-h-[38px] px-3 rounded-xl liquid-btn-secondary disabled:opacity-45 text-xs font-semibold whitespace-nowrap"
                >
                  {dueIds.length > 0 ? `Review (${dueIds.length})` : 'Caught up'}
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenFlashcards}
                className="text-left glass-panel liquid-card-interactive rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3 group"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-400/20 via-indigo-400/20 to-emerald-400/20 border border-white/75 dark:border-white/15 text-sky-700 dark:text-sky-300 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <Layers className="w-4 h-4" />
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <p className="font-display text-[17px] font-bold text-[#0B1221] dark:text-[#F8FAFC] leading-tight">
                    Flashcards
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Rapid flip recall
                  </p>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* Live Search Dropdown Results */}
        {searchQuery.trim().length >= 2 && (
          <section className="glass-panel rounded-3xl divide-y divide-slate-200/60 dark:divide-white/10 overflow-hidden">
            {searchResults.length === 0 ? (
              <p className="p-5 text-sm text-slate-500 dark:text-slate-400">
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
                  className="w-full text-left p-4 hover:bg-white/50 dark:hover:bg-white/[0.05] transition-colors flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-mono-num text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {q.subject} · {CHAPTER_BY_ID[q.chapter_id]?.name} · {q.exam} {q.year}
                      {q.syllabus_status === 'out_of_2026' ? ' · Out of 2026 Syllabus' : ''}
                    </p>
                    <p className="text-sm font-medium text-[#0B1221] dark:text-[#F8FAFC] line-clamp-2 mt-1">
                      <MathText text={q.text} />
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                </button>
              ))
            )}
          </section>
        )}

        {/* Three Bespoke Liquid-Glass Scientific Subject Cards */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 mb-4">
            <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#0B1221] dark:text-[#F8FAFC] leading-tight">
              Select Discipline
            </h2>
            <p className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
              94 chapters · {includeOos ? 'Including out-of-syllabus' : 'NEET 2026 syllabus'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                  ? '28 chapters · Direct index'
                  : subject === 'Chemistry'
                    ? '30 chapters · Physical · Inorganic · Organic'
                    : '36 chapters · Botany · Zoology';
              const visual = SUBJECT_VISUALS[subject];
              const SubjectIcon = visual.icon;
              const artFailed = Boolean(failedArt[subject]);

              return (
                <button
                  key={subject}
                  type="button"
                  onClick={() => openSubject(subject)}
                  className="group text-left glass-panel liquid-card-interactive rounded-3xl overflow-hidden flex flex-col justify-between p-2.5"
                >
                  {/* Full-Bleed Liquid Glass Optical Artwork Window */}
                  <div className="relative h-44 w-full rounded-[20px] overflow-hidden bg-slate-900/10 dark:bg-slate-950/60 border border-white/60 dark:border-white/15">
                    {!artFailed ? (
                      <img
                        src={visual.artworkSrc}
                        alt={visual.artworkAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedArt((prev) => ({ ...prev, [subject]: true }))
                        }
                        className={`w-full h-full object-cover object-center transition-transform duration-500 ${visual.artworkClass}`}
                      />
                    ) : (
                      <div className={`w-full h-full flex items-center justify-center ${visual.fallbackBg}`}>
                        <SubjectIcon className={`w-14 h-14 ${visual.tintText} opacity-85`} />
                      </div>
                    )}
                    {/* Subtle specular top-edge sheen inside artwork frame */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[20px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.55)] bg-gradient-to-t from-slate-950/35 via-transparent to-white/10"
                    />
                  </div>

                  {/* Clean Glass Card Content */}
                  <div className="px-3 pt-4 pb-2.5 flex-1 flex flex-col justify-between gap-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={`font-mono-num text-[11px] font-semibold ${visual.tintText}`}>
                          {visual.code}
                        </p>
                        <h3 className="font-display text-[23px] font-bold text-[#0B1221] dark:text-[#F8FAFC] leading-tight mt-0.5">
                          {subject}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                          {subtitle}
                        </p>
                      </div>
                      <span className="w-9 h-9 rounded-full liquid-btn-secondary flex items-center justify-center text-slate-700 dark:text-slate-200 group-hover:bg-sky-500 group-hover:text-white group-hover:border-sky-400 transition-colors shrink-0 mt-1">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <CounterBadge counter={counter} size="lg" />
                        <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                          {counter.attempted > 0 ? `${counter.accuracyPct}% acc` : `${pct}% done`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900/[0.08] dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            counter.isComplete
                              ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
                              : visual.barGradient
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </motion.div>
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
    const visual = SUBJECT_VISUALS[drill.subject];

    return (
      <motion.div
        key={`groups-${drill.subject}`}
        {...drillMotionProps}
        className="space-y-6"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDrill({ level: 'home' })}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-2xl liquid-btn-secondary text-xs font-semibold"
          >
            <ChevronLeft className="w-4 h-4" />
            Practice Deck
          </button>
          <CounterBadge counter={subjectCounter} size="lg" />
        </div>

        <div>
          <p className={`font-mono-num text-xs font-semibold ${visual.tintText}`}>
            {visual.code}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1">
            {drill.subject}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Select a branch to browse NCERT chapters
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {groups.map((grp, i) => {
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
                className="group text-left glass-panel liquid-card-interactive rounded-3xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono-num text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      0{i + 1} · Branch
                    </span>
                    <h3 className="font-display text-xl font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1">
                      {grp} {drill.subject === 'Chemistry' ? 'Chemistry' : ''}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {chaptersCount} chapters
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <CounterBadge counter={counter} size="md" />
                    <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                      {pct}% done
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900/[0.08] dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        counter.isComplete
                          ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
                          : visual.barGradient
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {removedOos.length > 0 && (
          <button
            type="button"
            onClick={() => setDrill({ level: 'oos_folder', subject: drill.subject })}
            className="w-full text-left rounded-3xl border oos-surface p-5 flex items-center justify-between gap-3 transition-transform hover:-translate-y-0.5 shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <FolderOpen className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold truncate">
                  Out of syllabus ({drill.subject} legacy chapters)
                </p>
                <p className="text-xs opacity-90">
                  Not in the NEET 2026 syllabus · Safe to skip · {removedOos.length} question
                  {removedOos.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        )}
      </motion.div>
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
    const visual = SUBJECT_VISUALS[drill.subject];

    return (
      <motion.div
        key={`chapters-${drill.subject}-${drill.group ?? 'all'}`}
        {...drillMotionProps}
        className="space-y-6"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              drill.subject === 'Physics'
                ? setDrill({ level: 'home' })
                : setDrill({ level: 'groups', subject: drill.subject })
            }
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-2xl liquid-btn-secondary text-xs font-semibold"
          >
            <ChevronLeft className="w-4 h-4" />
            {drill.subject === 'Physics' ? 'Practice Deck' : drill.subject}
          </button>
          <CounterBadge counter={parentCounter} size="lg" />
        </div>

        <div>
          <p className={`font-mono-num text-xs font-semibold ${visual.tintText}`}>
            {visual.code} · {chapters.length} chapters
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1">
            {drill.group ? `${drill.group} (${drill.subject})` : drill.subject}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            NCERT Class 11 & 12 chapter index
          </p>
        </div>

        <div className="glass-panel rounded-3xl divide-y divide-slate-200/60 dark:divide-white/10 overflow-hidden">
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
                className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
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
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono-num text-xs font-semibold text-slate-400 dark:text-slate-500 w-6 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[15px] font-semibold text-[#0B1221] dark:text-[#F8FAFC]">
                      {ch.name}
                    </span>
                    {hasOosInChapter && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border oos-surface">
                        Has Out-of-2026 Qs
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 mt-2 pl-9">
                    <span className="font-mono-num text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Class {ch.classLevel}
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <div className="flex-1 max-w-[160px] h-1.5 rounded-full bg-slate-900/[0.08] dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          counter.accuracyPct >= 75
                            ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
                            : counter.accuracyPct > 0
                              ? visual.barGradient
                              : 'bg-transparent'
                        }`}
                        style={{
                          width: `${
                            counter.attempted > 0 ? Math.max(8, counter.accuracyPct) : 0
                          }%`,
                        }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {counter.attempted > 0 ? `${counter.accuracyPct}% acc` : 'Not started'}
                    </span>
                  </div>
                </button>

                <div className="flex items-center justify-between sm:justify-end gap-4 pl-9 sm:pl-0 shrink-0">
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
                    className="min-h-[38px] px-4 rounded-xl liquid-btn-primary disabled:opacity-35 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3 h-3 fill-current" />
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
            className="w-full text-left rounded-3xl border oos-surface p-5 flex items-center justify-between gap-3 transition-transform hover:-translate-y-0.5 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <FolderOpen className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-display text-sm font-bold">
                  Out of syllabus ({drill.subject} removed chapters)
                </p>
                <p className="text-xs opacity-90">
                  Not in the NEET 2026 syllabus · Safe to skip · {removedOos.length} question
                  {removedOos.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        )}
      </motion.div>
    );
  }

  // OUT-OF-SYLLABUS LEGACY FOLDER
  if (drill.level === 'oos_folder') {
    const removed = getRemovedChapterQuestions(drill.subject, state.questions);
    return (
      <motion.div
        key={`oos-${drill.subject}`}
        {...drillMotionProps}
        className="space-y-5"
      >
        <button
          type="button"
          onClick={() =>
            drill.subject === 'Physics'
              ? setDrill({ level: 'chapters', subject: 'Physics', group: null })
              : setDrill({ level: 'groups', subject: drill.subject })
          }
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-2xl liquid-btn-secondary text-xs font-semibold"
        >
          <ChevronLeft className="w-4 h-4" />
          {drill.subject}
        </button>

        <div className="rounded-3xl border oos-surface p-5 shadow-sm">
          <h1 className="font-display text-xl font-bold">
            Out of Syllabus · {drill.subject} Removed Chapters
          </h1>
          <p className="text-xs mt-1 opacity-90">
            Not in the NEET 2026 syllabus. Safe to skip. Excluded from progress counters and weak-point analytics by default.
          </p>
        </div>

        <div className="space-y-2.5">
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
              className="w-full text-left rounded-2xl border oos-surface p-4 flex items-center justify-between gap-4 hover:opacity-90 transition-opacity"
            >
              <div className="min-w-0">
                <p className="font-mono-num text-xs font-semibold">
                  {q.exam} {q.year} · {CHAPTER_BY_ID[q.chapter_id]?.name ?? q.topic}
                </p>
                <p className="text-sm mt-1 line-clamp-2">
                  <MathText text={q.text} />
                </p>
              </div>
              <Play className="w-4 h-4 shrink-0" />
            </button>
          ))}
        </div>
      </motion.div>
    );
  }

  // CHAPTER DETAIL: NUMBERED QUESTION MATRIX + 5 FILTERS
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
    <motion.div
      key={`detail-${drill.chapterId}`}
      {...drillMotionProps}
      className="space-y-5"
    >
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
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-2xl liquid-btn-secondary text-xs font-semibold"
        >
          <ChevronLeft className="w-4 h-4" />
          Chapters
        </button>
        <CounterBadge counter={counter} size="lg" />
      </div>

      <div className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
            {chapter?.subject} {chapter?.group ? `· ${chapter.group}` : ''} · Class{' '}
            {chapter?.classLevel}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1221] dark:text-[#F8FAFC] mt-1">
            {chapter?.name}
          </h1>
          <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Target pace: {state.settings.target_times_sec[drill.subject]}s / Q ·{' '}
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
          className="min-h-[44px] px-5 py-2.5 rounded-2xl liquid-btn-primary disabled:opacity-40 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          {counter.attempted > 0 && counter.attempted < counter.total
            ? 'Resume Chapter'
            : 'Practice Chapter'}
        </button>
      </div>

      {/* Filters bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <select
          aria-label="Filter by year"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="min-h-[40px] px-3 rounded-xl liquid-input text-xs font-semibold text-[#0B1221] dark:text-[#F8FAFC]"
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
          className="min-h-[40px] px-3 rounded-xl liquid-input text-xs font-semibold text-[#0B1221] dark:text-[#F8FAFC]"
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
          className="min-h-[40px] px-3 rounded-xl liquid-input text-xs font-semibold text-[#0B1221] dark:text-[#F8FAFC]"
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
          className="min-h-[40px] px-3 rounded-xl liquid-input text-xs font-semibold text-[#0B1221] dark:text-[#F8FAFC]"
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
          className="min-h-[40px] px-3 rounded-xl liquid-input text-xs font-semibold text-[#0B1221] dark:text-[#F8FAFC] col-span-2 sm:col-span-1"
        >
          <option value="all">All Difficulty</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 px-0.5">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full border border-slate-400/60 bg-white/75 dark:bg-slate-800" />
          Not attempted
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          Correct 1st try
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          Wrong
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
          Recovered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full border oos-surface" />
          Out of 2026 syllabus
        </span>
      </div>

      {/* Numbered Question Matrix */}
      {filteredQuestions.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
            {chapterQuestions.length === 0
              ? 'No questions imported for this chapter yet. Import official paper batches from Profile → Data Pipeline.'
              : 'No questions match the selected filters.'}
          </p>
          {chapterQuestions.length > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-300"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
            {filteredQuestions.map((q, idx) => {
              const tile = getQuestionTileState(q.id, attemptsByQ);
              const isOos = q.syllabus_status === 'out_of_2026';

              let tileClass =
                'glass-panel-sm text-[#0B1221] dark:text-[#F8FAFC] hover:border-sky-400/70';
              if (isOos) {
                tileClass = 'border oos-surface';
              } else if (tile === 'clean_first') {
                tileClass =
                  'bg-emerald-500/15 border border-emerald-500/50 text-emerald-700 dark:text-emerald-300';
              } else if (tile === 'wrong') {
                tileClass =
                  'bg-rose-500/15 border border-rose-500/50 text-rose-700 dark:text-rose-300';
              } else if (tile === 'recovered') {
                tileClass =
                  'bg-sky-500/15 border border-sky-500/50 text-sky-700 dark:text-sky-300';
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
                  className={`min-h-[50px] rounded-2xl font-mono-num text-sm font-bold flex flex-col items-center justify-center transition-transform active:scale-95 ${tileClass}`}
                  aria-label={`Question ${idx + 1}, ${q.exam} ${q.year}, ${tile}`}
                >
                  <span>{idx + 1}</span>
                  <span className="text-[10px] font-medium opacity-75">
                    {q.year}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Preview list beneath matrix */}
          <div className="glass-panel rounded-3xl divide-y divide-slate-200/60 dark:divide-white/10 overflow-hidden">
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
                className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-[#0B1221] dark:text-[#F8FAFC]">
                      Q{idx + 1}
                    </span>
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
                        <span className="font-semibold text-sky-600 dark:text-sky-300">
                          Sample
                        </span>
                      </>
                    )}
                    {q.syllabus_status === 'out_of_2026' && (
                      <span className="px-1.5 py-0.5 rounded-md border oos-surface font-semibold">
                        Out of 2026 Syllabus
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#0B1221] dark:text-[#F8FAFC] mt-1 line-clamp-2">
                    <MathText text={q.text} />
                  </p>
                </div>
                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
              </button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};
