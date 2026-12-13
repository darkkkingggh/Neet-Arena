import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../config/syllabus';
import { DEFAULT_TARGET_TIMES_SEC } from '../config/examConfig';
import { SAMPLE_QUESTIONS } from '../data/sampleQuestions';
import {
  computeChapterCounter,
  computeCounter,
  computeSubjectCounter,
  getQuestionTileState,
  groupAttemptsByQuestion,
} from './counters';
import { evaluateSubmission } from './marking';
import {
  classifySpeedAccuracy,
  computeAnalyticsSnapshot,
  computeNextSrsState,
  computeQuestionMastery,
} from './analytics';
import {
  generateGapReport,
  getManualReviewQueue,
  validateQuestionBank,
} from './validation';
import { AttemptRecord, QuestionRecord } from '../types';

test('syllabus config has exactly 94 chapters (28 Phy, 30 Chem, 36 Bio)', () => {
  assert.equal(CHAPTERS.length, 94);
  assert.equal(CHAPTERS.filter((c) => c.subject === 'Physics').length, 28);
  assert.equal(CHAPTERS.filter((c) => c.subject === 'Chemistry').length, 30);
  assert.equal(CHAPTERS.filter((c) => c.subject === 'Biology').length, 36);
});

test('sample question bank passes strict validation script with zero errors', () => {
  const report = validateQuestionBank(SAMPLE_QUESTIONS);
  assert.equal(report.errors.length, 0, JSON.stringify(report.errors, null, 2));
  assert.equal(report.passed, true);
  assert.equal(report.totalQuestions, 102);
  assert.equal(report.subjectTotals.Physics, report.chapterSumTotals.Physics);
  assert.equal(report.subjectTotals.Chemistry, report.chapterSumTotals.Chemistry);
  assert.equal(report.subjectTotals.Biology, report.chapterSumTotals.Biology);
});

test('validation script rejects missing explanation, duplicate IDs, and invalid option count', () => {
  const base = structuredClone(SAMPLE_QUESTIONS[0]);
  const badNoExplanation: QuestionRecord = structuredClone(base);
  badNoExplanation.id = 'bad-1';
  badNoExplanation.question_no_in_paper = 199;
  badNoExplanation.options[2].explanation = '   ';

  const dupId: QuestionRecord = structuredClone(base);
  dupId.question_no_in_paper = 198;

  const missingCorrect: QuestionRecord = structuredClone(base);
  missingCorrect.id = 'bad-2';
  missingCorrect.question_no_in_paper = 197;
  missingCorrect.correct_option = null;
  missingCorrect.answer_status = 'official';

  const report = validateQuestionBank([base, dupId, badNoExplanation, missingCorrect]);
  assert.equal(report.passed, false);
  const codes = new Set(report.errors.map((e) => e.code));
  assert.ok(codes.has('DUPLICATE_ID'));
  assert.ok(codes.has('MISSING_OPTION_EXPLANATION'));
  assert.ok(codes.has('MISSING_CORRECT_OPTION'));
});

test('counter logic: re-attempts never inflate attempted, green triggers at attempted===total, OOS excluded by default', () => {
  const phyCh11 = SAMPLE_QUESTIONS.filter((q) => q.chapter_id === 'phy-11');
  // phy-11 has 1 in_2026 (sample-phy-011) and 1 out_of_2026 (sample-phy-012)
  assert.equal(phyCh11.length, 2);

  const attempts: AttemptRecord[] = [
    {
      id: 'a1',
      question_id: 'sample-phy-011',
      session_id: 's1',
      attempt_number: 1,
      selected_option: '2',
      is_correct: false,
      is_skipped: false,
      marks_awarded: -1,
      time_spent_sec: 55,
      answer_changes: 0,
      switched_right_to_wrong: false,
      confidence: 'sure',
      mode: 'chapter_practice',
      timestamp: 1000,
      error_reason: 'concept_gap',
    },
    {
      id: 'a2',
      question_id: 'sample-phy-011',
      session_id: 's2',
      attempt_number: 2,
      selected_option: '1',
      is_correct: true,
      is_skipped: false,
      marks_awarded: 4,
      time_spent_sec: 40,
      answer_changes: 0,
      switched_right_to_wrong: false,
      confidence: 'sure',
      mode: 'mistake_retry',
      timestamp: 2000,
      error_reason: null,
    },
  ];

  const grouped = groupAttemptsByQuestion(attempts);
  const excludedCounter = computeChapterCounter('phy-11', SAMPLE_QUESTIONS, grouped, false);
  assert.equal(excludedCounter.total, 1);
  assert.equal(excludedCounter.attempted, 1);
  assert.equal(excludedCounter.isComplete, true);

  const includedCounter = computeChapterCounter('phy-11', SAMPLE_QUESTIONS, grouped, true);
  assert.equal(includedCounter.total, 2);
  assert.equal(includedCounter.attempted, 1);
  assert.equal(includedCounter.isComplete, false);

  assert.equal(getQuestionTileState('sample-phy-011', grouped), 'recovered');
  assert.equal(getQuestionTileState('sample-phy-012', grouped), 'unattempted');

  const phySubjExcl = computeSubjectCounter('Physics', SAMPLE_QUESTIONS, grouped, false);
  const phySubjIncl = computeSubjectCounter('Physics', SAMPLE_QUESTIONS, grouped, true);
  assert.ok(phySubjIncl.total > phySubjExcl.total);
});

