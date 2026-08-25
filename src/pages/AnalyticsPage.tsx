import { useState, useEffect, useMemo } from 'react';
import { PageType } from '../App';
import { ExamProfile, StudySessionConfig, ReadinessInputs, DomainStats } from '../types/index';
import { useReadiness } from '../hooks/useReadiness';
import { useAllDomainStats, useOverallStats } from '../hooks/useProgress';
import { useStudyActivity } from '../hooks/useStudyActivity';
import { StudyActivityService } from '../services/StudyActivityService';
import { DomainWeightService } from '../services/DomainWeightService';
import { InsightService, Insight } from '../services/InsightService';
import { READINESS_INPUT_LABELS, PASS_LINE } from '../services/ReadinessService';
import { ReadinessWeightService, READINESS_INPUT_KEYS } from '../services/ReadinessWeightService';
import { QuestionService } from '../services/QuestionService';
import { ExamProfileService } from '../services/ExamProfileService';
import { Sparkline } from '../components/Sparkline';
import { EmptyState } from '../components/EmptyState';
import { TrendingUp } from 'lucide-react';

interface AnalyticsPageProps {
  onNavigate: (page: PageType, questionId?: number, domain?: string) => void;
  onStartStudySession?: (config: StudySessionConfig) => void;
  profile: ExamProfile;
}

const RANGES = [
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: 'All time' },
];

const ACTIVITY_DAYS = 21;

