import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpRight, Plus, Upload } from "lucide-react";
import type { AppView, CandidateRecord, JobRecord, ScreeningRecord } from "../types";

interface OverviewViewProps {
  jobs: JobRecord[];
  candidates: CandidateRecord[];
  screenings: ScreeningRecord[];
  onNavigate: (view: AppView) => void;
  onOpenUpload: () => void;
  onSelectCandidate: (candidateId: string) => void;
}

function getLatestScreening(candidateId: string, screenings: ScreeningRecord[]): ScreeningRecord | undefined {
  return screenings.find((s) => s.candidateId === candidateId);
}

function decisionLabel(d: CandidateRecord["humanDecision"]): string {
  if (d === "shortlisted") return "Shortlisted";
  if (d === "hold") return "On hold";
  if (d === "rejected") return "Rejected";
  return "Pending review";
}

function tierTextColor(tier?: ScreeningRecord["recommendation"]): string {
  if (tier === "Strong Match") return "text-emerald-700";
  if (tier === "Potential Match") return "text-blue-800";
  if (tier === "Needs Review") return "text-amber-700";
  if (tier === "Not Recommended") return "text-red-700";
  return "text-slate-500";
}

export function OverviewView({
  jobs,
  candidates,
  screenings,
  onNavigate,
  onOpenUpload,
  onSelectCandidate,
}: OverviewViewProps) {
  const activeJobs = jobs.filter((j) => j.status === "active").length;
  const latestByCandidate = new Map<string, ScreeningRecord>();
  for (const c of candidates) {
    const scr = getLatestScreening(c.id, screenings);
    if (scr) latestByCandidate.set(c.id, scr);
  }

  const screenedCount = latestByCandidate.size;
  const strongMatches = Array.from(latestByCandidate.values()).filter(
    (s) => s.recommendation === "Strong Match"
  ).length;
  const shortlisted = candidates.filter((c) => c.humanDecision === "shortlisted").length;
  const scores = Array.from(latestByCandidate.values()).map((s) => s.overallScore);
  const avgScore =
    scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const bucketCounts = [
    { range: "0–44", count: 0, fill: "#dc2626" },
    { range: "45–63", count: 0, fill: "#d97706" },
    { range: "64–79", count: 0, fill: "#1d4ed8" },
    { range: "80–100", count: 0, fill: "#15803d" },
  ];
  for (const score of scores) {
    if (score >= 80) bucketCounts[3].count += 1;
    else if (score >= 64) bucketCounts[2].count += 1;
    else if (score >= 45) bucketCounts[1].count += 1;
    else bucketCounts[0].count += 1;
  }

  const jobMap = new Map(jobs.map((j) => [j.id, j]));
  const rankedCandidates = [...candidates]
    .sort((a, b) => {
      const sa = latestByCandidate.get(a.id)?.overallScore ?? -1;
      const sb = latestByCandidate.get(b.id)?.overallScore ?? -1;
      return sb - sa;
    })
    .slice(0, 8);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Recruitment Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track open job rubrics, parsed candidate volume, and explainable screening outcomes.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("jobs")}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Manage jobs
          </button>
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Upload resume
          </button>
        </div>
      </div>

      {/* KPI Strip — flat hairline dividers, zero nested cards */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active roles</p>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {activeJobs}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">{jobs.length} total job rubrics</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Screened candidates</p>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {screenedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            of {candidates.length} parsed profiles
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Strong matches</p>
          <p className="font-mono text-3xl font-semibold text-emerald-700 tabular-nums mt-2">
            {strongMatches}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Score 80+ · Avg {screenedCount > 0 ? avgScore : "—"}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Human shortlisted</p>
          <p className="font-mono text-3xl font-semibold text-blue-800 tabular-nums mt-2">
            {shortlisted}
          </p>
          <p className="text-xs text-slate-500 mt-1">Final recruiter decision</p>
        </div>
      </div>

      {/* Empty onboarding prompt if no jobs yet */}
      {jobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Start with your first job description and rubric
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto mt-2 leading-relaxed">
            Create a custom role or load one of the built-in curriculum templates, then upload PDF
            or DOCX resumes to run the five-stage Gemini screening graph.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("jobs")}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create first job rubric
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Match score distribution
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {screenedCount} evaluated
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              Weighted scores computed deterministically from each job rubric.
            </p>
            <div className="h-56 w-full mt-auto">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bucketCounts} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="range"
                    tick={{ fill: "#64748b", fontSize: 12 }}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "#64748b", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "#f1f5f9" }}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "none",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name="Candidates" radius={[4, 4, 0, 0]} maxBarSize={48}>
                    {bucketCounts.map((entry) => (
                      <Cell key={entry.range} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
            <div className="p-6 pb-4 flex items-center justify-between gap-4 border-b border-slate-200">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Ranked candidates
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a candidate to inspect extracted skills and agent trace.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("candidates")}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View all
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {rankedCandidates.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
                <p className="text-sm font-medium text-slate-900">No candidates uploaded yet</p>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Upload a PDF, DOCX, or TXT resume to extract skills and run screening.
                </p>
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload first resume
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Candidate</th>
                      <th className="py-2.5 px-4">Role</th>
                      <th className="py-2.5 px-4">Evaluation</th>
                      <th className="py-2.5 px-4 text-right">Score</th>
                      <th className="py-2.5 px-5 text-right">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {rankedCandidates.map((cand) => {
                      const scr = latestByCandidate.get(cand.id);
                      const job = jobMap.get(cand.jobId);
                      return (
                        <tr
                          key={cand.id}
                          onClick={() => onSelectCandidate(cand.id)}
                          className="hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-5">
                            <div className="font-medium text-slate-900 truncate max-w-[180px]">
                              {cand.fullName}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {cand.totalYearsExperience} yrs exp
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 truncate max-w-[160px]">
                            {job?.title || "Role removed"}
                          </td>
                          <td className={`py-3 px-4 text-xs font-medium ${tierTextColor(scr?.recommendation)}`}>
                            {scr ? scr.recommendation : "Not screened"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {scr ? scr.overallScore : "—"}
                          </td>
                          <td className="py-3 px-5 text-right text-xs text-slate-600 whitespace-nowrap">
                            {decisionLabel(cand.humanDecision)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
