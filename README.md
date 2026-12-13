# NEET PYQ Arena

Offline-first, mobile-first competitive NEET UG Previous Year Question (PYQ) practice web application (PWA) built with React, Vite, TypeScript, Tailwind CSS, KaTeX, and IndexedDB.

---

## 1. Running Locally & Building

```bash
# Install dependencies
npm install

# Run development server (port 3000)
npm run dev

# Run automated unit tests (counters, marking, analytics, validation)
npx tsx --test src/core/engine.test.ts

# Type-check & production build
npm run lint
npm run build
```

---

## 2. Building an Android APK on GitHub (Capacitor or TWA)

Because NEET PYQ Arena is packaged as a standard static Vite PWA (`dist/` + Web App Manifest + Service Worker), you can generate a signed Android APK directly in your GitHub repository using either approach:

### Option A — Capacitor (Fully Offline Native APK Wrapper)
1. Push this repository to GitHub.
2. Add Capacitor locally or in a GitHub Actions workflow:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap init "NEET PYQ Arena" "com.neetpyqarena.app" --web-dir dist
   npm run build
   npx cap add android
   npx cap sync android
   ```
3. Build the APK via Gradle (`cd android && ./gradlew assembleRelease` or `assembleDebug`). The entire bundled web app, KaTeX fonts, and offline IndexedDB storage work with zero network calls.

### Option B — Bubblewrap / Trusted Web Activity (TWA)
1. Deploy `dist/` to GitHub Pages, Cloudflare Pages, or Vercel over HTTPS.
2. Run `@bubblewrap/cli init --manifest https://<your-domain>/manifest.webmanifest` and `bubblewrap build` to generate a Play-ready APK/AAB.

---

## 3. Data Integrity & Importing 2010–2026 PYQs

- **Bundled 2010–2021 Bank (`public/data/pyq_2010_2021_bank.json`)**: Contains **2,628 real PYQs** (`662 Physics`, `656 Chemistry`, `1,310 Biology`) normalized from your Arihant 34-Year book draft JSON files (`scripts/buildBookBank.mjs`), covering all **94 NEET 2026 chapters** plus **65 out-of-2026 removed-chapter Biology questions** (`Environmental Issues` and `Strategies for Enhancement in Food Production`).
- **Unofficial Book Keys & Pending Explanations**: Per your draft README, all 2,628 records carry `answer_status: "unofficial_book"` and `explanation_status: "pending"` until verified against official NTA/CBSE answer keys.
- **Book Diagram Images**: 514 questions reference `images/book-*.png`. Drop your `images/` folder into `public/images/` and rebuild (`npm run build`) to display every figure offline.
- **Adding 2022–2026 Papers**: Open **Profile → Data Pipeline → Import Verified Paper Batch (JSON)** to paste/import 2022–2026 paper JSON batches. The built-in validation script runs automatically before saving.

### Minimal JSON Record Schema
```json
[
  {
    "id": "neet-2024-main-phy-001",
    "exam": "NEET-UG",
    "year": 2024,
    "paper_variant": "main",
    "question_no_in_paper": 1,
    "subject": "Physics",
    "sub_subject": null,
    "chapter_id": "phy-01",
    "topic": "Dimensional Analysis",
    "question_type": "numerical",
    "difficulty": "easy",
    "text": "...",
    "image": null,
    "options": [
      { "key": "1", "text": "...", "explanation": "..." },
      { "key": "2", "text": "...", "explanation": "..." },
      { "key": "3", "text": "...", "explanation": "..." },
      { "key": "4", "text": "...", "explanation": "..." }
    ],
    "correct_option": "1",
    "marks": { "correct": 4, "wrong": -1 },
    "answer_status": "official",
    "syllabus_status": "in_2026",
    "ncert_ref": "Class 11 Physics, Ch. 1",
    "key_concept": "...",
    "tag_confidence": 0.98,
    "reviewed": true,
    "is_sample": false
  }
]
```

---

## 4. Bundled Validation Report Summary

Running `validateQuestionBank` on `public/data/pyq_2010_2021_bank.json` (verified in `src/core/engine.test.ts`):
- **Total bundled records**: **2,628** (`662 Physics`, `656 Chemistry`, `1,310 Biology`)
- **In-2026 syllabus count**: **2,563** (`65` out-of-2026 removed-chapter Biology questions housed in the yellow Out of Syllabus folder and excluded from default counters).
- **Fatal validation errors**: **0** (all 2,628 records have exactly 4 options, valid chapter IDs, unique IDs, unique per-paper slots, and matching chapter/subject sums).
- **Review queue items**: **518** records carrying book OCR/figure/missing-key flags are surfaced with flag filters and pagination inside **Profile → Data Pipeline → Owner Manual Review Queue**.

---

## 5. 2010–2026 Paper Archive Gap Report Summary

The app tracks all **24 official exam papers** from 2010 to 2026 in `src/config/examConfig.ts`:
- **2010–2021 (16 papers)**: **2,628 draft book questions imported** across AIPMT 2010–2015 and NEET-UG 2013 & 2016–2021 (including Phase 1/2, Odisha 2019, and Oct 2020 Re-NEET).
- **2022–2026 (8 papers)**: Listed transparently as `missing` in the Gap Report (zero fabricated questions), ready for JSON batch import when you provide those files.
- View the live per-paper Gap Report anytime inside **Profile → Data Pipeline → 2010–2026 Official Paper Archive Gap Report**.

---

## 6. Explicit Assumptions

1. **Web PWA first, APK via GitHub**: Per user confirmation, the codebase is built as an offline-first Vite React PWA (`vite-plugin-pwa` + IndexedDB + localStorage fallback) ready for Capacitor or TWA APK packaging on GitHub.
2. **Offline-first storage abstraction**: All progress, attempts, SRS schedules, bookmarks, notes, error reports, and settings persist locally through `src/storage/repository.ts` (`ArenaRepository` interface), ready for optional future cloud sync without changing UI components.
3. **2026 NMC/NTA Syllabus**: All 94 chapters (`src/config/syllabus.ts`) match the exact chapter list specified; removed legacy chapters (e.g., *States of Matter*, *Solid State*, *Surface Chemistry*, *s-Block*, *Hydrogen*, *Environmental Chemistry*, *Polymers*, *Chemistry in Everyday Life*, *Digestion and Absorption*, *Transport in Plants*, *Mineral Nutrition*) are housed under each subject's warm-yellow **Out of Syllabus** folder and excluded from default progress counters unless the user toggles **Include out-of-syllabus questions** in Settings.
4. **Marking & Scoring**: Default `+4 / -1 / 0` with per-paper metadata overrides (`src/config/examConfig.ts`), full bonus marks for `dropped` questions (excluded from accuracy percentages), and multi-key acceptance for `multiple_correct` questions.
5. **Semantic Color Rule**: Warm yellow is reserved exclusively for out-of-syllabus (`out_of_2026`) badges, banners, and folders; speed/pace bars use emerald → orange → red.
