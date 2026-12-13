import React, { useMemo, useState } from 'react';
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

  // Group by chapter for Mistake Book (Section 8)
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

  // Flashcards auto-built from Key Concept of every missed question (Section 12)
  const mistakeFlashcards = useMemo(() => {
    return Array.from(historyMap.values())
      .filter((h) => h.timesWrong >= 1)
      .sort((a, b) => b.timesWrong - a.timesWrong);
  }, [historyMap]);

  const safeCardIdx =
    mistakeFlashcards.length > 0 ? cardIdx % mistakeFlashcards.length : 0;
  const activeCard = mistakeFlashcards[safeCardIdx];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Mistake Book & Revision Deck
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Permanent attempt history · Spaced repetition (1, 3, 7, 21 days) · Key Concept flashcards
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
          {(
            [
              { key: 'mistakes', label: 'Mistake Book' },
              { key: 'bookmarks', label: `Bookmarks (${bookmarkedQuestions.length})` },
              { key: 'flashcards', label: `Flashcards (${mistakeFlashcards.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === t.key
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: MISTAKE BOOK */}
      {subTab === 'mistakes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex flex-wrap gap-1.5">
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
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                    filter === f.key
                      ? 'bg-[#7C5CFF] border-[#7C5CFF] text-white'
                      : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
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
                className="min-h-[42px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Practice Filtered ({filteredItems.length})
              </button>
            )}
          </div>

          {groupedByChapter.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
                No questions in this filter yet.
              </p>
              <p className="text-xs text-slate-500 mt-1">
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
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden"
                  >
                    <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {chapter?.name ?? chapterId}
                        </h3>
                        <p className="text-xs text-slate-500">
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
                        className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#7C5CFF] text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Retry Chapter
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map((item) => {
                        const meta = state.questionMeta[item.question.id];
                        return (
                          <div
                            key={item.question.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500">
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {item.question.exam} {item.question.year}
                                </span>
                                <span>·</span>
                                <span className="font-mono-num text-rose-500 font-semibold">
                                  Wrong {item.timesWrong}× / {item.attemptsCount} tries
                                </span>
                                <span>·</span>
                                <span className="font-mono-num">Avg {item.avgTimeSec}s</span>
                                <span>·</span>
                                <span className="capitalize font-semibold text-[#7C5CFF]">
                                  {item.mastery}
                                </span>
                                {item.wrongOptionsChosen.length > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono-num">
                                      Picked wrong opt: {item.wrongOptionsChosen.join(', ')}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-sm text-slate-900 dark:text-slate-100 mt-1.5 line-clamp-2">
                                <MathText text={item.question.text} />
                              </p>
                              {meta?.note && (
                                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 flex items-center gap-1">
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
                              className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#7C5CFF] hover:text-white text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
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
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedFolder('all')}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border ${
                  selectedFolder === 'all'
                    ? 'bg-[#7C5CFF] border-[#7C5CFF] text-white'
                    : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                All Folders
              </button>
              {state.bookmarkFolders.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setSelectedFolder(folder)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border ${
                    selectedFolder === folder
                      ? 'bg-[#7C5CFF] border-[#7C5CFF] text-white'
                      : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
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
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                aria-label="Add bookmark folder"
                className="min-h-[40px] px-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <FolderPlus className="w-3.5 h-3.5" /> Add
              </button>
            </form>
          </div>

          {bookmarkedQuestions.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
              <Bookmark className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No bookmarked questions in this folder yet.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800">
              {bookmarkedQuestions.map((q) => (
                <div
                  key={q.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      {q.subject} · {CHAPTER_BY_ID[q.chapter_id]?.name} · Folder:{' '}
                      <strong className="text-[#7C5CFF]">
                        {state.questionMeta[q.id]?.bookmark_folder}
                      </strong>
                    </p>
                    <p className="text-sm text-slate-900 dark:text-slate-100 mt-1 line-clamp-2">
                      <MathText text={q.text} />
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPracticeSet(`Bookmark: ${q.topic}`, [q.id])}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Review
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: FLASHCARDS FROM MISTAKES (Section 12) */}
      {subTab === 'flashcards' && (
        <div className="max-w-2xl mx-auto space-y-4">
          {mistakeFlashcards.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
              <Layers className="w-7 h-7 text-[#7C5CFF] mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Mistake Flashcards Deck is Empty
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Every time you miss a question, its Key Concept & NCERT reference automatically becomes a revision flashcard here.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Card {safeCardIdx + 1} of {mistakeFlashcards.length}
                </span>
                <span>
                  {activeCard.question.subject} ·{' '}
                  {CHAPTER_BY_ID[activeCard.question.chapter_id]?.name}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="w-full min-h-[260px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 text-left flex flex-col justify-between hover:border-[#7C5CFF] transition-colors"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#7C5CFF]">
                  <span>{flipped ? 'KEY CONCEPT & NCERT REF' : 'PROMPT (TAP TO FLIP)'}</span>
                  <RotateCw className="w-4 h-4" />
                </div>

                {!flipped ? (
                  <div className="my-4 space-y-2">
                    <p className="text-xs text-slate-500">
                      Topic: {activeCard.question.topic} · Missed {activeCard.timesWrong}×
                    </p>
                    <p className="text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                      <MathText text={activeCard.question.text} />
                    </p>
                  </div>
                ) : (
                  <div className="my-4 space-y-3">
                    <p className="text-base font-semibold text-emerald-600 dark:text-emerald-400 leading-relaxed">
                      <MathText text={activeCard.question.key_concept} />
                    </p>
                    {activeCard.question.common_trap && (
                      <p className="text-xs text-rose-500">
                        Common Trap: <MathText text={activeCard.question.common_trap} />
                      </p>
                    )}
                    <p className="text-xs text-slate-500">
                      NCERT: {activeCard.question.ncert_ref}
                    </p>
                  </div>
                )}

                <p className="text-[11px] text-slate-400">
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
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onPracticeSet(activeCard.question.topic, [activeCard.question.id])
                  }
                  className="min-h-[44px] px-4 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold"
                >
                  Re-attempt Question
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIdx((i) => (i + 1) % mistakeFlashcards.length);
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
