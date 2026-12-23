import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { FIELD_LIMITS } from "../types";
import type {
  AgentTraceStep,
  CandidateRecord,
  DimensionScores,
  EducationEntry,
  ExperienceEntry,
  HumanDecision,
  JobRecord,
  JobStatus,
  RecommendationTier,
  RubricWeights,
  ScreeningRecord,
} from "../types";

export async function upsertUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}) {
  const path = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);
  const safeName = (user.displayName || user.email?.split("@")[0] || "Recruiter").slice(0, 120);
  const safeEmail = (user.email || "user@example.com").slice(0, 160);
  const safePhoto = (user.photoURL || "").slice(0, 500);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: safeName,
        email: safeEmail,
        photoURL: safePhoto,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: safeName,
        email: safeEmail,
        photoURL: safePhoto,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchWorkspaceData(uid: string): Promise<{
  jobs: JobRecord[];
  candidates: CandidateRecord[];
  screenings: ScreeningRecord[];
}> {
  try {
    const [jobsSnap, candSnap, screenSnap] = await Promise.all([
      getDocs(query(collection(db, "jobs"), where("ownerId", "==", uid), limit(50))),
      getDocs(query(collection(db, "candidates"), where("ownerId", "==", uid), limit(100))),
      getDocs(query(collection(db, "screenings"), where("ownerId", "==", uid), limit(150))),
    ]);

    const jobs = jobsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as JobRecord));
    const candidates = candSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CandidateRecord));
    const screenings = screenSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ScreeningRecord));

    const toMs = (t?: { toMillis?: () => number }) => (t && typeof t.toMillis === "function" ? t.toMillis() : 0);
    jobs.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    candidates.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    screenings.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));

    return { jobs, candidates, screenings };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "jobs|candidates|screenings");
  }
}

export interface JobInput {
  title: string;
  department: string;
  location: string;
  experienceYears: number;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
  rubricWeights: RubricWeights;
  status: JobStatus;
}

function normalizeWeights(w: RubricWeights): RubricWeights {
  const s = Math.max(0, Math.round(Number(w.skills) || 0));
  const e = Math.max(0, Math.round(Number(w.experience) || 0));
  const ed = Math.max(0, Math.round(Number(w.education) || 0));
  const d = Math.max(0, Math.round(Number(w.domain) || 0));
  const sum = s + e + ed + d;
  if (sum === 100) return { skills: s, experience: e, education: ed, domain: d };
  if (sum === 0) return { skills: 40, experience: 30, education: 15, domain: 15 };
  const ns = Math.round((s / sum) * 100);
  const ne = Math.round((e / sum) * 100);
  const ned = Math.round((ed / sum) * 100);
  const nd = 100 - ns - ne - ned;
  return { skills: ns, experience: ne, education: ned, domain: Math.max(0, nd) };
}

