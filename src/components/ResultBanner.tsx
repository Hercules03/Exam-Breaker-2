import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

interface ResultBannerProps {
  isCorrect: boolean;
  correctAnswer: string;
  action?: React.ReactNode;
}

export function ResultBanner({ isCorrect, correctAnswer, action }: ResultBannerProps) {
  const answers = correctAnswer.split(',').join(', ');

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 ${
        isCorrect ? 'border-accent-border bg-accent-wash' : 'border-alert-border bg-alert-wash'
      }`}
    >
      <span
        className={`flex items-center gap-2.5 text-sm font-semibold ${
          isCorrect ? 'text-accent' : 'text-alert'
        }`}
      >
        {isCorrect ? (
          <CheckCircle2 className="h-[17px] w-[17px]" />
        ) : (
          <XCircle className="h-[17px] w-[17px]" />
        )}
        {isCorrect ? 'Correct' : `Incorrect · answer is ${answers}`}
      </span>
      {action}
    </div>
  );
}
