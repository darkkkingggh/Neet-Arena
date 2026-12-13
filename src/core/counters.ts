import {
  AttemptRecord,
  ProgressCounter,
  QuestionRecord,
  QuestionTileState,
  Subject,
} from '../types';
import { OFFICIAL_CHAPTER_IDS } from '../config/syllabus';

/**
 * Determines whether a question is eligible to be counted under current syllabus settings.
 * By default (includeOutOfSyllabus = false), out_of_2026 questions and removed-chapter questions are excluded.
 */
export function isQuestionCountable(
  q: QuestionRecord,
  includeOutOfSyllabus: boolean
): boolean {
  if (includeOutOfSyllabus) return true;
  if (q.syllabus_status === 'out_of_2026') return false;
  if (!OFFICIAL_CHAPTER_IDS.has(q.chapter_id)) return false;
  return true;
}

/**
 * Returns the latest non-skipped attempt per question and full attempt lists per question.
 */
export function groupAttemptsByQuestion(
  attempts: AttemptRecord[]
): Map<string, AttemptRecord[]> {
  const map = new Map<string, AttemptRecord[]>();
  for (const att of attempts) {
    if (att.is_skipped) continue;
    const list = map.get(att.question_id);
    if (list) {
      list.push(att);
    } else {
      map.set(att.question_id, [att]);
    }
  }
  for (const [, list] of map) {
    list.sort((a, b) => a.timestamp - b.timestamp);
  }
  return map;
}

/**
 * Computes attempted/total progress counter for any slice of questions.
 * Rules (Section 4):
 * - A question counts as attempted once submitted at least once (re-attempts never raise the count).
 * - When attempted === total (and total > 0), isComplete is true (green digits + check badge).
 * - Out-of-syllabus questions excluded by default unless includeOutOfSyllabus is true.
 * - Dropped questions are excluded from accuracy statistics.
 */
export function computeCounter(
  questions: QuestionRecord[],
  attemptsByQuestion: Map<string, AttemptRecord[]>,
  includeOutOfSyllabus: boolean
): ProgressCounter {
  const eligible = questions.filter((q) =>
    isQuestionCountable(q, includeOutOfSyllabus)
  );
  const total = eligible.length;
  let attempted = 0;
  let correctCount = 0;
  let accuracyDenominator = 0;

  for (const q of eligible) {
    const qAttempts = attemptsByQuestion.get(q.id);
    if (qAttempts && qAttempts.length > 0) {
      attempted += 1;
      const latest = qAttempts[qAttempts.length - 1];
      if (q.answer_status !== 'dropped') {
        accuracyDenominator += 1;
        if (latest.is_correct) {
          correctCount += 1;
        }
      }
    }
  }

  return {
    attempted,
    total,
    isComplete: total > 0 && attempted === total,
    correctCount,
    accuracyPct:
      accuracyDenominator > 0
        ? Math.round((correctCount / accuracyDenominator) * 100)
        : 0,
  };
}

export function computeSubjectCounter(
  subject: Subject,
  allQuestions: QuestionRecord[],
  attemptsByQuestion: Map<string, AttemptRecord[]>,
  includeOutOfSyllabus: boolean
): ProgressCounter {
  return computeCounter(
    allQuestions.filter((q) => q.subject === subject),
    attemptsByQuestion,
    includeOutOfSyllabus
  );
}

export function computeGroupCounter(
  subject: Subject,
  group: string,
  allQuestions: QuestionRecord[],
  attemptsByQuestion: Map<string, AttemptRecord[]>,
  includeOutOfSyllabus: boolean
): ProgressCounter {
  return computeCounter(
    allQuestions.filter(
      (q) =>
        q.subject === subject &&
        q.sub_subject === group &&
        OFFICIAL_CHAPTER_IDS.has(q.chapter_id)
    ),
    attemptsByQuestion,
    includeOutOfSyllabus
  );
}

export function computeChapterCounter(
  chapterId: string,
  allQuestions: QuestionRecord[],
  attemptsByQuestion: Map<string, AttemptRecord[]>,
  includeOutOfSyllabus: boolean
): ProgressCounter {
  return computeCounter(
    allQuestions.filter((q) => q.chapter_id === chapterId),
    attemptsByQuestion,
    includeOutOfSyllabus
  );
}

/**
 * Tile coloring state inside a chapter's numbered question grid (Section 4):
 * - unattempted: never submitted
 * - clean_first: correct on first attempt (and still right)
 * - wrong: latest attempt is wrong
 * - recovered: wrong earlier, right on latest attempt
 */
export function getQuestionTileState(
  questionId: string,
  attemptsByQuestion: Map<string, AttemptRecord[]>
): QuestionTileState {
  const list = attemptsByQuestion.get(questionId);
  if (!list || list.length === 0) return 'unattempted';
  const first = list[0];
  const latest = list[list.length - 1];
  if (!latest.is_correct) return 'wrong';
  if (first.is_correct) return 'clean_first';
  return 'recovered';
}

/**
 * Returns out-of-syllabus questions whose chapter is no longer in the 94 chapters,
 * to render in the yellow "Out of syllabus" folder at the bottom of each subject.
 */
export function getRemovedChapterQuestions(
  subject: Subject,
  allQuestions: QuestionRecord[]
): QuestionRecord[] {
  return allQuestions.filter(
    (q) => q.subject === subject && !OFFICIAL_CHAPTER_IDS.has(q.chapter_id)
  );
}
