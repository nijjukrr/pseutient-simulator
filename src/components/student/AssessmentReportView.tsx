import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  MessageSquare,
  Stethoscope,
  FlaskConical,
  ClipboardCheck,
  ShieldAlert,
} from 'lucide-react';
import type { SimulationRecord } from '../../types/domain';

interface AssessmentReportViewProps {
  simulation: SimulationRecord;
  onBack: () => void;
  backLabel?: string;
}

export const AssessmentReportView: React.FC<AssessmentReportViewProps> = ({
  simulation,
  onBack,
  backLabel = 'Back to Simulations',
}) => {
  const [showTranscript, setShowTranscript] = useState(false);
  const report = simulation.assessmentReport;

  if (!report) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <p className="text-sm text-slate-700">No assessment report is available for this simulation yet.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#1D4ED8] cursor-pointer self-start"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-medium text-amber-800">
          <ShieldAlert className="h-3.5 w-3.5" />
          Provisional — Pending Qualified Faculty Validation
        </span>
      </div>

      {/* Summary Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0891B2]">
            Educational Assessment Report
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] mt-1">
            {simulation.scenarioTitle}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Student: {simulation.studentName} · Completed{' '}
            {simulation.completedAt ? new Date(simulation.completedAt).toLocaleString() : 'N/A'} ·
            Duration: {Math.floor(simulation.elapsedSeconds / 60)}m {simulation.elapsedSeconds % 60}s
          </p>
        </div>

        <div className="flex items-center gap-4 bg-[#EFF6FF] border border-blue-200 rounded-xl px-5 py-4 shrink-0">
          <div>
            <p className="text-xs font-medium text-slate-600">Overall Score</p>
            <p className="text-3xl font-bold text-[#1D4ED8]">
              {report.overallScore}
              <span className="text-base font-medium text-slate-500">/100</span>
            </p>
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#0F172A] mb-4">
          Rubric Category Breakdown
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {report.categoryScores.map((cat) => (
            <div key={cat.category} className="border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-sm font-semibold text-[#0F172A]">{cat.category}</span>
                <span className="text-xs font-medium text-slate-500">
                  Weight {Math.round(cat.weight * 100)}% ·{' '}
                  <strong className="text-[#1D4ED8]">{cat.score}/100</strong>
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                <div
                  className={`h-full rounded-full ${
                    cat.score >= 70 ? 'bg-[#1D4ED8]' : cat.score >= 40 ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${cat.score}%` }}
                />
              </div>
              <p className="text-xs text-slate-600 mb-2">{cat.rationale}</p>
              {cat.metCriteria.length > 0 && (
                <ul className="space-y-1 text-xs text-emerald-800">
                  {cat.metCriteria.map((m) => (
                    <li key={m} className="flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              )}
              {cat.missedCriteria.length > 0 && (
                <ul className="space-y-1 text-xs text-amber-800 mt-1.5">
                  {cat.missedCriteria.map((m) => (
                    <li key={m} className="flex items-start gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>Missed: {m}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Strengths, Improvements & Diagnostic Feedback */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-2.5 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Strengths
          </h3>
          <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
            {report.strengths.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-2.5 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            Areas for Improvement
          </h3>
          <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
            {report.areasForImprovement.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Diagnostic Feedback & Learning Points */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A] mb-1.5 flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-[#1D4ED8]" />
            Diagnostic Reasoning Feedback
          </h3>
          <p className="text-sm text-slate-700">{report.diagnosticReasoningFeedback}</p>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-2 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#0891B2]" />
            Key Educational Learning Points
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
            {report.learningPoints.map((pt, idx) => (
              <li key={idx}>{pt}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Submitted Diagnosis & Clinical Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-3">Your Submission</h3>
          {simulation.diagnosisSubmission ? (
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="font-semibold text-slate-500">Primary Diagnosis</dt>
                <dd className="text-slate-900 mt-0.5">{simulation.diagnosisSubmission.primaryDiagnosis}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Differentials</dt>
                <dd className="text-slate-900 mt-0.5">
                  {simulation.diagnosisSubmission.differentialDiagnoses.join(', ') || 'None listed'}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Clinical Reasoning</dt>
                <dd className="text-slate-700 mt-0.5">{simulation.diagnosisSubmission.clinicalReasoning}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Proposed Management</dt>
                <dd className="text-slate-700 mt-0.5">{simulation.diagnosisSubmission.proposedManagement}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-slate-500">No submission recorded.</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-3 flex items-center gap-1.5">
            <Stethoscope className="h-4 w-4 text-[#1D4ED8]" />
            Examinations ({simulation.examinations.length})
          </h3>
          {simulation.examinations.length === 0 ? (
            <p className="text-xs text-slate-500">No examinations were requested.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {simulation.examinations.map((ex) => (
                <li key={ex.examId} className="border-b border-slate-100 pb-1.5">
                  <p className="font-medium text-slate-900">{ex.name}</p>
                  <p className="text-slate-600">{ex.finding}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-3 flex items-center gap-1.5">
            <FlaskConical className="h-4 w-4 text-[#0891B2]" />
            Investigations ({simulation.investigations.length})
          </h3>
          {simulation.investigations.length === 0 ? (
            <p className="text-xs text-slate-500">No investigations were ordered.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {simulation.investigations.map((inv) => (
                <li key={inv.investigationId} className="border-b border-slate-100 pb-1.5">
                  <p className="font-medium text-slate-900">{inv.name}</p>
                  <p className="text-slate-600">{inv.result}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Expandable Consultation Transcript */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <button
          type="button"
          onClick={() => setShowTranscript((v) => !v)}
          className="w-full flex items-center justify-between text-sm font-semibold text-[#0F172A] cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#1D4ED8]" />
            Consultation Transcript ({simulation.transcript.length} messages)
          </span>
          <span className="text-xs text-[#1D4ED8]">{showTranscript ? 'Hide' : 'Show'}</span>
        </button>

        {showTranscript && (
          <div className="mt-4 space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {simulation.transcript.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg p-3 text-xs ${
                  msg.sender === 'student'
                    ? 'bg-[#EFF6FF] border border-blue-100 ml-8'
                    : 'bg-slate-50 border border-slate-200 mr-8'
                }`}
              >
                <p className="font-semibold text-slate-700 mb-0.5">
                  {msg.sender === 'student' ? 'Student' : 'Pseudo-Patient'} ·{' '}
                  <span className="font-normal text-slate-400">
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </span>
                </p>
                <p className="text-slate-800">{msg.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
