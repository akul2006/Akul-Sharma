export type VisitorMode = 'general' | 'recruiter' | 'academic';

export interface RelatedLink {
  label: string;
  url: string;
  kind: 'page' | 'project' | 'android' | 'external';
}

export interface CareerFitAssessment {
  roleOverview: string;
  alignmentLabel: string;
  indicativeScoreNote: string;
  strongMatches: string[];
  partialMatches: string[];
  missingOrUnverified: string[];
  supportingProjects: string[];
  relevantAchievements: string[];
  suggestedInterviewQuestions: string[];
}

export interface AkulAiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  visitorMode: VisitorMode;
  suggestedQuestions?: string[];
  relatedLinks?: RelatedLink[];
  careerFit?: CareerFitAssessment;
}

export const WELCOME_MESSAGE =
  "Hi! I'm Akul AI, your guide to Akul's portfolio.\n\nYou can ask me about his projects, technical capabilities, academic journey or career opportunities.\n\nWhat would you like to explore?";

export const WELCOME_SUGGESTED_PROMPTS: Array<{
  mode: VisitorMode;
  label: string;
  prompt: string;
}> = [
  {
    mode: 'recruiter',
    label: "I'm here for recruitment or hiring.",
    prompt:
      "I'm evaluating Akul for an engineering opportunity. Summarize his strongest projects, skills, and verified achievements.",
  },
  {
    mode: 'general',
    label: "I'd like to explore Akul's work.",
    prompt:
      "Hi! Introduce Akul, explain what he builds, and highlight his Android Development Lab and software projects.",
  },
  {
    mode: 'academic',
    label: "I'm a teacher, professor or mentor.",
    prompt:
      "Please summarize Akul's academic background, verified performance metrics, hackathon achievements, and learning interests.",
  },
];

export const VISITOR_MODE_OPTIONS: Array<{
  id: VisitorMode;
  shortLabel: string;
  title: string;
}> = [
  { id: 'general', shortLabel: 'Explore', title: 'General Visitor / Discovery' },
  { id: 'recruiter', shortLabel: 'Recruiter', title: 'Recruiter / Hiring Manager' },
  { id: 'academic', shortLabel: 'Academic', title: 'Teacher / Professor / Mentor' },
];
