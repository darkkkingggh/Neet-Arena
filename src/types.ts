export type Subject = 'Physics' | 'Chemistry' | 'Biology';

export type ChemistryGroup = 'Physical' | 'Inorganic' | 'Organic';
export type BiologyGroup = 'Botany' | 'Zoology';
export type SubSubject = ChemistryGroup | BiologyGroup | null;

export type QuestionType =
  | 'statement-based'
  | 'assertion-reason'
  | 'match-the-column'
  | 'numerical'
  | 'diagram'
  | 'direct-NCERT'
  | 'application';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type AnswerStatus =
  | 'official'
  | 'unofficial_book'
  | 'dropped'
  | 'multiple_correct'
  | 'grace_marked'
  | 'key_changed';

export type SyllabusStatus = 'in_2026' | 'out_of_2026' | 'needs_review';

export type PaperVariant =
  | 'main'
  | 're-exam'
  | 'phase-1'
  | 'phase-2'
  | 'special'
  | 'manipur';

export type ConfidenceLevel = 'sure' | 'not_sure' | 'guess';

export type ErrorReason =
  | 'concept_gap'
  | 'silly_mistake'
  | 'time_pressure'
  | 'guessed'
  | 'forgot_fact_formula'
  | 'confused_two_options';

export type QuizMode =
  | 'chapter_practice'
  | 'quiz_sprint'
  | 'year_paper'
  | 'custom_test'
  | 'mock_paper'
  | 'mistake_retry'
  | 'daily_challenge';

export type SpeedAccuracyQuad =
  | 'mastered'
  | 'shaky_needs_speed'
  | 'careless_or_overconfident'
  | 'concept_gap';

export type MasteryState = 'new' | 'learning' | 'recovering' | 'mastered';

export type QuestionTileState =
  | 'unattempted'
  | 'clean_first'
  | 'wrong'
  | 'recovered';

export interface ChapterConfig {
  id: string;
  name: string;
  subject: Subject;
  classLevel: 11 | 12;
  group: SubSubject;
  isRemovedChapter?: boolean;
}

export interface QuestionOption {
  key: '1' | '2' | '3' | '4';
  text: string;
  explanation: string;
  distractor_type?:
    | 'swapped_term'
    | 'wrong_value'
    | 'true_but_irrelevant'
    | 'sign_or_unit_error'
    | 'inverted_logic'
    | 'partial_truth';
}

export interface QuestionRecord {
  id: string;
  exam: 'NEET-UG' | 'AIPMT';
  year: number;
  paper_variant: PaperVariant;
  question_no_in_paper: number;
  subject: Subject;
  sub_subject: SubSubject;
  chapter_id: string;
  secondary_chapter_ids?: string[];
  topic: string;
  question_type: QuestionType;
  difficulty: Difficulty;
  text: string;
  image: string | null;
  diagram_key?: string;
  options: [QuestionOption, QuestionOption, QuestionOption, QuestionOption];
  correct_option: '1' | '2' | '3' | '4' | null;
  accepted_options?: Array<'1' | '2' | '3' | '4'>;
  marks: { correct: number; wrong: number };
  answer_status: AnswerStatus;
  syllabus_status: SyllabusStatus;
  out_of_syllabus_reason?: string;
  ncert_ref: string;
  key_concept: string;
  common_trap?: string;
  numerical_steps?: string[];
  concept_group_id?: string;
  concept_group_label?: string;
  tag_confidence: number;
  pass_two_chapter_id?: string;
  reviewed: boolean;
  is_sample?: boolean;
  asked_in?: number[];
  book_labels?: string[];
  explanation_status?: 'complete' | 'pending';
  needs_review_flags?: string[];
  source_book?: {
    book: string;
    page: number;
    qno_in_book: number;
  };
}

export interface PaperMetadata {
  paper_id: string;
  exam: 'NEET-UG' | 'AIPMT';
  year: number;
  paper_variant: PaperVariant;
  title: string;
  duration_minutes: number;
  total_questions: number;
  max_marks: number;
  pattern_notes: string;
  marking: { correct: number; wrong: number; unattempted: number };
  expected_in_archive: boolean;
}

export interface AttemptRecord {
  id: string;
  question_id: string;
  session_id: string;
  attempt_number: number;
  selected_option: '1' | '2' | '3' | '4' | null;
  is_correct: boolean;
  is_skipped: boolean;
  marks_awarded: number;
  time_spent_sec: number;
  answer_changes: number;
  switched_right_to_wrong: boolean;
  confidence: ConfidenceLevel | null;
  mode: QuizMode;
  timestamp: number;
  error_reason: ErrorReason | null;
  question_index_in_session?: number;
  total_questions_in_session?: number;
}

export interface QuestionUserMeta {
  question_id: string;
  bookmarked: boolean;
  bookmark_folder: string;
  note: string;
  next_review_due: number | null; // epoch ms
  srs_stage: number; // 0, 1(1d), 2(3d), 3(7d), 4(21d)
}

export interface ErrorReport {
  id: string;
  question_id: string;
  note: string;
  created_at: number;
}

export interface QuizSessionSummary {
  session_id: string;
  title: string;
  mode: QuizMode;
  set_key: string; // identifies same set for Ghost Race & personal best
  question_ids: string[];
  started_at: number;
  completed_at: number;
  total_time_sec: number;
  score: number;
  max_score: number;
  correct_count: number;
  wrong_count: number;
  skipped_count: number;
  dropped_count: number;
  per_question_times: Record<string, number>; // used for Ghost Race
  attempt_ids: string[];
}

export interface StudyLogDay {
  date: string; // YYYY-MM-DD
  minutes: number;
  questions_done: number;
}

export interface UserSettings {
  theme: 'dark' | 'light';
  font_size: 'sm' | 'md' | 'lg';
  left_handed: boolean;
  reduce_motion: boolean;
  sound_effects: boolean;
  include_out_of_syllabus: boolean;
  target_times_sec: Record<Subject, number>;
  daily_goal_questions: number;
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  revision_reminder_enabled: boolean;
}

export interface ArenaDataState {
  questions: QuestionRecord[];
  attempts: AttemptRecord[];
  questionMeta: Record<string, QuestionUserMeta>;
  bookmarkFolders: string[];
  sessions: QuizSessionSummary[];
  errorReports: ErrorReport[];
  studyLog: Record<string, StudyLogDay>;
  settings: UserSettings;
  chapterResumeIndex: Record<string, number>;
}

export interface ProgressCounter {
  attempted: number;
  total: number;
  isComplete: boolean;
  correctCount: number;
  accuracyPct: number;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  question_id?: string;
  message: string;
}

export interface ValidationReport {
  passed: boolean;
  totalQuestions: number;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  subjectTotals: Record<Subject, number>;
  chapterSumTotals: Record<Subject, number>;
  nearDuplicates: Array<{ q1: string; q2: string; similarity: number }>;
}

export interface GapReportEntry {
  paper_id: string;
  title: string;
  exam: 'NEET-UG' | 'AIPMT';
  year: number;
  paper_variant: PaperVariant;
  expected_questions: number;
  present_questions: number;
  missing_count: number;
  sample_count: number;
  status: 'missing' | 'partial' | 'sample_only' | 'complete';
}

export interface WeakPointInsight {
  id: string;
  label: string;
  summary: string;
  chapter_id?: string;
  subject?: Subject;
  question_type?: QuestionType;
  attempts: number;
  wrongCount: number;
  avgTimeSec: number;
  targetTimeSec: number;
  marksLost: number;
  confidenceStatus: 'confirmed' | 'early_signal';
  questionIds: string[];
}
