import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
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

  const reduceMotion = state.settings.reduce_motion;

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-[11px] font-bold uppercase tracking-[0.14em] text-sky-600 dark:text-sky-400">
            Device Preferences & Archive Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1221] dark:text-slate-50 mt-1 leading-tight">
            Profile
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Offline storage · Backup & restore · Syllabus & owner review tools
          </p>
        </div>

        {/* Liquid Glass Segmented Switcher */}
        <div className="liquid-segment-track inline-flex rounded-2xl p-1 gap-1 self-start">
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
              className={`min-h-[38px] px-4 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                section === t.key
                  ? 'bg-white/92 dark:bg-white/[0.16] text-[#0B1221] dark:text-white shadow-[0_2px_10px_-2px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0B1221] dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {statusMessage && (
        <div className="rounded-2xl bg-sky-500/[0.12] dark:bg-sky-500/[0.2] border border-sky-500/35 backdrop-blur-md px-4 py-3 text-xs font-semibold text-[#0B1221] dark:text-slate-50 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-sky-700 dark:text-sky-300 font-bold ml-3 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <motion.div
        key={section}
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* SECTION 1: PROFILE, RANK, BADGES & STUDY LOG */}
        {section === 'profile' && (
          <div className="space-y-5">
            <section className="liquid-hero-deck rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-mono-num text-xs font-bold uppercase tracking-[0.14em] text-sky-300">
                  Level {gamification.level} · {gamification.rankTier}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  NEET UG Aspirant
                </h2>
                <p className="font-mono-num text-xs text-slate-300 mt-1.5">
                  {gamification.xp} XP · {gamification.xpToNextLevel} XP to Level{' '}
                  {gamification.level + 1} · Best Combo {gamification.bestCombo}×
                </p>
                <div className="mt-3.5 w-full max-w-xs h-2.5 rounded-full bg-white/15 overflow-hidden shadow-inner">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400"
                    style={{ width: `${gamification.levelProgressPct}%` }}
                  />
                </div>
              </div>
              <PWAInstallButton />
            </section>

            {/* Badges */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                <Award className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                Arena Badges
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {gamification.badges.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-2xl p-4 transition-all ${
                      b.unlocked
                        ? 'bg-emerald-500/[0.11] dark:bg-emerald-500/[0.16] border border-emerald-500/35 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                        : 'glass-panel-sm opacity-75'
                    }`}
                  >
                    <p className="font-display text-base font-extrabold text-[#0B1221] dark:text-slate-50">
                      {b.name}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {b.description}
                    </p>
                    <p
                      className={`font-mono-num text-[11px] font-bold uppercase mt-2.5 ${
                        b.unlocked
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {b.unlocked ? 'Unlocked' : 'Locked'}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* 7-Day Study Log */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50">
                7-Day Study Activity
              </h2>
              <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
                {recentStudyDays.map((d, i) => {
                  const hPct = Math.max(8, Math.round((d.questions / maxLogQ) * 100));
                  return (
                    <div key={i} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="font-mono-num text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        {d.questions}
                      </span>
                      <div className="w-full max-w-[36px] bg-slate-900/[0.06] dark:bg-white/[0.08] border border-white/60 dark:border-white/15 rounded-xl h-24 flex items-end overflow-hidden shadow-inner">
                        <div
                          className={`w-full rounded-t-lg ${
                            d.questions >= state.settings.daily_goal_questions
                              ? 'bg-gradient-to-t from-emerald-500 to-teal-400'
                              : 'bg-gradient-to-t from-indigo-500 via-blue-500 to-sky-400'
                          }`}
                          style={{ height: `${hPct}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        {d.label}
                      </span>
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
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50">
                Appearance & Accessibility
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0B1221] dark:text-slate-50">
                      Appearance
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Daylight Opal or Midnight Borealis
                    </p>
                  </div>
                  <div className="liquid-segment-track inline-flex rounded-xl p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ theme: 'light' })}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                        state.settings.theme === 'light'
                          ? 'bg-white/95 text-[#0B1221] shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5 text-sky-500" /> Light
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ theme: 'dark' })}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                        state.settings.theme === 'dark'
                          ? 'bg-white/[0.18] text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5 text-indigo-400" /> Dark
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0B1221] dark:text-slate-50">
                      Question Font Size
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      15px / 17px / 19px
                    </p>
                  </div>
                  <div className="liquid-segment-track inline-flex rounded-xl p-1 gap-1">
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateSettings({ font_size: sz })}
                        className={`min-w-[38px] min-h-[34px] rounded-lg font-mono-num text-xs font-bold uppercase transition-all ${
                          state.settings.font_size === sz
                            ? 'bg-white/95 dark:bg-white/[0.18] text-[#0B1221] dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Liquid Glass Capsule Switches */}
              <div className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08] pt-2">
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
                    <div
                      key={toggle.key}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0B1221] dark:text-slate-50">
                          {toggle.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {toggle.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={toggle.title}
                        onClick={() => onUpdateSettings({ [toggle.key]: !checked })}
                        className={`relative inline-flex h-[30px] w-[54px] shrink-0 items-center rounded-full border transition-all duration-200 ${
                          checked
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400 border-emerald-300/60 shadow-[0_4px_14px_-2px_rgba(16,185,129,0.55),inset_0_1px_0_rgba(255,255,255,0.45)]'
                            : 'bg-slate-900/[0.1] dark:bg-white/[0.1] border-white/70 dark:border-white/15 shadow-inner'
                        }`}
                      >
                        <span
                          className={`inline-block h-[24px] w-[24px] rounded-full bg-white shadow-[0_2px_6px_rgba(15,23,42,0.24)] transform transition-transform duration-200 ${
                            checked ? 'translate-x-[26px]' : 'translate-x-[3px]'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Editable Target Times & Reminders */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50">
                Target Pace (seconds/question) & Daily Goal
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {SUBJECTS.map((subj: Subject) => (
                  <label key={subj} className="block">
                    <span className="font-mono-num text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      {subj} target (sec)
                    </span>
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
                      className="liquid-input mt-1.5 w-full min-h-[42px] px-3 rounded-xl font-mono-num font-bold text-sm text-[#0B1221] dark:text-slate-50"
                    />
                  </label>
                ))}
                <label className="block">
                  <span className="font-mono-num text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Daily Goal (Qs)
                  </span>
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
                    className="liquid-input mt-1.5 w-full min-h-[42px] px-3 rounded-xl font-mono-num font-bold text-sm text-[#0B1221] dark:text-slate-50"
                  />
                </label>
              </div>

              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
                <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <Bell className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Daily practice nudge at</span>
                  <input
                    type="time"
                    aria-label="Daily reminder time"
                    value={state.settings.daily_reminder_time}
                    onChange={(e) =>
                      onUpdateSettings({ daily_reminder_time: e.target.value })
                    }
                    className="liquid-input px-2.5 py-1.5 rounded-xl font-mono-num font-bold text-[#0B1221] dark:text-slate-50"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void requestBrowserNotification()}
                  className="min-h-[38px] px-4 rounded-xl liquid-btn-secondary text-xs font-bold"
                >
                  Enable Reminders
                </button>
              </div>
            </section>

            {/* Backup, Restore & Per-Chapter Reset */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50">
                Backup, Restore & Chapter Reset
              </h2>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="min-h-[42px] px-5 rounded-2xl liquid-btn-primary text-xs font-bold inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Export Progress JSON
                </button>

                <label className="min-h-[42px] px-5 rounded-2xl liquid-btn-secondary text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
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

              <div className="pt-4 border-t border-slate-900/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center gap-3">
                <select
                  aria-label="Choose chapter to reset"
                  value={resetChapterId}
                  onChange={(e) => setResetChapterId(e.target.value)}
                  className="liquid-input flex-1 min-h-[42px] px-3 rounded-xl text-xs font-semibold text-[#0B1221] dark:text-slate-100"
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
                  className="min-h-[42px] px-4 rounded-xl border border-rose-500/45 bg-rose-500/12 hover:bg-rose-500 text-rose-700 dark:text-rose-300 hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Chapter Progress
                </button>
              </div>
            </section>
          </div>
        )}

        {/* SECTION 3: DEVELOPER DATA PIPELINE */}
        {section === 'pipeline' && (
          <div className="space-y-5">
            {/* Validation Script Live Report */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                  <ShieldCheck
                    className={`w-5 h-5 ${
                      validationReport.passed
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  />
                  Question Bank Validation Report
                </h2>
                <span
                  className={`font-mono-num text-xs font-bold ${
                    validationReport.passed
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {validationReport.passed
                    ? `PASS · ${validationReport.totalQuestions} Qs verified`
                    : `FAIL · ${validationReport.errors.length} error(s)`}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                {SUBJECTS.map((s) => (
                  <div
                    key={s}
                    className="glass-panel-sm rounded-2xl p-3.5"
                  >
                    <p className="font-mono-num text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      {s}
                    </p>
                    <p className="font-scoreboard text-2xl font-extrabold text-[#0B1221] dark:text-slate-50 mt-0.5">
                      {validationReport.subjectTotals[s]} Qs
                    </p>
                    <p className="font-mono-num text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Chapter sum: {validationReport.chapterSumTotals[s]}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Checks 4 options, valid official key (unless dropped), option explanations, unique IDs & paper slots, asset paths, chapter=subject sums, and near-duplicate wording ({validationReport.nearDuplicates.length} flagged).
              </p>
            </section>

            {/* Manual Chapter Review Queue */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  Owner Manual Review Queue ({reviewQueue.length})
                </h2>
                <select
                  aria-label="Filter review queue by flag"
                  value={reviewFlagFilter}
                  onChange={(e) => {
                    setReviewFlagFilter(e.target.value);
                    setReviewLimit(15);
                  }}
                  className="liquid-input min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#0B1221] dark:text-slate-100"
                >
                  <option value="all">All flags ({reviewQueue.length})</option>
                  <option value="missing_answer_key">Missing answer key</option>
                  <option value="no_options">Missing options / OCR split</option>
                  <option value="figure_or_structure">Figure / structure image</option>
                  <option value="odd_chars">Odd OCR characters</option>
                  <option value="mixed_numeric_options">Mixed numeric options</option>
                </select>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Questions with tag confidence &lt; 0.85, two-pass chapter disagreement, syllabus_status=&quot;needs_review&quot;, or OCR/book review flags. Showing {Math.min(reviewLimit, filteredReviewQueue.length)} of {filteredReviewQueue.length}.
              </p>

              {filteredReviewQueue.length === 0 ? (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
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
                      className="w-full min-h-[42px] rounded-2xl liquid-btn-secondary text-xs font-bold"
                    >
                      Load 20 more ({filteredReviewQueue.length - reviewLimit} remaining)
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* JSON Batch Importer */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                <Database className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                Import Verified Paper Batch (JSON)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Paste a validated JSON array of official NTA/CBSE QuestionRecord objects. Runs the full validation script before committing to IndexedDB.
              </p>
              <textarea
                rows={4}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='[{ "id": "neet-2024-q001", "exam": "NEET-UG", "year": 2024, ... }]'
                className="liquid-input w-full p-3.5 rounded-2xl font-mono-num text-xs text-[#0B1221] dark:text-slate-100 placeholder:text-slate-500"
              />
              <button
                type="button"
                disabled={!importJsonText.trim()}
                onClick={handleBatchImportSubmit}
                className="min-h-[42px] px-5 rounded-2xl liquid-btn-primary disabled:opacity-40 text-xs font-bold"
              >
                Validate & Import Batch
              </button>
            </section>

            {/* Error Reports List */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                  <FileWarning className="w-5 h-5 text-rose-500 dark:text-rose-400" />
                  Reported Question Errors ({state.errorReports.length})
                </h2>
                <button
                  type="button"
                  disabled={state.errorReports.length === 0}
                  onClick={handleExportErrorReports}
                  className="min-h-[36px] px-4 rounded-xl liquid-btn-secondary disabled:opacity-40 text-xs font-bold"
                >
                  Export JSON
                </button>
              </div>
              {state.errorReports.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  No user error reports filed yet. Use the Flag icon inside any question screen to log one.
                </p>
              ) : (
                <ul className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08] text-xs">
                  {state.errorReports.map((r) => (
                    <li key={r.id} className="py-2.5 text-[#0B1221] dark:text-slate-100">
                      <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                        {r.question_id}
                      </span>{' '}
                      · {r.note}{' '}
                      <span className="text-slate-500 dark:text-slate-400">
                        ({new Date(r.created_at).toLocaleDateString()})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Official 2010–2026 Gap Report */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3">
              <h2 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                2010–2026 Official Paper Archive Gap Report ({gapReport.length} Papers)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Tracks missing official questions so zero papers are filled with guesses. Sample seed items are counted separately from official verified records.
              </p>
              <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.1]">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#EEF5FC]/95 dark:bg-[#0D162A]/95 backdrop-blur-md border-b border-slate-900/12 dark:border-white/15 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="text-left py-2.5 px-3 font-bold">Paper</th>
                      <th className="text-right px-2 py-2.5 font-bold">Imported</th>
                      <th className="text-right px-2 py-2.5 font-bold">Sample</th>
                      <th className="text-right px-2 py-2.5 font-bold">Missing</th>
                      <th className="text-right px-3 py-2.5 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.08]">
                    {gapReport.map((g) => (
                      <tr key={g.paper_id}>
                        <td className="py-2 px-3 font-semibold text-[#0B1221] dark:text-slate-100 whitespace-nowrap">
                          {g.title}
                        </td>
                        <td className="px-2 py-2 text-right font-mono-num text-[#0B1221] dark:text-slate-100">
                          {g.present_questions}/{g.expected_questions}
                        </td>
                        <td className="px-2 py-2 text-right font-mono-num text-sky-600 dark:text-sky-400">
                          {g.sample_count}
                        </td>
                        <td className="px-2 py-2 text-right font-mono-num text-rose-600 dark:text-rose-400">
                          {g.missing_count}
                        </td>
                        <td className="px-3 py-2 text-right capitalize font-semibold text-slate-600 dark:text-slate-400">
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
      </motion.div>

      {/* Confirmation Modal for Per-Chapter Progress Reset */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl glass-panel p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50">
              Reset Chapter Progress?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This will permanently remove your attempt history and resume pointer for{' '}
              <strong className="text-[#0B1221] dark:text-white">
                {CHAPTERS.find((c) => c.id === resetChapterId)?.name}
              </strong>
              . Export a JSON backup first if you want to keep a copy.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="min-h-[40px] px-4 rounded-xl liquid-btn-secondary text-xs font-bold"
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
                className="min-h-[40px] px-5 rounded-xl liquid-btn-primary text-xs font-bold"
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
    <div className="glass-panel-sm rounded-2xl p-4 space-y-3">
      <div className="font-mono-num text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-2">
        <span className="font-bold text-[#0B1221] dark:text-slate-50">
          {question.id}
        </span>
        <span>·</span>
        <span>Confidence: {question.tag_confidence}</span>
        {question.pass_two_chapter_id && question.pass_two_chapter_id !== question.chapter_id && (
          <>
            <span>·</span>
            <span className="text-rose-600 dark:text-rose-400 font-bold">
              Pass-2 suggested: {question.pass_two_chapter_id}
            </span>
          </>
        )}
        {question.syllabus_status === 'needs_review' && (
          <>
            <span>·</span>
            <span className="text-sky-600 dark:text-sky-400 font-bold">
              Syllabus needs review
            </span>
          </>
        )}
        {question.needs_review_flags && question.needs_review_flags.length > 0 && (
          <>
            <span>·</span>
            <span className="text-rose-600 dark:text-rose-400 font-bold">
              Flags: {question.needs_review_flags.join(', ')}
            </span>
          </>
        )}
      </div>

      <p className="text-sm font-medium text-[#0B1221] dark:text-slate-100">
        <MathText text={question.text} />
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <select
          aria-label={`Assign chapter for ${question.id}`}
          value={chapterId}
          onChange={(e) => setChapterId(e.target.value)}
          className="liquid-input flex-1 min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#0B1221] dark:text-slate-100"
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
          className="liquid-input min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#0B1221] dark:text-slate-100"
        >
          <option value="in_2026">In 2026 Syllabus</option>
          <option value="out_of_2026">Out of 2026 Syllabus (Yellow)</option>
        </select>

        <button
          type="button"
          onClick={() => onConfirm(question.id, chapterId, syllabusStatus)}
          className="min-h-[38px] px-4 rounded-xl liquid-btn-emerald text-xs font-bold whitespace-nowrap"
        >
          Mark Reviewed
        </button>
      </div>
    </div>
  );
};
