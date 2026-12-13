import {
  AttemptRecord,
  MasteryState,
  QuestionRecord,
  QuestionType,
  QuestionUserMeta,
  QuizSessionSummary,
  SpeedAccuracyQuad,
  Subject,
  WeakPointInsight,
} from '../types';
import { CHAPTER_BY_ID, CHAPTERS } from '../config/syllabus';
import { SRS_INTERVAL_DAYS } from '../config/examConfig';
import { groupAttemptsByQuestion, isQuestionCountable } from './counters';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 2x2 Time & Correctness classification (Section 7):
 * - Right & Fast (<= target): mastered
 * - Right & Slow (> target): shaky_needs_speed
 * - Wrong & Fast (<= target): careless_or_overconfident
 * - Wrong & Slow (> target): concept_gap
 */
export function classifySpeedAccuracy(
  isCorrect: boolean,
  timeSpentSec: number,
  targetTimeSec: number
): SpeedAccuracyQuad {
  const isFast = timeSpentSec <= targetTimeSec;
  if (isCorrect) {
    return isFast ? 'mastered' : 'shaky_needs_speed';
  }
  return isFast ? 'careless_or_overconfident' : 'concept_gap';
}

export function getQuadLabel(quad: SpeedAccuracyQuad): string {
  switch (quad) {
    case 'mastered':
      return 'Mastered';
    case 'shaky_needs_speed':
      return 'Shaky: needs speed';
    case 'careless_or_overconfident':
      return 'Careless or overconfident';
    case 'concept_gap':
      return 'Concept gap';
  }
}

/**
 * Mastery state per question (Section 8):
 * - new: no attempts
 * - learning: wrong on latest attempt
 * - mastered: right on >= 2 attempts at least 3 days apart, each within target time
 * - recovering: right once after a wrong (or right without meeting 3-day fast rule yet)
 */
export function computeQuestionMastery(
  attempts: AttemptRecord[],
  targetTimeSec: number
): MasteryState {
  const valid = attempts
    .filter((a) => !a.is_skipped)
    .sort((a, b) => a.timestamp - b.timestamp);

  if (valid.length === 0) return 'new';
  const latest = valid[valid.length - 1];
  if (!latest.is_correct) return 'learning';

  const fastCorrects = valid.filter(
    (a) => a.is_correct && a.time_spent_sec <= targetTimeSec
  );
  if (fastCorrects.length >= 2) {
    const earliest = fastCorrects[0].timestamp;
    const newest = fastCorrects[fastCorrects.length - 1].timestamp;
    if (newest - earliest >= THREE_DAYS_MS) {
      return 'mastered';
    }
  }

  const everWrong = valid.some((a) => !a.is_correct);
  if (everWrong) return 'recovering';

  // Clean right on first attempt within target time counts as recovering until verified 3 days apart
  return fastCorrects.length >= 1 ? 'recovering' : 'recovering';
}

/**
 * Computes next Spaced Repetition due timestamp (1, 3, 7, 21 days) after an attempt (Section 8).
 */
export function computeNextSrsState(
  prevStage: number,
  isCorrect: boolean,
  nowMs: number
): { srs_stage: number; next_review_due: number | null } {
  if (!isCorrect) {
    return {
      srs_stage: 1,
      next_review_due: nowMs + SRS_INTERVAL_DAYS[0] * ONE_DAY_MS,
    };
  }
  if (prevStage === 0) {
    return { srs_stage: 0, next_review_due: null };
  }
  const nextStage = prevStage + 1;
  if (nextStage > SRS_INTERVAL_DAYS.length) {
    return { srs_stage: 0, next_review_due: null };
  }
  const days = SRS_INTERVAL_DAYS[nextStage - 1];
  return {
    srs_stage: nextStage,
    next_review_due: nowMs + days * ONE_DAY_MS,
  };
}

export function getDueRevisionQuestionIds(
  questionMeta: Record<string, QuestionUserMeta>,
  questions: QuestionRecord[],
  includeOutOfSyllabus: boolean,
  nowMs: number = Date.now()
): string[] {
  const eligibleIds = new Set(
    questions
      .filter((q) => isQuestionCountable(q, includeOutOfSyllabus))
      .map((q) => q.id)
  );
  return Object.values(questionMeta)
    .filter(
      (m) =>
        eligibleIds.has(m.question_id) &&
        m.next_review_due !== null &&
        m.next_review_due <= nowMs
    )
    .sort((a, b) => (a.next_review_due ?? 0) - (b.next_review_due ?? 0))
    .map((m) => m.question_id);
}

