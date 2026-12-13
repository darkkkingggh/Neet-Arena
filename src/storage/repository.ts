import { ArenaDataState, QuestionRecord } from '../types';
import { DEFAULT_USER_SETTINGS } from '../config/examConfig';

const DB_NAME = 'neet_pyq_arena_v1';
const STORE_NAME = 'arena_state';
const STATE_KEY = 'primary_user_state';
const LS_FALLBACK_KEY = 'neet_pyq_arena_fallback_v1';

interface PersistedUserPayload {
  schema_version?: number;
  attempts?: ArenaDataState['attempts'];
  questionMeta?: ArenaDataState['questionMeta'];
  bookmarkFolders?: ArenaDataState['bookmarkFolders'];
  sessions?: ArenaDataState['sessions'];
  errorReports?: ArenaDataState['errorReports'];
  studyLog?: ArenaDataState['studyLog'];
  settings?: ArenaDataState['settings'];
  chapterResumeIndex?: ArenaDataState['chapterResumeIndex'];
  /** Only user-imported questions (not part of the static bundled bank) */
  userQuestions?: QuestionRecord[];
  /** Owner manual-review overrides on bundled questions */
  questionOverrides?: Record<
    string,
    Pick<
      QuestionRecord,
      'chapter_id' | 'syllabus_status' | 'reviewed' | 'tag_confidence' | 'correct_option'
    >
  >;
  /** Legacy full-bank snapshot support for older backup JSON files */
  questions?: QuestionRecord[];
  /** One-time UI migration flag so existing users receive the new Apple Light default */
  themeV2Migrated?: boolean;
}

let cachedBundledIds = new Set<string>();
let cachedBundledMap = new Map<string, QuestionRecord>();

