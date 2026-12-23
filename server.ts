import "dotenv/config";
import express from "express";
import multer from "multer";
import mammoth from "mammoth";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { createServer as createViteServer } from "vite";
import { callStructuredGemini, DEFAULT_MODEL, formatGeminiError } from "./server/gemini.ts";
import { PYTHON_CURRICULUM_REFERENCE } from "./server/pythonReference.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

// Configure in-memory upload handling with strict size and file type guards
const ALLOWED_EXTENSIONS = new Set([".pdf", ".docx", ".txt"]);
const ALLOWED_MIMES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "application/octet-stream",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error("Unsupported file type. Upload a PDF, DOCX, or TXT resume."));
      return;
    }
    cb(null, true);
  },
});

const EXTRACTED_PROFILE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    fullName: { type: "string", description: "Candidate full name." },
    email: { type: "string", description: "Email address if present, else empty string." },
    phone: { type: "string", description: "Phone number if present, else empty string." },
    location: { type: "string", description: "City/Country if present, else empty string." },
    summary: { type: "string", description: "Concise 2-3 sentence professional summary grounded in the resume." },
    skills: {
      type: "array",
      items: { type: "string" },
      description: "Up to 30 technical, domain, and soft skills extracted verbatim or cleanly normalized.",
    },
    experience: {
      type: "array",
      items: {
        type: "object",
        properties: {
          role: { type: "string" },
          company: { type: "string" },
          duration: { type: "string" },
          highlights: { type: "array", items: { type: "string" } },
        },
        required: ["role", "company", "duration", "highlights"],
      },
      description: "Up to 8 chronological work experiences.",
    },
    education: {
      type: "array",
      items: {
        type: "object",
        properties: {
          degree: { type: "string" },
          institution: { type: "string" },
          year: { type: "string" },
        },
        required: ["degree", "institution", "year"],
      },
    },
    certifications: {
      type: "array",
      items: { type: "string" },
    },
    totalYearsExperience: {
      type: "number",
      description: "Estimated total years of relevant professional experience.",
    },
    rawTextExcerpt: {
      type: "string",
      description: "Clean plain-text transcription excerpt of the resume (up to 6000 characters).",
    },
    extractionConfidence: {
      type: "number",
      description: "Confidence score from 0 to 100 based on document clarity and completeness.",
    },
  },
  required: [
    "fullName",
    "email",
    "phone",
    "location",
    "summary",
    "skills",
    "experience",
    "education",
    "certifications",
    "totalYearsExperience",
    "rawTextExcerpt",
    "extractionConfidence",
  ],
};

function sanitizeArray(items: unknown, maxLen: number, maxStrLen: number): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((x) => String(x ?? "").trim().slice(0, maxStrLen))
    .filter(Boolean)
    .slice(0, maxLen);
}

// Health check (never exposes secret values)
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    model: DEFAULT_MODEL,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

