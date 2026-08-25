import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Layers,
  Timer,
  Wallet,
  TrendingUp,
  Settings as SettingsIcon,
  HardDrive,
  Play,
} from 'lucide-react';
import { useTheme } from './hooks/useDarkMode';
import { useQueues } from './hooks/useQueues';
import { useExamProfile } from './hooks/useExamProfile';
import OnboardingPage from './pages/OnboardingPage';
import TodayPage from './pages/TodayPage';
import QuestionListPage from './pages/QuestionListPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SettingsPage from './pages/SettingsPage';
import QuestionDetailPage from './pages/QuestionDetailPage';
import ExamPage from './pages/ExamPage';
import FlashcardsPage from './pages/FlashcardsPage';
import StudySessionPage from './pages/StudySessionPage';
import KeyboardShortcutOverlay from './components/KeyboardShortcutOverlay';
import { StudySessionConfig } from './types/index';
import { ProgressService } from './services/ProgressService';
import { QuestionService } from './services/QuestionService';
import { QueueService } from './services/QueueService';

export type PageType =
  | 'today'
  | 'list'
  | 'analytics'
  | 'settings'
  | 'detail'
  | 'exam'
  | 'flashcards'
  | 'studySession';
export type NavigationMode = 'direct' | 'random';

interface NavigationState {
  page: PageType;
  selectedQuestionId?: number;
  selectedDomain?: string;
  navigationMode?: NavigationMode;
  studySessionConfig?: StudySessionConfig;
}

const NAV_ITEMS: { page: PageType; icon: typeof Layers; label: string; short: string }[] = [
  { page: 'today', icon: LayoutDashboard, label: 'Today', short: 'Today' },
  { page: 'list', icon: Layers, label: 'Question bank', short: 'Bank' },
  { page: 'exam', icon: Timer, label: 'Mock exams', short: 'Mocks' },
  { page: 'flashcards', icon: Wallet, label: 'Flashcards', short: 'Cards' },
  { page: 'analytics', icon: TrendingUp, label: 'Analytics', short: 'Stats' },
];

/** The mobile bar carries four destinations either side of the start button. */
const MOBILE_ITEMS: PageType[] = ['today', 'list', 'exam', 'analytics'];

