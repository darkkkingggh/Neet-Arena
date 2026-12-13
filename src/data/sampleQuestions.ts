import { QuestionRecord } from '../types';
import { SAMPLE_PHYSICS_QUESTIONS } from './samplePhysics';
import { SAMPLE_CHEMISTRY_QUESTIONS } from './sampleChemistry';
import { SAMPLE_BIOLOGY_QUESTIONS } from './sampleBiology';

/**
 * 102 clearly labeled [SAMPLE] seed questions (34 Physics, 34 Chemistry, 34 Biology).
 * Per Section 2 & 13, real 2010–2026 NTA/CBSE papers are imported via the Data Pipeline
 * (JSON batch importer + validation report + review queue) rather than invented from memory.
 */
export const SAMPLE_QUESTIONS: QuestionRecord[] = [
  ...SAMPLE_PHYSICS_QUESTIONS,
  ...SAMPLE_CHEMISTRY_QUESTIONS,
  ...SAMPLE_BIOLOGY_QUESTIONS,
];
