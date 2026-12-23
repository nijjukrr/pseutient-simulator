import type {
  AssessmentReport,
  CategoryScore,
  ClinicalScenario,
  SimulationRecord,
} from '../types/domain';

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function generateAssessmentReport(
  scenario: ClinicalScenario,
  simulation: SimulationRecord
): AssessmentReport {
  const { rubric } = scenario;
  const studentMessages = simulation.transcript.filter((m) => m.sender === 'student');
  const disclosedSet = new Set(simulation.disclosedTopics);

  // 1. Medical history collection (20%)
  const expectedTopics = rubric.expectedHistoryTopics;
  const coveredTopics = expectedTopics.filter((t) => disclosedSet.has(t));
  const missedTopics = expectedTopics.filter((t) => !disclosedSet.has(t));

  const topicLabels = new Map(scenario.historyFacts.map((f) => [f.topic, f.label]));
  const historyScore =
    expectedTopics.length > 0
      ? clampScore((coveredTopics.length / expectedTopics.length) * 100)
      : 100;

  const historyCategory: CategoryScore = {
    category: 'Medical history collection',
    weight: 0.2,
    score: historyScore,
    weightedContribution: Number((historyScore * 0.2).toFixed(1)),
    rationale: `Elicited ${coveredTopics.length} of ${expectedTopics.length} expected history domains.`,
    metCriteria: coveredTopics.map((t) => topicLabels.get(t) ?? t),
    missedCriteria: missedTopics.map((t) => topicLabels.get(t) ?? t),
  };

  // 2. Patient communication (15%) — observable criteria
  const allStudentText = studentMessages.map((m) => m.text).join(' ');
  const hasGreeting = /\b(hello|hi|good morning|good afternoon|good evening|my name is)\b/i.test(
    studentMessages[0]?.text ?? ''
  );
  const hasEmpathyOrIce =
    disclosedSet.has('ice_concerns') ||
    /\b(sorry|understand|worr|concern|feel|painful|comfort)\b/i.test(allStudentText);
  const hasSufficientTurns = studentMessages.length >= 4;
  const hasOpenQuestion = /\b(tell me|what|how|when|describe|explain)\b/i.test(allStudentText);

  const commCriteria = [
    { label: 'Opened consultation with greeting/introduction', met: hasGreeting },
    { label: 'Used open-ended history questions', met: hasOpenQuestion },
    { label: 'Conducted structured multi-turn inquiry (4+ questions)', met: hasSufficientTurns },
    { label: 'Explored patient concerns or used empathetic phrasing', met: hasEmpathyOrIce },
  ];
  const commScore = clampScore(
    (commCriteria.filter((c) => c.met).length / commCriteria.length) * 100
  );

  const commCategory: CategoryScore = {
    category: 'Patient communication',
    weight: 0.15,
    score: commScore,
    weightedContribution: Number((commScore * 0.15).toFixed(1)),
    rationale: `Met ${commCriteria.filter((c) => c.met).length} of ${commCriteria.length} observable communication criteria.`,
    metCriteria: commCriteria.filter((c) => c.met).map((c) => c.label),
    missedCriteria: commCriteria.filter((c) => !c.met).map((c) => c.label),
  };

  // 3. Clinical examination (15%)
  const requestedExamIds = new Set(
    simulation.examinations.filter((e) => e.status === 'requested').map((e) => e.examId)
  );
  const expectedExamItems = scenario.examinations.filter((e) => rubric.expectedExamIds.includes(e.id));
  const metExams = expectedExamItems.filter((e) => requestedExamIds.has(e.id));
  const missedExams = expectedExamItems.filter((e) => !requestedExamIds.has(e.id));
  const examScore =
    expectedExamItems.length > 0
      ? clampScore((metExams.length / expectedExamItems.length) * 100)
      : 100;

  const examCategory: CategoryScore = {
    category: 'Clinical examination',
    weight: 0.15,
    score: examScore,
    weightedContribution: Number((examScore * 0.15).toFixed(1)),
    rationale: `Requested ${metExams.length} of ${expectedExamItems.length} expected examination findings.`,
    metCriteria: metExams.map((e) => e.name),
    missedCriteria: missedExams.map((e) => e.name),
  };

  // 4. Investigation selection (15%)
  const orderedInvIds = new Set(
    simulation.investigations.filter((i) => i.status === 'ordered').map((i) => i.investigationId)
  );
  const expectedInvItems = scenario.investigations.filter((i) =>
    rubric.expectedInvestigationIds.includes(i.id)
  );
  const appropriateInvs = expectedInvItems.filter((i) => orderedInvIds.has(i.id));
  const missedInvs = expectedInvItems.filter((i) => !orderedInvIds.has(i.id));
  const unnecessaryOrUnavailable = simulation.investigations.filter(
    (i) => i.status === 'unavailable' || !rubric.expectedInvestigationIds.includes(i.investigationId)
  );

  const rawInvScore =
    expectedInvItems.length > 0
      ? (appropriateInvs.length / expectedInvItems.length) * 100 -
        Math.min(20, unnecessaryOrUnavailable.length * 5)
      : 100;
  const invScore = clampScore(rawInvScore);

  const invCategory: CategoryScore = {
    category: 'Investigation selection',
    weight: 0.15,
    score: invScore,
    weightedContribution: Number((invScore * 0.15).toFixed(1)),
    rationale: `Ordered ${appropriateInvs.length} of ${expectedInvItems.length} expected investigations (${unnecessaryOrUnavailable.length} extra/unavailable).`,
    metCriteria: appropriateInvs.map((i) => i.name),
    missedCriteria: missedInvs.map((i) => i.name),
  };

  // 5. Diagnostic reasoning (20%)
  const submission = simulation.diagnosisSubmission;
  const normPrimary = normalizeText(submission?.primaryDiagnosis ?? '');
  const expectedTargets = [rubric.expectedDiagnosis, ...rubric.acceptableAlternatives].map(
    normalizeText
  );

  const exactOrCloseMatch = expectedTargets.some(
    (target) =>
      normPrimary.length > 0 &&
      (normPrimary === target || normPrimary.includes(target) || target.includes(normPrimary))
  );

  const normReasoning = normalizeText(submission?.clinicalReasoning ?? '');
  const matchedKeywords = rubric.reasoningKeywords.filter((kw) =>
    normReasoning.includes(normalizeText(kw))
  );
  const keywordRatio =
    rubric.reasoningKeywords.length > 0
      ? matchedKeywords.length / rubric.reasoningKeywords.length
      : 0;

  const hasDifferentials = (submission?.differentialDiagnoses.length ?? 0) >= 2;
  const diagScore = clampScore(
    (exactOrCloseMatch ? 55 : normPrimary.length > 0 ? 15 : 0) +
      keywordRatio * 30 +
      (hasDifferentials ? 15 : (submission?.differentialDiagnoses.length ?? 0) * 7)
  );

  const diagMet: string[] = [];
  const diagMissed: string[] = [];
  if (exactOrCloseMatch) diagMet.push(`Primary diagnosis aligns with "${rubric.expectedDiagnosis}"`);
  else diagMissed.push(`Expected primary diagnosis: "${rubric.expectedDiagnosis}"`);

  if (hasDifferentials) diagMet.push('Provided at least 2 differential diagnoses');
  else diagMissed.push('Include at least 2 relevant differential diagnoses');

  if (keywordRatio >= 0.4) diagMet.push('Supported diagnosis with key clinical findings');
  else diagMissed.push('Link clinical reasoning explicitly to history, exam, and investigation findings');

  const diagCategory: CategoryScore = {
    category: 'Diagnostic reasoning',
    weight: 0.2,
    score: diagScore,
    weightedContribution: Number((diagScore * 0.2).toFixed(1)),
    rationale: exactOrCloseMatch
      ? `Primary diagnosis matched expected target with ${matchedKeywords.length}/${rubric.reasoningKeywords.length} key reasoning concepts.`
      : `Primary diagnosis did not match "${rubric.expectedDiagnosis}".`,
    metCriteria: diagMet,
    missedCriteria: diagMissed,
  };

  // 6. Proposed management plan (15%)
  const normMgmt = normalizeText(submission?.proposedManagement ?? '');
  const metMgmt = rubric.managementCriteria.filter((c) =>
    c.keywords.some((kw) => normMgmt.includes(normalizeText(kw)))
  );
  const missedMgmt = rubric.managementCriteria.filter(
    (c) => !c.keywords.some((kw) => normMgmt.includes(normalizeText(kw)))
  );
  const mgmtScore =
    rubric.managementCriteria.length > 0
      ? clampScore((metMgmt.length / rubric.managementCriteria.length) * 100)
      : normMgmt.length > 20
        ? 80
        : 0;

  const mgmtCategory: CategoryScore = {
    category: 'Proposed management plan',
    weight: 0.15,
    score: mgmtScore,
    weightedContribution: Number((mgmtScore * 0.15).toFixed(1)),
    rationale: `Addressed ${metMgmt.length} of ${rubric.managementCriteria.length} core management considerations.`,
    metCriteria: metMgmt.map((m) => m.label),
    missedCriteria: missedMgmt.map((m) => m.label),
  };

  const categoryScores = [
    historyCategory,
    commCategory,
    examCategory,
    invCategory,
    diagCategory,
    mgmtCategory,
  ];

  const overallScore = clampScore(
    categoryScores.reduce((sum, c) => sum + c.weightedContribution, 0)
  );

  const strengths = categoryScores
    .filter((c) => c.score >= 70)
    .map((c) => `${c.category} (${c.score}/100): ${c.rationale}`);

  const areasForImprovement = categoryScores
    .filter((c) => c.score < 70)
    .map((c) => `${c.category} (${c.score}/100): ${c.missedCriteria[0] ?? c.rationale}`);

  return {
    simulationId: simulation.id,
    scenarioId: scenario.id,
    generatedAt: new Date().toISOString(),
    overallScore,
    validationStatus: 'provisional_pending_faculty_validation',
    categoryScores,
    strengths:
      strengths.length > 0
        ? strengths
        : ['Completed the full consultation workflow from history to management submission.'],
    areasForImprovement:
      areasForImprovement.length > 0
        ? areasForImprovement
        : ['Continue refining diagnostic justification and targeted investigation stewardship.'],
    missedHistoryPoints: historyCategory.missedCriteria,
    unrequestedExaminations: examCategory.missedCriteria,
    investigationFeedback: {
      appropriate: appropriateInvs.map((i) => i.name),
      missedExpected: missedInvs.map((i) => i.name),
      unnecessaryOrUnavailable: unnecessaryOrUnavailable.map((i) => i.name),
    },
    diagnosticReasoningFeedback: exactOrCloseMatch
      ? `Your primary diagnosis ("${submission?.primaryDiagnosis}") aligns with the expected condition (${rubric.expectedDiagnosis}). ${
          keywordRatio >= 0.4
            ? 'You justified this well using case findings.'
            : 'Strengthen your written justification by citing specific positive/negative findings.'
        }`
      : `Your submitted primary diagnosis ("${submission?.primaryDiagnosis || 'None'}") differs from the expected diagnosis (${rubric.expectedDiagnosis}). Review the key differentiating features and investigation results.`,
    learningPoints: rubric.learningPoints,
  };
}