export interface QuestionHistorySummary {
  question: QuestionRecord;
  attemptsCount: number;
  timesRight: number;
  timesWrong: number;
  firstAttemptCorrect: boolean | null;
  lastAttemptCorrect: boolean | null;
  lastTimestamp: number | null;
  totalTimeSec: number;
  avgTimeSec: number;
  wrongOptionsChosen: Array<'1' | '2' | '3' | '4'>;
  mastery: MasteryState;
  isChronic: boolean;
  isRecovered: boolean;
  isClean: boolean;
  isSlowButRight: boolean;
  isLucky: boolean;
}

export function buildQuestionHistoryMap(
  questions: QuestionRecord[],
  attempts: AttemptRecord[],
  targetTimes: Record<Subject, number>
): Map<string, QuestionHistorySummary> {
  const byQ = groupAttemptsByQuestion(attempts);
  const result = new Map<string, QuestionHistorySummary>();

  for (const q of questions) {
    const list = byQ.get(q.id) ?? [];
    const target = targetTimes[q.subject];
    const timesRight = list.filter((a) => a.is_correct).length;
    const timesWrong = list.filter((a) => !a.is_correct).length;
    const first = list[0] ?? null;
    const last = list[list.length - 1] ?? null;
    const totalTimeSec = list.reduce((sum, a) => sum + a.time_spent_sec, 0);
    const avgTimeSec = list.length > 0 ? Math.round(totalTimeSec / list.length) : 0;
    const wrongOptionsChosen = list
      .filter((a) => !a.is_correct && a.selected_option !== null)
      .map((a) => a.selected_option as '1' | '2' | '3' | '4');

    const mastery = computeQuestionMastery(list, target);

    result.set(q.id, {
      question: q,
      attemptsCount: list.length,
      timesRight,
      timesWrong,
      firstAttemptCorrect: first ? first.is_correct : null,
      lastAttemptCorrect: last ? last.is_correct : null,
      lastTimestamp: last ? last.timestamp : null,
      totalTimeSec,
      avgTimeSec,
      wrongOptionsChosen,
      mastery,
      isChronic: timesWrong >= 2,
      isRecovered: timesWrong >= 1 && last !== null && last.is_correct,
      isClean: first !== null && first.is_correct && timesWrong === 0,
      isSlowButRight:
        last !== null && last.is_correct && last.time_spent_sec > target,
      isLucky: last !== null && last.is_correct && last.confidence === 'guess',
    });
  }

  return result;
}

export interface AnalyticsSnapshot {
  totalAttempts: number;
  overallAccuracyPct: number;
  overallAvgTimeSec: number;
  quadCounts: Record<SpeedAccuracyQuad, number>;
  blindSpots: AttemptRecord[];
  weakPoints: WeakPointInsight[];
  weakQuestionTypes: Array<{
    type: QuestionType;
    attempts: number;
    wrong: number;
    accuracyPct: number;
    avgTimeSec: number;
    confidenceStatus: 'confirmed' | 'early_signal';
    questionIds: string[];
  }>;
  distractorHabits: Array<{
    distractorType: string;
    count: number;
  }>;
  rightToWrongSwitches: number;
  fatigueAlert: {
    detected: boolean;
    earlyAccuracyPct: number;
    lateAccuracyPct: number;
    message: string;
  };
  avoidedChapters: Array<{
    chapter_id: string;
    name: string;
    subject: Subject;
    totalQuestions: number;
  }>;
  subjectAvgTimeSec: Record<Subject, number>;
  difficultyAccuracy: Record<'easy' | 'medium' | 'hard', { attempts: number; accuracyPct: number }>;
  yearAccuracy: Array<{ year: number; attempts: number; accuracyPct: number }>;
}

/**
 * Full on-device Weak-Point & Pattern Detection Engine (Section 7).
 * Enforces minimum-5-attempt rule: buckets with < 5 attempts are labeled 'early_signal'.
 */