export default function AnalyticsPage({ onNavigate, onStartStudySession, profile }: AnalyticsPageProps) {
  const [rangeDays, setRangeDays] = useState(30);
  const { readiness, history, weekDelta } = useReadiness(rangeDays);
  const { stats: domainStats } = useAllDomainStats();
  const { stats: overallStats } = useOverallStats();
  const { dailyGoal } = useStudyActivity();
  const [activity, setActivity] = useState<{ date: string; studied: number; correct: number }[]>([]);
  const [domainCounts, setDomainCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    StudyActivityService.getRecentDays(ACTIVITY_DAYS).then(setActivity);
  }, []);

  useEffect(() => {
    QuestionService.getAllQuestions().then((questions) => {
      const counts: Record<string, number> = {};
      for (const question of questions) counts[question.domain] = (counts[question.domain] ?? 0) + 1;
      setDomainCounts(counts);
    });
  }, []);

  const weights = useMemo(() => DomainWeightService.resolve(domainCounts), [domainCounts]);

  // Percentages that sum to 100 — what the user set, or the defaults.
  const effectiveWeights = useMemo(() => ReadinessWeightService.asPercentages(), []);

  const insights = useMemo(
    () =>
      InsightService.build({
        readiness,
        domainStats,
        domainWeights: weights,
        unseenCount: Math.max(
          0,
          (overallStats?.totalQuestions ?? 0) - (overallStats?.questionsAnswered ?? 0)
        ),
        totalQuestions: overallStats?.totalQuestions ?? 0,
        recentDays: activity,
      }),
    [readiness, domainStats, weights, overallStats, activity]
  );

  if ((overallStats?.totalQuestions ?? 0) === 0) {
    return (
      <EmptyState
        icon={<TrendingUp className="h-6 w-6" />}
        title="Nothing to analyse yet"
        description="Import a question bank and answer a few questions — readiness, domain detail and the risk list all build from what you record."
        actionLabel="Import questions"
        onAction={() => onNavigate('settings')}
      />
    );
  }

  const daysUntilExam = ExamProfileService.daysUntilExam(profile);
  const sortedDomains = [...domainStats].sort((a, b) => a.masteryPercentage - b.masteryPercentage);
  const maxStudied = Math.max(dailyGoal, ...activity.map((a) => a.studied), 1);
  const avgStudied =
    activity.length > 0
      ? Math.round(activity.reduce((sum, a) => sum + a.studied, 0) / activity.length)
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
            {ExamProfileService.label(profile)}
            {daysUntilExam !== null && daysUntilExam >= 0 && ` · ${daysUntilExam} days to exam`}
          </div>
          <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-ink">Analytics</h2>
        </div>
        <div className="flex gap-1 rounded-ctl border border-line bg-card p-1">
          {RANGES.map((range) => (
            <button
              key={range.days}
              onClick={() => setRangeDays(range.days)}
              className={`rounded-[6px] px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                rangeDays === range.days ? 'bg-ink-surface text-ink-inverse' : 'text-muted'
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-card border border-line bg-card p-6">
          <div className="mb-4 flex items-baseline justify-between">
            <span className="text-[14px] font-semibold text-ink">Readiness over time</span>
            {weekDelta !== null && (
              <span className="text-[12px] text-dim">
                {weekDelta > 0 ? '+' : ''}
                {weekDelta} this week
              </span>
            )}
          </div>
          <Sparkline
            values={history.map((h) => h.score)}
            threshold={PASS_LINE}
            domain={[0, 100]}
            height={160}
            ariaLabel="Readiness score over time"
          />
          <div className="mt-3 flex justify-between text-[11px] text-faint">
            <span>{history[0] ? formatShortDate(history[0].date) : ''}</span>
            <span className="text-accent">pass line {PASS_LINE}</span>
            <span>{history.length > 0 ? formatShortDate(history[history.length - 1].date) : ''}</span>
          </div>
        </div>

        <div className="rounded-card border border-line bg-card p-6">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-[14px] font-semibold text-ink">How readiness is built</span>
            <button onClick={() => onNavigate('settings')} className="text-[12px] font-semibold text-accent">
              Edit weights
            </button>
          </div>
          <p className="mb-4 text-[12px] text-faint">
            Each input scored 0&ndash;100, combined at the weight shown.
            {readiness && readiness.incomplete.length > 0 && ' Inputs with no data are left out and their weight shared across the rest.'}
          </p>
          <div className="flex flex-col gap-3.5">
            {READINESS_INPUT_KEYS.map((key) => {
              const value = readiness?.inputs[key] ?? 0;
              const missing = readiness?.incomplete.includes(key) ?? false;
              return (
                <div key={key}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[12.5px]">
                    <span className="min-w-0 truncate text-muted">
                      {READINESS_INPUT_LABELS[key]}
                    </span>
                    <span className="flex flex-shrink-0 items-baseline gap-2">
                      <span className={missing ? 'text-faint line-through' : 'text-faint'}>
                        &times;{effectiveWeights[key]}%
                      </span>
                      <span className={missing ? 'text-faint' : 'font-medium text-ink'}>
                        {missing ? 'no data' : value}
                      </span>
                    </span>
                  </div>
                  <div className="h-1 rounded-[2px] bg-line-soft">
                    <div
                      className={`h-1 rounded-[2px] ${missing ? 'bg-chip-border' : 'bg-ink-surface'}`}
                      style={{ width: `${missing ? 0 : value}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {readiness && (
            <div className="mt-4 flex items-baseline justify-between border-t border-line-hair pt-3.5 text-[13px]">
              <span className="text-muted">Readiness</span>
              <span className="font-semibold text-ink">{readiness.score}</span>
            </div>
          )}
          {readiness && <p className="mt-4 text-[12.5px] leading-[1.6] text-muted">{weakestInputNote(readiness.inputs, readiness.incomplete)}</p>}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="overflow-hidden rounded-card border border-line bg-card">
          <div className="flex items-center justify-between border-b border-line-hair px-5 py-3.5">
            <span className="text-[14px] font-semibold text-ink">Domain detail</span>
            <span className="text-[12px] text-faint">
              weight = share of exam
              {!DomainWeightService.hasOverrides() && ' (from bank share)'}
            </span>
          </div>
          <div className="hidden grid-cols-[1fr_62px_62px_62px_120px] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-faint sm:grid">
            <span>Domain</span>
            <span className="text-right">Weight</span>
            <span className="text-right">Seen</span>
            <span className="text-right">Acc.</span>
            <span className="text-right">Mastery</span>
          </div>
          {sortedDomains.map((stat) => (
            <DomainDetailRow
              key={stat.domain}
              stat={stat}
              weight={weights[stat.domain] ?? 0}
              onDrill={
                onStartStudySession
                  ? async () => {
                      const questions = await QuestionService.getFilteredQuestions(stat.domain);
                      onStartStudySession({
                        mode: 'domain',
                        questionIds: questions.map((q) => q.id),
                        domain: stat.domain,
                        label: stat.domainName || stat.domain,
                      });
                    }
                  : undefined
              }
            />
          ))}
        </div>

        <div className="flex flex-col gap-5">
          <div className="rounded-card border border-line bg-card p-6">
            <div className="mb-4 flex items-baseline justify-between">
              <span className="text-[14px] font-semibold text-ink">Questions answered per day</span>
              <span className="text-[12px] text-dim">
                avg {avgStudied} · goal {dailyGoal}
              </span>
            </div>
            <div className="flex h-20 items-end gap-1">
              {activity.map((day) => (
                <div
                  key={day.date}
                  className="flex-1 rounded-[2px] bg-ink-surface"
                  style={{
                    height: `${Math.max(2, (day.studied / maxStudied) * 100)}%`,
                    opacity: day.studied === 0 ? 0.18 : 1,
                  }}
                  title={`${day.date}: ${day.studied} answered`}
                />
              ))}
            </div>
            <div className="mt-2.5 flex justify-between text-[11px] text-faint">
              <span>3 weeks ago</span>
              <span>today</span>
            </div>
          </div>

          <div className="rounded-card border border-line bg-card p-6">
            <div className="mb-3.5 text-[14px] font-semibold text-ink">Where the risk is</div>
            {insights.length === 0 ? (
              <p className="text-[13px] leading-[1.6] text-muted">
                Nothing stands out. Keep the streak going.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {insights.map((insight, i) => (
                  <InsightRow key={i} insight={insight} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DomainDetailRow({
  stat,
  weight,
  onDrill,
}: {
  stat: DomainStats;
  weight: number;
  onDrill?: () => void;
}) {
  const seen =
    stat.totalQuestions > 0 ? Math.round((stat.questionsAnswered / stat.totalQuestions) * 100) : 0;
  const accuracy =
    stat.questionsAnswered > 0 ? Math.round((stat.questionsCorrect / stat.questionsAnswered) * 100) : 0;

  return (
    <div className="border-b border-line-hair px-5 py-3 last:border-b-0 sm:grid sm:grid-cols-[1fr_62px_62px_62px_120px] sm:items-center">
      <button
        onClick={onDrill}
        disabled={!onDrill}
        className="block truncate text-left text-[13.5px] text-ink enabled:hover:text-accent"
      >
        {stat.domainName || stat.domain}
      </button>
      <span className="hidden text-right text-[13px] text-muted sm:block">
        {Math.round(weight * 100)}%
      </span>
      <span className="hidden text-right text-[13px] text-muted sm:block">{seen}%</span>
      <span className="hidden text-right text-[13px] text-muted sm:block">{accuracy}%</span>
      <span className="mt-2 flex items-center gap-2.5 sm:mt-0 sm:justify-end">
        <span className="h-1 flex-1 rounded-[2px] bg-line-soft sm:w-16 sm:flex-none">
          <span
            className="block h-1 rounded-[2px] bg-ink-surface"
            style={{ width: `${stat.masteryPercentage}%` }}
          />
        </span>
        <span className="w-7 flex-shrink-0 text-right text-[13px] text-muted">
          {stat.masteryPercentage}
        </span>
      </span>
    </div>
  );
}

function InsightRow({ insight }: { insight: Insight }) {
  const tone =
    insight.severity === 'high' ? 'bg-alert' : insight.severity === 'medium' ? 'bg-ink-surface' : 'bg-chip-border';
  return (
    <div className="flex items-start gap-3">
      <span className={`mt-[7px] h-[5px] w-[5px] flex-shrink-0 rounded-full ${tone}`} />
      <span className="text-[13px] leading-[1.6] text-muted">{insight.text}</span>
    </div>
  );
}

function weakestInputNote(inputs: ReadinessInputs, incomplete: (keyof ReadinessInputs)[]): string {
  const scored = (Object.keys(inputs) as (keyof ReadinessInputs)[]).filter(
    (key) => !incomplete.includes(key)
  );
  if (scored.length === 0) return 'No inputs have data behind them yet.';
  const weakest = scored.sort((a, b) => inputs[a] - inputs[b])[0];
  const label = READINESS_INPUT_LABELS[weakest].split(' · ')[0].toLowerCase();
  return `${label.charAt(0).toUpperCase()}${label.slice(1)} is the weakest input at ${inputs[weakest]}. Every point it gains lifts readiness.`;
}

function formatShortDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
