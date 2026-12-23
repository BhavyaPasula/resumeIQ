import type { Timestamp } from "firebase/firestore";

export type JobStatus = "active" | "paused" | "archived";
export type HumanDecision = "pending" | "shortlisted" | "hold" | "rejected";
export type RecommendationTier =
  | "Strong Match"
  | "Potential Match"
  | "Needs Review"
  | "Not Recommended";

export interface RubricWeights {
  skills: number;
  experience: number;
  education: number;
  domain: number;
}

export interface JobRecord {
  id: string;
  ownerId: string;
  title: string;
  department: string;
  location: string;
  experienceYears: number;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
  rubricWeights: RubricWeights;
  status: JobStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ExperienceEntry {
  role: string;
  company: string;
  duration: string;
  highlights: string[];
}

export interface EducationEntry {
  degree: string;
  institution: string;
  year: string;
}

export interface CandidateRecord {
  id: string;
  ownerId: string;
  jobId: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string[];
  experience: ExperienceEntry[];
  education: EducationEntry[];
  certifications: string[];
  totalYearsExperience: number;
  sourceFileName: string;
  parserEngine: string;
  rawTextExcerpt: string;
  extractionConfidence: number;
  humanDecision: HumanDecision;
  recruiterNotes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AgentTraceStep {
  nodeId: string;
  label: string;
  status: "pending" | "running" | "completed" | "error";
  durationMs: number;
  summary: string;
}

export interface DimensionScores {
  skills: number;
  experience: number;
  education: number;
  domain: number;
}

export interface ScreeningRecord {
  id: string;
  ownerId: string;
  jobId: string;
  candidateId: string;
  overallScore: number;
  recommendation: RecommendationTier;
  dimensionScores: DimensionScores;
  matchedSkills: string[];
  transferableSkills: string[];
  missingSkills: string[];
  strengths: string[];
  gaps: string[];
  rationale: string;
  biasAuditNotes: string;
  interviewQuestions: string[];
  agentTrace: AgentTraceStep[];
  modelUsed: string;
  blindMode: boolean;
  createdAt?: Timestamp;
}

export interface ConsistencyCheckResult {
  passA: DimensionScores & {
    overallScore: number;
    recommendation: RecommendationTier;
    briefNote: string;
  };
  passB: DimensionScores & {
    overallScore: number;
    recommendation: RecommendationTier;
    briefNote: string;
  };
  scoreDelta: number;
  tierAgreement: boolean;
  reliabilityBand: string;
  dimensionDeltas: DimensionScores;
  modelUsed: string;
  checkedAt: string;
}

export type AppView = "overview" | "jobs" | "candidates" | "compare" | "lab";

// Shared validation bounds synced verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  idRegex: /^[a-zA-Z0-9_-]+$/,
  titleMax: 160,
  departmentMax: 120,
  locationMax: 120,
  descriptionMax: 10000,
  summaryMax: 1500,
  rawTextMax: 6000,
  recruiterNotesMax: 2000,
  skillsMax: 35,
  requiredSkillsMax: 30,
} as const;
