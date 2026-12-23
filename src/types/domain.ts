export type UserRole = 'student' | 'faculty';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  institution: string;
  yearOrDepartment: string;
  isDemo: boolean;
}

export type ScenarioDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type ValidationStatus =
  | 'pending_faculty_validation'
  | 'approved'
  | 'rejected'
  | 'draft';

export type HistoryTopicId =
  | 'chief_complaint'
  | 'onset_duration'
  | 'location_radiation'
  | 'character_severity'
  | 'aggravating_relieving'
  | 'associated_symptoms'
  | 'past_medical'
  | 'medications_allergies'
  | 'family_social'
  | 'ice_concerns';

export interface PatientDemographics {
  name: string;
  age: number;
  sex: 'Female' | 'Male' | 'Non-binary';
  pronouns: string;
  occupation: string;
  avatarColor: string;
  avatarInitials: string;
  setting: string;
}

export interface HistoryFact {
  topic: HistoryTopicId;
  label: string;
  patientResponse: string;
  clinicalSummary: string;
  isKeyPoint: boolean;
}

export interface ExaminationItem {
  id: string;
  name: string;
  category: 'Vital Signs' | 'Cardiorespiratory' | 'Systemic & Focused';
  available: boolean;
  finding: string;
  abnormal: boolean;
  expected: boolean;
}

export interface InvestigationItem {
  id: string;
  name: string;
  category: 'Bedside' | 'Blood Tests' | 'Imaging' | 'Microbiology';
  available: boolean;
  result: string;
  abnormal: boolean;
  expected: boolean;
  turnaroundNote: string;
}

export interface ScenarioRubric {
  expectedDiagnosis: string;
  acceptableAlternatives: string[];
  keyDifferentials: string[];
  expectedHistoryTopics: HistoryTopicId[];
  expectedExamIds: string[];
  expectedInvestigationIds: string[];
  reasoningKeywords: string[];
  managementCriteria: {
    id: string;
    label: string;
    keywords: string[];
  }[];
  learningPoints: string[];
}

export interface ClinicalScenario {
  id: string;
  title: string;
  category: string;
  difficulty: ScenarioDifficulty;
  estimatedMinutes: number;
  learningFocus: string;
  validationStatus: ValidationStatus;
  validationNote: string;
  patient: PatientDemographics;
  chiefComplaint: string;
  openingStatement: string;
  presentingHistorySummary: string;
  pastMedicalHistory: string;
  medicationHistory: string;
  allergyHistory: string;
  familyHistory: string;
  socialHistory: string;
  relevantNegatives: string[];
  vitalSignsSummary: {
    heartRate: string;
    bloodPressure: string;
    temperature: string;
    respiratoryRate: string;
    oxygenSaturation: string;
  };
  historyFacts: HistoryFact[];
  examinations: ExaminationItem[];
  investigations: InvestigationItem[];
  rubric: ScenarioRubric;
  createdBy?: string;
  updatedAt: string;
}

/**
 * Student-facing projection of a scenario that strips answer keys and rubrics
 * during an active consultation.
 */
export interface StudentSafeScenario {
  id: string;
  title: string;
  category: string;
  difficulty: ScenarioDifficulty;
  estimatedMinutes: number;
  learningFocus: string;
  validationStatus: ValidationStatus;
  validationNote: string;
  patient: PatientDemographics;
  chiefComplaint: string;
  openingStatement: string;
  availableExaminations: Pick<ExaminationItem, 'id' | 'name' | 'category' | 'available'>[];
  availableInvestigations: Pick<InvestigationItem, 'id' | 'name' | 'category' | 'available' | 'turnaroundNote'>[];
}

export interface TranscriptMessage {
  id: string;
  sender: 'student' | 'patient' | 'system';
  text: string;
  timestamp: string;
  disclosedTopics?: HistoryTopicId[];
  source?: 'deterministic' | 'llm';
}

export interface RecordedExamination {
  examId: string;
  name: string;
  category: ExaminationItem['category'];
  status: 'requested' | 'unavailable';
  finding: string;
  abnormal: boolean;
  requestedAt: string;
}

export interface RecordedInvestigation {
  investigationId: string;
  name: string;
  category: InvestigationItem['category'];
  status: 'ordered' | 'unavailable';
  result: string;
  abnormal: boolean;
  orderedAt: string;
}

export interface DiagnosisSubmission {
  primaryDiagnosis: string;
  differentialDiagnoses: string[];
  clinicalReasoning: string;
  proposedManagement: string;
  submittedAt: string;
  educationalDisclaimerAccepted: boolean;
}

export interface CategoryScore {
  category:
    | 'Medical history collection'
    | 'Patient communication'
    | 'Clinical examination'
    | 'Investigation selection'
    | 'Diagnostic reasoning'
    | 'Proposed management plan';
  weight: number;
  score: number; // 0-100
  weightedContribution: number;
  rationale: string;
  metCriteria: string[];
  missedCriteria: string[];
}

export interface AssessmentReport {
  simulationId: string;
  scenarioId: string;
  generatedAt: string;
  overallScore: number; // 0-100
  validationStatus: 'provisional_pending_faculty_validation' | 'faculty_reviewed';
  categoryScores: CategoryScore[];
  strengths: string[];
  areasForImprovement: string[];
  missedHistoryPoints: string[];
  unrequestedExaminations: string[];
  investigationFeedback: {
    appropriate: string[];
    missedExpected: string[];
    unnecessaryOrUnavailable: string[];
  };
  diagnosticReasoningFeedback: string;
  learningPoints: string[];
  facultyNotes?: string;
}

export type SimulationStatus = 'in_progress' | 'completed';

export interface SimulationRecord {
  id: string;
  studentId: string;
  studentName: string;
  scenarioId: string;
  scenarioTitle: string;
  status: SimulationStatus;
  startedAt: string;
  completedAt?: string;
  elapsedSeconds: number;
  transcript: TranscriptMessage[];
  disclosedTopics: HistoryTopicId[];
  examinations: RecordedExamination[];
  investigations: RecordedInvestigation[];
  diagnosisSubmission?: DiagnosisSubmission;
  assessmentReport?: AssessmentReport;
  isDemoSample?: boolean;
}
