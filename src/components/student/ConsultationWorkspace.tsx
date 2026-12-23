import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Clock,
  Stethoscope,
  FlaskConical,
  ClipboardCheck,
  Search,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  ShieldAlert,
} from 'lucide-react';
import { toStudentSafeScenario } from '../../data/scenarios';
import { getPatientReply } from '../../engine/conversationEngine';
import { generateAssessmentReport } from '../../engine/assessmentEngine';
import { useSpeech } from '../../hooks/useSpeech';
import type {
  ClinicalScenario,
  DiagnosisSubmission,
  RecordedExamination,
  RecordedInvestigation,
  SimulationRecord,
  TranscriptMessage,
} from '../../types/domain';
import { DifficultyBadge, ValidationBadge } from '../ui/Badges';

interface ConsultationWorkspaceProps {
  scenario: ClinicalScenario;
  initialSimulation: SimulationRecord;
  onSaveSimulation: (record: SimulationRecord) => { ok: boolean; error?: string };
  onCompleteSimulation: (completedRecord: SimulationRecord) => void;
  onExit: () => void;
}

type ToolTab = 'examination' | 'investigations' | 'diagnosis';

const QUICK_PROMPTS = [
  'Hello, what brings you in today?',
  'When did this start and how has it changed?',
  'Where is the pain or discomfort?',
  'Do you have any other symptoms like fever or nausea?',
  'Do you have any medical conditions, medications, or allergies?',
  'What is worrying you most about this?',
];

