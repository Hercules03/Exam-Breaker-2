import { useState, useRef, useEffect } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ExamProfile } from '../types/index';
import { PageType } from '../App';
import { ThemePreference } from '../hooks/useDarkMode';
import { db } from '../db/database';
import { QuestionService } from '../services/QuestionService';
import { AnswerService } from '../services/AnswerService';
import { BookmarkService } from '../services/BookmarkService';
import { ExportService } from '../services/ExportService';
import { ReviewService } from '../services/ReviewService';
import { ReadinessService } from '../services/ReadinessService';
import { ExamProfileService, CERTIFICATION_PRESETS } from '../services/ExamProfileService';
import { useStudyActivity } from '../hooks/useStudyActivity';
import { ImportPanel } from '../components/ImportPanel';
import { ReadinessWeightEditor, DomainWeightEditor } from '../components/WeightSettings';

interface SettingsPageProps {
  onNavigate: (page: PageType, questionId?: number, domain?: string) => void;
  themePreference: ThemePreference;
  setThemePreference: (next: ThemePreference) => void;
  profile: ExamProfile;
  updateProfile: (patch: Partial<ExamProfile>) => void;
}

interface Counts {
  questions: number;
  answers: number;
  bookmarks: number;
  exams: number;
}

export default function SettingsPage({
  onNavigate,
  themePreference,
  setThemePreference,
  profile,
  updateProfile,
}: SettingsPageProps) {
  const { dailyGoal, setDailyGoal } = useStudyActivity();
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [counts, setCounts] = useState<Counts>({ questions: 0, answers: 0, bookmarks: 0, exams: 0 });
  const [confirmReset, setConfirmReset] = useState<'progress' | 'everything' | null>(null);
  const [domainCounts, setDomainCounts] = useState<Record<string, number>>({});
  const [domainNames, setDomainNames] = useState<Record<string, string>>({});
  const [working, setWorking] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const refreshCounts = async () => {
    const [questions, answers, bookmarks, exams] = await Promise.all([
      db.questions.count(),
      db.userAnswers.count(),
      db.bookmarks.count(),
      db.examResults.count(),
    ]);
    setCounts({ questions, answers, bookmarks, exams });
  };

  const refreshDomains = async () => {
    const questions = await db.questions.toArray();
    const counts: Record<string, number> = {};
    const names: Record<string, string> = {};
    for (const question of questions) {
      counts[question.domain] = (counts[question.domain] ?? 0) + 1;
      names[question.domain] = question.domainName || question.domain;
    }
    setDomainCounts(counts);
    setDomainNames(names);
  };

  useEffect(() => {
    refreshCounts();
    refreshDomains();
  }, []);

  /**
   * Changing a weight changes what every past readiness figure would have been,
   * so the stored history is dropped and rebuilt rather than left as a chart
   * that mixes two different formulas.
   */
  const handleWeightsChanged = async () => {
    await ReadinessService.clearHistory();
    await ReadinessService.backfill();
    setMessage({ type: 'success', text: 'Weights saved. Readiness history rebuilt.' });
  };

  const daysUntilExam = ExamProfileService.daysUntilExam(profile);

  const handleExportBackup = async () => {
    try {
      const json = await ExportService.exportProgress();
      const date = new Date().toISOString().split('T')[0];
      ExportService.downloadAsFile(json, `exam-breaker-backup-${date}.json`);
      setMessage({ type: 'success', text: 'Backup downloaded.' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Export failed.' });
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await ExportService.importProgress(await file.text());
      setMessage({
        type: 'success',
        text: `Restored ${result.answersImported} answers and ${result.bookmarksImported} bookmarks.`,
      });
      await refreshCounts();
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Restore failed.' });
    }
    if (backupInputRef.current) backupInputRef.current.value = '';
  };

  const runReset = async (scope: 'progress' | 'everything') => {
    setWorking(true);
    try {
      await AnswerService.clearAllAnswers();
      await ReviewService.clearAll();
      await ReadinessService.clearHistory();
      await db.examResults.clear();
      await db.studyActivity.clear();
      if (scope === 'everything') {
        await BookmarkService.clearAll();
        await QuestionService.deleteAllQuestions();
        await db.importLogs.clear();
        await db.questionNotes.clear();
        await db.questionFlags.clear();
      }
      setMessage({
        type: 'success',
        text: scope === 'everything' ? 'Everything cleared.' : 'Progress cleared. Questions kept.',
      });
      await refreshCounts();
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Reset failed.' });
    } finally {
      setWorking(false);
      setConfirmReset(null);
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h2 className="text-[22px] font-semibold tracking-[-0.018em] text-ink">Settings</h2>
      </div>

      {message && (
        <div
          className={`flex items-center gap-2.5 rounded-card border px-4 py-3 text-[13.5px] ${
            message.type === 'success'
              ? 'border-accent-border bg-accent-wash text-accent'
              : 'border-alert-border bg-alert-wash text-alert'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          )}
          {message.text}
        </div>
      )}

      <Group title="Exam">
        <Row label="Certification">
          <select
            value={profile.certificationCode}
            onChange={(e) => {
              const preset = CERTIFICATION_PRESETS.find((p) => p.code === e.target.value);
              updateProfile({
                certificationCode: e.target.value,
                certificationName: preset?.name ?? '',
              });
            }}
            className="rounded-ctl border border-line bg-paper px-3 py-1.5 text-[13.5px] text-ink focus:border-accent focus:outline-none"
          >
            <option value="">Not set</option>
            {CERTIFICATION_PRESETS.map((preset) => (
              <option key={preset.code} value={preset.code}>
                {preset.code}
              </option>
            ))}
          </select>
        </Row>
        <Row
          label="Exam date"
          hint={
            daysUntilExam === null
              ? undefined
              : daysUntilExam >= 0
                ? `${daysUntilExam} day${daysUntilExam === 1 ? '' : 's'} away`
                : 'in the past'
          }
        >
          <input
            type="date"
            value={profile.examDate ?? ''}
            onChange={(e) => updateProfile({ examDate: e.target.value || null })}
            className="rounded-ctl border border-line bg-paper px-3 py-1.5 text-[13.5px] text-ink focus:border-accent focus:outline-none"
          />
        </Row>
        <Row label="Daily goal" last>
          <select
            value={dailyGoal}
            onChange={(e) => setDailyGoal(Number(e.target.value))}
            className="rounded-ctl border border-line bg-paper px-3 py-1.5 text-[13.5px] text-ink focus:border-accent focus:outline-none"
          >
            {[5, 10, 15, 20, 30, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n} questions
              </option>
            ))}
          </select>
        </Row>
      </Group>

      <Group title="Study">
        <Row label="Appearance" hint="System follows your device setting" last>
          <div className="flex gap-1 rounded-ctl border border-line bg-paper p-1">
            {(['light', 'dark', 'system'] as ThemePreference[]).map((option) => (
              <button
                key={option}
                onClick={() => setThemePreference(option)}
                className={`rounded-[6px] px-3 py-1.5 text-[12.5px] font-medium capitalize transition-colors ${
                  themePreference === option ? 'bg-ink-surface text-ink-inverse' : 'text-muted'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </Row>
      </Group>

      <Group title="Question bank">
        <div className="px-5 py-5">
          <ImportPanel
            onImported={() => {
              refreshCounts();
              refreshDomains();
            }}
            offerSample={counts.questions === 0}
          />
        </div>
      </Group>

      <Group title="Readiness weights">
        <ReadinessWeightEditor onChange={handleWeightsChanged} />
      </Group>

      <Group title="Domain exam weights">
        <DomainWeightEditor
          domainCounts={domainCounts}
          domainNames={domainNames}
          onChange={handleWeightsChanged}
        />
      </Group>

      <Group title="Data">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-hair px-5 py-4">
          <div>
            <div className="text-[14px] text-ink">
              {counts.questions} question{counts.questions === 1 ? '' : 's'} · {counts.bookmarks}{' '}
              bookmark{counts.bookmarks === 1 ? '' : 's'} · {counts.exams} mock exam
              {counts.exams === 1 ? '' : 's'}
            </div>
            <div className="mt-0.5 text-[12.5px] text-faint">Stored in this browser</div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExportBackup}
              className="rounded-ctl border border-chip-border bg-card px-3.5 py-2 text-[13px] font-medium text-ink hover:bg-chip"
            >
              Export
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept=".json"
              className="hidden"
              id="restore-backup"
              onChange={handleRestore}
            />
            <label
              htmlFor="restore-backup"
              className="cursor-pointer rounded-ctl border border-chip-border bg-card px-3.5 py-2 text-[13px] font-medium text-ink hover:bg-chip"
            >
              Restore
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-hair px-5 py-4">
          <div>
            <div className="text-[14px] text-ink">Reset progress</div>
            <div className="mt-0.5 text-[12.5px] text-faint">
              Deletes {counts.answers} answer{counts.answers === 1 ? '' : 's'}, {counts.exams} exam
              result{counts.exams === 1 ? '' : 's'} and every review schedule · keeps questions and
              bookmarks
            </div>
          </div>
          <button
            onClick={() => setConfirmReset('progress')}
            className="rounded-ctl border border-alert-border bg-card px-3.5 py-2 text-[13px] font-medium text-alert hover:bg-alert-wash"
          >
            Reset…
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-[14px] text-ink">Delete everything</div>
            <div className="mt-0.5 text-[12.5px] text-faint">
              Removes all {counts.questions} questions, notes and flags as well. Nothing is recoverable
              without a backup.
            </div>
          </div>
          <button
            onClick={() => setConfirmReset('everything')}
            className="rounded-ctl border border-alert-border bg-card px-3.5 py-2 text-[13px] font-medium text-alert hover:bg-alert-wash"
          >
            Delete…
          </button>
        </div>
      </Group>

      <button onClick={() => onNavigate('today')} className="self-start text-[13px] font-semibold text-accent">
        Back to Today
      </button>

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-5">
          <div className="w-full max-w-sm rounded-card border border-line bg-card p-6">
            <h3 className="text-[17px] font-semibold text-ink">
              {confirmReset === 'everything' ? 'Delete everything?' : 'Reset progress?'}
            </h3>
            <p className="mt-2 text-[14px] leading-[1.6] text-muted">
              {confirmReset === 'everything'
                ? `This removes ${counts.questions} questions, ${counts.answers} answers, ${counts.bookmarks} bookmarks and ${counts.exams} exam results.`
                : `This removes ${counts.answers} answers, ${counts.exams} exam results and every review schedule. Your ${counts.questions} questions and ${counts.bookmarks} bookmarks stay.`}
            </p>
            <div className="mt-6 flex gap-2.5">
              <button
                onClick={() => setConfirmReset(null)}
                className="flex-1 rounded-ctl border border-chip-border bg-card py-2.5 text-sm font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                onClick={() => runReset(confirmReset)}
                disabled={working}
                className="flex-1 rounded-ctl bg-alert py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {working ? 'Working…' : confirmReset === 'everything' ? 'Delete' : 'Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
        {title}
      </h3>
      <div className="overflow-hidden rounded-card border border-line bg-card">{children}</div>
    </section>
  );
}

function Row({
  label,
  hint,
  children,
  last = false,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${last ? '' : 'border-b border-line-hair'}`}
    >
      <div>
        <div className="text-[14px] text-ink">{label}</div>
        {hint && <div className="mt-0.5 text-[12.5px] text-faint">{hint}</div>}
      </div>
      {children}
    </div>
  );
}
