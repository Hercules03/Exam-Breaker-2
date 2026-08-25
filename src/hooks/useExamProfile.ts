import { useState, useCallback } from 'react';
import { ExamProfile } from '../types/index';
import { ExamProfileService } from '../services/ExamProfileService';

export function useExamProfile() {
  const [profile, setProfile] = useState<ExamProfile>(() => ExamProfileService.get());

  const update = useCallback((patch: Partial<ExamProfile>) => {
    setProfile(ExamProfileService.save(patch));
  }, []);

  return {
    profile,
    update,
    daysUntilExam: ExamProfileService.daysUntilExam(profile),
    label: ExamProfileService.label(profile),
  };
}