export function computeAnalyticsSnapshot(
  questions: QuestionRecord[],
  attempts: AttemptRecord[],
  targetTimes: Record<Subject, number>,
  includeOutOfSyllabus: boolean
): AnalyticsSnapshot {
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const eligibleQuestions = questions.filter((q) =>
    isQuestionCountable(q, includeOutOfSyllabus)
  );
  const eligibleSet = new Set(eligibleQuestions.map((q) => q.id));

  const validAttempts = attempts.filter((a) => {
    if (a.is_skipped || !eligibleSet.has(a.question_id)) return false;
    const q = qMap.get(a.question_id);
    return q !== undefined && q.answer_status !== 'dropped';
  });

  const quadCounts: Record<SpeedAccuracyQuad, number> = {
    mastered: 0,
    shaky_needs_speed: 0,
    careless_or_overconfident: 0,
    concept_gap: 0,
  };

  let totalTime = 0;
  let totalCorrect = 0;
  const blindSpots: AttemptRecord[] = [];
  let rightToWrongSwitches = 0;

  const subjectTimeSum: Record<Subject, number> = { Physics: 0, Chemistry: 0, Biology: 0 };
  const subjectCount: Record<Subject, number> = { Physics: 0, Chemistry: 0, Biology: 0 };
  const distractorCounts: Record<string, number> = {};

  const diffBuckets: Record<'easy' | 'medium' | 'hard', { attempts: number; correct: number }> = {
    easy: { attempts: 0, correct: 0 },
    medium: { attempts: 0, correct: 0 },
    hard: { attempts: 0, correct: 0 },
  };
  const yearBuckets = new Map<number, { attempts: number; correct: number }>();

  // Chapter + questionType buckets for plain-language ranked weak points
  const chapterTypeBuckets = new Map<
    string,
    {
      chapterId: string;
      subject: Subject;
      qType: QuestionType;
      attempts: number;
      wrong: number;
      timeSum: number;
      marksLost: number;
      qIds: Set<string>;
    }
  >();

  const typeBuckets = new Map<
    QuestionType,
    { attempts: number; wrong: number; timeSum: number; qIds: Set<string> }
  >();

  let earlyCorrect = 0;
  let earlyTotal = 0;
  let lateCorrect = 0;
  let lateTotal = 0;

  for (const att of validAttempts) {
    const q = qMap.get(att.question_id);
    if (!q) continue;
    const target = targetTimes[q.subject];
    const quad = classifySpeedAccuracy(att.is_correct, att.time_spent_sec, target);
    quadCounts[quad] += 1;

    totalTime += att.time_spent_sec;
    if (att.is_correct) totalCorrect += 1;

    subjectTimeSum[q.subject] += att.time_spent_sec;
    subjectCount[q.subject] += 1;

    if (att.confidence === 'sure' && !att.is_correct) {
      blindSpots.push(att);
    }

    if (att.switched_right_to_wrong) {
      rightToWrongSwitches += 1;
    }

    if (!att.is_correct && att.selected_option) {
      const opt = q.options.find((o) => o.key === att.selected_option);
      const dtype = opt?.distractor_type ?? 'other_distractor';
      distractorCounts[dtype] = (distractorCounts[dtype] ?? 0) + 1;
    }

    diffBuckets[q.difficulty].attempts += 1;
    if (att.is_correct) diffBuckets[q.difficulty].correct += 1;

    const yb = yearBuckets.get(q.year) ?? { attempts: 0, correct: 0 };
    yb.attempts += 1;
    if (att.is_correct) yb.correct += 1;
    yearBuckets.set(q.year, yb);

    // Chapter + type bucket
    const ctKey = `${q.chapter_id}::${q.question_type}`;
    const ctb = chapterTypeBuckets.get(ctKey) ?? {
      chapterId: q.chapter_id,
      subject: q.subject,
      qType: q.question_type,
      attempts: 0,
      wrong: 0,
      timeSum: 0,
      marksLost: 0,
      qIds: new Set<string>(),
    };
    ctb.attempts += 1;
    ctb.timeSum += att.time_spent_sec;
    if (!att.is_correct) {
      ctb.wrong += 1;
      ctb.marksLost += Math.abs(q.marks.correct) + Math.abs(q.marks.wrong);
      ctb.qIds.add(q.id);
    } else if (att.time_spent_sec > target) {
      ctb.qIds.add(q.id);
    }
    chapterTypeBuckets.set(ctKey, ctb);

    // Type bucket
    const tb = typeBuckets.get(q.question_type) ?? {
      attempts: 0,
      wrong: 0,
      timeSum: 0,
      qIds: new Set<string>(),
    };
    tb.attempts += 1;
    tb.timeSum += att.time_spent_sec;
    if (!att.is_correct) {
      tb.wrong += 1;
      tb.qIds.add(q.id);
    }
    typeBuckets.set(q.question_type, tb);

    // Fatigue tracking for sessions >= 6 questions
    if (
      att.total_questions_in_session &&
      att.total_questions_in_session >= 6 &&
      att.question_index_in_session !== undefined
    ) {
      const progress = att.question_index_in_session / att.total_questions_in_session;
      if (progress < 0.4) {
        earlyTotal += 1;
        if (att.is_correct) earlyCorrect += 1;
      } else if (progress >= 0.65) {
        lateTotal += 1;
        if (att.is_correct) lateCorrect += 1;
      }
    }
  }

  // Ranked weak point insights
  const weakPoints: WeakPointInsight[] = [];
  for (const [key, b] of chapterTypeBuckets.entries()) {
    if (b.wrong === 0) continue;
    const ch = CHAPTER_BY_ID[b.chapterId];
    const target = targetTimes[b.subject];
    const avgTime = Math.round(b.timeSum / b.attempts);
    const confidenceStatus: 'confirmed' | 'early_signal' =
      b.attempts >= 5 ? 'confirmed' : 'early_signal';
    const chapterName = ch?.name ?? b.chapterId;
    weakPoints.push({
      id: key,
      label: `${chapterName} (${b.qType})`,
      summary: `In ${chapterName} you miss ${b.wrong} of ${b.attempts} ${b.qType} questions and spend ${avgTime}s against a ${target}s target.`,
      chapter_id: b.chapterId,
      subject: b.subject,
      question_type: b.qType,
      attempts: b.attempts,
      wrongCount: b.wrong,
      avgTimeSec: avgTime,
      targetTimeSec: target,
      marksLost: b.marksLost,
      confidenceStatus,
      questionIds: Array.from(b.qIds),
    });
  }

  weakPoints.sort((a, b) => {
    // Confirmed first, then marks lost descending
    if (a.confidenceStatus !== b.confidenceStatus) {
      return a.confidenceStatus === 'confirmed' ? -1 : 1;
    }
    return b.marksLost - a.marksLost || b.wrongCount - a.wrongCount;
  });

  const weakQuestionTypes = Array.from(typeBuckets.entries())
    .map(([type, b]) => ({
      type,
      attempts: b.attempts,
      wrong: b.wrong,
      accuracyPct: Math.round(((b.attempts - b.wrong) / b.attempts) * 100),
      avgTimeSec: Math.round(b.timeSum / b.attempts),
      confidenceStatus: (b.attempts >= 5 ? 'confirmed' : 'early_signal') as
        | 'confirmed'
        | 'early_signal',
      questionIds: Array.from(b.qIds),
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct);

  const distractorHabits = Object.entries(distractorCounts)
    .map(([distractorType, count]) => ({ distractorType, count }))
    .sort((a, b) => b.count - a.count);

  const earlyAcc = earlyTotal > 0 ? Math.round((earlyCorrect / earlyTotal) * 100) : 0;
  const lateAcc = lateTotal > 0 ? Math.round((lateCorrect / lateTotal) * 100) : 0;
  const fatigueDetected = earlyTotal >= 3 && lateTotal >= 3 && earlyAcc - lateAcc >= 15;

  // Avoided chapters: chapters that have questions in DB but 0 attempts
  const attemptedChapterIds = new Set(
    validAttempts.map((a) => qMap.get(a.question_id)?.chapter_id).filter(Boolean)
  );
  const chapterCounts = new Map<string, number>();
  for (const q of eligibleQuestions) {
    chapterCounts.set(q.chapter_id, (chapterCounts.get(q.chapter_id) ?? 0) + 1);
  }
  const avoidedChapters = CHAPTERS.filter(
    (c) => (chapterCounts.get(c.id) ?? 0) > 0 && !attemptedChapterIds.has(c.id)
  )
    .slice(0, 8)
    .map((c) => ({
      chapter_id: c.id,
      name: c.name,
      subject: c.subject,
      totalQuestions: chapterCounts.get(c.id) ?? 0,
    }));

  const subjectAvgTimeSec: Record<Subject, number> = {
    Physics: subjectCount.Physics > 0 ? Math.round(subjectTimeSum.Physics / subjectCount.Physics) : 0,
    Chemistry: subjectCount.Chemistry > 0 ? Math.round(subjectTimeSum.Chemistry / subjectCount.Chemistry) : 0,
    Biology: subjectCount.Biology > 0 ? Math.round(subjectTimeSum.Biology / subjectCount.Biology) : 0,
  };

  const difficultyAccuracy = {
    easy: {
      attempts: diffBuckets.easy.attempts,
      accuracyPct:
        diffBuckets.easy.attempts > 0
          ? Math.round((diffBuckets.easy.correct / diffBuckets.easy.attempts) * 100)
          : 0,
    },
    medium: {
      attempts: diffBuckets.medium.attempts,
      accuracyPct:
        diffBuckets.medium.attempts > 0
          ? Math.round((diffBuckets.medium.correct / diffBuckets.medium.attempts) * 100)
          : 0,
    },
    hard: {
      attempts: diffBuckets.hard.attempts,
      accuracyPct:
        diffBuckets.hard.attempts > 0
          ? Math.round((diffBuckets.hard.correct / diffBuckets.hard.attempts) * 100)
          : 0,
    },
  };

  const yearAccuracy = Array.from(yearBuckets.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, b]) => ({
      year,
      attempts: b.attempts,
      accuracyPct: Math.round((b.correct / b.attempts) * 100),
    }));

  return {
    totalAttempts: validAttempts.length,
    overallAccuracyPct:
      validAttempts.length > 0
        ? Math.round((totalCorrect / validAttempts.length) * 100)
        : 0,
    overallAvgTimeSec:
      validAttempts.length > 0 ? Math.round(totalTime / validAttempts.length) : 0,
    quadCounts,
    blindSpots,
    weakPoints,
    weakQuestionTypes,
    distractorHabits,
    rightToWrongSwitches,
    fatigueAlert: {
      detected: fatigueDetected,
      earlyAccuracyPct: earlyAcc,
      lateAccuracyPct: lateAcc,
      message: fatigueDetected
        ? `Accuracy drops from ${earlyAcc}% early in tests to ${lateAcc}% in the final third.`
        : 'No late-test fatigue drop detected yet.',
    },
    avoidedChapters,
    subjectAvgTimeSec,
    difficultyAccuracy,
    yearAccuracy,
  };
}

