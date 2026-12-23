import { useEffect, useState } from "react";
import { Check, Loader2, Play, Shield, Trash2, X } from "lucide-react";
import type {
  AgentTraceStep,
  CandidateRecord,
  HumanDecision,
  JobRecord,
  ScreeningRecord,
} from "../types";
import { PIPELINE_NODES } from "../lib/templates";

interface CandidateDrawerProps {
  candidate: CandidateRecord | null;
  job: JobRecord | undefined;
  screening: ScreeningRecord | undefined;
  screeningActive: boolean;
  liveTrace: AgentTraceStep[];
  blindMode: boolean;
  onToggleBlindMode: (val: boolean) => void;
  onClose: () => void;
  onRunScreening: (candidate: CandidateRecord, job: JobRecord, blindMode: boolean) => Promise<void>;
  onSaveDecision: (candidateId: string, decision: HumanDecision, notes: string) => Promise<void>;
  onDeleteCandidate: (candidateId: string) => Promise<void>;
  screenError: string | null;
}

function scoreColor(score: number): string {
  if (score >= 80) return "bg-emerald-600";
  if (score >= 64) return "bg-blue-700";
  if (score >= 45) return "bg-amber-600";
  return "bg-red-600";
}

function tierClass(tier: ScreeningRecord["recommendation"]): string {
  if (tier === "Strong Match") return "text-emerald-700";
  if (tier === "Potential Match") return "text-blue-800";
  if (tier === "Needs Review") return "text-amber-700";
  return "text-red-700";
}