// Downloadable Python/LangGraph reference companion for curriculum learners
app.get("/api/python-reference", (_req, res) => {
  res.setHeader("Content-Type", "text/x-python; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="hirewise_pipeline.py"');
  res.send(PYTHON_CURRICULUM_REFERENCE);
});

// Module 2: Resume parsing & structured extraction (PDF via multimodal Gemini, DOCX via mammoth)
app.post("/api/extract-resume", (req, res) => {
  const contentType = req.headers["content-type"] || "";

  const runTextExtraction = async (rawText: string, fileName: string, parserEngine: string) => {
    const trimmed = rawText.trim().slice(0, 35000);
    if (trimmed.length < 40) {
      res.status(400).json({ error: "Resume text is too short to extract a meaningful profile." });
      return;
    }

    const extracted = await callStructuredGemini<Record<string, unknown>>({
      systemInstruction:
        "You are an expert technical recruiter and document parser. Extract structured candidate information strictly from the provided resume text. Never invent credentials, companies, or skills not present in the source. If a contact field is missing, return an empty string.",
      input: `Parse the following resume text (source file: ${fileName}):\n\n${trimmed}`,
      schema: EXTRACTED_PROFILE_SCHEMA,
      thinkingLevel: "low",
    });

    res.json({
      fullName: String(extracted.fullName || "Unnamed Candidate").slice(0, 120),
      email: String(extracted.email || "").slice(0, 160),
      phone: String(extracted.phone || "").slice(0, 50),
      location: String(extracted.location || "").slice(0, 120),
      summary: String(extracted.summary || "").slice(0, 1200),
      skills: sanitizeArray(extracted.skills, 30, 80),
      experience: Array.isArray(extracted.experience)
        ? extracted.experience.slice(0, 8).map((e: Record<string, unknown>) => ({
            role: String(e?.role || "").slice(0, 120),
            company: String(e?.company || "").slice(0, 120),
            duration: String(e?.duration || "").slice(0, 80),
            highlights: sanitizeArray(e?.highlights, 6, 300),
          }))
        : [],
      education: Array.isArray(extracted.education)
        ? extracted.education.slice(0, 6).map((e: Record<string, unknown>) => ({
            degree: String(e?.degree || "").slice(0, 160),
            institution: String(e?.institution || "").slice(0, 160),
            year: String(e?.year || "").slice(0, 40),
          }))
        : [],
      certifications: sanitizeArray(extracted.certifications, 12, 120),
      totalYearsExperience: Math.max(0, Math.min(60, Number(extracted.totalYearsExperience) || 0)),
      rawTextExcerpt: trimmed.slice(0, 6000),
      extractionConfidence: Math.max(0, Math.min(100, Math.round(Number(extracted.extractionConfidence) || 85))),
      sourceFileName: fileName.slice(0, 180),
      parserEngine,
    });
  };

  if (contentType.includes("application/json")) {
    const schema = z.object({
      text: z.string().min(40).max(40000),
      fileName: z.string().max(180).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Provide at least 40 characters of resume text (max 40,000)." });
      return;
    }
    runTextExtraction(
      parsed.data.text,
      parsed.data.fileName || "pasted_resume.txt",
      "Direct Text + Gemini Structured Extraction"
    ).catch((err) => {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    });
    return;
  }

  upload.single("file")(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || "Invalid resume file upload." });
      return;
    }
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "No resume file received. Upload a PDF, DOCX, or TXT file." });
      return;
    }

    const safeName = path.basename(file.originalname || "resume").slice(0, 180);
    const ext = path.extname(safeName).toLowerCase();

    try {
      if (ext === ".docx") {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        await runTextExtraction(
          result.value || "",
          safeName,
          "Mammoth DOCX Parser + Gemini Structured Extraction"
        );
        return;
      }

      if (ext === ".txt") {
        const text = file.buffer.toString("utf-8");
        await runTextExtraction(text, safeName, "Plain Text Parser + Gemini Structured Extraction");
        return;
      }

      if (ext === ".pdf") {
        // Basic PDF magic byte header verification (%PDF-)
        const header = file.buffer.subarray(0, 5).toString("ascii");
        if (!header.startsWith("%PDF-")) {
          res.status(400).json({ error: "The uploaded file is not a valid PDF document." });
          return;
        }

        const base64Pdf = file.buffer.toString("base64");
        const extracted = await callStructuredGemini<Record<string, unknown>>({
          systemInstruction:
            "You are an expert technical recruiter and multimodal PDF resume parser. Read every page of the attached PDF resume carefully and extract structured candidate information strictly from what is printed. Also include a clean plain-text excerpt in rawTextExcerpt (up to 6000 characters). Never fabricate missing credentials or details.",
          input: [
            {
              type: "document",
              mime_type: "application/pdf",
              data: base64Pdf,
            },
            {
              type: "text",
              text: `Extract the structured candidate profile from this PDF resume (${safeName}).`,
            },
          ],
          schema: EXTRACTED_PROFILE_SCHEMA,
          thinkingLevel: "low",
        });

        res.json({
          fullName: String(extracted.fullName || "Unnamed Candidate").slice(0, 120),
          email: String(extracted.email || "").slice(0, 160),
          phone: String(extracted.phone || "").slice(0, 50),
          location: String(extracted.location || "").slice(0, 120),
          summary: String(extracted.summary || "").slice(0, 1200),
          skills: sanitizeArray(extracted.skills, 30, 80),
          experience: Array.isArray(extracted.experience)
            ? extracted.experience.slice(0, 8).map((e: Record<string, unknown>) => ({
                role: String(e?.role || "").slice(0, 120),
                company: String(e?.company || "").slice(0, 120),
                duration: String(e?.duration || "").slice(0, 80),
                highlights: sanitizeArray(e?.highlights, 6, 300),
              }))
            : [],
          education: Array.isArray(extracted.education)
            ? extracted.education.slice(0, 6).map((e: Record<string, unknown>) => ({
                degree: String(e?.degree || "").slice(0, 160),
                institution: String(e?.institution || "").slice(0, 160),
                year: String(e?.year || "").slice(0, 40),
              }))
            : [],
          certifications: sanitizeArray(extracted.certifications, 12, 120),
          totalYearsExperience: Math.max(0, Math.min(60, Number(extracted.totalYearsExperience) || 0)),
          rawTextExcerpt: String(extracted.rawTextExcerpt || "").slice(0, 6000),
          extractionConfidence: Math.max(0, Math.min(100, Math.round(Number(extracted.extractionConfidence) || 88))),
          sourceFileName: safeName,
          parserEngine: "Gemini Multimodal PDF Engine",
        });
        return;
      }

      res.status(400).json({ error: "Unsupported file extension." });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
});

