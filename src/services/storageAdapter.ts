import { INITIAL_SCENARIOS } from '../data/scenarios';
import type { ClinicalScenario, SimulationRecord } from '../types/domain';

const SCENARIOS_KEY = 'pseutient_scenarios_v1';
const SIMULATIONS_KEY = 'pseutient_simulations_v1';

export interface PersistenceResult<T> {
  ok: true;
  data: T;
}

export interface PersistenceError {
  ok: false;
  error: string;
}

export type StorageOutcome<T> = PersistenceResult<T> | PersistenceError;

const SAMPLE_SIMULATION: SimulationRecord = {
  id: 'sim-sample-1',
  studentId: 'student-demo-2',
  studentName: 'Jordan Patel (Sample Record)',
  scenarioId: 'case-headache',
  scenarioTitle: 'Unilateral Throbbing Headache with Visual Aura',
  status: 'completed',
  startedAt: '2026-12-19T10:15:00Z',
  completedAt: '2026-12-19T10:27:00Z',
  elapsedSeconds: 720,
  isDemoSample: true,
  transcript: [
    {
      id: 'm1',
      sender: 'patient',
      text: 'Good morning doctor. I have another awful headache on the left side of my head, and before it started I saw shimmering zigzag lines in my vision.',
      timestamp: '2026-12-19T10:15:05Z',
    },
    {
      id: 'm2',
      sender: 'student',
      text: 'Hello Elena, I am sorry to hear you are in pain. When did the headache start and how long did the visual lines last?',
      timestamp: '2026-12-19T10:16:00Z',
    },
    {
      id: 'm3',
      sender: 'patient',
      text: 'About 6 hours ago I noticed shimmering zigzag lines in my vision for 25 minutes. As those faded, the headache built up over half an hour. I get episodes like this once or twice a month.',
      timestamp: '2026-12-19T10:16:02Z',
      disclosedTopics: ['onset_duration'],
    },
    {
      id: 'm4',
      sender: 'student',
      text: 'Do you have any fever, neck stiffness, or weakness? What makes it better or worse?',
      timestamp: '2026-12-19T10:17:30Z',
    },
    {
      id: 'm5',
      sender: 'patient',
      text: 'Bright lights and loud noises make it unbearable. Lying in a dark, quiet room helps. I feel nauseous and sensitive to light. I have had no fever, no stiff neck, no weakness in my arms or legs, and no trouble speaking.',
      timestamp: '2026-12-19T10:17:32Z',
      disclosedTopics: ['aggravating_relieving', 'associated_symptoms'],
    },
  ],
  disclosedTopics: ['onset_duration', 'aggravating_relieving', 'associated_symptoms'],
  examinations: [
    {
      examId: 'exam-bp',
      name: 'Blood Pressure',
      category: 'Vital Signs',
      status: 'requested',
      finding: '118/76 mmHg.',
      abnormal: false,
      requestedAt: '2026-12-19T10:19:00Z',
    },
    {
      examId: 'exam-temp',
      name: 'Body Temperature',
      category: 'Vital Signs',
      status: 'requested',
      finding: '36.7 °C (afebrile).',
      abnormal: false,
      requestedAt: '2026-12-19T10:19:10Z',
    },
    {
      examId: 'exam-neuro',
      name: 'Focused Neurological & Fundoscopy Exam',
      category: 'Systemic & Focused',
      status: 'requested',
      finding: 'Cranial nerves II–XII intact, normal visual fields, sharp optic discs (no papilloedema), normal limb power/reflexes, no neck stiffness.',
      abnormal: false,
      requestedAt: '2026-12-19T10:20:00Z',
    },
  ],
  investigations: [
    {
      investigationId: 'inv-glucose',
      name: 'Capillary Blood Glucose',
      category: 'Bedside',
      status: 'ordered',
      result: '5.1 mmol/L (92 mg/dL) — normal.',
      abnormal: false,
      orderedAt: '2026-12-19T10:21:00Z',
    },
  ],
  diagnosisSubmission: {
    primaryDiagnosis: 'Migraine with aura',
    differentialDiagnoses: ['Tension headache', 'Subarachnoid haemorrhage'],
    clinicalReasoning:
      'Unilateral throbbing headache preceded by 25-minute visual aura, photophobia, and normal neurological exam with no red flags.',
    proposedManagement:
      'Offer acute sumatriptan with NSAID/antiemetic, keep a headache trigger diary, improve sleep hygiene, and provide red-flag safety netting.',
    submittedAt: '2026-12-19T10:26:30Z',
    educationalDisclaimerAccepted: true,
  },
  assessmentReport: {
    simulationId: 'sim-sample-1',
    scenarioId: 'case-headache',
    generatedAt: '2026-12-19T10:27:00Z',
    overallScore: 84,
    validationStatus: 'provisional_pending_faculty_validation',
    categoryScores: [
      {
        category: 'Medical history collection',
        weight: 0.2,
        score: 50,
        weightedContribution: 10,
        rationale: 'Elicited 3 of 6 expected history domains.',
        metCriteria: ['Onset & pattern', 'Aggravating & relieving factors', 'Associated symptoms & red-flag negatives'],
        missedCriteria: ['Location', 'Character & severity', 'Family & social history'],
      },
      {
        category: 'Patient communication',
        weight: 0.15,
        score: 75,
        weightedContribution: 11.3,
        rationale: 'Met 3 of 4 observable communication criteria.',
        metCriteria: ['Opened consultation with greeting/introduction', 'Used open-ended history questions', 'Explored patient concerns or used empathetic phrasing'],
        missedCriteria: ['Conducted structured multi-turn inquiry (4+ questions)'],
      },
      {
        category: 'Clinical examination',
        weight: 0.15,
        score: 100,
        weightedContribution: 15,
        rationale: 'Requested 3 of 3 expected examination findings.',
        metCriteria: ['Blood Pressure', 'Body Temperature', 'Focused Neurological & Fundoscopy Exam'],
        missedCriteria: [],
      },
      {
        category: 'Investigation selection',
        weight: 0.15,
        score: 100,
        weightedContribution: 15,
        rationale: 'Ordered 1 of 1 expected investigations (0 extra/unavailable).',
        metCriteria: ['Capillary Blood Glucose'],
        missedCriteria: [],
      },
      {
        category: 'Diagnostic reasoning',
        weight: 0.2,
        score: 91,
        weightedContribution: 18.2,
        rationale: 'Primary diagnosis matched expected target with 5/7 key reasoning concepts.',
        metCriteria: ['Primary diagnosis aligns with "Migraine with aura"', 'Provided at least 2 differential diagnoses', 'Supported diagnosis with key clinical findings'],
        missedCriteria: [],
      },
      {
        category: 'Proposed management plan',
        weight: 0.15,
        score: 100,
        weightedContribution: 15,
        rationale: 'Addressed 2 of 2 core management considerations.',
        metCriteria: ['Acute abortive therapy (triptan + NSAID/antiemetic)', 'Trigger diary, sleep hygiene, and red-flag safety netting'],
        missedCriteria: [],
      },
    ],
    strengths: [
      'Clinical examination (100/100): Requested 3 of 3 expected examination findings.',
      'Investigation selection (100/100): Ordered 1 of 1 expected investigations.',
      'Diagnostic reasoning (91/100): Primary diagnosis matched expected target.',
    ],
    areasForImprovement: [
      'Medical history collection (50/100): Explore location, character/severity, and family history.',
    ],
    missedHistoryPoints: ['Location', 'Character & severity', 'Family & social history'],
    unrequestedExaminations: [],
    investigationFeedback: {
      appropriate: ['Capillary Blood Glucose'],
      missedExpected: [],
      unnecessaryOrUnavailable: [],
    },
    diagnosticReasoningFeedback:
      'Your primary diagnosis ("Migraine with aura") aligns with the expected condition (Migraine with aura). You justified this well using case findings.',
    learningPoints: [
      'Screening for headache red flags (thunderclap onset, fever, papilloedema, focal neurology) is essential before diagnosing a primary headache.',
      'Typical migraine with aura and a normal neurological examination does not require routine neuroimaging.',
    ],
  },
};

