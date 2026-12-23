import type {
  AgentTraceStep,
  CandidateRecord,
  ConsistencyCheckResult,
  EducationEntry,
  ExperienceEntry,
  JobRecord,
  ScreeningRecord,
} from "../types";

export interface ExtractedResumeResponse {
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
  rawTextExcerpt: string;
  extractionConfidence: number;
  sourceFileName: string;
  parserEngine: string;
}

export async function extractResumeFile(file: File): Promise<ExtractedResumeResponse> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/extract-resume", {
    method: "POST",
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to parse resume file.");
  }
  return data as ExtractedResumeResponse;
}

export async function extractResumeText(
  text: string,
  fileName = "pasted_resume.txt"
): Promise<ExtractedResumeResponse> {
  const res = await fetch("/api/extract-resume", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, fileName }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to parse resume text.");
  }
  return data as ExtractedResumeResponse;
}

export type StreamedScreeningResult = Omit<ScreeningRecord, "id" | "ownerId" | "jobId" | "candidateId" | "createdAt">;

export async function runScreeningPipeline(
  candidate: CandidateRecord,
  job: JobRecord,
  blindMode: boolean,
  callbacks: {
    onNodeStart: (nodeId: string, label: string) => void;
    onNodeComplete: (step: AgentTraceStep) => void;
  }
): Promise<StreamedScreeningResult> {
  const res = await fetch("/api/screen-candidate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      candidate: {
        id: candidate.id,
        fullName: candidate.fullName,
        email: candidate.email,
        phone: candidate.phone,
        location: candidate.location,
        summary: candidate.summary,
        skills: candidate.skills,
        experience: candidate.experience,
        education: candidate.education,
        certifications: candidate.certifications,
        totalYearsExperience: candidate.totalYearsExperience,
      },
      job: {
        id: job.id,
        title: job.title,
        department: job.department,
        location: job.location,
        experienceYears: job.experienceYears,
        description: job.description,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        rubricWeights: job.rubricWeights,
      },
      blindMode,
    }),
  });

  if (!res.ok || !res.body) {
    const text = await res.text();
    let msg = "Screening pipeline failed.";
    try {
      const parsed = JSON.parse(text);
      if (parsed.error) msg = parsed.error;
    } catch {
      if (text) msg = text;
    }
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalResult: StreamedScreeningResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() || "";

    for (const block of blocks) {
      const lines = block.split("\n");
      let eventName = "";
      let dataStr = "";
      for (const line of lines) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        if (line.startsWith("data:")) dataStr += line.slice(5).trim();
      }
      if (!eventName || !dataStr) continue;
      const payload = JSON.parse(dataStr);

      if (eventName === "node_start") {
        callbacks.onNodeStart(payload.nodeId, payload.label);
      } else if (eventName === "node_complete") {
        callbacks.onNodeComplete(payload as AgentTraceStep);
      } else if (eventName === "complete") {
        finalResult = payload as StreamedScreeningResult;
      } else if (eventName === "error") {
        throw new Error(payload.message || "Screening agent error.");
      }
    }
  }

  if (!finalResult) {
    throw new Error("Screening stream closed before returning final results.");
  }
  return finalResult;
}

export async function runConsistencyCheck(
  candidate: CandidateRecord,
  job: JobRecord,
  blindMode: boolean
): Promise<ConsistencyCheckResult> {
  const res = await fetch("/api/consistency-check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      candidate: {
        id: candidate.id,
        fullName: candidate.fullName,
        email: candidate.email,
        phone: candidate.phone,
        location: candidate.location,
        summary: candidate.summary,
        skills: candidate.skills,
        experience: candidate.experience,
        education: candidate.education,
        certifications: candidate.certifications,
        totalYearsExperience: candidate.totalYearsExperience,
      },
      job: {
        id: job.id,
        title: job.title,
        department: job.department,
        location: job.location,
        experienceYears: job.experienceYears,
        description: job.description,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        rubricWeights: job.rubricWeights,
      },
      blindMode,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Consistency evaluation failed.");
  }
  return data as ConsistencyCheckResult;
}