// Shared Zod schemas for Module 3 & 5 screening
const CandidatePayloadSchema = z.object({
  id: z.string().max(128).optional(),
  fullName: z.string().max(120),
  email: z.string().max(160).optional().default(""),
  phone: z.string().max(50).optional().default(""),
  location: z.string().max(120).optional().default(""),
  summary: z.string().max(1500).optional().default(""),
  skills: z.array(z.string().max(80)).max(35),
  experience: z
    .array(
      z.object({
        role: z.string().max(140),
        company: z.string().max(140),
        duration: z.string().max(100),
        highlights: z.array(z.string().max(400)).max(8),
      })
    )
    .max(10),
  education: z
    .array(
      z.object({
        degree: z.string().max(180),
        institution: z.string().max(180),
        year: z.string().max(40),
      })
    )
    .max(8),
  certifications: z.array(z.string().max(140)).max(15).optional().default([]),
  totalYearsExperience: z.number().min(0).max(60),
});

const JobPayloadSchema = z.object({
  id: z.string().max(128).optional(),
  title: z.string().min(2).max(160),
  department: z.string().max(120).optional().default(""),
  location: z.string().max(120).optional().default(""),
  experienceYears: z.number().min(0).max(30),
  description: z.string().min(20).max(10000),
  requiredSkills: z.array(z.string().max(80)).max(30),
  preferredSkills: z.array(z.string().max(80)).max(30).optional().default([]),
  rubricWeights: z.object({
    skills: z.number().min(0).max(100),
    experience: z.number().min(0).max(100),
    education: z.number().min(0).max(100),
    domain: z.number().min(0).max(100),
  }),
});

const ScreenRequestSchema = z.object({
  candidate: CandidatePayloadSchema,
  job: JobPayloadSchema,
  blindMode: z.boolean().optional().default(true),
});

function buildCandidateContext(
  candidate: z.infer<typeof CandidatePayloadSchema>,
  blindMode: boolean
) {
  return {
    candidateLabel: blindMode ? "[REDACTED FOR BLIND SCREENING]" : candidate.fullName,
    location: blindMode ? "[REDACTED]" : candidate.location,
    summary: candidate.summary,
    totalYearsExperience: candidate.totalYearsExperience,
    skills: candidate.skills,
    experience: candidate.experience,
    education: blindMode
      ? candidate.education.map((e) => ({
          degree: e.degree,
          institution: "[INSTITUTION REDACTED]",
          year: "[YEAR REDACTED]",
        }))
      : candidate.education,
    certifications: candidate.certifications,
  };
}

function computeWeightedScore(
  scores: { skills: number; experience: number; education: number; domain: number },
  weights: { skills: number; experience: number; education: number; domain: number }
): number {
  const totalWeight = weights.skills + weights.experience + weights.education + weights.domain;
  if (totalWeight <= 0) {
    return Math.round((scores.skills + scores.experience + scores.education + scores.domain) / 4);
  }
  const weighted =
    (scores.skills * weights.skills +
      scores.experience * weights.experience +
      scores.education * weights.education +
      scores.domain * weights.domain) /
    totalWeight;
  return Math.max(0, Math.min(100, Math.round(weighted)));
}

function computeRecommendationTier(score: number):
  | "Strong Match"
  | "Potential Match"
  | "Needs Review"
  | "Not Recommended" {
  if (score >= 80) return "Strong Match";
  if (score >= 64) return "Potential Match";
  if (score >= 45) return "Needs Review";
  return "Not Recommended";
}