function sanitizeStrings(list: string[], maxItems: number, maxLen = 80): string[] {
  return list
    .map((s) => s.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export async function createJob(uid: string, input: JobInput): Promise<JobRecord> {
  const id = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `jobs/${id}`;
  const payload = {
    ownerId: uid,
    title: input.title.trim().slice(0, FIELD_LIMITS.titleMax),
    department: input.department.trim().slice(0, FIELD_LIMITS.departmentMax),
    location: input.location.trim().slice(0, FIELD_LIMITS.locationMax),
    experienceYears: Math.max(0, Math.min(30, Number(input.experienceYears) || 0)),
    description: input.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
    requiredSkills: sanitizeStrings(input.requiredSkills, FIELD_LIMITS.requiredSkillsMax),
    preferredSkills: sanitizeStrings(input.preferredSkills, FIELD_LIMITS.requiredSkillsMax),
    rubricWeights: normalizeWeights(input.rubricWeights),
    status: input.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "jobs", id), payload);
    return { id, ...payload } as unknown as JobRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateJob(jobId: string, input: JobInput): Promise<void> {
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, "jobs", jobId), {
      title: input.title.trim().slice(0, FIELD_LIMITS.titleMax),
      department: input.department.trim().slice(0, FIELD_LIMITS.departmentMax),
      location: input.location.trim().slice(0, FIELD_LIMITS.locationMax),
      experienceYears: Math.max(0, Math.min(30, Number(input.experienceYears) || 0)),
      description: input.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
      requiredSkills: sanitizeStrings(input.requiredSkills, FIELD_LIMITS.requiredSkillsMax),
      preferredSkills: sanitizeStrings(input.preferredSkills, FIELD_LIMITS.requiredSkillsMax),
      rubricWeights: normalizeWeights(input.rubricWeights),
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteJob(jobId: string): Promise<void> {
  const path = `jobs/${jobId}`;
  try {
    await deleteDoc(doc(db, "jobs", jobId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface CandidateCreateInput {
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
}

export async function createCandidate(uid: string, input: CandidateCreateInput): Promise<CandidateRecord> {
  const id = `cand_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `candidates/${id}`;
  const payload = {
    ownerId: uid,
    jobId: input.jobId,
    fullName: (input.fullName || "Unnamed Candidate").trim().slice(0, 120),
    email: (input.email || "").trim().slice(0, 160),
    phone: (input.phone || "").trim().slice(0, 50),
    location: (input.location || "").trim().slice(0, 120),
    summary: (input.summary || "").trim().slice(0, FIELD_LIMITS.summaryMax),
    skills: sanitizeStrings(input.skills, FIELD_LIMITS.skillsMax),
    experience: input.experience.slice(0, 10).map((e) => ({
      role: String(e.role || "").slice(0, 120),
      company: String(e.company || "").slice(0, 120),
      duration: String(e.duration || "").slice(0, 80),
      highlights: sanitizeStrings(e.highlights || [], 6, 300),
    })),
    education: input.education.slice(0, 8).map((e) => ({
      degree: String(e.degree || "").slice(0, 160),
      institution: String(e.institution || "").slice(0, 160),
      year: String(e.year || "").slice(0, 40),
    })),
    certifications: sanitizeStrings(input.certifications, 15, 120),
    totalYearsExperience: Math.max(0, Math.min(60, Number(input.totalYearsExperience) || 0)),
    sourceFileName: (input.sourceFileName || "resume").slice(0, 180),
    parserEngine: (input.parserEngine || "Gemini Parser").slice(0, 120),
    rawTextExcerpt: (input.rawTextExcerpt || "").slice(0, FIELD_LIMITS.rawTextMax),
    extractionConfidence: Math.max(0, Math.min(100, Math.round(Number(input.extractionConfidence) || 0))),
    humanDecision: "pending" as HumanDecision,
    recruiterNotes: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "candidates", id), payload);
    return { id, ...payload } as unknown as CandidateRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCandidateDecision(
  candidateId: string,
  humanDecision: HumanDecision,
  recruiterNotes: string
): Promise<void> {
  const path = `candidates/${candidateId}`;
  try {
    await updateDoc(doc(db, "candidates", candidateId), {
      humanDecision,
      recruiterNotes: recruiterNotes.slice(0, FIELD_LIMITS.recruiterNotesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCandidate(candidateId: string): Promise<void> {
  const path = `candidates/${candidateId}`;
  try {
    await deleteDoc(doc(db, "candidates", candidateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface ScreeningCreateInput {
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
}

export async function createScreening(uid: string, input: ScreeningCreateInput): Promise<ScreeningRecord> {
  const id = `scr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `screenings/${id}`;
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

  const payload = {
    ownerId: uid,
    jobId: input.jobId,
    candidateId: input.candidateId,
    overallScore: clamp(input.overallScore),
    recommendation: input.recommendation,
    dimensionScores: {
      skills: clamp(input.dimensionScores.skills),
      experience: clamp(input.dimensionScores.experience),
      education: clamp(input.dimensionScores.education),
      domain: clamp(input.dimensionScores.domain),
    },
    matchedSkills: sanitizeStrings(input.matchedSkills, 25),
    transferableSkills: sanitizeStrings(input.transferableSkills, 20),
    missingSkills: sanitizeStrings(input.missingSkills, 20),
    strengths: sanitizeStrings(input.strengths, 6, 260),
    gaps: sanitizeStrings(input.gaps, 6, 260),
    rationale: (input.rationale || "No rationale provided.").slice(0, 1800),
    biasAuditNotes: (input.biasAuditNotes || "").slice(0, 1200),
    interviewQuestions: sanitizeStrings(input.interviewQuestions, 6, 300),
    agentTrace: input.agentTrace.slice(0, 10),
    modelUsed: (input.modelUsed || "gemini-helium").slice(0, 80),
    blindMode: Boolean(input.blindMode),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "screenings", id), payload);
    return { id, ...payload } as unknown as ScreeningRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteScreening(screeningId: string): Promise<void> {
  const path = `screenings/${screeningId}`;
  try {
    await deleteDoc(doc(db, "screenings", screeningId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