export function CandidateDrawer({
  candidate,
  job,
  screening,
  screeningActive,
  liveTrace,
  blindMode,
  onToggleBlindMode,
  onClose,
  onRunScreening,
  onSaveDecision,
  onDeleteCandidate,
  screenError,
}: CandidateDrawerProps) {
  const [tab, setTab] = useState<"screening" | "profile" | "raw">("screening");
  const [decision, setDecision] = useState<HumanDecision>("pending");
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (candidate) {
      setDecision(candidate.humanDecision);
      setNotes(candidate.recruiterNotes || "");
      setNotesSaved(false);
      setConfirmDelete(false);
    }
  }, [candidate?.id, candidate?.humanDecision, candidate?.recruiterNotes]);

  if (!candidate) return null;

  const displayedTrace =
    liveTrace.length > 0 ? liveTrace : screening?.agentTrace || [];

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setNotesSaved(false);
    try {
      await onSaveDecision(candidate.id, decision, notes);
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 2500);
    } finally {
      setSavingNotes(false);
    }
  };

  const displayName = blindMode ? "Anonymized Candidate" : candidate.fullName;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35">
      <div className="w-full max-w-2xl bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-slate-900 truncate">
              {displayName}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
              <span>{job?.title || "Role removed"}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{candidate.totalYearsExperience} yrs exp</span>
              {!blindMode && candidate.location && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{candidate.location}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Confidence {candidate.extractionConfidence}%</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action & Tab Strip */}
        <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                ["screening", "AI screening"],
                ["profile", "Parsed profile"],
                ["raw", "Raw excerpt"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === key ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={blindMode}
                onChange={(e) => onToggleBlindMode(e.target.checked)}
                className="rounded border-slate-300 text-blue-800 focus:ring-blue-700"
              />
              <Shield className="w-3.5 h-3.5 text-slate-500" />
              Blind mode
            </label>
            <button
              type="button"
              disabled={screeningActive || !job}
              onClick={() => job && onRunScreening(candidate, job, blindMode)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {screeningActive ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              {screeningActive ? "Screening..." : screening ? "Re-run screening" : "Run screening"}
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {screenError && (
            <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
              {screenError}
            </div>
          )}

          {tab === "screening" && (
            <>
              {/* Live or persisted 5-node agent graph trace */}
              {(screeningActive || displayedTrace.length > 0) && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Screening agent graph trace
                    </h3>
                    <span className="text-xs text-slate-500 font-mono">
                      {screening?.modelUsed || "gemini-helium"}
                    </span>
                  </div>
                  <ol className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {PIPELINE_NODES.map((node, idx) => {
                      const step = displayedTrace.find((t) => t.nodeId === node.id);
                      const status = step?.status || "pending";
                      return (
                        <li key={node.id} className="px-4 py-3 flex items-start gap-3">
                          <div className="mt-0.5 shrink-0 font-mono text-xs text-slate-400 w-5 tabular-nums">
                            {status === "running" ? (
                              <Loader2 className="w-3.5 h-3.5 text-blue-700 animate-spin" />
                            ) : status === "completed" ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              `0${idx + 1}`
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-xs font-medium ${
                                  status === "running"
                                    ? "text-blue-800"
                                    : status === "completed"
                                      ? "text-slate-900"
                                      : "text-slate-400"
                                }`}
                              >
                                {node.label}
                              </span>
                              {step && step.durationMs > 0 && (
                                <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                                  {(step.durationMs / 1000).toFixed(1)}s
                                </span>
                              )}
                            </div>
                            {step?.summary && (
                              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                {step.summary}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}

              {screening ? (
                <>
                  {/* Overall score + dimension breakdown */}
                  <section className="grid sm:grid-cols-12 gap-6 pt-2">
                    <div className="sm:col-span-4">
                      <p className="text-xs text-slate-500">Weighted match score</p>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="font-mono text-4xl font-bold text-slate-900 tabular-nums">
                          {screening.overallScore}
                        </span>
                        <span className="font-mono text-sm text-slate-400">/100</span>
                      </div>
                      <p className={`text-sm font-semibold mt-1 ${tierClass(screening.recommendation)}`}>
                        {screening.recommendation}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {screening.blindMode ? "Evaluated in blind mode" : "Full profile visible"}
                      </p>
                    </div>

                    <div className="sm:col-span-8 space-y-3">
                      {(
                        [
                          ["Skills", screening.dimensionScores.skills, job?.rubricWeights.skills ?? 40],
                          ["Experience", screening.dimensionScores.experience, job?.rubricWeights.experience ?? 30],
                          ["Education", screening.dimensionScores.education, job?.rubricWeights.education ?? 15],
                          ["Domain", screening.dimensionScores.domain, job?.rubricWeights.domain ?? 15],
                        ] as const
                      ).map(([label, score, weight]) => (
                        <div key={label}>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-slate-700 font-medium">
                              {label}{" "}
                              <span className="text-slate-400 font-normal tabular-nums">
                                ({weight}% weight)
                              </span>
                            </span>
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              {score}
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${scoreColor(score)}`}
                              style={{ width: `${score}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Executive rationale */}
                  <section className="pt-5 border-t border-slate-200">
                    <h3 className="text-xs font-semibold text-slate-900 mb-2">
                      Explainable evaluation rationale
                    </h3>
                    <p className="text-sm text-slate-700 leading-relaxed">{screening.rationale}</p>
                  </section>

                  {/* Skill alignment (unboxed clean lists) */}
                  <section className="pt-5 border-t border-slate-200 space-y-3 text-xs">
                    <h3 className="font-semibold text-slate-900">Semantic skill alignment</h3>
                    <div>
                      <span className="font-medium text-emerald-800">Matched: </span>
                      <span className="text-slate-700">
                        {screening.matchedSkills.length > 0
                          ? screening.matchedSkills.join(" · ")
                          : "None"}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-800">Transferable: </span>
                      <span className="text-slate-700">
                        {screening.transferableSkills.length > 0
                          ? screening.transferableSkills.join(" · ")
                          : "None"}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-red-800">Missing or unverified: </span>
                      <span className="text-slate-700">
                        {screening.missingSkills.length > 0
                          ? screening.missingSkills.join(" · ")
                          : "None"}
                      </span>
                    </div>
                  </section>

                  {/* Strengths & Gaps */}
                  <section className="pt-5 border-t border-slate-200 grid sm:grid-cols-2 gap-6 text-xs">
                    <div>
                      <h3 className="font-semibold text-slate-900 mb-2">Key strengths</h3>
                      <ul className="space-y-1.5 text-slate-700 leading-relaxed list-disc pl-4">
                        {screening.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 mb-2">Gaps & follow-ups</h3>
                      <ul className="space-y-1.5 text-slate-700 leading-relaxed list-disc pl-4">
                        {screening.gaps.map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  </section>

                  {/* Fairness / Bias audit */}
                  {screening.biasAuditNotes && (
                    <section className="pt-5 border-t border-slate-200">
                      <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
                        Fairness & governance check
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {screening.biasAuditNotes}
                      </p>
                    </section>
                  )}

                  {/* Tailored interview guide */}
                  {screening.interviewQuestions.length > 0 && (
                    <section className="pt-5 border-t border-slate-200">
                      <h3 className="text-xs font-semibold text-slate-900 mb-2">
                        Recommended interview questions
                      </h3>
                      <ol className="space-y-2 text-xs text-slate-700 leading-relaxed list-decimal pl-4">
                        {screening.interviewQuestions.map((q, i) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ol>
                    </section>
                  )}
                </>
              ) : !screeningActive ? (
                <div className="border border-slate-200 rounded-xl p-8 text-center">
                  <p className="text-sm font-medium text-slate-900">
                    This candidate has not been screened yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    Run the five-stage Gemini screening graph to generate weighted scores, skill
                    alignment, bias checks, and interview prompts.
                  </p>
                  <button
                    type="button"
                    disabled={!job}
                    onClick={() => job && onRunScreening(candidate, job, blindMode)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Run screening now
                  </button>
                </div>
              ) : null}
            </>
          )}

          {tab === "profile" && (
            <div className="space-y-6">
              {!blindMode && (
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
                  {candidate.email && <span>Email: {candidate.email}</span>}
                  {candidate.phone && <span>Phone: {candidate.phone}</span>}
                  {candidate.location && <span>Location: {candidate.location}</span>}
                </div>
              )}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-1.5">Professional summary</h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {candidate.summary || "No summary extracted."}
                </p>
              </div>
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Extracted skills ({candidate.skills.length})
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {candidate.skills.join(" · ") || "None extracted."}
                </p>
              </div>
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <h3 className="text-xs font-semibold text-slate-900">Work experience</h3>
                {candidate.experience.length === 0 ? (
                  <p className="text-xs text-slate-500">No work history detected.</p>
                ) : (
                  candidate.experience.map((exp, i) => (
                    <div key={i} className="text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold text-slate-900">{exp.role}</span>
                        <span className="text-xs text-slate-500 font-mono">{exp.duration}</span>
                      </div>
                      <p className="text-xs text-slate-600 mb-1.5">{exp.company}</p>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                        {exp.highlights.map((h, hi) => (
                          <li key={hi}>{h}</li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </div>
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <h3 className="text-xs font-semibold text-slate-900">Education & certifications</h3>
                {candidate.education.map((edu, i) => (
                  <div key={i} className="text-xs text-slate-700">
                    <span className="font-medium text-slate-900">{edu.degree}</span>
                    {!blindMode && edu.institution && ` — ${edu.institution}`}
                    {!blindMode && edu.year && ` (${edu.year})`}
                  </div>
                ))}
                {candidate.certifications.length > 0 && (
                  <p className="text-xs text-slate-600 pt-1">
                    Certifications: {candidate.certifications.join(" · ")}
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === "raw" && (
            <div className="space-y-3">
              <div className="text-xs text-slate-500">
                Source: {candidate.sourceFileName} · Parser: {candidate.parserEngine}
              </div>
              <pre className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                {candidate.rawTextExcerpt || "No raw excerpt stored."}
              </pre>
            </div>
          )}

          {/* Human-in-the-loop decision panel */}
          <section className="pt-6 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                Human-reviewed decision
              </h3>
              {notesSaved && (
                <span className="text-xs text-emerald-700 font-medium">Saved</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  ["pending", "Pending"],
                  ["shortlisted", "Shortlist"],
                  ["hold", "Hold"],
                  ["rejected", "Reject"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDecision(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    decision === key
                      ? key === "shortlisted"
                        ? "bg-emerald-700 text-white"
                        : key === "rejected"
                          ? "bg-red-700 text-white"
                          : "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add recruiter notes justifying your shortlisting decision..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
            <div className="flex items-center justify-between gap-3">
              {confirmDelete ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteCandidate(candidate.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-700 rounded-md hover:bg-red-800 cursor-pointer"
                >
                  Confirm delete candidate
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete candidate
                </button>
              )}
              <button
                type="button"
                disabled={savingNotes}
                onClick={handleSaveNotes}
                className="px-4 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {savingNotes ? "Saving..." : "Save decision"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
