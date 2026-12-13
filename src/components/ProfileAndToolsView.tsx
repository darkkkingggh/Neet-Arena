import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  Database,
  Download,
  FileWarning,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  ArenaDataState,
  QuestionRecord,
  Subject,
  SyllabusStatus,
  UserSettings,
} from '../types';
import { CHAPTERS, REMOVED_LEGACY_CHAPTERS, SUBJECTS } from '../config/syllabus';
import { computeGamification } from '../core/marking';
import {
  generateGapReport,
  getManualReviewQueue,
  validateQuestionBank,
} from '../core/validation';
import { localArenaRepository } from '../storage/repository';
import { PWAInstallButton } from './PWAInstallButton';
import { MathText } from './MathText';

interface ProfileAndToolsViewProps {
  state: ArenaDataState;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onRestoreBackup: (restored: ArenaDataState) => void;
  onResetChapterProgress: (chapterId: string) => void;
  onImportQuestionsBatch: (newQuestions: QuestionRecord[]) => { added: number; errors: string[] };
  onReviewQuestionUpdate: (
    questionId: string,
    chapterId: string,
    syllabusStatus: SyllabusStatus
  ) => void;
}

export const ProfileAndToolsView: React.FC<ProfileAndToolsViewProps> = ({
  state,
  onUpdateSettings,
  onRestoreBackup,
  onResetChapterProgress,
  onImportQuestionsBatch,
  onReviewQuestionUpdate,
}) => {
  const [section, setSection] = useState<'profile' | 'settings' | 'pipeline'>('profile');
  const [resetChapterId, setResetChapterId] = useState<string>(CHAPTERS[0].id);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [importJsonText, setImportJsonText] = useState('');
  const [reviewFlagFilter, setReviewFlagFilter] = useState<string>('all');
  const [reviewLimit, setReviewLimit] = useState<number>(15);

  const gamification = useMemo(
    () =>
      computeGamification(
        state.questions,
        state.attempts,
        state.sessions,
        state.studyLog,
        state.settings.include_out_of_syllabus
      ),
    [
      state.questions,
      state.attempts,
      state.sessions,
      state.studyLog,
      state.settings.include_out_of_syllabus,
    ]
  );

  const validationReport = useMemo(
    () => validateQuestionBank(state.questions),
    [state.questions]
  );

  const gapReport = useMemo(
    () => generateGapReport(state.questions),
    [state.questions]
  );

  const reviewQueue = useMemo(
    () => getManualReviewQueue(state.questions),
    [state.questions]
  );

  const filteredReviewQueue = useMemo(() => {
    if (reviewFlagFilter === 'all') return reviewQueue;
    return reviewQueue.filter((q) =>
      q.needs_review_flags?.includes(reviewFlagFilter)
    );
  }, [reviewQueue, reviewFlagFilter]);

  // Study log last 7 days
  const recentStudyDays = useMemo(() => {
    const days: Array<{ label: string; questions: number; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const log = state.studyLog[key];
      days.push({
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        questions: log?.questions_done ?? 0,
        minutes: log?.minutes ?? 0,
      });
    }
    return days;
  }, [state.studyLog]);

  const maxLogQ = Math.max(10, ...recentStudyDays.map((d) => d.questions));

  const handleExportBackup = () => {
    const json = localArenaRepository.exportJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neet-pyq-arena-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Full progress & question bank backup exported as JSON.');
  };

  const handleImportBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = localArenaRepository.parseBackupJson(text);
      onRestoreBackup(restored);
      setStatusMessage('Backup restored successfully.');
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? `Backup restore failed: ${err.message}` : 'Invalid backup file.'
      );
    }
  };

  const handleExportErrorReports = () => {
    const blob = new Blob([JSON.stringify(state.errorReports, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neet-arena-error-reports-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBatchImportSubmit = () => {
    if (!importJsonText.trim()) return;
    try {
      const parsed = JSON.parse(importJsonText) as QuestionRecord[] | { questions: QuestionRecord[] };
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(list)) {
        setStatusMessage('JSON must be an array of QuestionRecord objects (or { questions: [...] }).');
        return;
      }
      const res = onImportQuestionsBatch(list);
      if (res.errors.length > 0) {
        setStatusMessage(`Validation blocked import: ${res.errors[0]}`);
      } else {
        setStatusMessage(`Imported ${res.added} validated question(s) into offline bank.`);
        setImportJsonText('');
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON.');
    }
  };

  const requestBrowserNotification = async () => {
    if (typeof Notification === 'undefined') {
      setStatusMessage('Browser notifications are not available in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    setStatusMessage(
      perm === 'granted'
        ? 'Practice & due-revision reminders enabled for this device.'
        : 'Notification permission was not granted; in-app due badges stay active.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Profile, Settings & Data Pipeline
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Offline storage · Backup/restore · Syllabus & owner review tools
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
          {(
            [
              { key: 'profile', label: 'Profile' },
              { key: 'settings', label: 'Settings' },
              { key: 'pipeline', label: `Data Pipeline (${reviewQueue.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSection(t.key)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                section === t.key
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-[#7C5CFF]/40 bg-[#7C5CFF]/10 px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-[#7C5CFF] font-bold ml-3"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* SECTION 1: PROFILE, RANK, BADGES & STUDY LOG */}
      {section === 'profile' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#7C5CFF]">
                Level {gamification.level} · {gamification.rankTier}
              </p>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                NEET UG Aspirant
              </h3>
              <p className="text-xs text-slate-500 mt-1 font-mono-num">
                {gamification.xp} XP · {gamification.xpToNextLevel} XP to Level{' '}
                {gamification.level + 1} · Best Combo {gamification.bestCombo}×
              </p>
              <div className="mt-3 w-full max-w-xs h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#7C5CFF]"
                  style={{ width: `${gamification.levelProgressPct}%` }}
                />
              </div>
            </div>
            <PWAInstallButton />
          </section>

          {/* Badges */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-[#7C5CFF]" />
              Arena Badges
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {gamification.badges.map((b) => (
                <div
                  key={b.id}
                  className={`rounded-xl border p-4 ${
                    b.unlocked
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-800 opacity-60'
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {b.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{b.description}</p>
                  <p
                    className={`text-[11px] font-bold mt-2 ${
                      b.unlocked ? 'text-emerald-500' : 'text-slate-400'
                    }`}
                  >
                    {b.unlocked ? 'Unlocked' : 'Locked'}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 7-Day Study Log */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              7-Day Study Log (Questions & Minutes)
            </h3>
            <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
              {recentStudyDays.map((d, i) => {
                const hPct = Math.max(8, Math.round((d.questions / maxLogQ) * 100));
                return (
                  <div key={i} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="font-mono-num text-[10px] text-slate-500">
                      {d.questions}
                    </span>
                    <div className="w-full max-w-[32px] bg-slate-100 dark:bg-slate-800 rounded-md h-24 flex items-end overflow-hidden">
                      <div
                        className={`w-full rounded-md ${
                          d.questions >= state.settings.daily_goal_questions
                            ? 'bg-emerald-500'
                            : 'bg-[#7C5CFF]'
                        }`}
                        style={{ height: `${hPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: SETTINGS, ACCESSIBILITY, TARGET TIMES, BACKUP & RESET */}
      {section === 'settings' && (
        <div className="space-y-5">
          {/* Theme & Accessibility */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Appearance & Accessibility
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Theme
                  </p>
                  <p className="text-xs text-slate-500">Dark Arena default or Light mode</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      theme: state.settings.theme === 'dark' ? 'light' : 'dark',
                    })
                  }
                  className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2 text-slate-800 dark:text-slate-100"
                >
                  {state.settings.theme === 'dark' ? (
                    <>
                      <Moon className="w-4 h-4 text-[#7C5CFF]" /> Dark
                    </>
                  ) : (
                    <>
                      <Sun className="w-4 h-4 text-orange-500" /> Light
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Question Font Size
                  </p>
                  <p className="text-xs text-slate-500">15px / 17px / 19px</p>
                </div>
                <div className="inline-flex gap-1">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onUpdateSettings({ font_size: sz })}
                      className={`min-w-[40px] min-h-[40px] rounded-lg text-xs font-bold uppercase border ${
                        state.settings.font_size === sz
                          ? 'bg-[#7C5CFF] border-[#7C5CFF] text-white'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
              {(
                [
                  {
                    key: 'include_out_of_syllabus',
                    title: 'Include out-of-syllabus questions',
                    desc: 'Add NEET 2026 removed topics (yellow) back into attempted/total counters and analytics',
                  },
                  {
                    key: 'left_handed',
                    title: 'Left-handed layout',
                    desc: 'Mirrors option badges and primary quiz action controls for left-thumb comfort',
                  },
                  {
                    key: 'reduce_motion',
                    title: 'Reduce motion',
                    desc: 'Disables confetti and transition animations',
                  },
                  {
                    key: 'sound_effects',
                    title: 'Sound effects',
                    desc: 'Subtle synthesized feedback tones on submit',
                  },
                ] as const
              ).map((toggle) => {
                const checked = state.settings[toggle.key];
                return (
                  <label
                    key={toggle.key}
                    className="py-3 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {toggle.title}
                      </p>
                      <p className="text-xs text-slate-500">{toggle.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        onUpdateSettings({ [toggle.key]: e.target.checked })
                      }
                      className="w-5 h-5 rounded accent-[#7C5CFF] shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          </section>

          {/* Editable Target Times & Reminders */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Target Pace (seconds/question) & Daily Goal
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {SUBJECTS.map((subj: Subject) => (
                <label key={subj} className="block">
                  <span className="text-xs text-slate-500">{subj} target (sec)</span>
                  <input
                    type="number"
                    min={15}
                    max={240}
                    value={state.settings.target_times_sec[subj]}
                    onChange={(e) =>
                      onUpdateSettings({
                        target_times_sec: {
                          ...state.settings.target_times_sec,
                          [subj]: Math.max(15, Number(e.target.value) || 45),
                        },
                      })
                    }
                    className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono-num text-sm text-slate-900 dark:text-white"
                  />
                </label>
              ))}
              <label className="block">
                <span className="text-xs text-slate-500">Daily Goal (Qs)</span>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={state.settings.daily_goal_questions}
                  onChange={(e) =>
                    onUpdateSettings({
                      daily_goal_questions: Math.max(5, Number(e.target.value) || 30),
                    })
                  }
                  className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </label>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                <Bell className="w-4 h-4 text-[#7C5CFF] shrink-0" />
                <span>Daily practice nudge at</span>
                <input
                  type="time"
                  aria-label="Daily reminder time"
                  value={state.settings.daily_reminder_time}
                  onChange={(e) =>
                    onUpdateSettings({ daily_reminder_time: e.target.value })
                  }
                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono-num"
                />
              </div>
              <button
                type="button"
                onClick={() => void requestBrowserNotification()}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Enable Reminders
              </button>
            </div>
          </section>

          {/* Backup, Restore & Per-Chapter Reset (Section 8 & 12) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Backup, Restore & Chapter Reset
            </h3>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="min-h-[44px] px-4 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48F5] text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export Progress JSON
              </button>

              <label className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#7C5CFF] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                Restore from JSON
                <input
                  type="file"
                  accept="application/json"
                  onChange={(e) => void handleImportBackupFile(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
              <select
                aria-label="Choose chapter to reset"
                value={resetChapterId}
                onChange={(e) => setResetChapterId(e.target.value)}
                className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
              >
                {CHAPTERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.subject} · {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="min-h-[42px] px-4 rounded-xl border border-rose-500/50 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Chapter Progress
              </button>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 3: DEVELOPER DATA PIPELINE, VALIDATION, GAP REPORT, REVIEW QUEUE & ERROR REPORTS */}
      {section === 'pipeline' && (
        <div className="space-y-5">
          {/* Validation Script Live Report (Section 2) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck
                  className={`w-4 h-4 ${
                    validationReport.passed ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                />
                Question Bank Validation Report
              </h3>
              <span
                className={`text-xs font-bold ${
                  validationReport.passed ? 'text-emerald-500' : 'text-rose-500'
                }`}
              >
                {validationReport.passed
                  ? `PASS · ${validationReport.totalQuestions} Qs verified`
                  : `FAIL · ${validationReport.errors.length} error(s)`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {SUBJECTS.map((s) => (
                <div
                  key={s}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                >
                  <p className="text-slate-500">{s}</p>
                  <p className="font-scoreboard text-xl font-bold text-slate-900 dark:text-white">
                    {validationReport.subjectTotals[s]} Qs
                  </p>
                  <p className="text-[11px] text-emerald-500">
                    Chapter sum: {validationReport.chapterSumTotals[s]}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              Checks 4 options, valid official key (unless dropped), option explanations, unique IDs & paper slots, asset paths, chapter=subject sums, and near-duplicate wording ({validationReport.nearDuplicates.length} flagged).
            </p>
          </section>

          {/* Manual Chapter Review Queue (Owner Tool, Section 2 & 10) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#7C5CFF]" />
                Owner Manual Review Queue ({reviewQueue.length})
              </h3>
              <select
                aria-label="Filter review queue by flag"
                value={reviewFlagFilter}
                onChange={(e) => {
                  setReviewFlagFilter(e.target.value);
                  setReviewLimit(15);
                }}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="all">All flags ({reviewQueue.length})</option>
                <option value="missing_answer_key">Missing answer key</option>
                <option value="no_options">Missing options / OCR split</option>
                <option value="figure_or_structure">Figure / structure image</option>
                <option value="odd_chars">Odd OCR characters</option>
                <option value="mixed_numeric_options">Mixed numeric options</option>
              </select>
            </div>
            <p className="text-xs text-slate-500">
              Questions with tag confidence &lt; 0.85, two-pass chapter disagreement, syllabus_status=&quot;needs_review&quot;, or OCR/book review flags. Showing {Math.min(reviewLimit, filteredReviewQueue.length)} of {filteredReviewQueue.length}.
            </p>

            {filteredReviewQueue.length === 0 ? (
              <p className="text-xs text-emerald-500 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> No matching items in review queue!
              </p>
            ) : (
              <div className="space-y-3">
                {filteredReviewQueue.slice(0, reviewLimit).map((q) => (
                  <ReviewQueueCard
                    key={q.id}
                    question={q}
                    onConfirm={onReviewQuestionUpdate}
                  />
                ))}
                {filteredReviewQueue.length > reviewLimit && (
                  <button
                    type="button"
                    onClick={() => setReviewLimit((n) => n + 20)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#7C5CFF] text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Load 20 more ({filteredReviewQueue.length - reviewLimit} remaining)
                  </button>
                )}
              </div>
            )}
          </section>

          {/* JSON Batch Importer (Section 3 & 13) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-[#7C5CFF]" />
              Import Verified Paper Batch (JSON)
            </h3>
            <p className="text-xs text-slate-500">
              Paste a validated JSON array of official NTA/CBSE QuestionRecord objects. Runs the full validation script before committing to IndexedDB.
            </p>
            <textarea
              rows={4}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder='[{ "id": "neet-2024-q001", "exam": "NEET-UG", "year": 2024, ... }]'
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs text-slate-800 dark:text-slate-200"
            />
            <button
              type="button"
              disabled={!importJsonText.trim()}
              onClick={handleBatchImportSubmit}
              className="min-h-[42px] px-4 rounded-xl bg-[#7C5CFF] disabled:opacity-40 text-white text-xs font-semibold"
            >
              Validate & Import Batch
            </button>
          </section>

          {/* Error Reports List (Exportable, Section 6) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-rose-500" />
                Reported Question Errors ({state.errorReports.length})
              </h3>
              <button
                type="button"
                disabled={state.errorReports.length === 0}
                onClick={handleExportErrorReports}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Export JSON
              </button>
            </div>
            {state.errorReports.length === 0 ? (
              <p className="text-xs text-slate-500">
                No user error reports filed yet. Use the Flag icon inside any question screen to log one.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {state.errorReports.map((r) => (
                  <li key={r.id} className="py-2.5">
                    <span className="font-mono-num font-bold text-rose-500">
                      {r.question_id}
                    </span>{' '}
                    · {r.note}{' '}
                    <span className="text-slate-400">
                      ({new Date(r.created_at).toLocaleDateString()})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Official 2010–2026 Gap Report (Section 2) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#7C5CFF]" />
              2010–2026 Official Paper Archive Gap Report ({gapReport.length} Papers)
            </h3>
            <p className="text-xs text-slate-500">
              Tracks missing official questions so zero papers are filled with guesses. Sample seed items are counted separately from official verified records.
            </p>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="text-left py-2 pr-3">Paper</th>
                    <th className="text-right px-2 py-2">Imported</th>
                    <th className="text-right px-2 py-2">Sample</th>
                    <th className="text-right px-2 py-2">Missing</th>
                    <th className="text-right pl-2 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {gapReport.map((g) => (
                    <tr key={g.paper_id}>
                      <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {g.title}
                      </td>
                      <td className="px-2 py-2 text-right font-mono-num">
                        {g.present_questions}/{g.expected_questions}
                      </td>
                      <td className="px-2 py-2 text-right font-mono-num text-[#7C5CFF]">
                        {g.sample_count}
                      </td>
                      <td className="px-2 py-2 text-right font-mono-num text-rose-500">
                        {g.missing_count}
                      </td>
                      <td className="pl-2 py-2 text-right capitalize font-semibold text-slate-500">
                        {g.status.replace('_', ' ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Confirmation Modal for Per-Chapter Progress Reset (Section 8) */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Reset Chapter Progress?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This will permanently remove your attempt history and resume pointer for{' '}
              <strong>
                {CHAPTERS.find((c) => c.id === resetChapterId)?.name}
              </strong>
              . Export a JSON backup first if you want to keep a copy.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetChapterProgress(resetChapterId);
                  setConfirmResetOpen(false);
                  setStatusMessage('Chapter progress reset cleanly.');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ReviewQueueCard: React.FC<{
  question: QuestionRecord;
  onConfirm: (id: string, chapterId: string, syllabusStatus: SyllabusStatus) => void;
}> = ({ question, onConfirm }) => {
  const [chapterId, setChapterId] = useState(question.chapter_id);
  const [syllabusStatus, setSyllabusStatus] = useState<SyllabusStatus>(
    question.syllabus_status === 'needs_review' ? 'in_2026' : question.syllabus_status
  );

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
      <div className="text-xs text-slate-500 flex flex-wrap gap-2">
        <span className="font-mono-num font-bold text-slate-800 dark:text-slate-200">
          {question.id}
        </span>
        <span>·</span>
        <span>Confidence: {question.tag_confidence}</span>
        {question.pass_two_chapter_id && question.pass_two_chapter_id !== question.chapter_id && (
          <>
            <span>·</span>
            <span className="text-rose-500 font-semibold">
              Pass-2 suggested: {question.pass_two_chapter_id}
            </span>
          </>
        )}
        {question.syllabus_status === 'needs_review' && (
          <>
            <span>·</span>
            <span className="text-[#7C5CFF] font-semibold">Syllabus needs review</span>
          </>
        )}
        {question.needs_review_flags && question.needs_review_flags.length > 0 && (
          <>
            <span>·</span>
            <span className="text-rose-500 font-semibold">
              Flags: {question.needs_review_flags.join(', ')}
            </span>
          </>
        )}
      </div>

      <p className="text-sm text-slate-900 dark:text-slate-100">
        <MathText text={question.text} />
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <select
          aria-label={`Assign chapter for ${question.id}`}
          value={chapterId}
          onChange={(e) => setChapterId(e.target.value)}
          className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
        >
          {[...CHAPTERS, ...REMOVED_LEGACY_CHAPTERS]
            .filter((c) => c.subject === question.subject)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} · {c.name}
              </option>
            ))}
        </select>

        <select
          aria-label={`Syllabus status for ${question.id}`}
          value={syllabusStatus}
          onChange={(e) => setSyllabusStatus(e.target.value as SyllabusStatus)}
          className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
        >
          <option value="in_2026">In 2026 Syllabus</option>
          <option value="out_of_2026">Out of 2026 Syllabus (Yellow)</option>
        </select>

        <button
          type="button"
          onClick={() => onConfirm(question.id, chapterId, syllabusStatus)}
          className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
        >
          Mark Reviewed
        </button>
      </div>
    </div>
  );
};
