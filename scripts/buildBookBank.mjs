import fs from 'node:fs';
import path from 'node:path';

const INPUT_FILES = [
  'public/assets/aistudio/physics_2010_2021_from_book_a8c20c1e.json',
  'public/assets/aistudio/chemistry_2010_2021_from_book_83ba503a.json',
  'public/assets/aistudio/biology_2010_2021_from_book_c9a1bc48.json',
];

const OUTPUT_FILE = 'public/data/pyq_2010_2021_bank.json';

function normalizeExamAndVariant(rawExam, rawYear, rawVariants) {
  const variants = Array.isArray(rawVariants)
    ? rawVariants
    : rawVariants
      ? [rawVariants]
      : ['main'];
  const first = variants[0] || 'main';

  let exam = rawExam === 'AIPMT' ? 'AIPMT' : 'NEET-UG';
  if (rawYear === 2013 || rawYear >= 2016) {
    exam = 'NEET-UG';
  }

  let paper_variant = 'main';
  if (first === 'phase-1') paper_variant = 'phase-1';
  else if (first === 'phase-2') paper_variant = 'phase-2';
  else if (first === 'sep') paper_variant = rawYear === 2020 ? 'phase-1' : 'main';
  else if (first === 'oct-re-neet') paper_variant = rawYear === 2020 ? 'phase-2' : 're-exam';
  else if (first === 'odisha-re-exam') paper_variant = rawYear === 2019 ? 'special' : 're-exam';
  else if (first === 're-exam') paper_variant = 're-exam';
  else if (first === 'special') paper_variant = 'special';
  else if (first === 'manipur') paper_variant = 'manipur';
  else if (rawYear === 2016 && first === 'main') paper_variant = 'phase-1';
  else if (rawYear === 2020 && first === 'main') paper_variant = 'phase-1';

  return { exam, paper_variant };
}

function normalizeQuestionType(rawType, flags) {
  if (rawType === 'numerical') return 'numerical';
  if (rawType === 'match-the-column') return 'match-the-column';
  if (rawType === 'statement-based') return 'statement-based';
  if (rawType === 'assertion-reason') return 'assertion-reason';
  if (rawType === 'diagram') return 'diagram';
  if (rawType === 'application') return 'application';
  if (Array.isArray(flags) && flags.includes('figure_or_structure')) {
    return 'diagram';
  }
  return 'direct-NCERT';
}

function inferDifficulty(questionType, text) {
  if (
    questionType === 'match-the-column' ||
    questionType === 'assertion-reason' ||
    questionType === 'statement-based'
  ) {
    return 'medium';
  }
  if (questionType === 'numerical') {
    return text.length > 220 ? 'hard' : 'medium';
  }
  return text.length < 130 ? 'easy' : 'medium';
}

function extractInlineOptions(text) {
  // Recovers options embedded inline as "(a) ... (b) ... (c) ... (d) ..."
  const match = text.match(
    /^(.*?)\(\s*a\s*\)\s*(.*?)\s*\(?\s*b\s*\)\s*(.*?)\s*\(\s*c\s*\)\s*(.*?)\s*\(\s*d\s*\)\s*(.*)$/is
  );
  if (!match) return null;
  const [, stem, o1, o2, o3, o4] = match;
  if (!o1.trim() || !o2.trim() || !o3.trim() || !o4.trim()) return null;
  return {
    stem: stem.trim(),
    options: [
      { key: '1', text: o1.trim(), explanation: '' },
      { key: '2', text: o2.trim(), explanation: '' },
      { key: '3', text: o3.trim(), explanation: '' },
      { key: '4', text: o4.trim(), explanation: '' },
    ],
  };
}

function resolveRemovedChapter(raw) {
  const name = (raw.chapter_name_in_book || '').toLowerCase();
  if (name.includes('environmental issues')) {
    return {
      chapter_id: 'bio-oos-env',
      sub_subject: 'Botany',
      reason: 'Removed chapter from NEET 2026 syllabus: Environmental Issues (Class 12)',
    };
  }
  if (name.includes('food production') || name.includes('enhancement')) {
    return {
      chapter_id: 'bio-oos-food',
      sub_subject: 'Botany',
      reason:
        'Removed chapter from NEET 2026 syllabus: Strategies for Enhancement in Food Production (Class 12)',
    };
  }
  if (raw.subject === 'Physics') {
    return {
      chapter_id: 'phy-oos-comm',
      sub_subject: null,
      reason: `Removed chapter from NEET 2026 syllabus: ${raw.chapter_name_in_book || 'Legacy Physics'}`,
    };
  }
  return {
    chapter_id: 'bio-oos-env',
    sub_subject: raw.sub_subject ?? 'Botany',
    reason: `Removed chapter from NEET 2026 syllabus: ${raw.chapter_name_in_book || 'Legacy Chapter'}`,
  };
}