// Module 3: 5-node LangGraph-style multi-agent screening with real-time SSE trace
app.post("/api/screen-candidate", async (req, res) => {
  const parsed = ScreenRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid screening payload. Ensure both candidate and job details are complete." });
    return;
  }

  const { candidate, job, blindMode } = parsed.data;
  const candidateContext = buildCandidateContext(candidate, blindMode);

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const trace: Array<{
    nodeId: string;
    label: string;
    status: "completed";
    durationMs: number;
    summary: string;
  }> = [];

  try {
    // Node 1: JD Analyzer
    sendEvent("node_start", { nodeId: "jd_analyzer", label: "Analyze job rubric" });
    let t0 = Date.now();
    const jdAnalysis = await callStructuredGemini<{
      coreCompetencies: string[];
      targetSeniority: string;
      domainKeywords: string[];
      evaluationCriteriaSummary: string;
    }>({
      systemInstruction:
        "You are a talent architecture agent. Deconstruct the job description into structured competencies, target seniority, and domain expectations for consistent objective screening.",
      input: JSON.stringify({
        title: job.title,
        department: job.department,
        experienceYearsRequired: job.experienceYears,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        description: job.description,
      }),
      schema: {
        type: "object",
        properties: {
          coreCompetencies: { type: "array", items: { type: "string" } },
          targetSeniority: { type: "string" },
          domainKeywords: { type: "array", items: { type: "string" } },
          evaluationCriteriaSummary: { type: "string" },
        },
        required: [
          "coreCompetencies",
          "targetSeniority",
          "domainKeywords",
          "evaluationCriteriaSummary",
        ],
      },
      thinkingLevel: "minimal",
    });
    const jdDuration = Date.now() - t0;
    const jdTrace = {
      nodeId: "jd_analyzer",
      label: "Analyze job rubric",
      status: "completed" as const,
      durationMs: jdDuration,
      summary: `Seniority: ${jdAnalysis.targetSeniority} · ${jdAnalysis.coreCompetencies.slice(0, 4).join(", ")}`,
    };
    trace.push(jdTrace);
    sendEvent("node_complete", jdTrace);

    // Node 2: Profile Evaluator
    sendEvent("node_start", { nodeId: "profile_evaluator", label: "Evaluate experience & education" });
    t0 = Date.now();
    const profileEval = await callStructuredGemini<{
      experienceRelevanceSummary: string;
      educationAlignmentSummary: string;
      seniorityFit: string;
      notableAchievements: string[];
    }>({
      systemInstruction:
        "You are an objective candidate profile evaluation agent. Assess career trajectory, impact, education, and seniority alignment strictly against job requirements. Do not consider demographics, institution prestige, or personal identifiers.",
      input: JSON.stringify({
        jobRequirements: jdAnalysis,
        targetYearsExperience: job.experienceYears,
        candidate: candidateContext,
      }),
      schema: {
        type: "object",
        properties: {
          experienceRelevanceSummary: { type: "string" },
          educationAlignmentSummary: { type: "string" },
          seniorityFit: { type: "string" },
          notableAchievements: { type: "array", items: { type: "string" } },
        },
        required: [
          "experienceRelevanceSummary",
          "educationAlignmentSummary",
          "seniorityFit",
          "notableAchievements",
        ],
      },
      thinkingLevel: "minimal",
    });
    const profileDuration = Date.now() - t0;
    const profileTrace = {
      nodeId: "profile_evaluator",
      label: "Evaluate experience & education",
      status: "completed" as const,
      durationMs: profileDuration,
      summary: `${profileEval.seniorityFit} · ${candidate.totalYearsExperience} yrs documented`,
    };
    trace.push(profileTrace);
    sendEvent("node_complete", profileTrace);

    // Node 3: Semantic Skill Matcher
    sendEvent("node_start", { nodeId: "skill_matcher", label: "Match semantic skills" });
    t0 = Date.now();
    const skillMatch = await callStructuredGemini<{
      matchedSkills: string[];
      transferableSkills: string[];
      missingSkills: string[];
      alignmentNote: string;
    }>({
      systemInstruction:
        "You are an NLP skill-matching agent. Compare candidate skills and work history against required and preferred job skills. Recognize standard synonyms and adjacent technologies (e.g., Postgres = PostgreSQL, GCP = Google Cloud Platform, K8s = Kubernetes). Never invent skills absent from the candidate profile.",
      input: JSON.stringify({
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        coreCompetencies: jdAnalysis.coreCompetencies,
        candidateSkills: candidate.skills,
        candidateExperience: candidate.experience,
      }),
      schema: {
        type: "object",
        properties: {
          matchedSkills: { type: "array", items: { type: "string" } },
          transferableSkills: { type: "array", items: { type: "string" } },
          missingSkills: { type: "array", items: { type: "string" } },
          alignmentNote: { type: "string" },
        },
        required: ["matchedSkills", "transferableSkills", "missingSkills", "alignmentNote"],
      },
      thinkingLevel: "low",
    });
    const skillDuration = Date.now() - t0;
    const skillTrace = {
      nodeId: "skill_matcher",
      label: "Match semantic skills",
      status: "completed" as const,
      durationMs: skillDuration,
      summary: `${skillMatch.matchedSkills.length} matched · ${skillMatch.transferableSkills.length} transferable · ${skillMatch.missingSkills.length} missing`,
    };
    trace.push(skillTrace);
    sendEvent("node_complete", skillTrace);

    // Node 4: AI Ethics & Bias Governance Audit
    sendEvent("node_start", { nodeId: "bias_governance_audit", label: "Audit fairness & governance" });
    t0 = Date.now();
    const biasAudit = await callStructuredGemini<{
      fairnessStatus: string;
      checksPassed: string[];
      cautionFlags: string[];
      governanceSummary: string;
    }>({
      systemInstruction:
        "You are an AI recruitment ethics and fairness auditor. Review the preliminary evaluation for potential bias markers (school prestige, geographic assumptions, career-gap penalties, non-job-relevant phrasing). Keep output factual, concise, and actionable for human reviewers.",
      input: JSON.stringify({
        blindModeEnabled: blindMode,
        profileEvaluation: profileEval,
        skillMatch,
      }),
      schema: {
        type: "object",
        properties: {
          fairnessStatus: { type: "string" },
          checksPassed: { type: "array", items: { type: "string" } },
          cautionFlags: { type: "array", items: { type: "string" } },
          governanceSummary: { type: "string" },
        },
        required: ["fairnessStatus", "checksPassed", "cautionFlags", "governanceSummary"],
      },
      thinkingLevel: "minimal",
    });
    const auditDuration = Date.now() - t0;
    const auditTrace = {
      nodeId: "bias_governance_audit",
      label: "Audit fairness & governance",
      status: "completed" as const,
      durationMs: auditDuration,
      summary: `${biasAudit.fairnessStatus} · Blind mode ${blindMode ? "enabled" : "off"}`,
    };
    trace.push(auditTrace);
    sendEvent("node_complete", auditTrace);

    // Node 5: Synthesis & Explainable Scorer
    sendEvent("node_start", { nodeId: "synthesis_scorer", label: "Synthesize rubric score" });
    t0 = Date.now();
    const synthesis = await callStructuredGemini<{
      dimensionScores: {
        skills: number;
        experience: number;
        education: number;
        domain: number;
      };
      rationale: string;
      strengths: string[];
      gaps: string[];
      interviewQuestions: string[];
    }>({
      systemInstruction:
        "You are the final hiring evaluation synthesizer. Score each of the 4 rubric dimensions from 0 to 100 based strictly on verified evidence from prior agent outputs. Provide an explainable rationale suitable for a human-in-the-loop recruiter review, concise bulleted strengths and gaps, and 4 specific interview questions targeting verification of strengths and mitigation of gaps.",
      input: JSON.stringify({
        jobTitle: job.title,
        rubricWeights: job.rubricWeights,
        jdAnalysis,
        profileEval,
        skillMatch,
        biasAudit,
      }),
      schema: {
        type: "object",
        properties: {
          dimensionScores: {
            type: "object",
            properties: {
              skills: { type: "number" },
              experience: { type: "number" },
              education: { type: "number" },
              domain: { type: "number" },
            },
            required: ["skills", "experience", "education", "domain"],
          },
          rationale: { type: "string" },
          strengths: { type: "array", items: { type: "string" } },
          gaps: { type: "array", items: { type: "string" } },
          interviewQuestions: { type: "array", items: { type: "string" } },
        },
        required: ["dimensionScores", "rationale", "strengths", "gaps", "interviewQuestions"],
      },
      thinkingLevel: "low",
    });

    const clampScore = (v: number) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    const dimensionScores = {
      skills: clampScore(synthesis.dimensionScores.skills),
      experience: clampScore(synthesis.dimensionScores.experience),
      education: clampScore(synthesis.dimensionScores.education),
      domain: clampScore(synthesis.dimensionScores.domain),
    };
    const overallScore = computeWeightedScore(dimensionScores, job.rubricWeights);
    const recommendation = computeRecommendationTier(overallScore);

    const synthDuration = Date.now() - t0;
    const synthTrace = {
      nodeId: "synthesis_scorer",
      label: "Synthesize rubric score",
      status: "completed" as const,
      durationMs: synthDuration,
      summary: `Weighted score ${overallScore}/100 · ${recommendation}`,
    };
    trace.push(synthTrace);
    sendEvent("node_complete", synthTrace);

    sendEvent("complete", {
      overallScore,
      recommendation,
      dimensionScores,
      matchedSkills: sanitizeArray(skillMatch.matchedSkills, 25, 80),
      transferableSkills: sanitizeArray(skillMatch.transferableSkills, 20, 80),
      missingSkills: sanitizeArray(skillMatch.missingSkills, 20, 80),
      strengths: sanitizeArray(synthesis.strengths, 6, 260),
      gaps: sanitizeArray(synthesis.gaps, 6, 260),
      rationale: String(synthesis.rationale || "").slice(0, 1800),
      biasAuditNotes: `${biasAudit.fairnessStatus}: ${biasAudit.governanceSummary}${
        biasAudit.cautionFlags.length > 0 ? ` Caution: ${biasAudit.cautionFlags.join("; ")}.` : ""
      }`.slice(0, 1200),
      interviewQuestions: sanitizeArray(synthesis.interviewQuestions, 6, 300),
      agentTrace: trace,
      modelUsed: DEFAULT_MODEL,
      blindMode,
    });
    res.end();
  } catch (err) {
    const formatted = formatGeminiError(err);
    sendEvent("error", { message: formatted.message, status: formatted.status });
    res.end();
  }
});

