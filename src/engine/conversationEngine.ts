import type { ClinicalScenario, HistoryFact, HistoryTopicId, TranscriptMessage } from '../types/domain';

export interface PatientReplyResult {
  replyText: string;
  disclosedTopics: HistoryTopicId[];
  source: 'deterministic' | 'llm';
}

const TOPIC_PATTERNS: { topic: HistoryTopicId; patterns: RegExp[] }[] = [
  {
    topic: 'onset_duration',
    patterns: [
      /\b(when|start|began|begin|onset|how long|since when|duration|sudden|gradual|timeline|before|migrat|shift)\b/i,
    ],
  },
  {
    topic: 'location_radiation',
    patterns: [
      /\b(where|location|side|radiat|spread|move|point|which part|back|shoulder|flank|temple|eye|chest|vision|blur|tingl)\b/i,
    ],
  },
  {
    topic: 'character_severity',
    patterns: [
      /\b(feel like|character|sharp|dull|ache|throb|pounding|burn|constant|come and go|how bad|sever|scale|10|out of ten|weight|litres|how much|speak|sentence)\b/i,
    ],
  },
  {
    topic: 'aggravating_relieving',
    patterns: [
      /\b(worse|better|aggravat|reliev|help|trigger|cough|walk|move|moving|lying|rest|light|noise|sound|dark|inhaler|paracetamol|sleep|nocturia|night)\b/i,
    ],
  },
  {
    topic: 'associated_symptoms',
    patterns: [
      /\b(other symptom|associated|nausea|vomit|fever|chill|rigor|diarrh|constipat|appetite|eat|urin|pee|burn|dysuria|period|menstrual|pregnant|cough|sputum|blood|weakness|neck|stiff|rash|swelling|thirst)\b/i,
    ],
  },
  {
    topic: 'past_medical',
    patterns: [
      /\b(past medical|medical history|previous|before|condition|illness|surger|operation|hospital|chronic|childhood|asthma|hypertension|blood pressure|diagnos)\b/i,
    ],
  },
  {
    topic: 'medications_allergies',
    patterns: [
      /\b(medic|drug|tablet|pill|prescription|inhaler|take anything|allerg|reaction|penicillin|ramipril|ibuprofen|salbutamol)\b/i,
    ],
  },
  {
    topic: 'family_social',
    patterns: [
      /\b(family|mother|father|mum|dad|parent|sister|brother|smok|alcohol|drink|vap|work|job|occupation|home|live|stress)\b/i,
    ],
  },
  {
    topic: 'ice_concerns',
    patterns: [
      /\b(worr|concern|expect|hope|think it is|idea|afraid|scared|bothering you most|anything else you want)\b/i,
    ],
  },
  {
    topic: 'chief_complaint',
    patterns: [
      /\b(what brings you|how can i help|what happened|tell me about|main problem|chief complaint|what is wrong|feeling today)\b/i,
    ],
  },
];

