import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { ExamProfile } from '../types/index';
import { CERTIFICATION_PRESETS } from '../services/ExamProfileService';
import { ImportPanel } from '../components/ImportPanel';

interface OnboardingPageProps {
  profile: ExamProfile;
  updateProfile: (patch: Partial<ExamProfile>) => void;
  onDone: () => void;
}

const STEPS = ['Certification', 'Questions', 'Exam date'] as const;

export default function OnboardingPage({ profile, updateProfile, onDone }: OnboardingPageProps) {
  const [step, setStep] = useState(0);
  const [imported, setImported] = useState(0);

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col px-5 py-10">
      <div className="mb-8 flex items-center gap-2">
        {STEPS.map((label, i) => (
          <div key={label} className="flex flex-1 flex-col gap-1.5">
            <span
              className={`h-[3px] rounded-full ${i <= step ? 'bg-ink-surface' : 'bg-line-soft'}`}
              aria-hidden="true"
            />
            <span
              className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${
                i === step ? 'text-ink' : 'text-faint'
              }`}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      {step === 0 && (
        <Step
          title="What are you sitting?"
          body="This only sets the label and the pass mark shown around the app. You can change it later in Settings."
        >
          <div className="mt-6 flex flex-col gap-2">
            {CERTIFICATION_PRESETS.map((preset) => {
              const active = profile.certificationCode === preset.code;
              return (
                <button
                  key={preset.code}
                  onClick={() =>
                    updateProfile({ certificationCode: preset.code, certificationName: preset.name })
                  }
                  className={`flex items-center justify-between gap-3 rounded-card px-4 py-3.5 text-left transition-colors ${
                    active
                      ? 'border-[1.5px] border-accent-border bg-accent-wash'
                      : 'border border-line bg-card hover:border-chip-border'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold text-ink">{preset.code}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">{preset.name}</span>
                  </span>
                  {active && <Check className="h-[18px] w-[18px] flex-shrink-0 text-accent" />}
                </button>
              );
            })}
            <button
              onClick={() => updateProfile({ certificationCode: 'Other', certificationName: '' })}
              className={`rounded-card px-4 py-3.5 text-left text-[15px] font-semibold transition-colors ${
                profile.certificationCode === 'Other'
                  ? 'border-[1.5px] border-accent-border bg-accent-wash text-ink'
                  : 'border border-line bg-card text-muted hover:border-chip-border'
              }`}
            >
              Something else
            </button>
          </div>

          <Actions
            primaryLabel="Continue"
            primaryDisabled={!profile.certificationCode}
            onPrimary={() => setStep(1)}
          />
        </Step>
      )}

      {step === 1 && (
        <Step
          title="Bring in your questions"
          body="Import a CSV in the v2 format, or start with the bundled sample and import your own bank later. Everything stays on this device."
        >
          <div className="mt-6">
            <ImportPanel offerSample onImported={(result) => setImported(result.questionsImported)} />
          </div>

          {imported > 0 && (
            <div className="mt-4 rounded-card border border-accent-border bg-accent-wash px-4 py-3 text-[13.5px] font-medium text-accent">
              {imported} question{imported === 1 ? '' : 's'} ready.
            </div>
          )}

          <Actions
            secondaryLabel="Back"
            onSecondary={() => setStep(0)}
            primaryLabel={imported > 0 ? 'Continue' : 'Skip for now'}
            onPrimary={() => setStep(2)}
          />
        </Step>
      )}

      {step === 2 && (
        <Step
          title="When is the exam?"
          body="The countdown and the readiness pacing both key off this date. Leave it empty if you have not booked yet."
        >
          <div className="mt-6">
            <input
              type="date"
              value={profile.examDate ?? ''}
              onChange={(e) => updateProfile({ examDate: e.target.value || null })}
              className="w-full rounded-card border border-line bg-card px-4 py-3.5 text-[15px] text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <Actions
            secondaryLabel="Back"
            onSecondary={() => setStep(1)}
            primaryLabel="Start studying"
            onPrimary={onDone}
          />
        </Step>
      )}
    </div>
  );
}

function Step({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="text-[25px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
      <p className="mt-3 text-[14.5px] leading-[1.65] text-muted">{body}</p>
      {children}
    </div>
  );
}

function Actions({
  primaryLabel,
  onPrimary,
  primaryDisabled = false,
  secondaryLabel,
  onSecondary,
}: {
  primaryLabel: string;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <div className="mt-auto flex items-center gap-3 pt-10">
      {secondaryLabel && onSecondary && (
        <button onClick={onSecondary} className="px-2 py-3 text-[14px] font-medium text-muted">
          {secondaryLabel}
        </button>
      )}
      <button
        onClick={onPrimary}
        disabled={primaryDisabled}
        className="ml-auto flex h-[52px] items-center justify-center gap-2 rounded-[10px] bg-accent px-6 text-[15.5px] font-semibold text-white hover:bg-accent-hover disabled:bg-chip disabled:text-faint"
      >
        {primaryLabel}
        <ArrowRight className="h-[17px] w-[17px]" />
      </button>
    </div>
  );
}