// Module 5: Reliability & Consistency Benchmark (dual independent pass)
app.post("/api/consistency-check", async (req, res) => {
  const parsed = ScreenRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request payload for consistency test." });
    return;
  }

  const { candidate, job, blindMode } = parsed.data;
  const candidateContext = buildCandidateContext(candidate, blindMode);

  const schema: Record<string, unknown> = {
    type: "object",
    properties: {
      skills: { type: "number" },
      experience: { type: "number" },
      education: { type: "number" },
      domain: { type: "number" },
      briefNote: { type: "string" },
    },
    required: ["skills", "experience", "education", "domain", "briefNote"],
  };

  try {
    const [passA, passB] = await Promise.all([
      callStructuredGemini<{
        skills: number;
        experience: number;
        education: number;
        domain: number;
        briefNote: string;
      }>({
        systemInstruction:
          "Evaluate the candidate strictly against the job rubric. Return integer dimension scores 0-100 and a single concise rationale sentence.",
        input: JSON.stringify({ job, candidate: candidateContext }),
        schema,
        thinkingLevel: "low",
        seed: 101,
      }),
      callStructuredGemini<{
        skills: number;
        experience: number;
        education: number;
        domain: number;
        briefNote: string;
      }>({
        systemInstruction:
          "Act as a second independent hiring reviewer evaluating the same candidate against the same job rubric. Return integer dimension scores 0-100 and a single concise rationale sentence.",
        input: JSON.stringify({ job, candidate: candidateContext }),
        schema,
        thinkingLevel: "low",
        seed: 709,
      }),
    ]);

    const norm = (p: typeof passA) => ({
      skills: Math.max(0, Math.min(100, Math.round(p.skills))),
      experience: Math.max(0, Math.min(100, Math.round(p.experience))),
      education: Math.max(0, Math.min(100, Math.round(p.education))),
      domain: Math.max(0, Math.min(100, Math.round(p.domain))),
      briefNote: String(p.briefNote || "").slice(0, 400),
    });

    const a = norm(passA);
    const b = norm(passB);
    const scoreA = computeWeightedScore(a, job.rubricWeights);
    const scoreB = computeWeightedScore(b, job.rubricWeights);
    const recA = computeRecommendationTier(scoreA);
    const recB = computeRecommendationTier(scoreB);
    const delta = Math.abs(scoreA - scoreB);

    res.json({
      passA: { ...a, overallScore: scoreA, recommendation: recA },
      passB: { ...b, overallScore: scoreB, recommendation: recB },
      scoreDelta: delta,
      tierAgreement: recA === recB,
      reliabilityBand: delta <= 5 ? "High Consistency" : delta <= 10 ? "Moderate Consistency" : "Review Variance",
      dimensionDeltas: {
        skills: Math.abs(a.skills - b.skills),
        experience: Math.abs(a.experience - b.experience),
        education: Math.abs(a.education - b.education),
        domain: Math.abs(a.domain - b.domain),
      },
      modelUsed: DEFAULT_MODEL,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Mount Vite middleware in dev or serve built SPA in production
async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`HireWise AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
