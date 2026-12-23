import React from 'react';
import type { ScenarioDifficulty, ValidationStatus } from '../../types/domain';

export const ValidationBadge: React.FC<{ status: ValidationStatus }> = ({ status }) => {
  const styles: Record<ValidationStatus, string> = {
    pending_faculty_validation: 'bg-amber-50 text-amber-800 border-amber-200',
    approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    rejected: 'bg-rose-50 text-rose-800 border-rose-200',
    draft: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const labels: Record<ValidationStatus, string> = {
    pending_faculty_validation: 'Pending Faculty Validation',
    approved: 'Faculty Approved',
    rejected: 'Needs Revision',
    draft: 'Draft',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
};

export const DifficultyBadge: React.FC<{ difficulty: ScenarioDifficulty }> = ({ difficulty }) => {
  const styles: Record<ScenarioDifficulty, string> = {
    Beginner: 'bg-sky-50 text-sky-800 border-sky-200',
    Intermediate: 'bg-blue-50 text-blue-800 border-blue-200',
    Advanced: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[difficulty]}`}
    >
      {difficulty}
    </span>
  );
};