export async function loadBundledQuestionBank(
  fallbackQuestions: QuestionRecord[]
): Promise<QuestionRecord[]> {
  try {
    const res = await fetch('/data/pyq_2010_2021_bank.json', { cache: 'default' });
    if (res.ok) {
      const parsed = (await res.json()) as QuestionRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Offline fallback if fetch fails in test/isolated environment
  }
  return fallbackQuestions;
}

/**
 * Clean storage interface so optional future cloud sync (Supabase / Firebase)
 * can be plugged in without rewriting app screens (Section 1).
 */
export interface ArenaRepository {
  load(seedQuestions: QuestionRecord[]): Promise<ArenaDataState>;
  save(state: ArenaDataState): Promise<void>;
  exportJson(state: ArenaDataState): string;
  parseBackupJson(jsonText: string, bundledQuestions?: QuestionRecord[]): ArenaDataState;
}

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIndexedDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openIndexedDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function createInitialState(seedQuestions: QuestionRecord[]): ArenaDataState {
  return {
    questions: seedQuestions,
    attempts: [],
    questionMeta: {},
    bookmarkFolders: ['High Yield', 'Revise Before Exam', 'Formula Traps'],
    sessions: [],
    errorReports: [],
    studyLog: {},
    settings: { ...DEFAULT_USER_SETTINGS },
    chapterResumeIndex: {},
  };
}

function registerBundledCache(seedQuestions: QuestionRecord[]) {
  cachedBundledIds = new Set(seedQuestions.map((q) => q.id));
  cachedBundledMap = new Map(seedQuestions.map((q) => [q.id, q]));
}

function hydrateState(
  raw: PersistedUserPayload | null,
  seedQuestions: QuestionRecord[]
): ArenaDataState {
  registerBundledCache(seedQuestions);
  const base = createInitialState(seedQuestions);
  if (!raw) return base;

  const overrides = raw.questionOverrides ?? {};
  const mergedBundled = seedQuestions.map((q) => {
    const ov = overrides[q.id];
    return ov ? { ...q, ...ov } : q;
  });

  // Preserve custom user-imported questions (never overwrite upgraded bundled bank with old sample cache)
  const extraFromUser = Array.isArray(raw.userQuestions) ? raw.userQuestions : [];
  const legacyCustom =
    extraFromUser.length === 0 && Array.isArray(raw.questions)
      ? raw.questions.filter(
          (q) => !q.is_sample && !cachedBundledIds.has(q.id)
        )
      : [];

  const seenIds = new Set(mergedBundled.map((q) => q.id));
  const combinedQuestions = [...mergedBundled];
  for (const q of [...extraFromUser, ...legacyCustom]) {
    if (q?.id && !seenIds.has(q.id)) {
      seenIds.add(q.id);
      combinedQuestions.push(q);
    }
  }

  return {
    questions: combinedQuestions,
    attempts: Array.isArray(raw.attempts) ? raw.attempts : [],
    questionMeta: raw.questionMeta ?? {},
    bookmarkFolders:
      Array.isArray(raw.bookmarkFolders) && raw.bookmarkFolders.length > 0
        ? raw.bookmarkFolders
        : base.bookmarkFolders,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    errorReports: Array.isArray(raw.errorReports) ? raw.errorReports : [],
    studyLog: raw.studyLog ?? {},
    settings: {
      ...DEFAULT_USER_SETTINGS,
      ...(raw.settings ?? {}),
      theme: raw.themeV2Migrated
        ? (raw.settings?.theme ?? DEFAULT_USER_SETTINGS.theme)
        : 'light',
      target_times_sec: {
        ...DEFAULT_USER_SETTINGS.target_times_sec,
        ...(raw.settings?.target_times_sec ?? {}),
      },
    },
    chapterResumeIndex: raw.chapterResumeIndex ?? {},
  };
}

function buildCompactPayload(state: ArenaDataState): PersistedUserPayload {
  const userQuestions: QuestionRecord[] = [];
  const questionOverrides: NonNullable<PersistedUserPayload['questionOverrides']> = {};

  for (const q of state.questions) {
    const baseQ = cachedBundledMap.get(q.id);
    if (!baseQ) {
      userQuestions.push(q);
    } else if (
      baseQ.chapter_id !== q.chapter_id ||
      baseQ.syllabus_status !== q.syllabus_status ||
      baseQ.reviewed !== q.reviewed ||
      baseQ.tag_confidence !== q.tag_confidence ||
      baseQ.correct_option !== q.correct_option
    ) {
      questionOverrides[q.id] = {
        chapter_id: q.chapter_id,
        syllabus_status: q.syllabus_status,
        reviewed: q.reviewed,
        tag_confidence: q.tag_confidence,
        correct_option: q.correct_option,
      };
    }
  }

  return {
    schema_version: 2,
    themeV2Migrated: true,
    attempts: state.attempts,
    questionMeta: state.questionMeta,
    bookmarkFolders: state.bookmarkFolders,
    sessions: state.sessions,
    errorReports: state.errorReports,
    studyLog: state.studyLog,
    settings: state.settings,
    chapterResumeIndex: state.chapterResumeIndex,
    userQuestions,
    questionOverrides,
  };
}

export const localArenaRepository: ArenaRepository = {
  async load(seedQuestions: QuestionRecord[]): Promise<ArenaDataState> {
    try {
      const idbData = await idbGet<PersistedUserPayload>(STATE_KEY);
      if (idbData) {
        return hydrateState(idbData, seedQuestions);
      }
    } catch {
      // Fallback to localStorage below
    }

    try {
      const lsRaw = localStorage.getItem(LS_FALLBACK_KEY);
      if (lsRaw) {
        return hydrateState(JSON.parse(lsRaw) as PersistedUserPayload, seedQuestions);
      }
    } catch {
      // Fresh state
    }

    return hydrateState(null, seedQuestions);
  },

  async save(state: ArenaDataState): Promise<void> {
    const compact = buildCompactPayload(state);
    try {
      await idbSet(STATE_KEY, compact);
    } catch {
      // Fall back silently to localStorage
    }
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(compact));
    } catch {
      // IndexedDB still holds full state if localStorage quota is full
    }
  },

  exportJson(state: ArenaDataState): string {
    return JSON.stringify(
      {
        schema_version: 2,
        exported_at: new Date().toISOString(),
        data: buildCompactPayload(state),
      },
      null,
      2
    );
  },

  parseBackupJson(jsonText: string, bundledQuestions?: QuestionRecord[]): ArenaDataState {
    const parsed = JSON.parse(jsonText) as {
      data?: PersistedUserPayload;
    } & PersistedUserPayload;
    const payload = parsed.data ?? parsed;
    if (!payload || typeof payload !== 'object') {
      throw new Error('Invalid backup JSON format.');
    }
    const baseBank =
      bundledQuestions && bundledQuestions.length > 0
        ? bundledQuestions
        : Array.from(cachedBundledMap.values());
    return hydrateState(payload, baseBank.length > 0 ? baseBank : payload.questions ?? []);
  },
};