function App() {
  const [themePreference, setThemePreference] = useTheme();
  const { counts, refresh: refreshQueues } = useQueues();
  const { profile, update: updateProfile } = useExamProfile();
  const [navigationState, setNavigationState] = useState<NavigationState>({ page: 'today' });
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [examInProgress, setExamInProgress] = useState(false);
  // null while the question count is still being read.
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean | null>(null);

  useEffect(() => {
    if (localStorage.getItem('onboardingComplete') === 'true') {
      setNeedsOnboarding(false);
      return;
    }
    QuestionService.getTotalQuestionCount().then((count) => setNeedsOnboarding(count === 0));
  }, []);

  const completeOnboarding = useCallback(() => {
    localStorage.setItem('onboardingComplete', 'true');
    setNeedsOnboarding(false);
    refreshQueues();
  }, [refreshQueues]);

  const handleShortcutsClose = useCallback(() => setShowShortcuts(false), []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const navigateTo = (
    page: PageType,
    questionId?: number,
    domain?: string,
    navigationMode: NavigationMode = 'direct'
  ) => {
    setNavigationState({ page, selectedQuestionId: questionId, selectedDomain: domain, navigationMode });
    window.scrollTo({ top: 0 });
  };

  const navigateToStudySession = (config: StudySessionConfig) => {
    setNavigationState({ page: 'studySession', studySessionConfig: config });
    window.scrollTo({ top: 0 });
  };

  const goBack = () => {
    refreshQueues();
    setNavigationState({ page: 'today' });
  };

  /** The centre button always starts the drill the app would recommend. */
  const startRecommendedDrill = async () => {
    const weakIds = await ProgressService.getWeakAreaQuestionIds();
    if (weakIds.length > 0) {
      navigateToStudySession({
        mode: 'weakArea',
        questionIds: weakIds.slice(0, 15),
        label: 'Weak area drill',
      });
      return;
    }
    const all = await QuestionService.getAllQuestions();
    if (all.length === 0) {
      navigateTo('list');
      return;
    }
    const shuffled = [...all].sort(() => Math.random() - 0.5).slice(0, 15);
    navigateToStudySession({
      mode: 'shuffle',
      questionIds: shuffled.map((q) => q.id),
      label: 'Shuffled drill',
    });
  };

  const renderPage = () => {
    switch (navigationState.page) {
      case 'today':
        return (
          <TodayPage
            onNavigate={navigateTo}
            onStartStudySession={navigateToStudySession}
            profile={profile}
          />
        );
      case 'list':
        return (
          <QuestionListPage
            onSelectQuestion={(id, navigationMode) => navigateTo('detail', id, undefined, navigationMode)}
            onNavigate={navigateTo}
            onStartStudySession={navigateToStudySession}
          />
        );
      case 'analytics':
        return (
          <AnalyticsPage
            onNavigate={navigateTo}
            onStartStudySession={navigateToStudySession}
            profile={profile}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            onNavigate={navigateTo}
            themePreference={themePreference}
            setThemePreference={setThemePreference}
            profile={profile}
            updateProfile={updateProfile}
          />
        );
      case 'exam':
        return (
          <ExamPage
            onNavigate={navigateTo}
            onSessionActiveChange={setExamInProgress}
            onStartStudySession={navigateToStudySession}
          />
        );
      case 'flashcards':
        return <FlashcardsPage onBack={goBack} />;
      case 'detail':
        return (
          <QuestionDetailPage
            questionId={navigationState.selectedQuestionId || 0}
            onBack={goBack}
            onNavigate={navigateTo}
            navigationMode={navigationState.navigationMode || 'direct'}
            selectedDomain={navigationState.selectedDomain}
          />
        );
      case 'studySession':
        return <StudySessionPage config={navigationState.studySessionConfig!} onBack={goBack} />;
      default:
        return null;
    }
  };

  if (needsOnboarding === null) {
    return <div className="min-h-screen bg-paper" />;
  }

  if (needsOnboarding) {
    return (
      <div className="min-h-screen bg-paper text-ink font-sans">
        <OnboardingPage profile={profile} updateProfile={updateProfile} onDone={completeOnboarding} />
      </div>
    );
  }

  // The design strips every affordance from the focused screens: answering a
  // question, running a drill, sitting a mock. No sidebar, no tab bar.
  const chromeless =
    navigationState.page === 'detail' ||
    navigationState.page === 'studySession' ||
    navigationState.page === 'flashcards' ||
    (navigationState.page === 'exam' && examInProgress);

  if (chromeless) {
    return (
      <div className="min-h-screen bg-paper text-ink font-sans">
        {renderPage()}
        <KeyboardShortcutOverlay
          currentPage={navigationState.page}
          isVisible={showShortcuts}
          onClose={handleShortcutsClose}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper text-ink font-sans">
      <Sidebar
        current={navigationState.page}
        onNavigate={navigateTo}
        counts={counts}
        onStartQueue={navigateToStudySession}
      />

      <div className="lg:pl-[232px]">
        <main className="mx-auto w-full max-w-[1180px] px-5 pb-28 pt-5 lg:px-9 lg:pb-12 lg:pt-8">
          {renderPage()}
        </main>
      </div>

      <MobileTabBar
        current={navigationState.page}
        onNavigate={navigateTo}
        onStart={startRecommendedDrill}
      />

      <KeyboardShortcutOverlay
        currentPage={navigationState.page}
        isVisible={showShortcuts}
        onClose={handleShortcutsClose}
      />
    </div>
  );
}

function Sidebar({
  current,
  onNavigate,
  counts,
  onStartQueue,
}: {
  current: PageType;
  onNavigate: (page: PageType) => void;
  counts: ReturnType<typeof useQueues>['counts'];
  onStartQueue: (config: StudySessionConfig) => void;
}) {
  const queues: { key: 'dueToday' | 'wrongLastTime' | 'neverAttempted' | 'flaggedInMocks'; label: string; accent?: boolean }[] = [
    { key: 'dueToday', label: 'Due today', accent: true },
    { key: 'wrongLastTime', label: 'Wrong last time' },
    { key: 'neverAttempted', label: 'Never attempted' },
    { key: 'flaggedInMocks', label: 'Flagged in mocks' },
  ];

  const startQueue = async (key: typeof queues[number]['key'], label: string) => {
    const ids = await QueueService.getQueueQuestionIds(key);
    if (ids.length === 0) return;
    onStartQueue({ mode: 'shuffle', questionIds: ids, label });
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-line bg-surface py-[22px] lg:flex">
      <div className="flex items-center gap-2.5 px-5 pb-6">
        <div className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-ink-surface">
          <span className="text-[13px] font-bold tracking-tight text-ink-inverse">EB</span>
        </div>
        <span className="text-[15px] font-semibold text-ink">Exam Breaker</span>
      </div>

      <nav className="flex flex-col gap-0.5 px-3">
        {NAV_ITEMS.map((item) => {
          const active = current === item.page;
          return (
            <button
              key={item.page}
              onClick={() => onNavigate(item.page)}
              className={`flex items-center justify-between rounded-ctl px-3 py-2.5 text-left text-sm transition-colors ${
                active
                  ? 'bg-card font-semibold text-ink shadow-[0_1px_2px_rgba(25,25,23,0.06)]'
                  : 'text-muted hover:bg-card/60 hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <item.icon className="h-[17px] w-[17px]" />
                {item.label}
              </span>
              {item.page === 'list' && counts.totalQuestions > 0 && (
                <span className="text-xs text-faint">{counts.totalQuestions}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mx-5 mb-2 mt-[26px] text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
        Queues
      </div>
      <div className="flex flex-col gap-px px-3">
        {queues.map((queue) => {
          const value = counts[queue.key];
          return (
            <button
              key={queue.key}
              onClick={() => startQueue(queue.key, queue.label)}
              disabled={value === 0}
              className="flex items-center justify-between rounded-ctl px-3 py-[7px] text-left text-[13px] text-muted transition-colors enabled:hover:bg-card/60 enabled:hover:text-ink disabled:opacity-55"
            >
              <span>{queue.label}</span>
              {queue.accent && value > 0 ? (
                <span className="rounded-[9px] bg-accent px-[7px] py-px text-[11.5px] font-semibold text-white">
                  {value}
                </span>
              ) : (
                <span className="text-faint">{value}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-auto flex flex-col gap-2.5 border-t border-line px-5 pt-4">
        <div className="flex items-center gap-2 text-[13px] text-muted">
          <HardDrive className="h-[15px] w-[15px]" />
          Stored on this device
        </div>
        <button
          onClick={() => onNavigate('settings')}
          className={`flex items-center gap-2 text-left text-[13px] transition-colors hover:text-ink ${
            current === 'settings' ? 'font-semibold text-ink' : 'text-muted'
          }`}
        >
          <SettingsIcon className="h-[15px] w-[15px]" />
          Settings
        </button>
      </div>
    </aside>
  );
}

function MobileTabBar({
  current,
  onNavigate,
  onStart,
}: {
  current: PageType;
  onNavigate: (page: PageType) => void;
  onStart: () => void;
}) {
  const items = MOBILE_ITEMS.map((page) => NAV_ITEMS.find((item) => item.page === page)!);
  const [left, right] = [items.slice(0, 2), items.slice(2)];

  const renderItem = (item: (typeof NAV_ITEMS)[number]) => {
    const active = current === item.page;
    return (
      <button
        key={item.page}
        onClick={() => onNavigate(item.page)}
        className={`flex flex-1 flex-col items-center gap-[5px] py-2 ${active ? 'text-ink' : 'text-faint'}`}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
      >
        <item.icon className="h-[22px] w-[22px]" />
        <span className={`text-[10.5px] ${active ? 'font-semibold' : ''}`}>{item.short}</span>
      </button>
    );
  };

  return (
    <nav className="safe-area-inset-bottom fixed bottom-0 left-0 right-0 z-40 flex h-[76px] items-center border-t border-line-soft bg-paper px-2 lg:hidden">
      {left.map(renderItem)}
      <div className="flex flex-1 justify-center">
        <button
          onClick={onStart}
          aria-label="Start recommended drill"
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent shadow-[0_6px_16px_-4px_rgba(15,107,92,0.5)] active:scale-95"
        >
          <Play className="h-6 w-6 fill-current text-white" />
        </button>
      </div>
      {right.map(renderItem)}
    </nav>
  );
}

export default App;
