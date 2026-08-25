/**
 * Verifies the IndexedDB upgrade against a populated database.
 *
 * All data is local, so a bad migration is unrecoverable for that user and
 * there is no server-side copy to fall back on. This seeds a realistic v1 and
 * v2 database, opens it with the app's real schema, and asserts that every
 * pre-existing row survived intact and the new tables behave as indexed.
 *
 * It imports the app's own `db` module rather than restating the schema, so
 * the check cannot drift from what actually ships.
 *
 * Run with: npm run verify:migration
 */
import 'fake-indexeddb/auto';
import Dexie from 'dexie';

const DB_NAME = 'ExamBreakerDB';

let failures = 0;
let checks = 0;

function check(label: string, condition: boolean, detail?: string): void {
  checks++;
  if (condition) {
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    failures++;
    console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `\n      ${detail}` : ''}`);
  }
}

function equal(label: string, actual: unknown, expected: unknown): void {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  check(label, a === b, a === b ? undefined : `expected ${b}, got ${a}`);
}

// --------------------------------------------------------------------------
// Fixtures — one row in every table a v2 user could have populated.
// --------------------------------------------------------------------------

const ANSWERED_AT = new Date('2026-08-01T09:30:00.000Z');
const COMPLETED_AT = new Date('2026-08-02T18:00:00.000Z');
const CREATED_AT = new Date('2026-07-20T08:00:00.000Z');

const QUESTIONS = [
  {
    id: 1,
    stem: 'An IS auditor finds data stored outside approved jurisdictions. Act FIRST?',
    optionA: 'Terminate the contract',
    optionB: 'Assess classification and regulatory requirements',
    optionC: 'Require encryption at rest',
    optionD: 'Report to the audit committee',
    correctAnswer: 'B',
    domain: 'V',
    domainName: 'Protection of Information Assets',
    simplified: 'Understand the data before prescribing a fix.',
    whyCorrect: 'Classification and legal exposure come first.',
    whyIncorrect: 'A, C and D all act before the requirement is known.',
    keywords: 'Residual risk: What remains after controls are applied.',
    fullQuestion: 'Full text.',
    createdAt: CREATED_AT,
  },
  {
    id: 2,
    stem: 'Which control BEST mitigates unauthorised DBA activity?',
    optionA: 'Access reviews',
    optionB: 'Activity logging with independent review',
    optionC: 'Password rotation',
    optionD: 'Segregation of duties',
    correctAnswer: 'B,D',
    domain: 'IV',
    domainName: 'IS Operations & Business Resilience',
    simplified: 'Detective plus preventive.',
    whyCorrect: 'Logging reviewed by someone else detects misuse.',
    whyIncorrect: 'A and C are periodic, not continuous.',
    keywords: '',
    fullQuestion: 'Full text two.',
    createdAt: CREATED_AT,
  },
];

const USER_ANSWERS = [
  {
    id: '1-1754040600000',
    questionId: 1,
    selectedAnswer: 'C',
    isCorrect: false,
    answeredAt: ANSWERED_AT,
    attemptNumber: 1,
    reviewCount: 0,
  },
  {
    id: '2-1754040700000',
    questionId: 2,
    selectedAnswer: 'B,D',
    isCorrect: true,
    answeredAt: new Date(ANSWERED_AT.getTime() + 60_000),
    attemptNumber: 1,
    reviewCount: 2,
  },
];

const IMPORT_LOGS = [
  {
    id: 'import-1',
    importDate: CREATED_AT,
    fileName: 'bank.csv',
    questionsImported: 2,
    questionsSkipped: 1,
    errors: [{ type: 'invalidAnswerFormat', row: 84, value: 'E' }],
  },
];

const BOOKMARKS = [{ id: 1, questionId: 1, createdAt: CREATED_AT }];

const EXAM_RESULTS = [
  {
    id: 1,
    config: { timeLimitMinutes: 180, minQuestions: 100, maxQuestions: 150 },
    score: 78,
    totalQuestions: 104,
    percentage: 75,
    domainBreakdown: [
      { domain: 'V', domainName: 'Protection of Information Assets', correct: 14, total: 22 },
    ],
    questionResults: [
      { questionId: 1, selectedAnswer: 'C', correctAnswer: 'B', isCorrect: false },
    ],
    completedAt: COMPLETED_AT,
    duration: 8880,
    catData: {
      finalAbility: 0.42,
      finalStandardError: 0.28,
      scaledScore: 742,
      passed: true,
      questionsAttempted: 104,
      maxQuestions: 150,
      terminationReason: 'confidence',
      abilityHistory: [{ questionNumber: 1, ability: 0, se: 1 }],
    },
  },
];

const STUDY_ACTIVITY = [{ id: 1, date: '2026-08-01', questionsStudied: 12, questionsCorrect: 9 }];
const QUESTION_NOTES = [
  { id: 1, questionId: 1, text: 'Classify before remediating.', createdAt: CREATED_AT, updatedAt: CREATED_AT },
];
const QUESTION_FLAGS = [{ id: 1, questionId: 2, context: 'exam-abc', createdAt: CREATED_AT }];

// --------------------------------------------------------------------------
// Seeding — declares only the historical schema, exactly as an old build did.
// --------------------------------------------------------------------------

const V1_STORES = {
  questions: '++id, domain, domainName',
  userAnswers: '++id, questionId, answeredAt',
  importLogs: '++id, importDate',
  bookmarks: '++id, questionId',
};

const V2_STORES = {
  ...V1_STORES,
  examResults: '++id, completedAt',
  studyActivity: '++id, &date',
  questionNotes: '++id, &questionId',
  questionFlags: '++id, questionId, context',
};

async function seed(version: 1 | 2): Promise<void> {
  await Dexie.delete(DB_NAME);
  const legacy = new Dexie(DB_NAME);
  legacy.version(1).stores(V1_STORES);
  if (version === 2) legacy.version(2).stores(V2_STORES);
  await legacy.open();

  await legacy.table('questions').bulkAdd(QUESTIONS);
  await legacy.table('userAnswers').bulkAdd(USER_ANSWERS);
  await legacy.table('importLogs').bulkAdd(IMPORT_LOGS);
  await legacy.table('bookmarks').bulkAdd(BOOKMARKS);

  if (version === 2) {
    await legacy.table('examResults').bulkAdd(EXAM_RESULTS);
    await legacy.table('studyActivity').bulkAdd(STUDY_ACTIVITY);
    await legacy.table('questionNotes').bulkAdd(QUESTION_NOTES);
    await legacy.table('questionFlags').bulkAdd(QUESTION_FLAGS);
  }

  legacy.close();
}

/** Fresh instance of the app's real schema, imported per scenario. */
async function openAppDb() {
  // Cache-busted so each scenario constructs its own Dexie instance against
  // the database currently on disk.
  const module = await import(`../src/db/database.ts?scenario=${Date.now()}${Math.random()}`);
  const appDb = module.db;
  if (appDb.isOpen()) appDb.close();
  await appDb.open();
  return appDb;
}

// --------------------------------------------------------------------------
// Scenarios
// --------------------------------------------------------------------------

async function verifyCommonSurvival(appDb: any, seededVersion: 1 | 2): Promise<void> {
  equal('questions survive', await appDb.questions.toArray(), QUESTIONS);
  equal('userAnswers survive', await appDb.userAnswers.toArray(), USER_ANSWERS);
  equal('importLogs survive', await appDb.importLogs.toArray(), IMPORT_LOGS);
  equal('bookmarks survive', await appDb.bookmarks.toArray(), BOOKMARKS);

  if (seededVersion === 2) {
    equal('examResults survive', await appDb.examResults.toArray(), EXAM_RESULTS);
    equal('studyActivity survives', await appDb.studyActivity.toArray(), STUDY_ACTIVITY);
    equal('questionNotes survive', await appDb.questionNotes.toArray(), QUESTION_NOTES);
    equal('questionFlags survive', await appDb.questionFlags.toArray(), QUESTION_FLAGS);
  }

  // Dates must come back as Dates, not strings — the app does date arithmetic
  // on answeredAt and completedAt without re-parsing.
  const [answer] = await appDb.userAnswers.toArray();
  check('answeredAt is still a Date', answer.answeredAt instanceof Date);
  check(
    'answeredAt keeps its value',
    answer.answeredAt.getTime() === ANSWERED_AT.getTime(),
    `expected ${ANSWERED_AT.toISOString()}, got ${new Date(answer.answeredAt).toISOString()}`
  );

  // Indexes declared in v1/v2 must still resolve after the upgrade.
  const byDomain = await appDb.questions.where('domain').equals('V').toArray();
  equal('v1 index questions.domain still queryable', byDomain.map((q: any) => q.id), [1]);
  const byQuestion = await appDb.userAnswers.where('questionId').equals(2).toArray();
  equal('v1 index userAnswers.questionId still queryable', byQuestion.map((a: any) => a.id), [USER_ANSWERS[1].id]);
}

async function verifyNewTables(appDb: any): Promise<void> {
  equal('reviewSchedule starts empty', await appDb.reviewSchedule.count(), 0);
  equal('readinessSnapshots starts empty', await appDb.readinessSnapshots.count(), 0);

  const due = new Date('2026-08-10T00:00:00.000Z');
  await appDb.reviewSchedule.add({
    questionId: 1,
    ease: 2.5,
    intervalDays: 4,
    repetitions: 1,
    lapses: 0,
    dueAt: due,
    lastReviewedAt: ANSWERED_AT,
  });

  const written = await appDb.reviewSchedule.where('questionId').equals(1).first();
  check('reviewSchedule.questionId is queryable', written !== undefined);
  check('reviewSchedule.dueAt round-trips as a Date', written.dueAt instanceof Date);

  // &questionId — one schedule per question, or a lapse could fork into two.
  let duplicateRejected = false;
  try {
    await appDb.reviewSchedule.add({
      questionId: 1,
      ease: 2.5,
      intervalDays: 1,
      repetitions: 0,
      lapses: 1,
      dueAt: due,
      lastReviewedAt: ANSWERED_AT,
    });
  } catch {
    duplicateRejected = true;
  }
  check('reviewSchedule.questionId is unique', duplicateRejected);

  const dueBefore = await appDb.reviewSchedule
    .where('dueAt')
    .below(new Date('2026-08-11T00:00:00.000Z'))
    .toArray();
  equal('reviewSchedule.dueAt is a usable range index', dueBefore.length, 1);

  await appDb.readinessSnapshots.add({
    date: '2026-08-05',
    score: 68,
    coverage: 76,
    accuracy: 72,
    retention: 64,
    mockScore: 74,
  });

  let duplicateDateRejected = false;
  try {
    await appDb.readinessSnapshots.add({
      date: '2026-08-05',
      score: 70,
      coverage: 0,
      accuracy: 0,
      retention: 0,
      mockScore: 0,
    });
  } catch {
    duplicateDateRejected = true;
  }
  check('readinessSnapshots.date is unique', duplicateDateRejected);
}

async function scenario(label: string, seededVersion: 1 | 2): Promise<void> {
  console.log(`\n\x1b[1m${label}\x1b[0m`);
  await seed(seededVersion);

  const appDb = await openAppDb();
  equal('database reports version 3', appDb.verno, 3);
  await verifyCommonSurvival(appDb, seededVersion);
  await verifyNewTables(appDb);
  appDb.close();
}

async function scenarioFreshInstall(): Promise<void> {
  console.log('\n\x1b[1mFresh install — no existing database\x1b[0m');
  await Dexie.delete(DB_NAME);

  const appDb = await openAppDb();
  equal('database reports version 3', appDb.verno, 3);
  equal('questions start empty', await appDb.questions.count(), 0);
  await verifyNewTables(appDb);
  appDb.close();
}

async function scenarioReopen(): Promise<void> {
  console.log('\n\x1b[1mReopen — already on v3, no upgrade to run\x1b[0m');
  await seed(2);

  const first = await openAppDb();
  await first.reviewSchedule.add({
    questionId: 2,
    ease: 2.35,
    intervalDays: 1,
    repetitions: 0,
    lapses: 1,
    dueAt: new Date('2026-08-06T00:00:00.000Z'),
    lastReviewedAt: ANSWERED_AT,
  });
  first.close();

  const second = await openAppDb();
  equal('still version 3', second.verno, 3);
  equal('v2 data still intact', await second.questions.count(), QUESTIONS.length);
  equal('v3 data written before reopen survives', await second.reviewSchedule.count(), 1);
  second.close();
}

// --------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('\x1b[1mIndexedDB upgrade verification\x1b[0m');
  console.log('Seeds a populated legacy database, then opens it with the app schema.');

  await scenario('v2 → v3 — the common upgrade path', 2);
  await scenario('v1 → v3 — a user who skipped the v2 release', 1);
  await scenarioFreshInstall();
  await scenarioReopen();

  console.log(
    `\n${failures === 0 ? '\x1b[32m' : '\x1b[31m'}${checks - failures}/${checks} checks passed\x1b[0m`
  );
  if (failures > 0) {
    console.log('\x1b[31mMigration is NOT safe to ship.\x1b[0m');
    process.exit(1);
  }
  console.log('Upgrade preserves every v1/v2 row and the new tables index correctly.');
}

main().catch((err) => {
  console.error('\n\x1b[31mVerification crashed\x1b[0m');
  console.error(err);
  process.exit(1);
});
