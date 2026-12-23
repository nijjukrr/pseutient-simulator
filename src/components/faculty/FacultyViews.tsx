import React, { useState } from 'react';
import {
  Users,
  FolderHeart,
  ClipboardList,
  Award,
  CheckCircle2,
  XCircle,
  Plus,
  Edit3,
  FileText,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { DEMO_STUDENT_ROSTER } from '../../services/authService';
import type {
  ClinicalScenario,
  ScenarioDifficulty,
  SimulationRecord,
  User,
} from '../../types/domain';
import { DifficultyBadge, ValidationBadge } from '../ui/Badges';

export const FacultyDashboard: React.FC<{
  user: User;
  scenarios: ClinicalScenario[];
  simulations: SimulationRecord[];
  onViewReport: (simId: string) => void;
  onNavigate: (route: 'case-management' | 'simulations' | 'students') => void;
}> = ({ user, scenarios, simulations, onViewReport, onNavigate }) => {
  const activeSims = simulations.filter((s) => s.status === 'in_progress');
  const completedSims = simulations.filter((s) => s.status === 'completed' && s.assessmentReport);
  const avgScore =
    completedSims.length > 0
      ? Math.round(
          completedSims.reduce((sum, s) => sum + (s.assessmentReport?.overallScore ?? 0), 0) /
            completedSims.length
        )
      : null;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">Faculty Dashboard</h1>
          <p className="text-sm text-slate-600 mt-1">
            {user.name} · {user.yearOrDepartment}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('case-management')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
        >
          <FolderHeart className="h-4 w-4" />
          Manage Cases
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Demo Students</span>
            <Users className="h-4 w-4 text-[#1D4ED8]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A]">{DEMO_STUDENT_ROSTER.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Clinical Cases</span>
            <FolderHeart className="h-4 w-4 text-[#0891B2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A]">{scenarios.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {scenarios.filter((s) => s.validationStatus === 'approved').length} approved
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Simulations</span>
            <ClipboardList className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A]">{completedSims.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">{activeSims.length} active in progress</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Average Score</span>
            <Award className="h-4 w-4 text-[#1D4ED8]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A]">
            {avgScore !== null ? `${avgScore}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {completedSims.length > 0 ? 'From saved reports' : 'No completed reports'}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Recent Student Activity</h2>
          <button
            type="button"
            onClick={() => onNavigate('simulations')}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            View all simulations
          </button>
        </div>

        {simulations.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">No student simulations recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {simulations.slice(0, 6).map((sim) => (
              <div key={sim.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[#0F172A]">
                    {sim.studentName}{' '}
                    {sim.isDemoSample && (
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-normal text-slate-600">
                        Sample Record
                      </span>
                    )}
                  </p>
                  <p className="text-slate-600">
                    {sim.scenarioTitle} · {new Date(sim.completedAt ?? sim.startedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  {sim.assessmentReport && (
                    <span className="font-semibold text-[#1D4ED8]">
                      {sim.assessmentReport.overallScore}/100
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onViewReport(sim.id)}
                    className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const CaseManagementView: React.FC<{
  scenarios: ClinicalScenario[];
  onSaveScenarios: (updated: ClinicalScenario[]) => { ok: boolean; error?: string };
}> = ({ scenarios, onSaveScenarios }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form state for create/edit
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState<ScenarioDifficulty>('Intermediate');
  const [learningFocus, setLearningFocus] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState(35);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [expectedDiagnosis, setExpectedDiagnosis] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setIsCreating(true);
    setTitle('');
    setCategory('General Medicine');
    setDifficulty('Intermediate');
    setLearningFocus('');
    setPatientName('');
    setPatientAge(35);
    setChiefComplaint('');
    setExpectedDiagnosis('');
    setFeedback(null);
  };

  const openEdit = (sc: ClinicalScenario) => {
    setIsCreating(false);
    setEditingId(sc.id);
    setTitle(sc.title);
    setCategory(sc.category);
    setDifficulty(sc.difficulty);
    setLearningFocus(sc.learningFocus);
    setPatientName(sc.patient.name);
    setPatientAge(sc.patient.age);
    setChiefComplaint(sc.chiefComplaint);
    setExpectedDiagnosis(sc.rubric.expectedDiagnosis);
    setFeedback(null);
  };

  const handleSaveForm = (e: React.FormEvent, asDraft: boolean) => {
    e.preventDefault();
    if (!title.trim() || !patientName.trim() || !chiefComplaint.trim() || !expectedDiagnosis.trim()) {
      setFeedback('Please complete Title, Patient Name, Chief Complaint, and Expected Diagnosis.');
      return;
    }

    const nextStatus = asDraft ? 'draft' : 'pending_faculty_validation';

    if (editingId) {
      const updated = scenarios.map((sc) =>
        sc.id === editingId
          ? {
              ...sc,
              title: title.trim(),
              category: category.trim() || sc.category,
              difficulty,
              learningFocus: learningFocus.trim() || sc.learningFocus,
              chiefComplaint: chiefComplaint.trim(),
              validationStatus: nextStatus as ClinicalScenario['validationStatus'],
              validationNote:
                'Edited by faculty — requires explicit approval before clinical teaching release.',
              patient: { ...sc.patient, name: patientName.trim(), age: Number(patientAge) || 35 },
              rubric: { ...sc.rubric, expectedDiagnosis: expectedDiagnosis.trim() },
              updatedAt: new Date().toISOString(),
            }
          : sc
      );
      const res = onSaveScenarios(updated);
      if (res.ok) {
        setEditingId(null);
        setFeedback('Case updated and marked as pending faculty validation.');
      } else {
        setFeedback(res.error ?? 'Failed to save case.');
      }
      return;
    }

    const template = scenarios[0];
    const initials = patientName
      .trim()
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2);

    const newScenario: ClinicalScenario = {
      ...template,
      id: `case-custom-${Date.now()}`,
      title: title.trim(),
      category: category.trim() || 'General Medicine',
      difficulty,
      learningFocus: learningFocus.trim() || 'Faculty-authored clinical consultation scenario.',
      validationStatus: nextStatus,
      validationNote: 'Fictional educational scenario — pending qualified faculty validation.',
      patient: {
        ...template.patient,
        name: patientName.trim(),
        age: Number(patientAge) || 35,
        avatarInitials: initials || 'PT',
      },
      chiefComplaint: chiefComplaint.trim(),
      openingStatement: `Hello doctor. ${chiefComplaint.trim()}`,
      rubric: {
        ...template.rubric,
        expectedDiagnosis: expectedDiagnosis.trim(),
      },
      updatedAt: new Date().toISOString(),
    };

    const res = onSaveScenarios([newScenario, ...scenarios]);
    if (res.ok) {
      setIsCreating(false);
      setFeedback('New case created (pending faculty validation).');
    } else {
      setFeedback(res.error ?? 'Failed to create case.');
    }
  };

  const setValidation = (id: string, status: 'approved' | 'rejected') => {
    const updated = scenarios.map((sc) =>
      sc.id === id
        ? {
            ...sc,
            validationStatus: status,
            validationNote:
              status === 'approved'
                ? 'Approved by faculty reviewer for educational simulation.'
                : 'Marked as needing revision by faculty reviewer.',
            updatedAt: new Date().toISOString(),
          }
        : sc
    );
    const res = onSaveScenarios(updated);
    if (!res.ok) {
      setFeedback(res.error ?? 'Could not update approval status.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Case Management</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Create, edit, and explicitly approve or reject educational scenarios. Edited cases reset to pending validation.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer self-start"
        >
          <Plus className="h-4 w-4" />
          New Case
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg bg-[#EFF6FF] border border-blue-200 px-4 py-2.5 text-xs text-[#1D4ED8]">
          {feedback}
        </div>
      )}

      {(isCreating || editingId) && (
        <form
          onSubmit={(e) => handleSaveForm(e, false)}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4"
        >
          <h2 className="text-base font-semibold text-[#0F172A]">
            {editingId ? 'Edit Clinical Case' : 'Create New Clinical Case'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Case Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Patient Name *</label>
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Age</label>
                <input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as ScenarioDifficulty)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Chief Complaint *</label>
              <input
                type="text"
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expected Diagnosis *</label>
              <input
                type="text"
                value={expectedDiagnosis}
                onChange={(e) => setExpectedDiagnosis(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Learning Focus</label>
              <input
                type="text"
                value={learningFocus}
                onChange={(e) => setLearningFocus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="submit"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              Save (Pending Validation)
            </button>
            <button
              type="button"
              onClick={(e) => handleSaveForm(e, true)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setEditingId(null);
              }}
              className="rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {scenarios.map((sc) => (
          <div
            key={sc.id}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <DifficultyBadge difficulty={sc.difficulty} />
                <ValidationBadge status={sc.validationStatus} />
                <span className="text-xs text-[#0891B2] font-medium">{sc.category}</span>
              </div>
              <h3 className="text-base font-bold text-[#0F172A]">{sc.title}</h3>
              <p className="text-xs text-slate-600 mt-1">
                Patient: {sc.patient.name} ({sc.patient.age}y) · Expected:{' '}
                <strong>{sc.rubric.expectedDiagnosis}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openEdit(sc)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setValidation(sc.id, 'approved')}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => setValidation(sc.id, 'rejected')}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const FacultySimulationsView: React.FC<{
  simulations: SimulationRecord[];
  scenarios: ClinicalScenario[];
  onViewReport: (simId: string) => void;
}> = ({ simulations, scenarios, onViewReport }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'in_progress'>('all');
  const [caseFilter, setCaseFilter] = useState<string>('all');

  const filtered = simulations.filter((s) => {
    const matchStatus = statusFilter === 'all' || s.status === statusFilter;
    const matchCase = caseFilter === 'all' || s.scenarioId === caseFilter;
    return matchStatus && matchCase;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Student Simulations</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Inspect student consultation transcripts, actions, and assessment reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={caseFilter}
            onChange={(e) => setCaseFilter(e.target.value)}
            aria-label="Filter by clinical case"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="all">All cases</option>
            {scenarios.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.title}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'completed' | 'in_progress')}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="in_progress">In Progress</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No simulations match the selected filters.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Case</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((sim) => (
                <tr key={sim.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-[#0F172A]">
                    {sim.studentName}
                    {sim.isDemoSample && (
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                        Sample
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-700">{sim.scenarioTitle}</td>
                  <td className="py-3 px-4 capitalize">{sim.status.replace('_', ' ')}</td>
                  <td className="py-3 px-4 font-semibold text-[#1D4ED8]">
                    {sim.assessmentReport ? `${sim.assessmentReport.overallScore}/100` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onViewReport(sim.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Record
                    </button>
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

export const FacultyStudentsView: React.FC<{
  simulations: SimulationRecord[];
}> = ({ simulations }) => (
  <div className="space-y-4">
    <div>
      <h1 className="text-xl font-bold text-[#0F172A]">Students</h1>
      <p className="text-xs text-slate-600 mt-0.5">
        Demo student roster and calculated simulation counts.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {DEMO_STUDENT_ROSTER.map((student) => {
        const studentSims = simulations.filter((s) => s.studentId === student.id);
        const completed = studentSims.filter((s) => s.status === 'completed' && s.assessmentReport);
        const avg =
          completed.length > 0
            ? Math.round(
                completed.reduce((sum, s) => sum + (s.assessmentReport?.overallScore ?? 0), 0) /
                  completed.length
              )
            : null;

        return (
          <div key={student.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <h2 className="text-base font-bold text-[#0F172A]">{student.name}</h2>
            <p className="text-xs text-slate-500">{student.email}</p>
            <p className="text-xs text-slate-600 mt-1">{student.yearOrDepartment}</p>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span>Completed: {completed.length}</span>
              <span className="font-semibold text-[#1D4ED8]">
                Avg Score: {avg !== null ? `${avg}%` : '—'}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export const FacultySettingsView: React.FC<{
  onResetDemoData: () => void;
}> = ({ onResetDemoData }) => {
  const [resetDone, setResetDone] = useState(false);

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">Settings &amp; Environment</h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Configuration status and local demo storage controls.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3 text-xs">
        <div className="flex items-start gap-2.5 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Offline / Demo Persistence Active</p>
            <p className="mt-0.5">
              Supabase and external LLM proxy URLs are optional. All data is currently stored in browser localStorage.
            </p>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => {
              onResetDemoData();
              setResetDone(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Demo Scenarios &amp; Simulations
          </button>
          {resetDone && (
            <p className="mt-2 text-emerald-700 font-medium">
              Demo scenarios and sample simulation data have been restored.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