/**
 * Chapter Weightage Heatmap computed strictly from DB (Section 12).
 */
export interface WeightageHeatmapData {
  years: number[];
  rows: Array<{
    chapter_id: string;
    name: string;
    subject: Subject;
    total: number;
    countsByYear: Record<number, number>;
  }>;
}

export function computeWeightageHeatmap(
  questions: QuestionRecord[],
  subjectFilter: Subject | 'All' = 'All'
): WeightageHeatmapData {
  const filtered =
    subjectFilter === 'All'
      ? questions
      : questions.filter((q) => q.subject === subjectFilter);

  const yearsSet = new Set<number>();
  const matrix = new Map<string, Record<number, number>>();

  for (const q of filtered) {
    yearsSet.add(q.year);
    const row = matrix.get(q.chapter_id) ?? {};
    row[q.year] = (row[q.year] ?? 0) + 1;
    matrix.set(q.chapter_id, row);
  }

  const years = Array.from(yearsSet).sort((a, b) => a - b);
  const rows = CHAPTERS.filter(
    (c) => subjectFilter === 'All' || c.subject === subjectFilter
  )
    .map((c) => {
      const countsByYear = matrix.get(c.id) ?? {};
      const total = Object.values(countsByYear).reduce((s, n) => s + n, 0);
      return {
        chapter_id: c.id,
        name: c.name,
        subject: c.subject,
        total,
        countsByYear,
      };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);

  return { years, rows };
}

export interface QuizFullAnalysis {
  strongChapters: Array<{ chapterId: string; name: string; accuracyPct: number; avgTimeSec: number }>;
  weakChapters: Array<{
    chapterId: string;
    name: string;
    subject: Subject;
    marksLost: number;
    missedQuestionIds: string[];
    slowQuestionIds: string[];
    ncertRefsToRevise: string[];
    currentAccuracyPct: number;
    targetAccuracyPct: number;
  }>;
  blindSpotQuestionIds: string[];
  carelessCount: number;
  conceptGapCount: number;
  timeSinkQuestionIds: string[];
  guessWrongCount: number;
  guessNegativeMarksLost: number;
  scoreIfGuessesSkipped: number;
  skippedButSolvableIds: string[];
  previousBestScore: number | null;
}

/**
 * End-of-Quiz 3-Step Analysis & Mastery Plan generator (Section 9, zero runtime AI).
 */
export function computeQuizFullAnalysis(
  session: QuizSessionSummary,
  sessionAttempts: AttemptRecord[],
  allPriorAttempts: AttemptRecord[],
  allSessions: QuizSessionSummary[],
  questions: QuestionRecord[],
  targetTimes: Record<Subject, number>
): QuizFullAnalysis {
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const priorRightIds = new Set(
    allPriorAttempts
      .filter((a) => a.session_id !== session.session_id && a.is_correct)
      .map((a) => a.question_id)
  );

  const chapterAgg = new Map<
    string,
    {
      subject: Subject;
      attempts: number;
      correct: number;
      timeSum: number;
      marksLost: number;
      missedIds: string[];
      slowIds: string[];
      ncertRefs: Set<string>;
    }
  >();

  const blindSpotQuestionIds: string[] = [];
  const timeSinkQuestionIds: string[] = [];
  const skippedButSolvableIds: string[] = [];
  let carelessCount = 0;
  let conceptGapCount = 0;
  let guessWrongCount = 0;
  let guessNegativeMarksLost = 0;

  for (const att of sessionAttempts) {
    const q = qMap.get(att.question_id);
    if (!q) continue;
    const target = targetTimes[q.subject];

    if (att.is_skipped) {
      if (priorRightIds.has(q.id)) {
        skippedButSolvableIds.push(q.id);
      }
      continue;
    }

    if (att.time_spent_sec > target * 2) {
      timeSinkQuestionIds.push(q.id);
    }

    const quad = classifySpeedAccuracy(att.is_correct, att.time_spent_sec, target);
    if (quad === 'careless_or_overconfident') carelessCount += 1;
    if (quad === 'concept_gap') conceptGapCount += 1;

    if (att.confidence === 'sure' && !att.is_correct) {
      blindSpotQuestionIds.push(q.id);
    }

    if (att.confidence === 'guess' && !att.is_correct && att.marks_awarded < 0) {
      guessWrongCount += 1;
      guessNegativeMarksLost += Math.abs(att.marks_awarded);
    }

    const ch = chapterAgg.get(q.chapter_id) ?? {
      subject: q.subject,
      attempts: 0,
      correct: 0,
      timeSum: 0,
      marksLost: 0,
      missedIds: [],
      slowIds: [],
      ncertRefs: new Set<string>(),
    };

    ch.attempts += 1;
    ch.timeSum += att.time_spent_sec;
    if (att.is_correct) {
      ch.correct += 1;
      if (att.time_spent_sec > target) {
        ch.slowIds.push(q.id);
      }
    } else {
      ch.marksLost += Math.abs(q.marks.correct) + Math.abs(q.marks.wrong);
      ch.missedIds.push(q.id);
      ch.ncertRefs.add(q.ncert_ref);
    }
    chapterAgg.set(q.chapter_id, ch);
  }

  const strongChapters: QuizFullAnalysis['strongChapters'] = [];
  const weakChapters: QuizFullAnalysis['weakChapters'] = [];

  for (const [chapterId, ch] of chapterAgg.entries()) {
    const name = CHAPTER_BY_ID[chapterId]?.name ?? chapterId;
    const accuracyPct = Math.round((ch.correct / ch.attempts) * 100);
    const avgTimeSec = Math.round(ch.timeSum / ch.attempts);
    const target = targetTimes[ch.subject];

    if (accuracyPct >= 80 && avgTimeSec <= target) {
      strongChapters.push({ chapterId, name, accuracyPct, avgTimeSec });
    }
    if (ch.missedIds.length > 0 || ch.slowIds.length > 0) {
      weakChapters.push({
        chapterId,
        name,
        subject: ch.subject,
        marksLost: ch.marksLost,
        missedQuestionIds: ch.missedIds,
        slowQuestionIds: ch.slowIds,
        ncertRefsToRevise: Array.from(ch.ncertRefs),
        currentAccuracyPct: accuracyPct,
        targetAccuracyPct: 85,
      });
    }
  }

  weakChapters.sort((a, b) => b.marksLost - a.marksLost);

  const priorSameSet = allSessions.filter(
    (s) => s.set_key === session.set_key && s.session_id !== session.session_id
  );
  const previousBestScore =
    priorSameSet.length > 0
      ? Math.max(...priorSameSet.map((s) => s.score))
      : null;

  return {
    strongChapters,
    weakChapters,
    blindSpotQuestionIds,
    carelessCount,
    conceptGapCount,
    timeSinkQuestionIds,
    guessWrongCount,
    guessNegativeMarksLost,
    scoreIfGuessesSkipped: session.score + guessNegativeMarksLost,
    skippedButSolvableIds,
    previousBestScore,
  };
}
