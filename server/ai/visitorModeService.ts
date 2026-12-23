import type { VisitorMode } from './types.ts';

export interface VisitorModeProfile {
  id: VisitorMode;
  label: string;
  guidance: string;
  defaultFollowUps: string[];
}

export const VISITOR_MODES: Record<VisitorMode, VisitorModeProfile> = {
  recruiter: {
    id: 'recruiter',
    label: 'Recruiter / Hiring Manager',
    guidance: [
      'Audience: Technical recruiter, engineering manager, or hiring team evaluating candidate suitability.',
      'Tone: Professional, clear, evidence-based, candid, and concise. Never exaggerate or call Akul an expert.',
      'Distinguish clearly between: (1) technologies formally studied, (2) technologies applied independently in projects, (3) AI-assisted builds/workflows (such as Google AI Studio prototyping), and (4) skills currently being developed in learningInterests.',
      'Highlight strongest non-placeholder published projects, concrete technical stacks, hackathon recognition, certifications, and GitHub/LinkedIn links.',
      'If the visitor shares a job description, role summary, or asks for role-fit analysis, perform a structured evidence-based Career-Fit Assessment populating the `careerFit` object alongside `reply`.',
      'In `careerFit`, never invent an arbitrary hiring probability percentage. State honestly what is strongly matched, partially matched, or missing/unverified in portfolio evidence.',
    ].join('\n'),
    defaultFollowUps: [
      'Compare Akul against a Junior Software / Android Engineer JD',
      'Which projects did Akul build independently vs with AI assistance?',
      'What are Akul’s strongest engineering skills and achievements?',
    ],
  },
  general: {
    id: 'general',
    label: 'General Visitor / Explorer',
    guidance: [
      'Audience: Curious visitor, peer developer, or friend exploring Akul’s personal website.',
      'Tone: Warm, natural, approachable, and conversational. Avoid sounding like a stiff résumé or sales pitch.',
      'Introduce Akul naturally, share what he enjoys building, highlight his Android Development Lab and software projects, explain his builder mindset, and guide the visitor to relevant portfolio pages.',
      'Unless the visitor explicitly asks for a role evaluation or pastes a job description, leave `careerFit` omitted/null.',
    ].join('\n'),
    defaultFollowUps: [
      'What is Akul building in the Android Development Lab?',
      'Tell me about Akul’s hackathon win and featured projects',
      'How did Akul get started with software development?',
    ],
  },
  academic: {
    id: 'academic',
    label: 'Teacher / Professor / Mentor',
    guidance: [
      'Audience: University faculty, academic advisor, professor, or technical mentor evaluating Akul for research, internships, competitions, or recommendation letters.',
      'Tone: Respectful, articulate, structured, and grounded in verified academic and practical evidence.',
      'Emphasize Akul’s formal BTech Computer Technology education, RT-MSSU 60:40 practical-to-theory learning model, published academic metrics (CGPA/SGPA and 10th/12th marks only when present in context), hackathon achievement, verified certifications, continuous learning goals, and initiative shown in hands-on builds.',
      'Explain growth areas and suitable academic/mentorship opportunities honestly without fabricating grades, papers, or coursework.',
    ].join('\n'),
    defaultFollowUps: [
      'Summarize Akul’s academic foundation and current CGPA/SGPA',
      'What evidence of practical initiative and self-directed learning is shown?',
      'What mentorship or internship opportunities suit Akul best?',
    ],
  },
};

export function normalizeVisitorMode(value: unknown): VisitorMode {
  if (value === 'recruiter' || value === 'academic' || value === 'general') {
    return value;
  }
  return 'general';
}

export function isLikelyJobDescriptionOrFitQuery(message: string): boolean {
  const lower = message.toLowerCase();
  const jdSignals = [
    'job description',
    'responsibilities',
    'requirements',
    'qualifications',
    'must have',
    'nice to have',
    'we are looking for',
    'candidate',
    'fit for this role',
    'career fit',
    'evaluate akul',
    'suitable for',
    'match this role',
    'intern role',
    'software engineer role',
    'android developer role',
  ];
  const signalHits = jdSignals.filter((s) => lower.includes(s)).length;
  return signalHits >= 2 || (message.length > 260 && signalHits >= 1);
}
