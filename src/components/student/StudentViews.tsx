import React, { useState } from 'react';
import { Clock, Play, RotateCcw, Search, FileText, Award, User as UserIcon } from 'lucide-react';
import type { ClinicalScenario, SimulationRecord, User } from '../../types/domain';
import { DifficultyBadge, ValidationBadge } from '../ui/Badges';

export const CasesListView: React.FC<{
  scenarios: ClinicalScenario[];
  simulations: SimulationRecord[];
  user: User;
  onStartOrResume: (scenarioId: string) => void;
}> = ({ scenarios, simulations, user, onStartOrResume }) => {
  const [query, setQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('All');

  const filtered = scenarios.filter((s) => {
    const matchesQuery =
      !query.trim() ||
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.category.toLowerCase().includes(query.toLowerCase()) ||
      s.learningFocus.toLowerCase().includes(query.toLowerCase());
    const matchesDiff = difficultyFilter === 'All' || s.difficulty === difficultyFilter;
    return matchesQuery && matchesDiff;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Clinical Cases</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            All scenarios are fictional and labelled pending qualified faculty validation unless approved.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search cases…"
              aria-label="Search clinical cases"
              className="rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            aria-label="Filter by difficulty"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
          >
            <option value="All">All levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No clinical cases match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((scenario) => {
            const activeSim = simulations.find(
              (sim) =>
                sim.studentId === user.id &&
                sim.scenarioId === scenario.id &&
                sim.status === 'in_progress'
            );

            return (
              <div
                key={scenario.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <DifficultyBadge difficulty={scenario.difficulty} />
                    <ValidationBadge status={scenario.validationStatus} />
                  </div>
                  <p className="text-xs font-medium text-[#0891B2]">{scenario.category}</p>
                  <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{scenario.title}</h2>
                  <p className="text-xs text-slate-600 mt-1.5">
                    <strong>Patient:</strong> {scenario.patient.name} ({scenario.patient.age}y,{' '}
                    {scenario.patient.sex}) · {scenario.patient.setting}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">{scenario.learningFocus}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    Est. {scenario.estimatedMinutes} min
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartOrResume(scenario.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
                  >
                    {activeSim ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Resume Consultation
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Start Consultation
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const StudentSimulationsView: React.FC<{
  simulations: SimulationRecord[];
  user: User;
  onResume: (scenarioId: string) => void;
  onViewReport: (simulationId: string) => void;
  onGoToCases: () => void;
}> = ({ simulations, user, onResume, onViewReport, onGoToCases }) => {
  const mine = simulations.filter((s) => s.studentId === user.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">My Simulations</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Saved consultations and provisional assessment reports.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToCases}
          className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
        >
          New Simulation
        </button>
      </div>

      {mine.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-sm text-slate-600">You have not started any simulations yet.</p>
          <button
            type="button"
            onClick={onGoToCases}
            className="mt-3 rounded-lg bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-100 cursor-pointer"
          >
            Browse Clinical Cases
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Scenario</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4">Updated</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {mine.map((sim) => (
                <tr key={sim.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-[#0F172A]">{sim.scenarioTitle}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        sim.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {sim.status === 'completed' ? 'Completed' : 'In Progress'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#1D4ED8]">
                    {sim.assessmentReport ? `${sim.assessmentReport.overallScore}/100` : '—'}
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {new Date(sim.completedAt ?? sim.startedAt).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {sim.status === 'completed' ? (
                      <button
                        type="button"
                        onClick={() => onViewReport(sim.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Report
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onResume(sim.scenarioId)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
                      >
                        Resume
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const PerformanceView: React.FC<{
  simulations: SimulationRecord[];
  user: User;
  onViewReport: (simulationId: string) => void;
}> = ({ simulations, user, onViewReport }) => {
  const completed = simulations.filter(
    (s) => s.studentId === user.id && s.status === 'completed' && s.assessmentReport
  );

  const avgByCategory =
    completed.length > 0
      ? completed[0].assessmentReport!.categoryScores.map((cat, idx) => {
          const avg = Math.round(
            completed.reduce(
              (sum, s) => sum + (s.assessmentReport?.categoryScores[idx]?.score ?? 0),
              0
            ) / completed.length
          );
          return { name: cat.category, avg };
        })
      : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">Performance Overview</h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Calculated exclusively from your completed simulation assessment reports.
        </p>
      </div>

      {completed.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          <Award className="h-8 w-8 text-slate-300 mx-auto mb-2" />
          Complete at least one simulation to view category performance breakdowns.
        </div>
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Average Score by Clinical Competency ({completed.length} simulation
              {completed.length > 1 ? 's' : ''})
            </h2>
            <div className="space-y-3">
              {avgByCategory.map((c) => (
                <div key={c.name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{c.name}</span>
                    <span className="font-semibold text-[#1D4ED8]">{c.avg}/100</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#1D4ED8] rounded-full" style={{ width: `${c.avg}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-[#0F172A] mb-3">Completed Reports</h2>
            <div className="divide-y divide-slate-100">
              {completed.map((sim) => (
                <div key={sim.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-medium text-slate-900">{sim.scenarioTitle}</p>
                    <p className="text-slate-500">
                      {new Date(sim.completedAt!).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-[#1D4ED8]">
                      {sim.assessmentReport!.overallScore}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => onViewReport(sim.id)}
                      className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const ProfileView: React.FC<{ user: User }> = ({ user }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs max-w-xl space-y-4">
    <div className="flex items-center gap-3">
      <div className="h-12 w-12 rounded-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
        <UserIcon className="h-6 w-6" />
      </div>
      <div>
        <h1 className="text-lg font-bold text-[#0F172A]">{user.name}</h1>
        <p className="text-xs text-slate-500">{user.email}</p>
      </div>
    </div>
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
      <div>
        <dt className="font-semibold text-slate-500">Role</dt>
        <dd className="text-slate-900 mt-0.5 capitalize">{user.role}</dd>
      </div>
      <div>
        <dt className="font-semibold text-slate-500">Institution</dt>
        <dd className="text-slate-900 mt-0.5">{user.institution}</dd>
      </div>
      <div>
        <dt className="font-semibold text-slate-500">Cohort / Department</dt>
        <dd className="text-slate-900 mt-0.5">{user.yearOrDepartment}</dd>
      </div>
      <div>
        <dt className="font-semibold text-slate-500">Session Mode</dt>
        <dd className="text-slate-900 mt-0.5">Demo Mode (Local Browser Storage)</dd>
      </div>
    </dl>
  </div>
);