export function loadScenarios(): StorageOutcome<ClinicalScenario[]> {
  try {
    const raw = localStorage.getItem(SCENARIOS_KEY);
    if (!raw) {
      localStorage.setItem(SCENARIOS_KEY, JSON.stringify(INITIAL_SCENARIOS));
      return { ok: true, data: INITIAL_SCENARIOS };
    }
    const parsed = JSON.parse(raw) as ClinicalScenario[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(SCENARIOS_KEY, JSON.stringify(INITIAL_SCENARIOS));
      return { ok: true, data: INITIAL_SCENARIOS };
    }
    return { ok: true, data: parsed };
  } catch (err) {
    return {
      ok: false,
      error: `Failed to load scenarios from local storage: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}

export function saveScenarios(scenarios: ClinicalScenario[]): StorageOutcome<ClinicalScenario[]> {
  try {
    localStorage.setItem(SCENARIOS_KEY, JSON.stringify(scenarios));
    return { ok: true, data: scenarios };
  } catch (err) {
    return {
      ok: false,
      error: `Failed to save scenarios: ${err instanceof Error ? err.message : 'Storage quota exceeded'}`,
    };
  }
}

export function loadSimulations(): StorageOutcome<SimulationRecord[]> {
  try {
    const raw = localStorage.getItem(SIMULATIONS_KEY);
    if (!raw) {
      const seeded = [SAMPLE_SIMULATION];
      localStorage.setItem(SIMULATIONS_KEY, JSON.stringify(seeded));
      return { ok: true, data: seeded };
    }
    const parsed = JSON.parse(raw) as SimulationRecord[];
    if (!Array.isArray(parsed)) {
      return { ok: false, error: 'Corrupted simulation records in local storage.' };
    }
    return { ok: true, data: parsed };
  } catch (err) {
    return {
      ok: false,
      error: `Failed to load simulations: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}

export function saveSimulation(record: SimulationRecord): StorageOutcome<SimulationRecord[]> {
  const existingOutcome = loadSimulations();
  if (!existingOutcome.ok) return existingOutcome;

  const list = [...existingOutcome.data];
  const idx = list.findIndex((s) => s.id === record.id);
  if (idx >= 0) {
    list[idx] = record;
  } else {
    list.unshift(record);
  }

  try {
    localStorage.setItem(SIMULATIONS_KEY, JSON.stringify(list));
    return { ok: true, data: list };
  } catch (err) {
    return {
      ok: false,
      error: `Failed to persist simulation: ${err instanceof Error ? err.message : 'Storage write failed'}`,
    };
  }
}

export function resetDemoStorage(): StorageOutcome<void> {
  try {
    localStorage.setItem(SCENARIOS_KEY, JSON.stringify(INITIAL_SCENARIOS));
    localStorage.setItem(SIMULATIONS_KEY, JSON.stringify([SAMPLE_SIMULATION]));
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      error: `Failed to reset demo data: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}