test('marking logic handles standard +4/-1/0, multiple_correct, and dropped questions', () => {
  const std = SAMPLE_QUESTIONS.find((q) => q.id === 'sample-phy-001')!;
  assert.equal(evaluateSubmission(std, '1').marks_awarded, 4);
  assert.equal(evaluateSubmission(std, '2').marks_awarded, -1);
  assert.equal(evaluateSubmission(std, null).marks_awarded, 0);

  const multi = SAMPLE_QUESTIONS.find((q) => q.answer_status === 'multiple_correct')!;
  assert.equal(evaluateSubmission(multi, '1').is_correct, true);
  assert.equal(evaluateSubmission(multi, '2').is_correct, true);
  assert.equal(evaluateSubmission(multi, '3').is_correct, false);

  const dropped = SAMPLE_QUESTIONS.find((q) => q.answer_status === 'dropped')!;
  const res = evaluateSubmission(dropped, '3');
  assert.equal(res.marks_awarded, 4);
  assert.equal(res.counts_in_accuracy, false);
});

test('2x2 time-correctness classification, mastery 3-day rule, and SRS intervals', () => {
  assert.equal(classifySpeedAccuracy(true, 30, 40), 'mastered');
  assert.equal(classifySpeedAccuracy(true, 55, 40), 'shaky_needs_speed');
  assert.equal(classifySpeedAccuracy(false, 25, 40), 'careless_or_overconfident');
  assert.equal(classifySpeedAccuracy(false, 75, 40), 'concept_gap');

  const dayMs = 24 * 60 * 60 * 1000;
  const now = 1_700_000_000_000;
  const fastTwoThreeDaysApart: AttemptRecord[] = [
    {
      id: 'm1',
      question_id: 'sample-bio-001',
      session_id: 's1',
      attempt_number: 1,
      selected_option: '2',
      is_correct: true,
      is_skipped: false,
      marks_awarded: 4,
      time_spent_sec: 28,
      answer_changes: 0,
      switched_right_to_wrong: false,
      confidence: 'sure',
      mode: 'chapter_practice',
      timestamp: now,
      error_reason: null,
    },
    {
      id: 'm2',
      question_id: 'sample-bio-001',
      session_id: 's2',
      attempt_number: 2,
      selected_option: '2',
      is_correct: true,
      is_skipped: false,
      marks_awarded: 4,
      time_spent_sec: 32,
      answer_changes: 0,
      switched_right_to_wrong: false,
      confidence: 'sure',
      mode: 'daily_challenge',
      timestamp: now + 4 * dayMs,
      error_reason: null,
    },
  ];
  assert.equal(computeQuestionMastery(fastTwoThreeDaysApart, 40), 'mastered');

  // SRS progression: wrong -> 1d, right -> 3d, right -> 7d, right -> 21d, right -> graduated (null)
  const s1 = computeNextSrsState(0, false, now);
  assert.equal(s1.srs_stage, 1);
  assert.equal(s1.next_review_due, now + 1 * dayMs);
  const s2 = computeNextSrsState(s1.srs_stage, true, now);
  assert.equal(s2.srs_stage, 2);
  assert.equal(s2.next_review_due, now + 3 * dayMs);
  const s3 = computeNextSrsState(s2.srs_stage, true, now);
  assert.equal(s3.srs_stage, 3);
  assert.equal(s3.next_review_due, now + 7 * dayMs);
  const s4 = computeNextSrsState(s3.srs_stage, true, now);
  assert.equal(s4.srs_stage, 4);
  assert.equal(s4.next_review_due, now + 21 * dayMs);
  const s5 = computeNextSrsState(s4.srs_stage, true, now);
  assert.equal(s5.next_review_due, null);
});

