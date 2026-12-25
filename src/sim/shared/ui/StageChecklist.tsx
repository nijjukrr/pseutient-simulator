import React from 'react';
import { CheckCircle2, Lock, Circle } from 'lucide-react';
import type { SimStageDef, SimStageState } from '../types';

interface StageChecklistProps {
  defs: readonly SimStageDef[];
  state: SimStageState;
  title?: string;
}

function formatElapsed(ms?: number, startedAtMs = 0): string | null {
  if (ms === undefined) return null;
  const totalSec = Math.max(0, Math.floor((ms - startedAtMs) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const StageChecklist: React.FC<StageChecklistProps> = ({
  defs,
  state,
  title = 'Procedure Stages',
}) => (
  <aside className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs space-y-2.5">
    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</h2>
    <ol className="space-y-1.5">
      {defs.map((def) => {
        const prog = state.stages[def.id];
        const isActive = state.activeStageId === def.id;
        const done = Boolean(prog?.completed);
        const unlocked = Boolean(prog?.unlocked);
        const elapsed = formatElapsed(prog?.completedAtMs, state.startedAtMs);

        return (
          <li
            key={def.id}
            className={`rounded-lg border px-2.5 py-2 text-xs transition-colors ${
              done
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : isActive
                  ? 'bg-[#EFF6FF] border-blue-300 text-[#1D4ED8]'
                  : unlocked
                    ? 'bg-white border-slate-200 text-slate-700'
                    : 'bg-slate-50 border-slate-100 text-slate-400'
            }`}
          >
            <div className="flex items-start gap-2">
              {done ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              ) : unlocked ? (
                <Circle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              ) : (
                <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">
                  {def.order}. {def.title}
                </p>
                {elapsed && (
                  <p className="text-[10px] text-emerald-700 font-mono mt-0.5">Done {elapsed}</p>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  </aside>
);
