import {
  GapReportEntry,
  QuestionRecord,
  Subject,
  ValidationIssue,
  ValidationReport,
} from '../types';
import { CHAPTER_BY_ID, SUBJECTS } from '../config/syllabus';
import { PAPER_ARCHIVE } from '../config/examConfig';

const VALID_OPTION_KEYS = new Set(['1', '2', '3', '4']);

/**
 * Tokenizes text into normalized word set for near-duplicate detection (Section 12).
 */
function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3)
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) {
    if (b.has(x)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * Full Question Bank Validation Script (Section 2).
 * Fails on:
 * - Question without exactly 4 options (keys 1..4)
 * - No correct option (unless flagged dropped)
 * - Missing chapter, year, or exam
 * - Missing explanation on any option
 * - Duplicate IDs
 * - Duplicate question numbers inside one paper
 * - Missing image file path when question_type === 'diagram' and no diagram_key
 * - Chapter totals that do not add up to subject totals
 */
export function validateQuestionBank(
  questions: QuestionRecord[],
  knownAssetPaths?: Set<string>
): ValidationReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const seenIds = new Set<string>();
  const seenPaperSlots = new Set<string>();

  const subjectTotals: Record<Subject, number> = {
    Physics: 0,
    Chemistry: 0,
    Biology: 0,
  };
  const chapterTotalsBySubject: Record<Subject, number> = {
    Physics: 0,
    Chemistry: 0,
    Biology: 0,
  };

  for (const q of questions) {
    if (!q.id || !q.id.trim()) {
      errors.push({
        severity: 'error',
        code: 'MISSING_ID',
        message: 'Question record is missing a valid id.',
      });
    } else if (seenIds.has(q.id)) {
      errors.push({
        severity: 'error',
        code: 'DUPLICATE_ID',
        question_id: q.id,
        message: `Duplicate question id "${q.id}".`,
      });
    } else {
      seenIds.add(q.id);
    }

    if (!q.exam || !q.year || !q.chapter_id) {
      errors.push({
        severity: 'error',
        code: 'MISSING_METADATA',
        question_id: q.id,
        message: `Question "${q.id}" is missing required exam, year, or chapter_id.`,
      });
    }

    const chapterCfg = CHAPTER_BY_ID[q.chapter_id];
    if (!chapterCfg) {
      errors.push({
        severity: 'error',
        code: 'UNKNOWN_CHAPTER',
        question_id: q.id,
        message: `Question "${q.id}" references unknown chapter_id "${q.chapter_id}".`,
      });
    } else {
      if (chapterCfg.subject !== q.subject) {
        errors.push({
          severity: 'error',
          code: 'SUBJECT_CHAPTER_MISMATCH',
          question_id: q.id,
          message: `Question "${q.id}" has subject "${q.subject}" but chapter "${q.chapter_id}" belongs to "${chapterCfg.subject}".`,
        });
      } else {
        chapterTotalsBySubject[chapterCfg.subject] += 1;
      }
    }

    if (SUBJECTS.includes(q.subject)) {
      subjectTotals[q.subject] += 1;
    } else {
      errors.push({
        severity: 'error',
        code: 'INVALID_SUBJECT',
        question_id: q.id,
        message: `Question "${q.id}" has invalid subject "${q.subject}".`,
      });
    }

    const paperSlotKey = `${q.exam}-${q.year}-${q.paper_variant}-q${q.question_no_in_paper}`;
    if (seenPaperSlots.has(paperSlotKey)) {
      errors.push({
        severity: 'error',
        code: 'DUPLICATE_IN_PAPER',
        question_id: q.id,
        message: `Duplicate question slot "${paperSlotKey}" inside one paper.`,
      });
    } else {
      seenPaperSlots.add(paperSlotKey);
    }

    if (!Array.isArray(q.options) || q.options.length !== 4) {
      errors.push({
        severity: 'error',
        code: 'INVALID_OPTIONS_COUNT',
        question_id: q.id,
        message: `Question "${q.id}" must have exactly 4 options (found ${q.options?.length ?? 0}).`,
      });
    } else {
      const keys = new Set<string>();
      for (const opt of q.options) {
        if (!VALID_OPTION_KEYS.has(opt.key) || keys.has(opt.key)) {
          errors.push({
            severity: 'error',
            code: 'INVALID_OPTION_KEY',
            question_id: q.id,
            message: `Question "${q.id}" has duplicate or invalid option key "${opt.key}".`,
          });
        }
        keys.add(opt.key);
        if (!opt.text || !opt.text.trim()) {
          errors.push({
            severity: 'error',
            code: 'EMPTY_OPTION_TEXT',
            question_id: q.id,
            message: `Question "${q.id}" option ${opt.key} is missing text.`,
          });
        }
        if (!opt.explanation || !opt.explanation.trim()) {
          if (q.explanation_status === 'pending' && q.answer_status === 'unofficial_book') {
            if (opt.key === '1') {
              warnings.push({
                severity: 'warning',
                code: 'PENDING_OPTION_EXPLANATION',
                question_id: q.id,
                message: `Question "${q.id}" has pending option explanations (draft book import).`,
              });
            }
          } else {
            errors.push({
              severity: 'error',
              code: 'MISSING_OPTION_EXPLANATION',
              question_id: q.id,
              message: `Question "${q.id}" option ${opt.key} is missing an explanation.`,
            });
          }
        }
      }
    }

    if (q.answer_status !== 'dropped') {
      const hasValidKey =
        (q.correct_option !== null && VALID_OPTION_KEYS.has(q.correct_option)) ||
        (q.answer_status === 'multiple_correct' &&
          Array.isArray(q.accepted_options) &&
          q.accepted_options.length > 0);
      if (!hasValidKey) {
        if (q.answer_status === 'unofficial_book') {
          warnings.push({
            severity: 'warning',
            code: 'PENDING_BOOK_ANSWER_KEY',
            question_id: q.id,
            message: `Question "${q.id}" is missing a book answer key and is queued for review.`,
          });
        } else {
          errors.push({
            severity: 'error',
            code: 'MISSING_CORRECT_OPTION',
            question_id: q.id,
            message: `Question "${q.id}" has no valid correct_option and is not flagged dropped.`,
          });
        }
      }
    }

    if (q.image !== null) {
      if (!q.image.trim()) {
        errors.push({
          severity: 'error',
          code: 'MISSING_IMAGE_FILE',
          question_id: q.id,
          message: `Question "${q.id}" has an empty image path.`,
        });
      } else if (knownAssetPaths && !knownAssetPaths.has(q.image)) {
        errors.push({
          severity: 'error',
          code: 'MISSING_IMAGE_FILE',
          question_id: q.id,
          message: `Question "${q.id}" references missing image asset "${q.image}".`,
        });
      }
    }

    if (q.tag_confidence < 0.85 || (q.pass_two_chapter_id && q.pass_two_chapter_id !== q.chapter_id)) {
      if (!q.reviewed) {
        warnings.push({
          severity: 'warning',
          code: 'NEEDS_CHAPTER_REVIEW',
          question_id: q.id,
          message: `Question "${q.id}" queued for manual chapter review (confidence ${q.tag_confidence}).`,
        });
      }
    }

    if (q.syllabus_status === 'needs_review') {
      warnings.push({
        severity: 'warning',
        code: 'SYLLABUS_NEEDS_REVIEW',
        question_id: q.id,
        message: `Question "${q.id}" has syllabus_status="needs_review".`,
      });
    }
  }

  for (const subj of SUBJECTS) {
    if (subjectTotals[subj] !== chapterTotalsBySubject[subj]) {
      errors.push({
        severity: 'error',
        code: 'TOTALS_MISMATCH',
        message: `${subj} chapter totals (${chapterTotalsBySubject[subj]}) do not add up to subject total (${subjectTotals[subj]}).`,
      });
    }
  }

  // Flag near-duplicate wording within each chapter for manual review (never auto-merge)
  const nearDuplicates: Array<{ q1: string; q2: string; similarity: number }> = [];
  const byChapter = new Map<string, Array<{ id: string; tokens: Set<string> }>>();
  for (const q of questions) {
    const list = byChapter.get(q.chapter_id) ?? [];
    list.push({ id: q.id, tokens: tokenize(q.text) });
    byChapter.set(q.chapter_id, list);
  }
  for (const list of byChapter.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const sim = jaccard(list[i].tokens, list[j].tokens);
        if (sim >= 0.78) {
          nearDuplicates.push({
            q1: list[i].id,
            q2: list[j].id,
            similarity: Math.round(sim * 100),
          });
        }
      }
    }
  }

  return {
    passed: errors.length === 0,
    totalQuestions: questions.length,
    errors,
    warnings,
    subjectTotals,
    chapterSumTotals: chapterTotalsBySubject,
    nearDuplicates,
  };
}

