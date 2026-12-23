import React from 'react';
import {
  Play,
  RotateCcw,
  Clock,
  CheckCircle2,
  Award,
  BookOpen,
  ArrowRight,
  FileText,
} from 'lucide-react';
import type { ClinicalScenario, SimulationRecord, User } from '../../types/domain';
import { DifficultyBadge, ValidationBadge } from '../ui/Badges';

interface StudentDashboardProps {
  user: User;
  scenarios: ClinicalScenario[];
  simulations: SimulationRecord[];
  onStartOrResume: (scenarioId: string) => void;
  onViewReport: (simulationId: string) => void;
  onOpenCases: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  user,
  scenarios,
  simulations,
  onStartOrResume,
  onViewReport,
  onOpenCases,
}) => {
  const mySimulations = simulations.filter((s) => s.studentId === user.id);
  const completedSims = mySimulations.filter((s) => s.status === 'completed' && s.assessmentReport);
  const inProgressSims = mySimulations.filter((s) => s.status === 'in_progress');

  const avgScore =
    completedSims.length > 0
      ? Math.round(
          completedSims.reduce((sum, s) => sum + (s.assessmentReport?.overallScore ?? 0), 0) /
            completedSims.length
        )
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {user.yearOrDepartment} · {user.institution}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCases}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer shrink-0"
        >
          <Play className="h-4 w-4" />
          Start a simulation
        </button>
      </div>

      {/* Real Calculated Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Available Clinical Cases</span>
            <BookOpen className="h-4 w-4 text-[#1D4ED8]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A]">{scenarios.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Fictional educational scenarios</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Simulations Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A]">{completedSims.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {inProgressSims.length > 0
              ? `${inProgressSims.length} in progress`
              : 'Saved to local session'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Average Assessment Score</span>
            <Award className="h-4 w-4 text-[#0891B2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A]">
            {avgScore !== null ? `${avgScore}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {avgScore !== null
              ? `Across ${completedSims.length} saved report${completedSims.length > 1 ? 's' : ''}`
              : 'Complete a simulation to calculate'}
          </p>
        </div>
      </div>

      {/* Clinical Cases Grid */}
      <section aria-labelledby="cases-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="cases-heading" className="text-lg font-semibold text-[#0F172A]">
            Clinical Scenarios
          </h2>
          <button
            type="button"
            onClick={onOpenCases}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            View all cases <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {scenarios.map((scenario) => {
            const activeSim = inProgressSims.find((s) => s.scenarioId === scenario.id);
            const completedCount = completedSims.filter((s) => s.scenarioId === scenario.id).length;

            return (
              <div
                key={scenario.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between hover:border-blue-300 transition-colors"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2.5">
                    <DifficultyBadge difficulty={scenario.difficulty} />
                    <ValidationBadge status={scenario.validationStatus} />
                  </div>
                  <p className="text-xs font-medium text-[#0891B2] mb-1">{scenario.category}</p>
                  <h3 className="text-base font-semibold text-[#0F172A] leading-snug">
                    {scenario.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2">
                    {scenario.learningFocus}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {scenario.estimatedMinutes} min
                    </span>
                    {completedCount > 0 && (
                      <span className="text-emerald-700 font-medium">
                        {completedCount} completed
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartOrResume(scenario.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      activeSim
                        ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                        : 'bg-[#EFF6FF] text-[#1D4ED8] hover:bg-blue-100'
                    }`}
                  >
                    {activeSim ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Resume
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Start
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Simulation Activity */}
      <section aria-labelledby="recent-activity-heading" className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <h2 id="recent-activity-heading" className="text-base font-semibold text-[#0F172A] mb-3">
          Recent Simulation Activity
        </h2>
        {mySimulations.length === 0 ? (
          <div className="text-sm text-slate-500 py-4 text-center">
            No simulations recorded yet. Select any clinical scenario above to begin your first consultation.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {mySimulations.slice(0, 5).map((sim) => (
              <div key={sim.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-[#0F172A]">{sim.scenarioTitle}</p>
                  <p className="text-xs text-slate-500">
                    Started {new Date(sim.startedAt).toLocaleString()} ·{' '}
                    {sim.status === 'completed' ? 'Completed' : 'In Progress'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {sim.assessmentReport && (
                    <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                      Score: {sim.assessmentReport.overallScore}/100
                    </span>
                  )}
                  {sim.status === 'completed' ? (
                    <button
                      type="button"
                      onClick={() => onViewReport(sim.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Report
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartOrResume(sim.scenarioId)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
                    >
                      Resume
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
