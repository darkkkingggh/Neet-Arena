import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Flag,
  Flame,
  Grid,
  Repeat,
  StickyNote,
  X,
} from 'lucide-react';
import {
  AttemptRecord,
  ConfidenceLevel,
  ErrorReason,
  PaperMetadata,
  QuestionRecord,
  QuestionUserMeta,
  QuizMode,
  QuizSessionSummary,
  UserSettings,
} from '../types';
import { evaluateSubmission } from '../core/marking';
import { playFeedbackTone, triggerHaptic } from '../utils/soundAndHaptics';
import { MathText } from './MathText';
import { DiagramRenderer } from './DiagramRenderer';

export interface ActiveQuizConfig {
  title: string;
  mode: QuizMode;
  setKey: string;
  questionIds: string[];
  startIndex?: number;
  chapterId?: string;
  totalCountdownSec?: number;
  deferredFeedback?: boolean;
  paperMeta?: PaperMetadata;
  ghostSession?: QuizSessionSummary;
}

interface QuestionArenaProps {
  config: ActiveQuizConfig;
  questions: QuestionRecord[];
  existingAttempts: AttemptRecord[];
  questionMeta: Record<string, QuestionUserMeta>;
  bookmarkFolders: string[];
  settings: UserSettings;
  onRecordAttempt: (attempt: AttemptRecord) => void;
  onUpdateErrorReason: (attemptId: string, reason: ErrorReason) => void;
  onToggleBookmark: (questionId: string, folder?: string) => void;
  onSaveNote: (questionId: string, note: string) => void;
  onReportError: (questionId: string, note: string) => void;
  onUpdateResumeIndex: (chapterId: string, index: number) => void;
  onLaunchConceptCluster: (groupId: string, label: string) => void;
  onFinishSession: (summary: QuizSessionSummary, sessionAttempts: AttemptRecord[]) => void;
  onExit: () => void;
}

const ERROR_REASONS: Array<{ key: ErrorReason; label: string }> = [
  { key: 'concept_gap', label: 'Concept gap' },
  { key: 'silly_mistake', label: 'Silly mistake / misread' },
  { key: 'time_pressure', label: 'Time pressure' },
  { key: 'guessed', label: 'Guessed' },
  { key: 'forgot_fact_formula', label: 'Forgot fact / formula' },
  { key: 'confused_two_options', label: 'Confused 2 options' },
];

