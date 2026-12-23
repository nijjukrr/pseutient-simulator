import { describe, it, expect, beforeEach } from 'vitest';
import { INITIAL_SCENARIOS, toStudentSafeScenario } from '../data/scenarios';
import { generateDeterministicPatientReply } from '../engine/conversationEngine';
import { generateAssessmentReport } from '../engine/assessmentEngine';
import { signInWithDemoCredentials, signOutDemo } from '../services/authService';
import { loadSimulations, saveSimulation, resetDemoStorage } from '../services/storageAdapter';
import type { SimulationRecord } from '../types/domain';

describe('Pseutient Simulator Core Logic', () => {
  beforeEach(() => {
    localStorage.clear();
    resetDemoStorage();
  });

  it('provides 5 fictional scenarios all labelled pending faculty validation', () => {
    expect(INITIAL_SCENARIOS).toHaveLength(5);
    const ids = new Set(INITIAL_SCENARIOS.map((s) => s.id));
    expect(ids.size).toBe(5);
    for (const sc of INITIAL_SCENARIOS) {
      expect(sc.validationStatus).toBe('pending_faculty_validation');
      expect(sc.examinations.length).toBeGreaterThan(0);
      expect(sc.investigations.length).toBeGreaterThan(0);
    }
  });

  it('strips rubric and answer keys in student-safe scenario projection', () => {
    const safe = toStudentSafeScenario(INITIAL_SCENARIOS[0]) as unknown as Record<string, unknown>;
    expect(safe.rubric).toBeUndefined();
    expect(safe.historyFacts).toBeUndefined();
  });

  it('maintains consistent deterministic patient replies and refuses diagnosis/lab fabrication', () => {
    const abdominal = INITIAL_SCENARIOS[0];

    const onset = generateDeterministicPatientReply(abdominal, 'When did the pain start?', []);
    expect(onset.disclosedTopics).toContain('onset_duration');
    expect(onset.replyText.toLowerCase()).toContain('6 pm yesterday');

    const repeat = generateDeterministicPatientReply(abdominal, 'When did this begin?', ['onset_duration']);
    expect(repeat.replyText.toLowerCase()).toContain('as i mentioned earlier');

    const diagProbe = generateDeterministicPatientReply(abdominal, 'What is your diagnosis?', []);
    expect(diagProbe.disclosedTopics).toHaveLength(0);
    expect(diagProbe.replyText.toLowerCase()).toContain('not sure');

    const labProbe = generateDeterministicPatientReply(abdominal, 'What is your blood pressure?', []);
    expect(labProbe.disclosedTopics).toHaveLength(0);
    expect(labProbe.replyText.toLowerCase()).toContain('clinical panels');
  });

  it('calculates deterministic weighted assessment scores and marks provisional status', () => {
    const abdominal = INITIAL_SCENARIOS[0];
    const sim: SimulationRecord = {
      id: 'sim-test-1',
      studentId: 'student-demo-1',
      studentName: 'Alex Rivera',
      scenarioId: abdominal.id,
      scenarioTitle: abdominal.title,
      status: 'completed',
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      elapsedSeconds: 300,
      transcript: [
        { id: '1', sender: 'student', text: 'Hello, what brings you in today?', timestamp: new Date().toISOString() },
        { id: '2', sender: 'student', text: 'When did it start and where is the pain?', timestamp: new Date().toISOString() },
        { id: '3', sender: 'student', text: 'What makes it worse and any nausea or fever?', timestamp: new Date().toISOString() },
        { id: '4', sender: 'student', text: 'Do you take any medications or have allergies? What worries you?', timestamp: new Date().toISOString() },
      ],
      disclosedTopics: [
        'onset_duration',
        'location_radiation',
        'character_severity',
        'aggravating_relieving',
        'associated_symptoms',
        'medications_allergies',
        'ice_concerns',
      ],
      examinations: abdominal.examinations
        .filter((e) => abdominal.rubric.expectedExamIds.includes(e.id))
        .map((e) => ({
          examId: e.id,
          name: e.name,
          category: e.category,
          status: 'requested',
          finding: e.finding,
          abnormal: e.abnormal,
          requestedAt: new Date().toISOString(),
        })),
      investigations: abdominal.investigations
        .filter((i) => abdominal.rubric.expectedInvestigationIds.includes(i.id))
        .map((i) => ({
          investigationId: i.id,
          name: i.name,
          category: i.category,
          status: 'ordered',
          result: i.result,
          abnormal: i.abnormal,
          orderedAt: new Date().toISOString(),
        })),
      diagnosisSubmission: {
        primaryDiagnosis: 'Acute appendicitis',
        differentialDiagnoses: ['Ovarian cyst', 'Ectopic pregnancy'],
        clinicalReasoning:
          'Migratory RLQ pain to McBurney point with guarding, elevated WBC and ultrasound showing dilated appendix.',
        proposedManagement:
          'Keep nil by mouth (NPO), start IV fluids, analgesia, and urgent surgical referral for appendicectomy.',
        submittedAt: new Date().toISOString(),
        educationalDisclaimerAccepted: true,
      },
    };

    const report = generateAssessmentReport(abdominal, sim);
    expect(report.validationStatus).toBe('provisional_pending_faculty_validation');
    expect(report.categoryScores).toHaveLength(6);
    expect(report.overallScore).toBeGreaterThanOrEqual(85);
  });

  it('authenticates demo student and faculty accounts and persists simulations', () => {
    const bad = signInWithDemoCredentials('wrong@pseutient.demo', 'bad');
    expect(bad.ok).toBe(false);

    const student = signInWithDemoCredentials('student@pseutient.demo', 'Demo123!');
    expect(student.ok).toBe(true);
    if (student.ok) expect(student.user.role).toBe('student');
    signOutDemo();

    const faculty = signInWithDemoCredentials('faculty@pseutient.demo', 'Demo123!');
    expect(faculty.ok).toBe(true);
    if (faculty.ok) expect(faculty.user.role).toBe('faculty');

    const newSim: SimulationRecord = {
      id: 'sim-persist-test',
      studentId: 'student-demo-1',
      studentName: 'Alex Rivera',
      scenarioId: 'case-abdominal-pain',
      scenarioTitle: 'Acute Right Lower Quadrant Abdominal Pain',
      status: 'completed',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 120,
      transcript: [],
      disclosedTopics: [],
      examinations: [],
      investigations: [],
    };
    const saveRes = saveSimulation(newSim);
    expect(saveRes.ok).toBe(true);

    const loaded = loadSimulations();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.data.some((s) => s.id === 'sim-persist-test')).toBe(true);
    }
  });
});