/**
 * Generates the official 2010–2026 Gap Report comparing the official NTA/CBSE archive
 * against what is currently loaded in the database (Section 2).
 */
export function generateGapReport(questions: QuestionRecord[]): GapReportEntry[] {
  return PAPER_ARCHIVE.map((paper) => {
    const matching = questions.filter(
      (q) =>
        q.exam === paper.exam &&
        q.year === paper.year &&
        q.paper_variant === paper.paper_variant
    );
    const sampleCount = matching.filter((q) => q.is_sample).length;
    const officialCount = matching.length - sampleCount;
    const missingCount = Math.max(0, paper.total_questions - officialCount);

    let status: GapReportEntry['status'] = 'missing';
    if (officialCount >= paper.total_questions) {
      status = 'complete';
    } else if (officialCount > 0) {
      status = 'partial';
    } else if (sampleCount > 0) {
      status = 'sample_only';
    }

    return {
      paper_id: paper.paper_id,
      title: paper.title,
      exam: paper.exam,
      year: paper.year,
      paper_variant: paper.paper_variant,
      expected_questions: paper.total_questions,
      present_questions: officialCount,
      missing_count: missingCount,
      sample_count: sampleCount,
      status,
    };
  });
}

/**
 * Returns questions that belong in the developer-only manual review queue (Section 2 & 10):
 * - Unreviewed AND (tag_confidence < 0.85 OR pass-1/pass-2 disagreement OR syllabus_status === 'needs_review')
 */
export function getManualReviewQueue(questions: QuestionRecord[]): QuestionRecord[] {
  return questions.filter(
    (q) =>
      !q.reviewed &&
      (q.tag_confidence < 0.85 ||
        (q.pass_two_chapter_id !== undefined && q.pass_two_chapter_id !== q.chapter_id) ||
        q.syllabus_status === 'needs_review' ||
        (Array.isArray(q.needs_review_flags) && q.needs_review_flags.length > 0))
  );
}