export const QuestionArena: React.FC<QuestionArenaProps> = ({
  config,
  questions,
  existingAttempts,
  questionMeta,
  bookmarkFolders,
  settings,
  onRecordAttempt,
  onUpdateErrorReason,
  onToggleBookmark,
  onSaveNote,
  onReportError,
  onUpdateResumeIndex,
  onLaunchConceptCluster,
  onFinishSession,
  onExit,
}) => {
  const sessionQuestions = useMemo(() => {
    const map = new Map(questions.map((q) => [q.id, q]));
    return config.questionIds
      .map((id) => map.get(id))
      .filter((q): q is QuestionRecord => Boolean(q));
  }, [questions, config.questionIds]);

  const sessionIdRef = useRef(`sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const startedAtRef = useRef(Date.now());

  const [currentIdx, setCurrentIdx] = useState(config.startIndex ?? 0);
  const [selectedByQ, setSelectedByQ] = useState<Record<string, '1' | '2' | '3' | '4' | null>>({});
  const [changesByQ, setChangesByQ] = useState<Record<string, number>>({});
  const [everSelectedRightByQ, setEverSelectedRightByQ] = useState<Record<string, boolean>>({});
  const [confidenceByQ, setConfidenceByQ] = useState<Record<string, ConfidenceLevel | null>>({});
  const [submittedAttemptsByQ, setSubmittedAttemptsByQ] = useState<Record<string, AttemptRecord>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [timeSpentByQ, setTimeSpentByQ] = useState<Record<string, number>>({});

  const [explanationsExpanded, setExplanationsExpanded] = useState(true);
  const [showPalette, setShowPalette] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportText, setReportText] = useState('');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [flashState, setFlashState] = useState<'none' | 'correct' | 'wrong'>('none');
  const [combo, setCombo] = useState(0);
  const [remainingTotalSec, setRemainingTotalSec] = useState<number | null>(
    config.totalCountdownSec ?? null
  );

  const isDeferred = Boolean(config.deferredFeedback);
  const currentQ = sessionQuestions[currentIdx];

  // Live timer that pauses automatically when document goes into background
  useEffect(() => {
    if (!currentQ) return;
    const isLocked = !isDeferred && Boolean(submittedAttemptsByQ[currentQ.id]);
    if (isLocked) return;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setTimeSpentByQ((prev) => ({
        ...prev,
        [currentQ.id]: (prev[currentQ.id] ?? 0) + 1,
      }));
      if (config.totalCountdownSec !== undefined) {
        setRemainingTotalSec((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [currentQ, isDeferred, submittedAttemptsByQ, config.totalCountdownSec]);

  // Save chapter resume pointer
  useEffect(() => {
    if (config.chapterId) {
      onUpdateResumeIndex(config.chapterId, currentIdx);
    }
  }, [config.chapterId, currentIdx, onUpdateResumeIndex]);

  // Auto-submit when countdown hits 0
  const finishHandledRef = useRef(false);
  useEffect(() => {
    if (remainingTotalSec === 0 && !finishHandledRef.current) {
      finishHandledRef.current = true;
      handleFinishQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingTotalSec]);

  if (!currentQ) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-8 text-center">
        <div className="aurora-backdrop" aria-hidden="true">
          <div className="aurora-ribbon aurora-ribbon-1" />
          <div className="aurora-ribbon aurora-ribbon-2" />
        </div>
        <div className="relative z-10 glass-panel rounded-3xl p-8 max-w-sm w-full">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No questions available for this session.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="mt-4 px-5 py-2.5 rounded-2xl liquid-btn-primary text-sm font-semibold"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const selectedOption = selectedByQ[currentQ.id] ?? null;
  const submittedAttempt = submittedAttemptsByQ[currentQ.id] ?? null;
  const isSubmitted = Boolean(submittedAttempt);
  const elapsedSec = timeSpentByQ[currentQ.id] ?? 0;
  const targetSec = settings.target_times_sec[currentQ.subject];
  const confidence = confidenceByQ[currentQ.id] ?? null;
  const meta = questionMeta[currentQ.id];
  const ghostTime = config.ghostSession?.per_question_times[currentQ.id];

  const handleSelectOption = (key: '1' | '2' | '3' | '4') => {
    if (!isDeferred && isSubmitted) return;
    const prev = selectedByQ[currentQ.id] ?? null;
    if (prev && prev !== key) {
      setChangesByQ((c) => ({ ...c, [currentQ.id]: (c[currentQ.id] ?? 0) + 1 }));
    }
    const evalIfNow = evaluateSubmission(currentQ, key, config.paperMeta);
    if (evalIfNow.is_correct) {
      setEverSelectedRightByQ((m) => ({ ...m, [currentQ.id]: true }));
    }
    setSelectedByQ((s) => ({ ...s, [currentQ.id]: key }));
    triggerHaptic(8);
  };

  const buildAttemptRecord = (
    q: QuestionRecord,
    idxInSession: number,
    chosen: '1' | '2' | '3' | '4' | null
  ): AttemptRecord => {
    const evalRes = evaluateSubmission(q, chosen, config.paperMeta);
    const priorCount = existingAttempts.filter((a) => a.question_id === q.id && !a.is_skipped).length;
    const switchedRightToWrong = Boolean(
      !evalRes.is_skipped && !evalRes.is_correct && everSelectedRightByQ[q.id]
    );
    return {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      question_id: q.id,
      session_id: sessionIdRef.current,
      attempt_number: priorCount + 1,
      selected_option: chosen,
      is_correct: evalRes.is_correct,
      is_skipped: evalRes.is_skipped,
      marks_awarded: evalRes.marks_awarded,
      time_spent_sec: Math.max(1, timeSpentByQ[q.id] ?? 1),
      answer_changes: changesByQ[q.id] ?? 0,
      switched_right_to_wrong: switchedRightToWrong,
      confidence: confidenceByQ[q.id] ?? null,
      mode: config.mode,
      timestamp: Date.now(),
      error_reason: null,
      question_index_in_session: idxInSession,
      total_questions_in_session: sessionQuestions.length,
    };
  };

  const handleSubmitCurrent = () => {
    if (!selectedOption || isSubmitted) return;
    const attempt = buildAttemptRecord(currentQ, currentIdx, selectedOption);
    setSubmittedAttemptsByQ((prev) => ({ ...prev, [currentQ.id]: attempt }));
    setExplanationsExpanded(true);
    onRecordAttempt(attempt);

    if (attempt.is_correct) {
      setCombo((c) => c + 1);
      setFlashState('correct');
      playFeedbackTone('correct', settings.sound_effects);
      triggerHaptic([12, 25, 18]);
    } else {
      setCombo(0);
      setFlashState('wrong');
      playFeedbackTone('wrong', settings.sound_effects);
      triggerHaptic([30, 30, 30]);
    }
    window.setTimeout(() => setFlashState('none'), 240);
  };

  const handleSkipCurrent = () => {
    if (currentIdx < sessionQuestions.length - 1) {
      setCurrentIdx((i) => i + 1);
    } else {
      handleFinishQuiz();
    }
  };

  const handleFinishQuiz = () => {
    const finalAttempts: AttemptRecord[] = [];
    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;
    let droppedCount = 0;

    sessionQuestions.forEach((q, idx) => {
      const existing = submittedAttemptsByQ[q.id];
      const att =
        existing ?? buildAttemptRecord(q, idx, selectedByQ[q.id] ?? null);
      if (!existing) {
        onRecordAttempt(att);
      }
      finalAttempts.push(att);

      const perQMax = config.paperMeta?.marking.correct ?? q.marks.correct;
      maxScore += perQMax;
      score += att.marks_awarded;

      if (q.answer_status === 'dropped') {
        droppedCount += 1;
      } else if (att.is_skipped) {
        skippedCount += 1;
      } else if (att.is_correct) {
        correctCount += 1;
      } else {
        wrongCount += 1;
      }
    });

    const totalTimeSec = Object.values(timeSpentByQ).reduce((s, t) => s + t, 0);
    const summary: QuizSessionSummary = {
      session_id: sessionIdRef.current,
      title: config.title,
      mode: config.mode,
      set_key: config.setKey,
      question_ids: sessionQuestions.map((q) => q.id),
      started_at: startedAtRef.current,
      completed_at: Date.now(),
      total_time_sec: Math.max(1, totalTimeSec),
      score,
      max_score: maxScore,
      correct_count: correctCount,
      wrong_count: wrongCount,
      skipped_count: skippedCount,
      dropped_count: droppedCount,
      per_question_times: { ...timeSpentByQ },
      attempt_ids: finalAttempts.map((a) => a.id),
    };

    onFinishSession(summary, finalAttempts);
  };

  const fontSizeClass =
    settings.font_size === 'sm'
      ? 'text-[15px] leading-relaxed'
      : settings.font_size === 'lg'
        ? 'text-[19px] leading-relaxed'
        : 'text-[17px] leading-relaxed';

  // Pace bar gradient: Emerald within target, Sky-Indigo approaching limit, Rose over 1.35x (never yellow)
  const pacePct = Math.min(100, Math.round((elapsedSec / Math.max(1, targetSec)) * 100));
  const paceColor =
    elapsedSec <= targetSec
      ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
      : elapsedSec <= targetSec * 1.35
        ? 'bg-gradient-to-r from-sky-400 to-indigo-500'
        : 'bg-gradient-to-r from-rose-500 to-pink-500';

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const totalRingPct =
    config.totalCountdownSec && remainingTotalSec !== null
      ? Math.max(0, (remainingTotalSec / config.totalCountdownSec) * 100)
      : null;

  const isOos = currentQ.syllabus_status === 'out_of_2026';

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden text-[#0B1221] dark:text-[#F1F5F9] transition-all duration-200 ${
        flashState === 'correct'
          ? 'ring-4 ring-inset ring-emerald-400/70'
          : flashState === 'wrong'
            ? 'ring-4 ring-inset ring-rose-500/70'
            : ''
      }`}
    >
      {/* Living Aurora Backdrop behind Arena */}
      <div className="aurora-backdrop" aria-hidden="true">
        <div className="aurora-ribbon aurora-ribbon-1" />
        <div className="aurora-ribbon aurora-ribbon-2" />
        <div className="aurora-ribbon aurora-ribbon-3" />
      </div>

      {/* Liquid Glass Cockpit Header */}
      <header className="relative z-10 shrink-0 h-16 px-3 sm:px-6 liquid-glass-bar border-b flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit quiz"
            className="w-9 h-9 rounded-xl liquid-btn-secondary flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#0B1221] dark:text-white truncate">
              {config.title}
            </p>
            <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
              Q {String(currentIdx + 1).padStart(2, '0')} / {String(sessionQuestions.length).padStart(2, '0')}
              {combo >= 2 && !isDeferred && (
                <span className="ml-2 text-emerald-600 dark:text-emerald-300 font-bold">
                  · {combo}x Combo
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Frosted Precision Stopwatch */}
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-panel-sm"
            title={`Target pace: ${targetSec}s`}
          >
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span
              className={`font-mono-num text-sm font-bold ${
                elapsedSec > targetSec
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-[#0B1221] dark:text-white'
              }`}
            >
              {formatTimer(elapsedSec)}
            </span>
          </div>

          {/* Total countdown ring for timed modes */}
          {remainingTotalSec !== null && totalRingPct !== null && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/40 backdrop-blur-md">
              <svg className="w-4 h-4 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  fill="none"
                  stroke="rgba(148,163,184,0.3)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  fill="none"
                  stroke="#0EA5E9"
                  strokeWidth="2.5"
                  strokeDasharray={56.5}
                  strokeDashoffset={56.5 - (totalRingPct / 100) * 56.5}
                />
              </svg>
              <span className="font-mono-num text-sm font-bold text-sky-700 dark:text-sky-300">
                {formatTimer(remainingTotalSec)}
              </span>
            </div>
          )}

          {/* Question Palette Button */}
          <button
            type="button"
            onClick={() => setShowPalette(true)}
            aria-label="Open question palette"
            className="w-9 h-9 rounded-xl liquid-btn-secondary flex items-center justify-center"
          >
            <Grid className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleFinishQuiz}
            className="min-h-[36px] px-4 rounded-xl liquid-btn-primary text-xs font-semibold whitespace-nowrap"
          >
            Finish
          </button>
        </div>
      </header>

      {/* Live Aurora Pace Bar */}
      <div className="relative z-10 h-1 w-full bg-slate-900/[0.06] dark:bg-white/10 shrink-0">
        <div
          className={`h-full transition-all duration-300 ${paceColor}`}
          style={{ width: `${pacePct}%` }}
        />
      </div>

      {/* Main Scrollable Question Body */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <motion.div
          key={currentQ.id}
          initial={settings.reduce_motion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl mx-auto space-y-4 pb-8"
        >
          {/* Yellow Out-of-Syllabus Banner */}
          {isOos && (
            <div
              role="note"
              className="rounded-2xl border oos-surface px-4 py-3 flex items-start gap-3 text-xs"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Not in the NEET 2026 syllabus. Safe to skip.</p>
                {currentQ.out_of_syllabus_reason && (
                  <p className="mt-0.5 opacity-90">{currentQ.out_of_syllabus_reason}</p>
                )}
              </div>
            </div>
          )}

          {/* Clean Unboxed Metadata Line + Utility Icons */}
          <div className="flex items-center justify-between gap-2 flex-wrap px-1">
            <div className="flex items-center gap-2 flex-wrap font-mono-num text-xs text-slate-600 dark:text-slate-300">
              <span className="font-bold text-[#0B1221] dark:text-white">
                {currentQ.exam} {currentQ.year}
                {currentQ.paper_variant !== 'main' ? ` ${currentQ.paper_variant}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentQ.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQ.question_type}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{currentQ.difficulty}</span>
              {currentQ.asked_in && currentQ.asked_in.length > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Also asked: {currentQ.asked_in.join(', ')}</span>
                </>
              )}
              {currentQ.answer_status === 'unofficial_book' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {currentQ.correct_option
                      ? 'Book Key (Unofficial)'
                      : 'Answer Key Pending'}
                  </span>
                </>
              )}
              {currentQ.is_sample && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-sky-600 dark:text-sky-300">Sample</span>
                </>
              )}
              {currentQ.answer_status === 'dropped' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Official Dropped (+4)
                  </span>
                </>
              )}
              {currentQ.answer_status === 'multiple_correct' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Multiple Keys Accepted
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {currentQ.concept_group_id && (
                <button
                  type="button"
                  onClick={() =>
                    onLaunchConceptCluster(
                      currentQ.concept_group_id!,
                      currentQ.concept_group_label ?? 'Repeated Concept'
                    )
                  }
                  className="min-h-[36px] px-3 rounded-xl liquid-btn-secondary text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1"
                  title="Practice all questions testing this repeated concept"
                >
                  <Repeat className="w-3.5 h-3.5" />
                  Repeated Concept
                </button>
              )}

              <button
                type="button"
                aria-label={meta?.bookmarked ? 'Remove bookmark' : 'Bookmark question'}
                onClick={() => onToggleBookmark(currentQ.id)}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                  meta?.bookmarked
                    ? 'liquid-btn-primary'
                    : 'liquid-btn-secondary text-slate-600 dark:text-slate-300'
                }`}
              >
                <Bookmark className="w-4 h-4" fill={meta?.bookmarked ? 'currentColor' : 'none'} />
              </button>

              <button
                type="button"
                aria-label="Edit personal note"
                onClick={() => {
                  setNoteDraft(meta?.note ?? '');
                  setShowNoteModal(true);
                }}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                  meta?.note
                    ? 'bg-emerald-500/18 border border-emerald-400/50 text-emerald-700 dark:text-emerald-300 backdrop-blur-md'
                    : 'liquid-btn-secondary text-slate-600 dark:text-slate-300'
                }`}
              >
                <StickyNote className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label="Report error in question"
                onClick={() => {
                  setReportText('');
                  setShowReportModal(true);
                }}
                className="w-9 h-9 rounded-xl liquid-btn-secondary flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Ghost Race Pace Marker */}
          {ghostTime !== undefined && (
            <div className="rounded-2xl glass-panel-sm border-sky-400/45 bg-sky-500/10 px-4 py-2.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-sky-700 dark:text-sky-300">
                Ghost Race · Previous attempt: {ghostTime}s
              </span>
              <span
                className={`font-mono-num font-bold ${
                  elapsedSec <= ghostTime
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {elapsedSec <= ghostTime
                  ? `${ghostTime - elapsedSec}s ahead`
                  : `${elapsedSec - ghostTime}s behind`}
              </span>
            </div>
          )}

          {/* Frosted Glass Question Chamber */}
          <div className="glass-panel rounded-3xl p-5 sm:p-6">
            <div className={`text-[#0B1221] dark:text-[#F8FAFC] font-medium ${fontSizeClass}`}>
              <MathText text={currentQ.text} />
            </div>
            <DiagramRenderer
              image={currentQ.image}
              diagramKey={currentQ.diagram_key}
              alt={`${currentQ.exam} ${currentQ.year} diagram for ${currentQ.topic}`}
            />
          </div>

          {/* Optional Confidence Liquid Segment */}
          {(!isSubmitted || isDeferred) && (
            <div className="flex items-center justify-between gap-2 flex-wrap px-1">
              <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                Confidence (optional)
              </span>
              <div className="inline-flex items-center p-1 rounded-2xl liquid-segment-track gap-1">
                {(
                  [
                    { key: 'sure', label: 'Sure' },
                    { key: 'not_sure', label: 'Not sure' },
                    { key: 'guess', label: 'Guess' },
                  ] as const
                ).map((chip) => {
                  const active = confidence === chip.key;
                  return (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={() =>
                        setConfidenceByQ((prev) => ({
                          ...prev,
                          [currentQ.id]: active ? null : chip.key,
                        }))
                      }
                      className={`min-h-[32px] px-3.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        active
                          ? 'bg-white/90 dark:bg-white/[0.16] text-[#0B1221] dark:text-white shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_0_rgba(255,255,255,0.95)]'
                          : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1221] dark:hover:text-white'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Four Refractive Liquid Glass Option Tiles */}
          <div className="space-y-3" role="radiogroup" aria-label="Answer options">
            {currentQ.options.map((opt) => {
              const isSelected = selectedOption === opt.key;
              const isCorrectKey =
                currentQ.answer_status === 'multiple_correct'
                  ? Boolean(currentQ.accepted_options?.includes(opt.key))
                  : currentQ.correct_option === opt.key;

              let optStyle =
                'glass-panel-sm liquid-card-interactive text-[#0B1221] dark:text-[#F8FAFC]';
              let statusLabel: string | null = null;

              if (!isDeferred && isSubmitted) {
                if (isCorrectKey) {
                  optStyle =
                    'bg-emerald-500/14 dark:bg-emerald-500/20 backdrop-blur-xl border border-emerald-500/60 shadow-[0_8px_24px_-8px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.5)] text-[#0B1221] dark:text-white';
                  statusLabel = 'Correct';
                } else if (isSelected && !isCorrectKey) {
                  optStyle =
                    'bg-rose-500/14 dark:bg-rose-500/20 backdrop-blur-xl border border-rose-500/60 shadow-[0_8px_24px_-8px_rgba(244,63,94,0.32),inset_0_1px_0_rgba(255,255,255,0.45)] text-[#0B1221] dark:text-white';
                  statusLabel = 'Your choice';
                } else {
                  optStyle =
                    'bg-white/40 dark:bg-slate-900/35 backdrop-blur-md border border-white/50 dark:border-white/10 text-slate-500 dark:text-slate-400';
                }
              } else if (isSelected) {
                optStyle =
                  'bg-sky-500/14 dark:bg-sky-400/18 backdrop-blur-xl border border-sky-500/65 shadow-[0_10px_28px_-8px_rgba(14,165,233,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] text-[#0B1221] dark:text-white';
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={!isDeferred && isSubmitted}
                  onClick={() => handleSelectOption(opt.key)}
                  className={`w-full min-h-[60px] p-4 rounded-2xl text-left transition-all flex items-start gap-3.5 ${
                    settings.left_handed ? 'flex-row-reverse' : 'flex-row'
                  } ${optStyle}`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl font-mono-num text-sm font-bold flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                      !isDeferred && isSubmitted && isCorrectKey
                        ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-[0_4px_12px_rgba(16,185,129,0.4)]'
                        : !isDeferred && isSubmitted && isSelected && !isCorrectKey
                          ? 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-[0_4px_12px_rgba(244,63,94,0.4)]'
                          : isSelected
                            ? 'bg-gradient-to-br from-sky-400 to-indigo-600 text-white shadow-[0_4px_12px_rgba(14,165,233,0.45)]'
                            : 'bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/15 text-[#0B1221] dark:text-slate-200'
                    }`}
                  >
                    {opt.key}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className={fontSizeClass}>
                      <MathText text={opt.text} />
                    </div>
                    {statusLabel && (
                      <span
                        className={`inline-block mt-1 font-mono-num text-xs font-semibold ${
                          statusLabel === 'Correct'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Post-Wrong 1-Tap Error Reason Selector */}
          {!isDeferred && submittedAttempt && !submittedAttempt.is_correct && (
            <div className="rounded-3xl bg-rose-500/10 dark:bg-rose-500/15 backdrop-blur-xl border border-rose-400/40 p-4">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 mb-2.5">
                Why did you miss this? (1-tap updates your Weak-Point Engine)
              </p>
              <div className="flex flex-wrap gap-2">
                {ERROR_REASONS.map((reason) => {
                  const chosen = submittedAttempt.error_reason === reason.key;
                  return (
                    <button
                      key={reason.key}
                      type="button"
                      onClick={() => {
                        setSubmittedAttemptsByQ((prev) => ({
                          ...prev,
                          [currentQ.id]: {
                            ...prev[currentQ.id],
                            error_reason: reason.key,
                          },
                        }));
                        onUpdateErrorReason(submittedAttempt.id, reason.key);
                      }}
                      className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-all ${
                        chosen
                          ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-[0_4px_12px_rgba(244,63,94,0.38)]'
                          : 'liquid-btn-secondary'
                      }`}
                    >
                      {reason.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Explanations for ALL FOUR options */}
          {!isDeferred && isSubmitted && (
            <section className="glass-panel rounded-3xl overflow-hidden">
              <button
                type="button"
                aria-expanded={explanationsExpanded}
                onClick={() => setExplanationsExpanded((e) => !e)}
                className="w-full min-h-[52px] px-5 py-3.5 flex items-center justify-between text-left border-b border-slate-200/60 dark:border-white/10 bg-white/35 dark:bg-white/[0.03]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-display text-base font-bold text-[#0B1221] dark:text-[#F8FAFC]">
                    All 4 Option Explanations
                  </span>
                  <span className="font-mono-num text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ·{' '}
                    {submittedAttempt.marks_awarded >= 0
                      ? `+${submittedAttempt.marks_awarded}`
                      : submittedAttempt.marks_awarded}{' '}
                    marks
                  </span>
                </div>
                {explanationsExpanded ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>

              {explanationsExpanded && (
                <div className="p-5 space-y-4">
                  {currentQ.explanation_status === 'pending' &&
                    currentQ.options.every((o) => !o.explanation.trim()) && (
                      <div className="rounded-2xl bg-white/55 dark:bg-white/[0.05] border border-white/70 dark:border-white/12 p-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {currentQ.correct_option ? (
                          <span>
                            <strong className="text-[#0B1221] dark:text-white">
                              Book answer key: Option {currentQ.correct_option}
                            </strong>{' '}
                            (unofficial draft from {currentQ.ncert_ref}). Detailed 4-option
                            explanations are pending verification against official NTA/CBSE keys.
                          </span>
                        ) : (
                          <span>
                            <strong className="text-[#0B1221] dark:text-white">
                              Answer key pending review
                            </strong>{' '}
                            ({currentQ.ncert_ref}). Queued in Profile → Data Pipeline → Manual
                            Review Queue and not penalized in scoring.
                          </span>
                        )}
                      </div>
                    )}

                  <div className="space-y-2.5">
                    {currentQ.options.map((opt) => {
                      const isRight =
                        currentQ.answer_status === 'multiple_correct'
                          ? Boolean(currentQ.accepted_options?.includes(opt.key))
                          : currentQ.correct_option === opt.key;
                      const explanationText =
                        opt.explanation && opt.explanation.trim().length > 0
                          ? opt.explanation
                          : currentQ.correct_option === null
                            ? 'Answer key and option explanation pending verification.'
                            : isRight
                              ? 'Marked correct per Arihant 34-Year book answer key (detailed explanation pending).'
                              : 'Incorrect distractor per book answer key (detailed why-wrong explanation pending).';
                      return (
                        <div
                          key={opt.key}
                          className={`rounded-2xl p-4 text-sm border ${
                            isRight
                              ? 'bg-emerald-500/12 dark:bg-emerald-500/16 border-emerald-400/55'
                              : 'bg-white/50 dark:bg-white/[0.04] border-white/70 dark:border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span
                              className={`font-mono-num text-xs font-bold ${
                                isRight
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : currentQ.correct_option === null
                                    ? 'text-slate-500 dark:text-slate-400'
                                    : 'text-rose-600 dark:text-rose-300'
                              }`}
                            >
                              Option {opt.key} ·{' '}
                              {currentQ.correct_option === null
                                ? 'Pending key'
                                : isRight
                                  ? 'Correct'
                                  : 'Why wrong'}
                            </span>
                          </div>
                          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                            <MathText text={explanationText} />
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Step-by-step numerical solution */}
                  {currentQ.numerical_steps && currentQ.numerical_steps.length > 0 && (
                    <div className="rounded-2xl bg-white/55 dark:bg-white/[0.04] border border-white/75 dark:border-white/12 p-4">
                      <p className="font-mono-num text-xs font-semibold text-[#0B1221] dark:text-[#F8FAFC] mb-2">
                        Step-by-Step Numerical Solution
                      </p>
                      <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-800 dark:text-slate-200">
                        {currentQ.numerical_steps.map((step, i) => (
                          <li key={i}>
                            <MathText text={step} />
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {/* Key Concept Box */}
                  <div className="rounded-2xl bg-sky-500/10 dark:bg-sky-500/15 border border-sky-400/40 p-4">
                    <p className="font-mono-num text-xs font-semibold text-sky-700 dark:text-sky-300">
                      Key Concept
                    </p>
                    <p className="text-sm font-medium text-[#0B1221] dark:text-[#F8FAFC] mt-1">
                      <MathText text={currentQ.key_concept} />
                    </p>
                    <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400 mt-2">
                      NCERT Reference: {currentQ.ncert_ref}
                    </p>
                  </div>

                  {/* Common Trap */}
                  {currentQ.common_trap && (
                    <div className="rounded-2xl bg-rose-500/10 dark:bg-rose-500/14 border border-rose-400/35 p-3.5 text-xs text-slate-800 dark:text-slate-200">
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        Common Trap:{' '}
                      </span>
                      <MathText text={currentQ.common_trap} />
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </motion.div>
      </main>

      {/* Floating Liquid Glass Action Footer */}
      <footer className="relative z-10 shrink-0 liquid-glass-bar border-t px-4 py-3 pb-safe">
        <div
          className={`max-w-3xl mx-auto flex items-center justify-between gap-2.5 ${
            settings.left_handed ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              aria-label="Previous question"
              className="w-11 h-11 rounded-2xl liquid-btn-secondary flex items-center justify-center disabled:opacity-35"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {isDeferred ? (
              <button
                type="button"
                onClick={() =>
                  setMarkedForReview((prev) => ({
                    ...prev,
                    [currentQ.id]: !prev[currentQ.id],
                  }))
                }
                className={`min-h-[44px] px-4 rounded-2xl text-xs font-semibold whitespace-nowrap transition-all ${
                  markedForReview[currentQ.id]
                    ? 'liquid-btn-primary'
                    : 'liquid-btn-secondary'
                }`}
              >
                {markedForReview[currentQ.id] ? 'Marked' : 'Mark Review'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSkipCurrent}
                className="min-h-[44px] px-4 rounded-2xl liquid-btn-secondary text-xs font-semibold whitespace-nowrap"
              >
                Skip
              </button>
            )}
          </div>

          <div className="flex-1 max-w-xs">
            {isDeferred ? (
              <button
                type="button"
                onClick={() => {
                  if (currentIdx < sessionQuestions.length - 1) {
                    setCurrentIdx((i) => i + 1);
                  } else {
                    handleFinishQuiz();
                  }
                }}
                className="w-full min-h-[46px] rounded-2xl liquid-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                {currentIdx < sessionQuestions.length - 1 ? (
                  <>
                    Save & Next <ChevronRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Submit Paper <Check className="w-4 h-4" />
                  </>
                )}
              </button>
            ) : !isSubmitted ? (
              <button
                type="button"
                disabled={!selectedOption}
                onClick={handleSubmitCurrent}
                className="w-full min-h-[46px] rounded-2xl liquid-btn-primary disabled:opacity-40 text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                Submit Answer
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (currentIdx < sessionQuestions.length - 1) {
                    setCurrentIdx((i) => i + 1);
                  } else {
                    handleFinishQuiz();
                  }
                }}
                className="w-full min-h-[46px] rounded-2xl liquid-btn-emerald text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                {currentIdx < sessionQuestions.length - 1 ? (
                  <>
                    Next Question <ChevronRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    View Scoreboard <Flame className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Question Palette Modal */}
      {showPalette && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl glass-panel p-6 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-[#0B1221] dark:text-[#F8FAFC]">
                Question Palette ({sessionQuestions.length})
              </h3>
              <button
                type="button"
                aria-label="Close palette"
                onClick={() => setShowPalette(false)}
                className="w-9 h-9 rounded-xl liquid-btn-secondary flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-2 overflow-y-auto pb-4">
              {sessionQuestions.map((q, i) => {
                const att = submittedAttemptsByQ[q.id];
                const hasAns = Boolean(selectedByQ[q.id]);
                const marked = Boolean(markedForReview[q.id]);
                let cls = 'glass-panel-sm text-[#0B1221] dark:text-[#F8FAFC]';
                if (att && !isDeferred) {
                  cls = att.is_correct
                    ? 'bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 border border-emerald-500/50'
                    : 'bg-rose-500/18 text-rose-700 dark:text-rose-300 border border-rose-500/50';
                } else if (marked) {
                  cls =
                    'bg-indigo-500/18 text-indigo-700 dark:text-indigo-300 border border-indigo-500/50';
                } else if (hasAns) {
                  cls =
                    'bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 border border-emerald-500/50';
                }
                if (i === currentIdx) {
                  cls += ' ring-2 ring-sky-500';
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(i);
                      setShowPalette(false);
                    }}
                    className={`min-h-[42px] rounded-xl font-mono-num text-sm font-bold ${cls}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Personal Note & Bookmark Folder Modal */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl glass-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0B1221] dark:text-[#F8FAFC]">
                Question Note & Folder
              </h3>
              <button
                type="button"
                aria-label="Close note modal"
                onClick={() => setShowNoteModal(false)}
                className="w-9 h-9 rounded-xl liquid-btn-secondary flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Bookmark Folder
              </label>
              <select
                value={meta?.bookmark_folder ?? bookmarkFolders[0]}
                onChange={(e) => onToggleBookmark(currentQ.id, e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl liquid-input text-sm text-[#0B1221] dark:text-[#F8FAFC]"
              >
                {bookmarkFolders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Personal Note (mnemonic, formula, mistake cue)
              </label>
              <textarea
                rows={4}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a quick reminder for next revision..."
                className="w-full p-3 rounded-2xl liquid-input text-sm text-[#0B1221] dark:text-[#F8FAFC] placeholder:text-slate-400"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="min-h-[40px] px-4 rounded-xl liquid-btn-secondary text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveNote(currentQ.id, noteDraft.trim());
                  setShowNoteModal(false);
                }}
                className="min-h-[40px] px-5 rounded-xl liquid-btn-primary text-xs font-semibold"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Error Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl glass-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0B1221] dark:text-[#F8FAFC]">
                Report Question Error
              </h3>
              <button
                type="button"
                aria-label="Close report modal"
                onClick={() => setShowReportModal(false)}
                className="w-9 h-9 rounded-xl liquid-btn-secondary flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Question ID: <span className="font-mono-num font-bold">{currentQ.id}</span>. Saved to your
              local exportable Error Report list in Profile → Data Pipeline.
            </p>
            <textarea
              rows={3}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder="Describe key mismatch, wrong chapter tag, or typo..."
              className="w-full p-3 rounded-2xl liquid-input text-sm text-[#0B1221] dark:text-[#F8FAFC] placeholder:text-slate-400"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="min-h-[40px] px-4 rounded-xl liquid-btn-secondary text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reportText.trim()}
                onClick={() => {
                  onReportError(currentQ.id, reportText.trim());
                  setShowReportModal(false);
                }}
                className="min-h-[40px] px-5 rounded-xl liquid-btn-primary disabled:opacity-40 text-xs font-semibold"
              >
                Save Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
