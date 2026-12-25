import React, { useState } from 'react';
import { ChevronDown, ChevronUp, CheckSquare, Square, Lightbulb } from 'lucide-react';
import { getActiveHint, getOverallProgressPercent } from '../stageEngine';
import type { SimStageDef, SimStageState } from '../types';

interface MentorPanelProps {
  defs: readonly SimStageDef[];
  state: SimStageState;
  badge?: string;
}

export const MentorPanel: React.FC<MentorPanelProps> = ({ defs, state, badge }) => {
  const [collapsed, setCollapsed] = useState(false);
  const overall = getOverallProgressPercent(defs, state);
  const activeDef = defs.find((d) => d.id === state.activeStageId) ?? defs[defs.length - 1];
  const activeProg = activeDef ? state.stages[activeDef.id] : undefined;
  const hint = getActiveHint(defs, state);

  return (
    <aside className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#0F172A] cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <span>Mentor</span>
          {badge && (
            <span className="rounded bg-[#1D4ED8] px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {badge}
            </span>
          )}
          <span className="font-mono text-[#0891B2]">{overall}%</span>
        </span>
        {collapsed ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronUp className="h-4 w-4 text-slate-500" />}
      </button>

      {!collapsed && activeDef && (
        <div className="p-3.5 space-y-3 text-xs">
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1D4ED8] transition-all"
              style={{ width: `${overall}%` }}
            />
          </div>

          {state.allComplete ? (
            <p className="font-semibold text-emerald-700">
              All foundation stages completed.
            </p>
          ) : (
            <>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Stage {activeDef.order}
                </p>
                <p className="text-sm font-bold text-[#0F172A] mt-0.5">{activeDef.title}</p>
                <p className="text-slate-600 mt-1">{activeDef.goal}</p>
              </div>

              <ul className="space-y-1.5">
                {activeDef.subTasks.map((st) => {
                  const done = Boolean(activeProg?.subTasks[st.id]?.completed);
                  return (
                    <li key={st.id} className="flex items-start gap-1.5 text-slate-700">
                      {done ? (
                        <CheckSquare className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span className={done ? 'line-through text-slate-400' : ''}>{st.label}</span>
                    </li>
                  );
                })}
              </ul>

              {hint && (
                <div className="rounded-lg bg-[#EFF6FF] border border-blue-200 px-2.5 py-2 text-[11px] text-slate-700 flex items-start gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                  <span>{hint}</span>
                </div>
              )}

              <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                <strong>Why this step?</strong> {activeDef.teachingNote}
              </p>
            </>
          )}
        </div>
      )}
    </aside>
  );
};