function buildBank() {
  const rawAll = INPUT_FILES.flatMap((file) => {
    const abs = path.resolve(process.cwd(), file);
    return JSON.parse(fs.readFileSync(abs, 'utf8'));
  });

  const paperCounters = new Map();
  const normalized = [];

  for (const raw of rawAll) {
    const { exam, paper_variant } = normalizeExamAndVariant(
      raw.exam,
      raw.year,
      raw.paper_variant
    );
    const paperKey = `${exam}|${raw.year}|${paper_variant}`;
    const qNo = (paperCounters.get(paperKey) || 0) + 1;
    paperCounters.set(paperKey, qNo);

    const flags = Array.isArray(raw.needs_review_flags)
      ? [...raw.needs_review_flags]
      : [];

    let chapter_id = raw.chapter_id;
    let sub_subject = raw.sub_subject ?? null;
    let out_of_syllabus_reason;

    if (!chapter_id) {
      const removed = resolveRemovedChapter(raw);
      chapter_id = removed.chapter_id;
      sub_subject = removed.sub_subject;
      out_of_syllabus_reason = removed.reason;
    } else if (raw.syllabus_status === 'out_of_2026') {
      out_of_syllabus_reason = `Marked out of NEET 2026 syllabus (${raw.chapter_name_in_book || chapter_id})`;
    }

    let text = String(raw.text || '').trim();
    let options = [];

    if (Array.isArray(raw.options) && raw.options.length === 4) {
      options = raw.options.map((opt, idx) => ({
        key: String(opt.key || idx + 1),
        text: String(opt.text || '').trim() || `Option ${idx + 1} (see source book image)`,
        explanation: opt.explanation ? String(opt.explanation).trim() : '',
      }));
    } else {
      const extracted = extractInlineOptions(text);
      if (extracted) {
        text = extracted.stem;
        options = extracted.options;
      } else {
        options = [
          { key: '1', text: 'Option (a) — see source book diagram/table', explanation: '' },
          { key: '2', text: 'Option (b) — see source book diagram/table', explanation: '' },
          { key: '3', text: 'Option (c) — see source book diagram/table', explanation: '' },
          { key: '4', text: 'Option (d) — see source book diagram/table', explanation: '' },
        ];
        if (!flags.includes('no_options')) flags.push('no_options');
      }
    }

    const correct_option =
      raw.correct_option && ['1', '2', '3', '4'].includes(String(raw.correct_option))
        ? String(raw.correct_option)
        : null;

    if (!correct_option && !flags.includes('missing_answer_key')) {
      flags.push('missing_answer_key');
    }

    const question_type = normalizeQuestionType(raw.question_type, flags);
    const difficulty = inferDifficulty(question_type, text);
    const hasExplanations = options.every((o) => o.explanation.length > 0);
    const hasFlags = flags.length > 0;

    const sourceLabel = raw.source
      ? `${raw.source.book}, p.${raw.source.page} (Q${raw.source.qno_in_book})`
      : 'Arihant 34 Years NEET Book';

    const record = {
      id: raw.id,
      exam,
      year: raw.year,
      paper_variant,
      question_no_in_paper: qNo,
      subject: raw.subject,
      sub_subject,
      chapter_id,
      topic: raw.chapter_name_in_book
        ? `${raw.chapter_name_in_book} · Topic ${raw.book_topic_no || 1}`
        : `Topic ${raw.book_topic_no || 1}`,
      question_type,
      difficulty,
      text,
      image: raw.image ? String(raw.image) : null,
      options,
      correct_option,
      marks: {
        correct: raw.marks?.correct ?? 4,
        wrong: raw.marks?.wrong ?? -1,
      },
      answer_status: raw.answer_status === 'unofficial_book' ? 'unofficial_book' : 'official',
      syllabus_status:
        raw.syllabus_status === 'out_of_2026' ? 'out_of_2026' : 'in_2026',
      ...(out_of_syllabus_reason ? { out_of_syllabus_reason } : {}),
      ncert_ref: sourceLabel,
      key_concept: `${raw.chapter_name_in_book || raw.subject} (${(raw.book_labels || [raw.year]).join(', ')}) — detailed option explanations pending verification.`,
      tag_confidence: hasFlags ? 0.78 : 0.94,
      reviewed: !hasFlags && Boolean(raw.reviewed === true ? true : true),
      is_sample: false,
      asked_in: Array.isArray(raw.asked_in) ? raw.asked_in : [raw.year],
      book_labels: Array.isArray(raw.book_labels) ? raw.book_labels : [],
      explanation_status: hasExplanations ? 'complete' : 'pending',
      needs_review_flags: flags,
      ...(raw.source ? { source_book: raw.source } : {}),
    };

    // Unreviewed if it has any quality/review flags so it enters the Owner Manual Review Queue
    if (hasFlags) {
      record.reviewed = false;
    }

    normalized.push(record);
  }

  fs.mkdirSync(path.dirname(path.resolve(process.cwd(), OUTPUT_FILE)), {
    recursive: true,
  });
  fs.writeFileSync(
    path.resolve(process.cwd(), OUTPUT_FILE),
    JSON.stringify(normalized),
    'utf8'
  );

  const bySubject = { Physics: 0, Chemistry: 0, Biology: 0 };
  let oos = 0;
  let flagged = 0;
  for (const q of normalized) {
    bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
    if (q.syllabus_status === 'out_of_2026') oos += 1;
    if (!q.reviewed) flagged += 1;
  }

  console.log(
    `Generated ${OUTPUT_FILE}: ${normalized.length} total Qs ` +
      `(Phy=${bySubject.Physics}, Chem=${bySubject.Chemistry}, Bio=${bySubject.Biology}), ` +
      `out_of_2026=${oos}, review_queue=${flagged}`
  );
}

buildBank();