export const ConsultationWorkspace: React.FC<ConsultationWorkspaceProps> = ({
  scenario,
  initialSimulation,
  onSaveSimulation,
  onCompleteSimulation,
  onExit,
}) => {
  const safeScenario = useMemo(() => toStudentSafeScenario(scenario), [scenario]);

  const [simulation, setSimulation] = useState<SimulationRecord>(initialSimulation);
  const [activeTab, setActiveTab] = useState<ToolTab>('examination');
  const [inputText, setInputText] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const [persistError, setPersistError] = useState<string | null>(null);
  const [invSearch, setInvSearch] = useState('');

  // Diagnosis form state
  const [primaryDiagnosis, setPrimaryDiagnosis] = useState(
    initialSimulation.diagnosisSubmission?.primaryDiagnosis ?? ''
  );
  const [differentialsText, setDifferentialsText] = useState(
    initialSimulation.diagnosisSubmission?.differentialDiagnoses.join(', ') ?? ''
  );
  const [clinicalReasoning, setClinicalReasoning] = useState(
    initialSimulation.diagnosisSubmission?.clinicalReasoning ?? ''
  );
  const [proposedManagement, setProposedManagement] = useState(
    initialSimulation.diagnosisSubmission?.proposedManagement ?? ''
  );
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    voiceOutputEnabled,
    setVoiceOutputEnabled,
    speechNotice,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useSpeech((transcript) => {
    setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
  });

  // Consultation timer
  useEffect(() => {
    const interval = window.setInterval(() => {
      setSimulation((prev) => ({ ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Scroll transcript to latest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [simulation.transcript.length]);

  const persistUpdate = (updated: SimulationRecord): boolean => {
    const outcome = onSaveSimulation(updated);
    if (!outcome.ok) {
      setPersistError(outcome.error ?? 'Failed to save simulation progress.');
      return false;
    }
    setPersistError(null);
    return true;
  };

  const handleSendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? inputText).trim();
    if (!text || isReplying) return;

    if (!textOverride) setInputText('');
    setIsReplying(true);

    const studentMsg: TranscriptMessage = {
      id: `msg-${Date.now()}-s`,
      sender: 'student',
      text,
      timestamp: new Date().toISOString(),
    };

    const withStudentMsg: SimulationRecord = {
      ...simulation,
      transcript: [...simulation.transcript, studentMsg],
    };
    setSimulation(withStudentMsg);
    persistUpdate(withStudentMsg);

    const reply = await getPatientReply(
      scenario,
      text,
      withStudentMsg.transcript,
      withStudentMsg.disclosedTopics
    );

    const patientMsg: TranscriptMessage = {
      id: `msg-${Date.now()}-p`,
      sender: 'patient',
      text: reply.replyText,
      timestamp: new Date().toISOString(),
      disclosedTopics: reply.disclosedTopics,
      source: reply.source,
    };

    const mergedTopics = Array.from(
      new Set([...withStudentMsg.disclosedTopics, ...reply.disclosedTopics])
    );

    const withPatientMsg: SimulationRecord = {
      ...withStudentMsg,
      transcript: [...withStudentMsg.transcript, patientMsg],
      disclosedTopics: mergedTopics,
    };

    setSimulation(withPatientMsg);
    persistUpdate(withPatientMsg);
    setIsReplying(false);
    speak(reply.replyText);
  };

  const handleRequestExam = (examId: string) => {
    if (simulation.examinations.some((e) => e.examId === examId)) return;
    const item = scenario.examinations.find((e) => e.id === examId);
    if (!item) return;

    const recorded: RecordedExamination = {
      examId: item.id,
      name: item.name,
      category: item.category,
      status: item.available ? 'requested' : 'unavailable',
      finding: item.available ? item.finding : 'Examination unavailable in this scenario.',
      abnormal: item.available ? item.abnormal : false,
      requestedAt: new Date().toISOString(),
    };

    const updated: SimulationRecord = {
      ...simulation,
      examinations: [...simulation.examinations, recorded],
    };
    setSimulation(updated);
    persistUpdate(updated);
  };

  const handleOrderInvestigation = (invId: string) => {
    if (simulation.investigations.some((i) => i.investigationId === invId)) return;
    const item = scenario.investigations.find((i) => i.id === invId);
    if (!item) return;

    const recorded: RecordedInvestigation = {
      investigationId: item.id,
      name: item.name,
      category: item.category,
      status: item.available ? 'ordered' : 'unavailable',
      result: item.available ? item.result : 'Investigation not available for this case.',
      abnormal: item.available ? item.abnormal : false,
      orderedAt: new Date().toISOString(),
    };

    const updated: SimulationRecord = {
      ...simulation,
      investigations: [...simulation.investigations, recorded],
    };
    setSimulation(updated);
    persistUpdate(updated);
  };

  const handleSubmitDiagnosis = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!primaryDiagnosis.trim()) {
      setFormError('Please enter a primary diagnosis.');
      return;
    }
    const diffs = differentialsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (diffs.length === 0) {
      setFormError('Please enter at least one differential diagnosis.');
      return;
    }
    if (clinicalReasoning.trim().length < 15) {
      setFormError('Please provide your clinical reasoning (at least 15 characters).');
      return;
    }
    if (proposedManagement.trim().length < 15) {
      setFormError('Please outline your proposed management plan (at least 15 characters).');
      return;
    }
    if (!disclaimerAccepted) {
      setFormError('Please confirm that this is an educational exercise and not real patient-care advice.');
      return;
    }

    const submission: DiagnosisSubmission = {
      primaryDiagnosis: primaryDiagnosis.trim(),
      differentialDiagnoses: diffs,
      clinicalReasoning: clinicalReasoning.trim(),
      proposedManagement: proposedManagement.trim(),
      submittedAt: new Date().toISOString(),
      educationalDisclaimerAccepted: true,
    };

    const preReportRecord: SimulationRecord = {
      ...simulation,
      status: 'completed',
      completedAt: new Date().toISOString(),
      diagnosisSubmission: submission,
    };

    const report = generateAssessmentReport(scenario, preReportRecord);
    const completedRecord: SimulationRecord = {
      ...preReportRecord,
      assessmentReport: report,
    };

    const saved = persistUpdate(completedRecord);
    if (!saved) {
      setFormError('Could not save your completed simulation. Please retry.');
      return;
    }

    onCompleteSimulation(completedRecord);
  };

  const filteredInvestigations = safeScenario.availableInvestigations.filter((inv) => {
    const q = invSearch.trim().toLowerCase();
    if (!q) return true;
    return inv.name.toLowerCase().includes(q) || inv.category.toLowerCase().includes(q);
  });

  const mins = String(Math.floor(simulation.elapsedSeconds / 60)).padStart(2, '0');
  const secs = String(simulation.elapsedSeconds % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => {
              persistUpdate(simulation);
              onExit();
            }}
            className="mt-0.5 p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            aria-label="Save and exit consultation"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-[#0F172A]">
                {safeScenario.title}
              </h1>
              <DifficultyBadge difficulty={safeScenario.difficulty} />
              <ValidationBadge status={safeScenario.validationStatus} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {safeScenario.validationNote}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end lg:self-auto">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
            <Clock className="h-3.5 w-3.5 text-[#1D4ED8]" />
            <span>{mins}:{secs}</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('diagnosis')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            End &amp; Submit Diagnosis
          </button>
        </div>
      </div>

      {persistError && (
        <div role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{persistError}</span>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Patient & Conversation */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col h-[660px]">
          {/* Patient Identity Strip */}
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#EFF6FF]/60 rounded-t-xl">
            <div className="flex items-center gap-3">
              <div
                className="h-11 w-11 rounded-full text-white font-bold text-sm flex items-center justify-center shrink-0"
                style={{ backgroundColor: safeScenario.patient.avatarColor }}
              >
                {safeScenario.patient.avatarInitials}
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F172A]">
                  {safeScenario.patient.name}{' '}
                  <span className="font-normal text-slate-600">
                    ({safeScenario.patient.age}y, {safeScenario.patient.sex}, {safeScenario.patient.pronouns})
                  </span>
                </p>
                <p className="text-xs text-slate-600">
                  {safeScenario.patient.occupation} · {safeScenario.patient.setting}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {ttsSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) stopSpeaking();
                    setVoiceOutputEnabled((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    voiceOutputEnabled
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                  title="Toggle patient voice playback"
                >
                  {voiceOutputEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{isSpeaking ? 'Speaking…' : 'Voice Out'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Transcript */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {simulation.transcript.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'student' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.sender === 'student'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-slate-100 text-slate-900 border border-slate-200'
                  }`}
                >
                  <p>{msg.text}</p>
                </div>
                <span className="text-[11px] text-slate-400 mt-1 px-1">
                  {msg.sender === 'student' ? 'You' : safeScenario.patient.name} ·{' '}
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
            {isReplying && (
              <div className="text-xs text-slate-500 italic px-2">
                {safeScenario.patient.name} is responding…
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Topic Starters */}
          <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/70 flex items-center gap-1.5 overflow-x-auto">
            <span className="text-[11px] font-medium text-slate-500 shrink-0 mr-1">Prompts:</span>
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSendMessage(q)}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700 hover:bg-[#EFF6FF] hover:border-blue-300 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <div className="p-3 border-t border-slate-200 bg-white rounded-b-xl">
            {speechNotice && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 mb-2">
                {speechNotice}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <label htmlFor="chat-input" className="sr-only">
                Ask the patient a question
              </label>
              <input
                id="chat-input"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  isListening ? 'Listening… speak your question' : 'Ask the patient a clinical question…'
                }
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8]"
              />
              {sttSupported && (
                <button
                  type="button"
                  onClick={isListening ? stopListening : startListening}
                  className={`p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    isListening
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                  aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                  title={isListening ? 'Stop listening' : 'Speak question'}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}
              <button
                type="submit"
                disabled={!inputText.trim() || isReplying}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right: Examination, Investigations, Diagnosis */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col h-[660px]">
          <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 rounded-t-xl">
            <button
              type="button"
              onClick={() => setActiveTab('examination')}
              className={`py-3 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'examination'
                  ? 'border-[#1D4ED8] text-[#1D4ED8] bg-white rounded-tl-xl'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5" />
              Exam ({simulation.examinations.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('investigations')}
              className={`py-3 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'investigations'
                  ? 'border-[#1D4ED8] text-[#1D4ED8] bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Labs ({simulation.investigations.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('diagnosis')}
              className={`py-3 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'diagnosis'
                  ? 'border-[#1D4ED8] text-[#1D4ED8] bg-white rounded-tr-xl'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Diagnosis
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {/* TAB 1: EXAMINATION */}
            {activeTab === 'examination' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600">
                  Request vital signs and focused physical examinations. Findings come directly from structured case data.
                </p>
                {(['Vital Signs', 'Cardiorespiratory', 'Systemic & Focused'] as const).map((cat) => {
                  const items = safeScenario.availableExaminations.filter((e) => e.category === cat);
                  if (items.length === 0) return null;
                  return (
                    <div key={cat} className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        {cat}
                      </h3>
                      {items.map((exam) => {
                        const recorded = simulation.examinations.find((e) => e.examId === exam.id);
                        return (
                          <div
                            key={exam.id}
                            className="border border-slate-200 rounded-lg p-3 bg-slate-50/50"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#0F172A]">{exam.name}</span>
                              {!recorded ? (
                                <button
                                  type="button"
                                  onClick={() => handleRequestExam(exam.id)}
                                  className="rounded-md bg-[#EFF6FF] border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-blue-100 cursor-pointer"
                                >
                                  Request
                                </button>
                              ) : (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                    recorded.status === 'unavailable'
                                      ? 'bg-slate-200 text-slate-700'
                                      : recorded.abnormal
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  }`}
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  {recorded.status === 'unavailable' ? 'Unavailable' : 'Requested'}
                                </span>
                              )}
                            </div>
                            {recorded && (
                              <p className="mt-2 text-xs text-slate-700 bg-white border border-slate-200 rounded-md p-2">
                                {recorded.finding}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 2: INVESTIGATIONS */}
            {activeTab === 'investigations' && (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                    placeholder="Search investigations…"
                    aria-label="Search investigations"
                    className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs text-slate-900"
                  />
                </div>

                {filteredInvestigations.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    No matching investigations found.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {filteredInvestigations.map((inv) => {
                      const recorded = simulation.investigations.find(
                        (i) => i.investigationId === inv.id
                      );
                      return (
                        <div
                          key={inv.id}
                          className="border border-slate-200 rounded-lg p-3 bg-slate-50/50"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-[#0F172A]">{inv.name}</p>
                              <p className="text-[11px] text-slate-500">
                                {inv.category} · Est. {inv.turnaroundNote}
                              </p>
                            </div>
                            {!recorded ? (
                              <button
                                type="button"
                                onClick={() => handleOrderInvestigation(inv.id)}
                                className="rounded-md bg-[#EFF6FF] border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-blue-100 cursor-pointer shrink-0"
                              >
                                Order
                              </button>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium shrink-0 ${
                                  recorded.status === 'unavailable'
                                    ? 'bg-slate-200 text-slate-700'
                                    : recorded.abnormal
                                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                {recorded.status === 'unavailable' ? 'Unavailable' : 'Result Ready'}
                              </span>
                            )}
                          </div>
                          {recorded && (
                            <p className="mt-2 text-xs text-slate-700 bg-white border border-slate-200 rounded-md p-2">
                              {recorded.result}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: DIAGNOSIS & MANAGEMENT */}
            {activeTab === 'diagnosis' && (
              <form onSubmit={handleSubmitDiagnosis} className="space-y-3.5" noValidate>
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900 flex gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    Educational exercise only. Submitted diagnoses and management plans are not real medical advice.
                  </span>
                </div>

                <div>
                  <label htmlFor="primary-diag" className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Diagnosis *
                  </label>
                  <input
                    id="primary-diag"
                    type="text"
                    value={primaryDiagnosis}
                    onChange={(e) => setPrimaryDiagnosis(e.target.value)}
                    placeholder="e.g., Acute appendicitis"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="diff-diag" className="block text-xs font-semibold text-slate-700 mb-1">
                    Differential Diagnoses (comma-separated) *
                  </label>
                  <input
                    id="diff-diag"
                    type="text"
                    value={differentialsText}
                    onChange={(e) => setDifferentialsText(e.target.value)}
                    placeholder="e.g., Ovarian cyst, Ectopic pregnancy, UTI"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="clinical-reasoning" className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinical Reasoning *
                  </label>
                  <textarea
                    id="clinical-reasoning"
                    rows={3}
                    value={clinicalReasoning}
                    onChange={(e) => setClinicalReasoning(e.target.value)}
                    placeholder="Summarize key history, exam, and investigation findings supporting your diagnosis..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="proposed-mgmt" className="block text-xs font-semibold text-slate-700 mb-1">
                    Proposed Management Plan *
                  </label>
                  <textarea
                    id="proposed-mgmt"
                    rows={3}
                    value={proposedManagement}
                    onChange={(e) => setProposedManagement(e.target.value)}
                    placeholder="Outline immediate stabilization, definitive treatment, and safety-netting..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    required
                  />
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={disclaimerAccepted}
                    onChange={(e) => setDisclaimerAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    I understand this is an educational simulation and not real patient-care advice.
                  </span>
                </label>

                {formError && (
                  <div role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
                >
                  Submit Diagnosis &amp; Generate Assessment
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
