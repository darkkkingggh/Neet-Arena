import {
  AttemptRecord,
  PaperMetadata,
  QuestionRecord,
  QuizSessionSummary,
  StudyLogDay,
} from '../types';
import { DEFAULT_MARKING_SCHEME, getPaperMetadata, RANK_TIERS } from '../config/examConfig';
import { CHAPTERS } from '../config/syllabus';
import { computeChapterCounter, groupAttemptsByQuestion } from './counters';

export interface EvaluatedSubmission {
  is_correct: boolean;
  is_skipped: boolean;
  marks_awarded: number;
  counts_in_accuracy: boolean;
}

/**
 * Evaluates a single submission strictly from paper metadata and question answer_status (Section 5).
 * - Default +4 correct, -1 wrong, 0 unattempted, overridden by paper metadata if available.
 * - Dropped: follows official decision (+4 full bonus in NTA), excluded from accuracy statistics.
 * - Multiple correct: accepts every officially accepted option in accepted_options.
 */
export function evaluateSubmission(
  question: QuestionRecord,
  selectedOption: '1' | '2' | '3' | '4' | null,
  paperMeta?: PaperMetadata
): EvaluatedSubmission {
  const resolvedMeta =
    paperMeta ??
    getPaperMetadata(question.exam, question.year, question.paper_variant);

  const scheme = resolvedMeta?.marking ?? {
    correct: question.marks?.correct ?? DEFAULT_MARKING_SCHEME.correct,
    wrong: question.marks?.wrong ?? DEFAULT_MARKING_SCHEME.wrong,
    unattempted: DEFAULT_MARKING_SCHEME.unattempted,
  };

  if (question.answer_status === 'dropped') {
    return {
      is_correct: true,
      is_skipped: selectedOption === null,
      marks_awarded: scheme.correct,
      counts_in_accuracy: false,
    };
  }

  if (selectedOption === null) {
    return {
      is_correct: false,
      is_skipped: true,
      marks_awarded: scheme.unattempted,
      counts_in_accuracy: false,
    };
  }

  if (
    question.correct_option === null &&
    !(
      question.answer_status === 'multiple_correct' &&
      question.accepted_options &&
      question.accepted_options.length > 0
    )
  ) {
    return {
      is_correct: false,
      is_skipped: false,
      marks_awarded: 0,
      counts_in_accuracy: false,
    };
  }

  let isCorrect = false;
  if (
    question.answer_status === 'multiple_correct' &&
    question.accepted_options &&
    question.accepted_options.length > 0
  ) {
    isCorrect = question.accepted_options.includes(selectedOption);
  } else {
    isCorrect = question.correct_option === selectedOption;
  }

  return {
    is_correct: isCorrect,
    is_skipped: false,
    marks_awarded: isCorrect ? scheme.correct : scheme.wrong,
    counts_in_accuracy: true,
  };
}

export interface GamificationProfile {
  xp: number;
  level: number;
  levelProgressPct: number;
  xpToNextLevel: number;
  rankTier: string;
  dailyStreak: number;
  bestCombo: number;
  badges: Array<{
    id: string;
    name: string;
    description: string;
    unlocked: boolean;
  }>;
}

export function computeGamification(
  questions: QuestionRecord[],
  attempts: AttemptRecord[],
  sessions: QuizSessionSummary[],
  studyLog: Record<string, StudyLogDay>,
  includeOutOfSyllabus: boolean
): GamificationProfile {
  const nonSkipped = attempts
    .filter((a) => !a.is_skipped)
    .sort((a, b) => a.timestamp - b.timestamp);

  let xp = 0;
  let currentCombo = 0;
  let bestCombo = 0;
  let hasComeback = false;

  const wrongSet = new Set<string>();
  for (const att of nonSkipped) {
    if (att.is_correct) {
      currentCombo += 1;
      if (currentCombo > bestCombo) bestCombo = currentCombo;
      const comboBonus = Math.min(currentCombo, 5) * 2;
      xp += 12 + comboBonus;
      if (wrongSet.has(att.question_id)) {
        hasComeback = true;
      }
    } else {
      currentCombo = 0;
      xp += 3; // effort XP
      wrongSet.add(att.question_id);
    }
  }

  // Bonus XP for completed sessions
  xp += sessions.length * 25;

  const xpPerLevel = 200;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const xpInCurrentLevel = xp % xpPerLevel;
  const levelProgressPct = Math.round((xpInCurrentLevel / xpPerLevel) * 100);
  const xpToNextLevel = xpPerLevel - xpInCurrentLevel;

  let rankTier = RANK_TIERS[0].name;
  for (const tier of RANK_TIERS) {
    if (xp >= tier.minXp) rankTier = tier.name;
  }

  // Daily streak from studyLog dates
  const activeDates = Object.values(studyLog)
    .filter((d) => d.questions_done > 0)
    .map((d) => d.date)
    .sort();

  let dailyStreak = 0;
  if (activeDates.length > 0) {
    const today = formatLocalDate(new Date());
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = formatLocalDate(yesterdayDate);

    const dateSet = new Set(activeDates);
    let cursor = dateSet.has(today)
      ? new Date()
      : dateSet.has(yesterday)
        ? yesterdayDate
        : null;

    while (cursor && dateSet.has(formatLocalDate(cursor))) {
      dailyStreak += 1;
      cursor = new Date(cursor.getTime() - 86400000);
    }
  }

  const attemptsByQ = groupAttemptsByQuestion(attempts);
  const clearedChapters = CHAPTERS.filter((ch) => {
    const c = computeChapterCounter(ch.id, questions, attemptsByQ, includeOutOfSyllabus);
    return c.isComplete;
  }).length;

  const hasCleanSheet = sessions.some(
    (s) => s.correct_count >= 5 && s.wrong_count === 0
  );

  const badges = [
    {
      id: 'chapter_cleared',
      name: 'Chapter Cleared',
      description: 'Attempt every in-syllabus question in any chapter',
      unlocked: clearedChapters > 0,
    },
    {
      id: 'ten_streak',
      name: '10-Streak',
      description: 'Score 10 consecutive correct answers',
      unlocked: bestCombo >= 10,
    },
    {
      id: 'clean_sheet',
      name: 'Clean Sheet',
      description: 'Finish a quiz of 5+ questions with zero negatives',
      unlocked: hasCleanSheet,
    },
    {
      id: 'comeback',
      name: 'Comeback',
      description: 'Recover a previously missed question with a right answer',
      unlocked: hasComeback,
    },
  ];

  return {
    xp,
    level,
    levelProgressPct,
    xpToNextLevel,
    rankTier,
    dailyStreak,
    bestCombo,
    badges,
  };
}

export function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