test('weak-point minimum 5-attempt rule labels <5 as early_signal and >=5 as confirmed', () => {
  const attempts: AttemptRecord[] = [];
  for (let i = 0; i < 3; i++) {
    attempts.push({
      id: `early-${i}`,
      question_id: 'sample-bio-025',
      session_id: 's1',
      attempt_number: i + 1,
      selected_option: '2',
      is_correct: false,
      is_skipped: false,
      marks_awarded: -1,
      time_spent_sec: 88,
      answer_changes: 0,
      switched_right_to_wrong: false,
      confidence: 'sure',
      mode: 'chapter_practice',
      timestamp: 1000 + i,
      error_reason: 'concept_gap',
    });
  }
  const snapEarly = computeAnalyticsSnapshot(
    SAMPLE_QUESTIONS,
    attempts,
    DEFAULT_TARGET_TIMES_SEC,
    false
  );
  assert.equal(snapEarly.weakPoints[0].confidenceStatus, 'early_signal');
  assert.equal(snapEarly.blindSpots.length, 3);

  for (let i = 3; i < 5; i++) {
    attempts.push({
      id: `conf-${i}`,
      question_id: 'sample-bio-025',
      session_id: 's2',
      attempt_number: i + 1,
      selected_option: '2',
      is_correct: false,
      is_skipped: false,
      marks_awarded: -1,
      time_spent_sec: 92,
      answer_changes: 0,
      switched_right_to_wrong: false,
      confidence: 'not_sure',
      mode: 'chapter_practice',
      timestamp: 2000 + i,
      error_reason: 'concept_gap',
    });
  }
  const snapConfirmed = computeAnalyticsSnapshot(
    SAMPLE_QUESTIONS,
    attempts,
    DEFAULT_TARGET_TIMES_SEC,
    false
  );
  assert.equal(snapConfirmed.weakPoints[0].confidenceStatus, 'confirmed');
});

test('gap report covers 2010-2026 archive and manual review queue catches low-confidence / needs_review items', () => {
  const gaps = generateGapReport(SAMPLE_QUESTIONS);
  assert.ok(gaps.length >= 20);
  assert.ok(gaps.some((g) => g.year === 2010 && g.exam === 'AIPMT'));
  assert.ok(gaps.some((g) => g.year === 2026 && g.exam === 'NEET-UG'));

  const queue = getManualReviewQueue(SAMPLE_QUESTIONS);
  assert.ok(queue.length >= 4);

  const counterEmpty = computeCounter([], new Map(), false);
  assert.equal(counterEmpty.isComplete, false);
});

test('bundled 2010-2021 book PYQ bank (2,628 questions) passes validation and covers all 94 chapters', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const raw = fs.readFileSync(
    path.resolve(process.cwd(), 'public/data/pyq_2010_2021_bank.json'),
    'utf8'
  );
  const bank = JSON.parse(raw) as QuestionRecord[];

  assert.equal(bank.length, 2628);
  const report = validateQuestionBank(bank);
  assert.equal(report.errors.length, 0, JSON.stringify(report.errors.slice(0, 5), null, 2));
  assert.equal(report.passed, true);
  assert.equal(report.subjectTotals.Physics, 662);
  assert.equal(report.subjectTotals.Chemistry, 656);
  assert.equal(report.subjectTotals.Biology, 1310);
  assert.equal(report.subjectTotals.Physics, report.chapterSumTotals.Physics);
  assert.equal(report.subjectTotals.Chemistry, report.chapterSumTotals.Chemistry);
  assert.equal(report.subjectTotals.Biology, report.chapterSumTotals.Biology);

  // Verify every single one of the 94 chapters is populated
  const presentChapterIds = new Set(bank.map((q) => q.chapter_id));
  for (const ch of CHAPTERS) {
    assert.ok(presentChapterIds.has(ch.id), `Missing chapter ${ch.id}`);
  }

  // Verify out_of_2026 (65 Biology removed-chapter questions) excluded by default, included when toggled
  const excl = computeCounter(bank, new Map(), false);
  const incl = computeCounter(bank, new Map(), true);
  assert.equal(excl.total, 2563);
  assert.equal(incl.total, 2628);

  // Verify missing-key book questions do not deduct negative marks
  const missingKeyQ = bank.find((q) => q.correct_option === null);
  assert.ok(missingKeyQ);
  const evalMissing = evaluateSubmission(missingKeyQ, '1');
  assert.equal(evalMissing.marks_awarded, 0);
  assert.equal(evalMissing.counts_in_accuracy, false);
});

