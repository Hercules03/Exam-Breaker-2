import { useState, useEffect } from 'react';
import { ArrowRight, Search, Settings as SettingsIcon, Wallet } from 'lucide-react';
import { PageType } from '../App';
import { ExamProfile, StudySessionConfig, DomainStats } from '../types/index';
import { useReadiness } from '../hooks/useReadiness';
import { useAllDomainStats } from '../hooks/useProgress';
import { useExamHistory } from '../hooks/useExamHistory';
import { useStudyActivity } from '../hooks/useStudyActivity';
import { RecommendationService, Recommendation } from '../services/RecommendationService';
import { QuestionService } from '../services/QuestionService';
import { PASS_LINE } from '../services/ReadinessService';
import { ExamProfileService } from '../services/ExamProfileService';
import { Sparkline } from '../components/Sparkline';
import CheatSheet from '../components/CheatSheet';
import { EmptyState } from '../components/EmptyState';
import { Layers } from 'lucide-react';

interface TodayPageProps {
  onNavigate: (page: PageType, questionId?: number, domain?: string) => void;
  onStartStudySession: (config: StudySessionConfig) => void;
  profile: ExamProfile;
}

export default function TodayPage({ onNavigate, onStartStudySession, profile }: TodayPageProps) {
  const { readiness, weekDelta } = useReadiness();
  const { stats: domainStats } = useAllDomainStats();
  const { results: examResults } = useExamHistory();
  const { streak, todayCount, dailyGoal } = useStudyActivity();
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [hasQuestions, setHasQuestions] = useState<boolean | null>(null);

  useEffect(() => {
    QuestionService.getTotalQuestionCount().then((count) => setHasQuestions(count > 0));
    RecommendationService.next().then(setRecommendation);
  }, []);

  const daysUntilExam = ExamProfileService.daysUntilExam(profile);
  const mockScores = [...examResults]
    .sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime())
    .slice(-6)
    .map((r) => r.catData?.scaledScore ?? Math.round(r.percentage * 10));

  if (hasQuestions === false) {
    return (
      <EmptyState
        icon={<Layers className="h-6 w-6" />}
        title="No questions yet"
        description="Import a CSV to start, or load the bundled sample to see how the app works before committing your own bank."
        actionLabel="Import questions"
        onAction={() => onNavigate('settings')}
      />
    );
  }

  const startRecommended = () => {
    if (!recommendation) return;
    onStartStudySession({
      mode: recommendation.domain ? 'weakArea' : 'shuffle',
      questionIds: recommendation.questionIds,
      domain: recommendation.domain,
      label: recommendation.label,
    });
  };

  const greeting = timeGreeting();
  const sortedDomains = [...domainStats].sort((a, b) => a.masteryPercentage - b.masteryPercentage);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
            {ExamProfileService.label(profile)}
            {daysUntilExam !== null && daysUntilExam >= 0 && ` · ${daysUntilExam} days left`}
          </div>
          <h2 className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-ink lg:text-[26px]">
            {greeting}
            {daysUntilExam !== null && daysUntilExam >= 0
              ? `. ${daysUntilExam} day${daysUntilExam === 1 ? '' : 's'} to exam day.`
              : '.'}
          </h2>
        </div>
        <div className="flex items-center gap-3 text-muted lg:hidden">
          <button onClick={() => onNavigate('list')} aria-label="Search the bank">
            <Search className="h-5 w-5" />
          </button>
          <button onClick={() => onNavigate('settings')} aria-label="Settings">
            <SettingsIcon className="h-5 w-5" />
          </button>
        </div>
      </header>

      {recommendation && (
        <div className="flex flex-col gap-5 rounded-card bg-ink-surface p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
              Recommended next
            </div>
            <div className="mt-1.5 text-[17px] font-semibold leading-[1.35] tracking-[-0.01em] text-ink-inverse lg:text-[19px]">
              Drill {recommendation.questionIds.length} questions
              {recommendation.domainName ? ` · ${recommendation.domainName}` : ''}
            </div>
            <div className="mt-2 text-[13px] text-faint">{recommendation.detail}</div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-2.5">
            <button
              onClick={() => onNavigate('list')}
              className="rounded-ctl border border-chip-border px-3.5 py-2.5 text-[13px] text-muted"
            >
              Change
            </button>
            <button
              onClick={startRecommended}
              className="flex flex-1 items-center justify-center gap-2 rounded-ctl bg-accent px-4 py-3 text-[14px] font-semibold text-white hover:bg-accent-hover lg:flex-none"
            >
              Start drill
              <ArrowRight className="h-[15px] w-[15px]" />
            </button>
          </div>
        </div>
      )}

      <CheatSheet />

      <button
        onClick={() => onNavigate('flashcards')}
        className="flex items-center justify-center gap-2 rounded-card border border-line bg-card py-3.5 text-[14px] font-medium text-ink lg:hidden"
      >
        <Wallet className="h-[17px] w-[17px] text-faint" />
        Review flashcards
      </button>

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <div className="rounded-card border border-line bg-card p-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
            Exam readiness
          </div>
          <div className="my-2.5 flex items-end gap-1.5">
            <span className="text-[52px] font-normal leading-[0.9] tracking-[-0.04em] text-ink lg:text-[60px]">
              {readiness?.score ?? '—'}
            </span>
            <span className="pb-2 text-[15px] text-faint">/ 100</span>
          </div>
          {weekDelta !== null && weekDelta !== 0 && (
            <div
              className={`mb-4 text-[13px] font-semibold ${weekDelta > 0 ? 'text-accent' : 'text-alert'}`}
            >
              {weekDelta > 0 ? '+' : ''}
              {weekDelta} this week
            </div>
          )}

          <div className="relative mt-2 h-[5px] rounded-[3px] bg-line-soft">
            <div
              className="absolute inset-y-0 left-0 rounded-[3px] bg-ink-surface"
              style={{ width: `${readiness?.score ?? 0}%` }}
            />
            <div className="absolute -top-1 -bottom-1 w-[1.5px] bg-accent" style={{ left: `${PASS_LINE}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-faint">
            <span>0</span>
            <span className="font-semibold text-accent">pass line {PASS_LINE}</span>
            <span>100</span>
          </div>

          <p className="mt-[18px] text-[13px] leading-[1.6] text-muted">
            {readinessNote(readiness?.score ?? null, sortedDomains[0])}
          </p>
        </div>

        <div className="flex flex-col rounded-card border border-line bg-card p-6">
          <div className="mb-5 flex items-baseline justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
              Mock exam scores
            </div>
            <div className="text-[12px] text-dim">
              {mockScores.length > 0 ? `last ${mockScores.length} · scaled /1000` : 'no mocks yet'}
            </div>
          </div>
          <div className="flex-1">
            <Sparkline
              values={mockScores}
              threshold={mockScores.length > 0 ? 700 : undefined}
              domain={mockScores.length > 0 ? [0, 1000] : undefined}
              height={150}
              ariaLabel="Recent mock exam scaled scores"
            />
          </div>
          {mockScores.length > 0 && (
            <div className="mt-3.5 flex justify-between border-t border-line-hair pt-3.5 text-[12px] text-faint">
              {mockScores.map((score, i) => (
                <span key={i} className={i === mockScores.length - 1 ? 'font-semibold text-ink' : ''}>
                  {score}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 lg:hidden">
        <Tile label="Streak" value={String(streak)} unit="days" />
        <Tile label="Today" value={String(todayCount)} unit={`/ ${dailyGoal}`} />
        <Tile
          label="Last mock"
          value={mockScores.length > 0 ? String(mockScores[mockScores.length - 1]) : '—'}
        />
      </div>

      <div className="overflow-hidden rounded-card border border-line bg-card">
        <div className="flex items-center justify-between border-b border-line-hair px-5 py-4">
          <span className="text-[14px] font-semibold text-ink">Domain mastery</span>
          <button onClick={() => onNavigate('analytics')} className="text-[12px] font-semibold text-accent">
            All analytics
          </button>
        </div>

        <div className="hidden grid-cols-[1fr_84px_84px_128px_92px] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-faint lg:grid">
          <span>Domain</span>
          <span className="text-right">Seen</span>
          <span className="text-right">Accuracy</span>
          <span className="text-right">Mastery</span>
          <span />
        </div>

        {sortedDomains.map((stat) => (
          <DomainRow
            key={stat.domain}
            stat={stat}
            onDrill={async () => {
              const questions = await QuestionService.getFilteredQuestions(stat.domain);
              onStartStudySession({
                mode: 'domain',
                questionIds: questions.map((q) => q.id),
                domain: stat.domain,
                label: stat.domainName || stat.domain,
              });
            }}
          />
        ))}

        {sortedDomains.length === 0 && (
          <div className="px-5 py-8 text-center text-[13.5px] text-muted">
            Answer a few questions and the domain breakdown fills in.
          </div>
        )}
      </div>
    </div>
  );
}

function DomainRow({ stat, onDrill }: { stat: DomainStats; onDrill: () => void }) {
  const accuracy =
    stat.questionsAnswered > 0 ? Math.round((stat.questionsCorrect / stat.questionsAnswered) * 100) : 0;
  const needsWork = stat.masteryPercentage < PASS_LINE;

  return (
    <div className="border-b border-line-hair px-5 py-3 last:border-b-0 lg:grid lg:grid-cols-[1fr_84px_84px_128px_92px] lg:items-center">
      <span className="block text-[13.5px] text-ink">{stat.domainName || stat.domain}</span>

      <span className="hidden text-right text-[13.5px] text-muted lg:block">
        {stat.questionsAnswered}/{stat.totalQuestions}
      </span>
      <span className="hidden text-right text-[13.5px] text-ink lg:block">{accuracy}%</span>
      <span className="mt-2 flex items-center gap-2.5 lg:mt-0 lg:justify-end">
        <span className="h-1 flex-1 rounded-[2px] bg-line-soft lg:w-16 lg:flex-none">
          <span
            className="block h-1 rounded-[2px] bg-ink-surface"
            style={{ width: `${stat.masteryPercentage}%` }}
          />
        </span>
        <span className="w-7 flex-shrink-0 text-right text-[13px] text-muted">
          {stat.masteryPercentage}
        </span>
      </span>
      <span className="hidden text-right lg:block">
        <button
          onClick={onDrill}
          className={`text-[12.5px] font-semibold ${needsWork ? 'text-accent' : 'text-faint'}`}
        >
          {needsWork ? 'Drill' : 'Maintain'}
        </button>
      </span>
    </div>
  );
}

function Tile({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-card border border-line bg-card p-3.5">
      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="text-[22px] font-semibold text-ink">{value}</span>
        {unit && <span className="text-[12px] text-faint">{unit}</span>}
      </div>
    </div>
  );
}

function timeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function readinessNote(score: number | null, weakest?: DomainStats): string {
  if (score === null) return 'Answer a few questions and readiness starts to move.';
  const gap = score - PASS_LINE;
  const position =
    gap >= 0
      ? `${gap === 0 ? 'Level with' : `${gap} point${gap === 1 ? '' : 's'} above`} the pass line.`
      : `${-gap} point${gap === -1 ? '' : 's'} below the pass line.`;
  if (!weakest) return position;
  return `${position} ${weakest.domainName || weakest.domain} is the biggest drag on the score.`;
}
