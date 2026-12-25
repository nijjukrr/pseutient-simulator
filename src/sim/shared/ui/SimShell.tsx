import React from 'react';
import { RotateCcw, ShieldAlert, ArrowLeft } from 'lucide-react';

interface SimShellProps {
  title: string;
  subtitle: string;
  disclaimer: string;
  milestoneTag?: string;
  onResetCamera?: () => void;
  onResetSimulation?: () => void;
  onExit?: () => void;
  children: React.ReactNode;
}

export const SimShell: React.FC<SimShellProps> = ({
  title,
  subtitle,
  disclaimer,
  milestoneTag,
  onResetCamera,
  onResetSimulation,
  onExit,
  children,
}) => (
  <div className="space-y-3">
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0">
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            aria-label="Back to workspace"
            className="mt-0.5 p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-[#0F172A] truncate">{title}</h1>
            {milestoneTag && (
              <span className="rounded-full bg-[#EFF6FF] border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                {milestoneTag}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onResetCamera && (
          <button
            type="button"
            onClick={onResetCamera}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Camera
          </button>
        )}
        {onResetSimulation && (
          <button
            type="button"
            onClick={onResetSimulation}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Reset Case
          </button>
        )}
      </div>
    </div>

    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900 flex items-center gap-2">
      <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
      <span>{disclaimer}</span>
    </div>

    {children}
  </div>
);
