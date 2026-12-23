import { useMemo, useState } from "react";
import { ArrowRight, Download, Loader2, Play } from "lucide-react";
import type {
  CandidateRecord,
  ConsistencyCheckResult,
  JobRecord,
  ScreeningRecord,
} from "../types";
import { runConsistencyCheck } from "../lib/api";

interface EvaluationLabViewProps {
  jobs: JobRecord[];
  candidates: CandidateRecord[];
  screenings: ScreeningRecord[];
}

const ARCH_STAGES = [
  {
    step: "01",
    title: "Resume Ingestion",
    detail: "PDF, DOCX & TXT uploaded via multipart memory stream with MIME & header checks.",
  },
  {
    step: "02",
    title: "Structured Extraction",
    detail: "Multimodal Gemini PDF reader + Mammoth DOCX parser produce schema-validated JSON.",
  },
  {
    step: "03",
    title: "5-Node Agent Graph",
    detail: "JD Analyzer -> Profile Evaluator -> Skill Matcher -> Bias Audit -> Scorer (SSE).",
  },
  {
    step: "04",
    title: "Human Review & Cloud",
    detail: "Firestore stores rubrics, profiles & immutable screening traces with blind mode.",
  },
];

export function EvaluationLabView({
  jobs,
  candidates,
  screenings,
}: EvaluationLabViewProps) {
  const [selectedCandidateId, setSelectedCandidateId] = useState(candidates[0]?.id || "");
  const [blindMode, setBlindMode] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConsistencyCheckResult | null>(null);

  const agreementStats = useMemo(() => {
    const latest = new Map<string, ScreeningRecord>();
    for (const s of screenings) {
      if (!latest.has(s.candidateId)) latest.set(s.candidateId, s);
    }

    let reviewed = 0;
    let agreed = 0;
    for (const c of candidates) {
      const scr = latest.get(c.id);
      if (!scr || c.humanDecision === "pending" || c.humanDecision === "hold") continue;
      reviewed += 1;
      const aiPositive =
        scr.recommendation === "Strong Match" || scr.recommendation === "Potential Match";
      const humanPositive = c.humanDecision === "shortlisted";
      if (aiPositive === humanPositive) agreed += 1;
    }

    return {
      reviewed,
      agreed,
      rate: reviewed > 0 ? Math.round((agreed / reviewed) * 100) : null,
      blindCount: screenings.filter((s) => s.blindMode).length,
      totalScreenings: screenings.length,
    };
  }, [candidates, screenings]);

  const effectiveCandidate =
    candidates.find((c) => c.id === selectedCandidateId) || candidates[0];
  const effectiveJob = effectiveCandidate
    ? jobs.find((j) => j.id === effectiveCandidate.jobId)
    : undefined;

  const handleRunConsistency = async () => {
    if (!effectiveCandidate || !effectiveJob) return;
    setRunning(true);
    setError(null);
    try {
      const res = await runConsistencyCheck(effectiveCandidate, effectiveJob, blindMode);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Consistency test failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Evaluation Lab & Architecture
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Validate scoring consistency, track human-AI agreement, and export the Python/LangGraph reference pipeline.
          </p>
        </div>
        <a
          href="/api/python-reference"
          download="hirewise_pipeline.py"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Download Python pipeline
        </a>
      </div>

      {/* Metrics row */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Human–AI agreement</p>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {agreementStats.rate !== null ? `${agreementStats.rate}%` : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {agreementStats.agreed} of {agreementStats.reviewed} finalized reviews aligned
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Blind screening coverage</p>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {agreementStats.totalScreenings > 0
              ? `${Math.round((agreementStats.blindCount / agreementStats.totalScreenings) * 100)}%`
              : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {agreementStats.blindCount} of {agreementStats.totalScreenings} runs redacted PII
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total audit runs</p>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {agreementStats.totalScreenings}
          </p>
          <p className="text-xs text-slate-500 mt-1">Immutable screening snapshots stored</p>
        </div>
      </div>

      {/* Reliability / Consistency dual-pass test */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Repeat-pass scoring consistency test
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Runs two independent Gemini rubric evaluations against the same candidate and job to
            measure score variance and recommendation tier stability.
          </p>
        </div>

        {candidates.length === 0 ? (
          <p className="text-sm text-slate-500">
            Upload at least one candidate profile to run a live consistency benchmark.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={effectiveCandidate?.id || ""}
              onChange={(e) => {
                setSelectedCandidateId(e.target.value);
                setResult(null);
              }}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg min-w-[240px]"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={blindMode}
                onChange={(e) => setBlindMode(e.target.checked)}
                className="rounded border-slate-300 text-blue-800 focus:ring-blue-700"
              />
              Blind screening mode
            </label>
            <button
              type="button"
              disabled={running || !effectiveJob}
              onClick={handleRunConsistency}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
            >
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {running ? "Running dual pass..." : "Run consistency test"}
            </button>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
            {error}
          </div>
        )}

        {result && (
          <div className="pt-4 border-t border-slate-200 space-y-5">
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Reliability band</span>
                <span
                  className={`font-semibold ${
                    result.scoreDelta <= 5
                      ? "text-emerald-700"
                      : result.scoreDelta <= 10
                        ? "text-amber-700"
                        : "text-red-700"
                  }`}
                >
                  {result.reliabilityBand}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Score delta</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {result.scoreDelta} pts
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Tier agreement</span>
                <span className="font-medium text-slate-900">
                  {result.tierAgreement ? "Identical recommendation" : "Tier diverged"}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Dimension</th>
                    <th className="py-2 px-4 text-right">Pass A</th>
                    <th className="py-2 px-4 text-right">Pass B</th>
                    <th className="py-2 pl-4 text-right">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {(
                    [
                      ["Skills", result.passA.skills, result.passB.skills, result.dimensionDeltas.skills],
                      ["Experience", result.passA.experience, result.passB.experience, result.dimensionDeltas.experience],
                      ["Education", result.passA.education, result.passB.education, result.dimensionDeltas.education],
                      ["Domain", result.passA.domain, result.passB.domain, result.dimensionDeltas.domain],
                    ] as const
                  ).map(([label, a, b, d]) => (
                    <tr key={label}>
                      <td className="py-2 pr-4 font-sans text-slate-700">{label}</td>
                      <td className="py-2 px-4 text-right text-slate-900">{a}</td>
                      <td className="py-2 px-4 text-right text-slate-900">{b}</td>
                      <td className="py-2 pl-4 text-right text-slate-600">{d}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-sans text-slate-900">Weighted Overall</td>
                    <td className="py-2.5 px-4 text-right text-slate-900">
                      {result.passA.overallScore} ({result.passA.recommendation})
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-900">
                      {result.passB.overallScore} ({result.passB.recommendation})
                    </td>
                    <td className="py-2.5 pl-4 text-right text-slate-900">{result.scoreDelta}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Curriculum Architecture Flow Diagram */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            System architecture overview
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            End-to-end architecture mapping document processing, LLM agent orchestration, cloud storage, and human governance.
          </p>
        </div>

        <div className="grid md:grid-cols-4 gap-4 items-stretch">
          {ARCH_STAGES.map((stage, i) => (
            <div key={stage.step} className="flex items-stretch gap-3">
              <div className="flex-1 p-4 rounded-lg border border-slate-200 bg-slate-50/60">
                <div className="font-mono text-xs font-semibold text-blue-800">{stage.step}</div>
                <div className="text-sm font-semibold text-slate-900 mt-1">{stage.title}</div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{stage.detail}</p>
              </div>
              {i < ARCH_STAGES.length - 1 && (
                <div className="hidden md:flex items-center text-slate-300 shrink-0">
                  <ArrowRight className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-3">
          <span>
            Stack: React · TypeScript · Vite · Tailwind CSS · Express API · Google Gemini · Mammoth DOCX · Firebase Firestore
          </span>
          <span className="text-slate-500">
            Companion Python file uses pdfplumber, python-docx, LangChain, and LangGraph
          </span>
        </div>
      </section>
    </div>
  );
}
