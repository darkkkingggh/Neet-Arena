import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Layers,
  Play,
  RotateCw,
  StickyNote,
} from 'lucide-react';
import { ArenaDataState } from '../types';
import { CHAPTER_BY_ID } from '../config/syllabus';
import {
  buildQuestionHistoryMap,
  getDueRevisionQuestionIds,
} from '../core/analytics';
import { MathText } from './MathText';

interface MistakeBookViewProps {
  state: ArenaDataState;
  initialSubTab?: 'mistakes' | 'bookmarks' | 'flashcards';
  onPracticeSet: (title: string, questionIds: string[]) => void;
  onAddBookmarkFolder: (name: string) => void;
}

type MistakeFilter =
  | 'all_mistakes'
  | 'chronic'
  | 'recovered'
  | 'clean'
  | 'slow_right'
  | 'lucky'
  | 'due_today';

export const MistakeBookView: React.FC<MistakeBookViewProps> = ({
  state,
  initialSubTab = 'mistakes',
  onPracticeSet,
  onAddBookmarkFolder,
}) => {
  const [subTab, setSubTab] = useState<'mistakes' | 'bookmarks' | 'flashcards'>(
    initialSubTab
  );
  const [filter, setFilter] = useState<MistakeFilter>('all_mistakes');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [newFolderName, setNewFolderName] = useState('');

  // Flashcards state
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const historyMap = useMemo(
    () =>
      buildQuestionHistoryMap(
        state.questions,
        state.attempts,
        state.settings.target_times_sec
      ),
    [state.questions, state.attempts, state.settings.target_times_sec]
  );

  const dueIdSet = useMemo(
    () =>
      new Set(
        getDueRevisionQuestionIds(
          state.questionMeta,
          state.questions,
          state.settings.include_out_of_syllabus
        )
      ),
    [state.questionMeta, state.questions, state.settings.include_out_of_syllabus]
  );

  const filteredItems = useMemo(() => {
    const all = Array.from(historyMap.values()).filter((h) => h.attemptsCount > 0);
    const list = all.filter((h) => {
      switch (filter) {
        case 'all_mistakes':
          return h.timesWrong >= 1;
        case 'chronic':
          return h.isChronic;
        case 'recovered':
          return h.isRecovered;
        case 'clean':
          return h.isClean;
        case 'slow_right':
          return h.isSlowButRight;
        case 'lucky':
          return h.isLucky;
        case 'due_today':
          return dueIdSet.has(h.question.id);
      }
    });
    return list.sort((a, b) => b.timesWrong - a.timesWrong || b.avgTimeSec - a.avgTimeSec);
  }, [historyMap, filter, dueIdSet]);

  const groupedByChapter = useMemo(() => {
    const map = new Map<string, typeof filteredItems>();
    for (const item of filteredItems) {
      const list = map.get(item.question.chapter_id) ?? [];
      list.push(item);
      map.set(item.question.chapter_id, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [filteredItems]);

  const bookmarkedQuestions = useMemo(() => {
    return state.questions.filter((q) => {
      const meta = state.questionMeta[q.id];
      if (!meta?.bookmarked) return false;
      if (selectedFolder !== 'all' && meta.bookmark_folder !== selectedFolder) return false;
      return true;
    });
  }, [state.questions, state.questionMeta, selectedFolder]);

  const mistakeFlashcards = useMemo(() => {
    return Array.from(historyMap.values())
      .filter((h) => h.timesWrong >= 1)
      .sort((a, b) => b.timesWrong - a.timesWrong);
  }, [historyMap]);

  const safeCardIdx =
    mistakeFlashcards.length > 0 ? cardIdx % mistakeFlashcards.length : 0;
  const activeCard = mistakeFlashcards[safeCardIdx];
  const reduceMotion = state.settings.reduce_motion;

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
            Spaced Repetition & Recall Vault
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1221] dark:text-slate-50 mt-1 leading-tight">
            Mistake Book
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Permanent attempt history · 1 / 3 / 7 / 21-day intervals · Key Concept deck
          </p>
        </div>

        {/* Liquid Glass Segmented Switcher */}
        <div className="liquid-segment-track inline-flex rounded-2xl p-1 gap-1 self-start">
          {(
            [
              { key: 'mistakes', label: 'Mistakes' },
              { key: 'bookmarks', label: `Bookmarks (${bookmarkedQuestions.length})` },
              { key: 'flashcards', label: `Flashcards (${mistakeFlashcards.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                subTab === t.key
                  ? 'bg-white/92 dark:bg-white/[0.16] text-[#0B1221] dark:text-white shadow-[0_2px_10px_-2px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0B1221] dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <motion.div
        key={subTab}
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* SUBTAB 1: MISTAKE BOOK */}
        {subTab === 'mistakes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: 'all_mistakes', label: 'All Mistakes' },
                    { key: 'chronic', label: 'Chronic (2+)' },
                    { key: 'recovered', label: 'Recovered' },
                    { key: 'clean', label: 'Clean 1st Try' },
                    { key: 'slow_right', label: 'Slow but Right' },
                    { key: 'lucky', label: 'Lucky (Guess)' },
                    { key: 'due_today', label: `Due Today (${dueIdSet.size})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      filter === f.key
                        ? 'liquid-btn-primary'
                        : 'glass-panel-sm text-slate-600 dark:text-slate-300 hover:border-sky-400/50 hover:text-[#0B1221] dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredItems.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onPracticeSet(
                      `Mistake Book (${filteredItems.length} Qs)`,
                      filteredItems.map((i) => i.question.id)
                    )
                  }
                  className="min-h-[40px] px-4 rounded-2xl liquid-btn-primary text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Practice Filtered ({filteredItems.length})
                </button>
              )}
            </div>

            {groupedByChapter.length === 0 ? (
              <div className="glass-panel rounded-3xl p-8 text-center">
                <p className="font-display text-base font-extrabold text-[#0B1221] dark:text-slate-50">
                  No questions in this filter yet.
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  Every question you miss is automatically logged here with attempt counts, wrong choices, and 1/3/7/21-day revision scheduling.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {groupedByChapter.map(([chapterId, items]) => {
                  const chapter = CHAPTER_BY_ID[chapterId];
                  return (
                    <section
                      key={chapterId}
                      className="glass-panel rounded-3xl overflow-hidden"
                    >
                      <div className="px-5 py-3.5 bg-white/45 dark:bg-white/[0.04] border-b border-slate-900/[0.08] dark:border-white/[0.1] flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-base font-extrabold text-[#0B1221] dark:text-slate-50">
                            {chapter?.name ?? chapterId}
                          </h3>
                          <p className="font-mono-num text-xs text-slate-600 dark:text-slate-400">
                            {chapter?.subject} · {items.length} question
                            {items.length === 1 ? '' : 's'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onPracticeSet(
                              `Retry: ${chapter?.name ?? chapterId}`,
                              items.map((i) => i.question.id)
                            )
                          }
                          className="min-h-[36px] px-3.5 rounded-xl liquid-btn-secondary text-xs font-bold"
                        >
                          Retry Chapter
                        </button>
                      </div>

                      <div className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08]">
                        {items.map((item) => {
                          const meta = state.questionMeta[item.question.id];
                          return (
                            <div
                              key={item.question.id}
                              className="px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap font-mono-num text-xs text-slate-600 dark:text-slate-400">
                                  <span className="font-bold text-[#0B1221] dark:text-slate-50">
                                    {item.question.exam} {item.question.year}
                                  </span>
                                  <span>·</span>
                                  <span className="text-rose-600 dark:text-rose-400 font-bold">
                                    Wrong {item.timesWrong}× / {item.attemptsCount} tries
                                  </span>
                                  <span>·</span>
                                  <span>Avg {item.avgTimeSec}s</span>
                                  <span>·</span>
                                  <span className="capitalize font-bold text-sky-600 dark:text-sky-400">
                                    {item.mastery}
                                  </span>
                                  {item.wrongOptionsChosen.length > 0 && (
                                    <>
                                      <span>·</span>
                                      <span>
                                        Picked wrong opt: {item.wrongOptionsChosen.join(', ')}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <p className="text-sm font-medium text-[#0B1221] dark:text-slate-100 mt-1.5 line-clamp-2">
                                  <MathText text={item.question.text} />
                                </p>
                                {meta?.note && (
                                  <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium mt-1.5 flex items-center gap-1">
                                    <StickyNote className="w-3.5 h-3.5 shrink-0" />
                                    Note: {meta.note}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  onPracticeSet(item.question.topic, [item.question.id])
                                }
                                className="min-h-[38px] px-4 rounded-xl liquid-btn-secondary text-xs font-bold whitespace-nowrap shrink-0"
                              >
                                Open Q
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 2: BOOKMARKS & FOLDERS */}
        {subTab === 'bookmarks' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedFolder('all')}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold transition-all ${
                    selectedFolder === 'all'
                      ? 'liquid-btn-primary'
                      : 'glass-panel-sm text-slate-600 dark:text-slate-300 hover:border-sky-400/50'
                  }`}
                >
                  All Folders
                </button>
                {state.bookmarkFolders.map((folder) => (
                  <button
                    key={folder}
                    type="button"
                    onClick={() => setSelectedFolder(folder)}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold transition-all ${
                      selectedFolder === folder
                        ? 'liquid-btn-primary'
                        : 'glass-panel-sm text-slate-600 dark:text-slate-300 hover:border-sky-400/50'
                    }`}
                  >
                    {folder}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newFolderName.trim()) return;
                  onAddBookmarkFolder(newFolderName.trim());
                  setNewFolderName('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="New folder..."
                  className="liquid-input min-h-[38px] px-3.5 rounded-xl text-xs text-[#0B1221] dark:text-slate-100 placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  aria-label="Add bookmark folder"
                  className="min-h-[38px] px-4 rounded-xl liquid-btn-primary text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <FolderPlus className="w-3.5 h-3.5" /> Add
                </button>
              </form>
            </div>

            {bookmarkedQuestions.length === 0 ? (
              <div className="glass-panel rounded-3xl p-8 text-center">
                <Bookmark className="w-6 h-6 text-sky-600 dark:text-sky-400 mx-auto mb-2" />
                <p className="font-display text-base font-extrabold text-[#0B1221] dark:text-slate-50">
                  No bookmarked questions in this folder yet.
                </p>
              </div>
            ) : (
              <div className="glass-panel rounded-3xl divide-y divide-slate-900/[0.08] dark:divide-white/[0.08] overflow-hidden">
                {bookmarkedQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="px-5 py-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-mono-num text-xs text-slate-600 dark:text-slate-400">
                        {q.subject} · {CHAPTER_BY_ID[q.chapter_id]?.name} · Folder:{' '}
                        <strong className="text-sky-600 dark:text-sky-400">
                          {state.questionMeta[q.id]?.bookmark_folder}
                        </strong>
                      </p>
                      <p className="text-sm font-medium text-[#0B1221] dark:text-slate-100 mt-1 line-clamp-2">
                        <MathText text={q.text} />
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPracticeSet(`Bookmark: ${q.topic}`, [q.id])}
                      className="min-h-[38px] px-4 rounded-xl liquid-btn-primary text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 3: FLASHCARDS FROM MISTAKES */}
        {subTab === 'flashcards' && (
          <div className="max-w-2xl mx-auto space-y-4">
            {mistakeFlashcards.length === 0 ? (
              <div className="glass-panel rounded-3xl p-8 text-center">
                <Layers className="w-7 h-7 text-indigo-600 dark:text-indigo-400 mx-auto mb-2" />
                <h3 className="font-display text-lg font-extrabold text-[#0B1221] dark:text-slate-50">
                  Mistake Flashcards Deck is Empty
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  Every time you miss a question, its Key Concept & NCERT reference automatically becomes a revision flashcard here.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-400 px-1">
                  <span>
                    Card {safeCardIdx + 1} / {mistakeFlashcards.length}
                  </span>
                  <span>
                    {activeCard.question.subject} ·{' '}
                    {CHAPTER_BY_ID[activeCard.question.chapter_id]?.name}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className={`w-full min-h-[280px] rounded-3xl p-6 sm:p-7 text-left flex flex-col justify-between transition-all ${
                    flipped
                      ? 'liquid-hero-deck'
                      : 'glass-panel liquid-card-interactive'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between font-mono-num text-xs font-bold uppercase tracking-wider ${
                      flipped ? 'text-sky-300' : 'text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    <span>{flipped ? 'KEY CONCEPT & NCERT REF' : 'PROMPT · TAP TO FLIP'}</span>
                    <RotateCw className="w-4 h-4" />
                  </div>

                  {!flipped ? (
                    <div className="my-5 space-y-2">
                      <p className="font-mono-num text-xs text-slate-600 dark:text-slate-400">
                        Topic: {activeCard.question.topic} · Missed {activeCard.timesWrong}×
                      </p>
                      <p className="text-[17px] font-semibold text-[#0B1221] dark:text-slate-50 leading-relaxed">
                        <MathText text={activeCard.question.text} />
                      </p>
                    </div>
                  ) : (
                    <div className="my-5 space-y-3">
                      <p className="text-[17px] font-semibold text-emerald-300 leading-relaxed">
                        <MathText text={activeCard.question.key_concept} />
                      </p>
                      {activeCard.question.common_trap && (
                        <p className="text-xs text-rose-300">
                          Common Trap: <MathText text={activeCard.question.common_trap} />
                        </p>
                      )}
                      <p className="font-mono-num text-xs text-slate-300">
                        NCERT: {activeCard.question.ncert_ref}
                      </p>
                    </div>
                  )}

                  <p className="font-mono-num text-[11px] opacity-75">
                    Tap card to {flipped ? 'see question again' : 'reveal key concept'}
                  </p>
                </button>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx((i) =>
                        i === 0 ? mistakeFlashcards.length - 1 : i - 1
                      );
                    }}
                    className="min-h-[42px] px-4 rounded-2xl liquid-btn-secondary text-xs font-bold inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPracticeSet(activeCard.question.topic, [activeCard.question.id])
                    }
                    className="min-h-[42px] px-5 rounded-2xl liquid-btn-primary text-xs font-bold"
                  >
                    Re-attempt Question
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx((i) => (i + 1) % mistakeFlashcards.length);
                    }}
                    className="min-h-[42px] px-4 rounded-2xl liquid-btn-secondary text-xs font-bold inline-flex items-center gap-1"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
};