const DIAGNOSIS_PROBE_REGEX = /\b(what is your diagnosis|tell me the diagnosis|do you have appendicitis|is it migraine|is it diabetes|what do you have)\b/i;
const EXAM_LAB_PROBE_REGEX = /\b(what are your vitals|blood pressure|temperature|heart rate|blood test|x-ray|ultrasound|ecg|lab result|urine test)\b/i;
const GREETING_REGEX = /^\s*(hi|hello|good morning|good afternoon|good evening|hey|greetings|nice to meet|my name is)\b/i;
const EMPATHY_REGEX = /\b(sorry to hear|must be|understand|sound[s]? painful|sound[s]? awful|take your time|here to help|don't worry|reassure)\b/i;

function findFact(scenario: ClinicalScenario, topic: HistoryTopicId): HistoryFact | undefined {
  return scenario.historyFacts.find((f) => f.topic === topic);
}

export function generateDeterministicPatientReply(
  scenario: ClinicalScenario,
  studentMessage: string,
  alreadyDisclosed: HistoryTopicId[]
): PatientReplyResult {
  const trimmed = studentMessage.trim();

  if (!trimmed) {
    return {
      replyText: 'I am listening, doctor. What would you like to ask me?',
      disclosedTopics: [],
      source: 'deterministic',
    };
  }

  // Prevent the patient from giving away the diagnosis directly
  if (DIAGNOSIS_PROBE_REGEX.test(trimmed)) {
    return {
      replyText:
        'I am not sure, doctor—that is why I came to see you. I can tell you more about my symptoms or history if that helps.',
      disclosedTopics: [],
      source: 'deterministic',
    };
  }

  // Prevent the patient from fabricating exam or lab results in chat
  if (EXAM_LAB_PROBE_REGEX.test(trimmed)) {
    return {
      replyText:
        'I do not have those numbers myself, doctor. You can check my vital signs, examine me, or order tests using the clinical panels on the right.',
      disclosedTopics: [],
      source: 'deterministic',
    };
  }

  // Match all relevant history topics in the student's question
  const matchedTopics: HistoryTopicId[] = [];
  for (const entry of TOPIC_PATTERNS) {
    if (entry.patterns.some((re) => re.test(trimmed))) {
      matchedTopics.push(entry.topic);
    }
  }

  // Limit to at most 2 topics per turn so progressive disclosure stays natural
  const selectedTopics = matchedTopics.slice(0, 2);

  if (selectedTopics.length > 0) {
    const parts: string[] = [];
    const newlyDisclosed: HistoryTopicId[] = [];

    if (EMPATHY_REGEX.test(trimmed)) {
      parts.push('Thank you for asking so kindly, doctor.');
    }

    for (const topic of selectedTopics) {
      const fact = findFact(scenario, topic);
      if (fact) {
        if (alreadyDisclosed.includes(topic)) {
          parts.push(`As I mentioned earlier, ${fact.patientResponse.charAt(0).toLowerCase()}${fact.patientResponse.slice(1)}`);
        } else {
          parts.push(fact.patientResponse);
        }
        newlyDisclosed.push(topic);
      }
    }

    if (parts.length > 0) {
      return {
        replyText: parts.join(' '),
        disclosedTopics: newlyDisclosed,
        source: 'deterministic',
      };
    }
  }

  // Pure greeting or rapport statement
  if (GREETING_REGEX.test(trimmed) || EMPATHY_REGEX.test(trimmed)) {
    return {
      replyText: `Hello doctor, thank you. ${scenario.chiefComplaint} Where would you like to start?`,
      disclosedTopics: ['chief_complaint'],
      source: 'deterministic',
    };
  }

  // Sensible fallback for unclear or off-topic questions
  return {
    replyText:
      'I am not quite sure how to answer that, doctor. Could you ask me more specifically about my symptoms, medical history, medications, or what is worrying me?',
    disclosedTopics: [],
    source: 'deterministic',
  };
}

/**
 * Generates a patient reply, using an optional server-side LLM proxy if configured
 * via VITE_LLM_PROXY_URL, and falling back deterministically if absent or failing.
 */
export async function getPatientReply(
  scenario: ClinicalScenario,
  studentMessage: string,
  transcript: TranscriptMessage[],
  alreadyDisclosed: HistoryTopicId[]
): Promise<PatientReplyResult> {
  const proxyUrl = import.meta.env.VITE_LLM_PROXY_URL as string | undefined;

  if (proxyUrl && proxyUrl.trim().length > 0) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          scenarioId: scenario.id,
          patientName: scenario.patient.name,
          studentMessage,
          alreadyDisclosed,
          recentTranscript: transcript.slice(-8),
        }),
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = (await response.json()) as Partial<PatientReplyResult>;
        if (typeof data.replyText === 'string' && data.replyText.trim().length > 0) {
          return {
            replyText: data.replyText.trim(),
            disclosedTopics: Array.isArray(data.disclosedTopics) ? data.disclosedTopics : [],
            source: 'llm',
          };
        }
      }
    } catch {
      // Graceful degradation to deterministic engine
    }
  }

  return generateDeterministicPatientReply(scenario, studentMessage, alreadyDisclosed);
}
