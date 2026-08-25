import { ExamProfile } from '../types/index';

const STORAGE_KEY = 'examProfile';

const DEFAULT_PROFILE: ExamProfile = {
  certificationCode: '',
  certificationName: '',
  examDate: null,
  passMark: 700,
};

export const CERTIFICATION_PRESETS: { code: string; name: string }[] = [
  { code: 'CISA', name: 'Certified Information Systems Auditor' },
  { code: 'CISSP', name: 'Certified Information Systems Security Professional' },
  { code: 'CISM', name: 'Certified Information Security Manager' },
  { code: 'CRISC', name: 'Certified in Risk and Information Systems Control' },
];

export class ExamProfileService {
  static get(): ExamProfile {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PROFILE };
      return { ...DEFAULT_PROFILE, ...(JSON.parse(raw) as Partial<ExamProfile>) };
    } catch {
      return { ...DEFAULT_PROFILE };
    }
  }

  static save(profile: Partial<ExamProfile>): ExamProfile {
    const next = { ...this.get(), ...profile };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  static clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  /** Whole days from today to the exam, or null when no date is set. */
  static daysUntilExam(profile: ExamProfile = this.get()): number | null {
    if (!profile.examDate) return null;
    const target = new Date(`${profile.examDate}T00:00:00`);
    if (Number.isNaN(target.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  }

  static label(profile: ExamProfile = this.get()): string {
    if (!profile.certificationCode) return 'Exam Breaker';
    if (!profile.certificationName) return profile.certificationCode;
    return `${profile.certificationCode} · ${profile.certificationName}`;
  }
}
