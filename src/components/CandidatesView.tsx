import { useMemo, useState } from "react";
import { Scale, Search, Upload } from "lucide-react";
import type { CandidateRecord, HumanDecision, JobRecord, ScreeningRecord } from "../types";

interface CandidatesViewProps {
  jobs: JobRecord[];
  candidates: CandidateRecord[];
  screenings: ScreeningRecord[];
  compareIds: string[];
  onToggleCompare: (candidateId: string) => void;
  onGoToCompare: () => void;
  onOpenUpload: () => void;
  onSelectCandidate: (candidateId: string) => void;
}

export function CandidatesView({
  jobs,
  candidates,
  screenings,
  compareIds,
  onToggleCompare,
  onGoToCompare,
  onOpenUpload,
  onSelectCandidate,
}: CandidatesViewProps) {
  const [search, setSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("all");
  const [decisionFilter, setDecisionFilter] = useState<"all" | HumanDecision>("all");
  const [sortBy, setSortBy] = useState<"score" | "recent" | "experience">("score");

  const jobMap = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);
  const latestScreeningMap = useMemo(() => {
    const m = new Map<string, ScreeningRecord>();
    for (const s of screenings) {
      if (!m.has(s.candidateId)) m.set(s.candidateId, s);
    }
    return m;
  }, [screenings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = candidates.filter((c) => {
      if (jobFilter !== "all" && c.jobId !== jobFilter) return false;
      if (decisionFilter !== "all" && c.humanDecision !== decisionFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q)) ||
        c.location.toLowerCase().includes(q) ||
        (jobMap.get(c.jobId)?.title || "").toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      if (sortBy === "score") {
        const sa = latestScreeningMap.get(a.id)?.overallScore ?? -1;
        const sb = latestScreeningMap.get(b.id)?.overallScore ?? -1;
        return sb - sa;
      }
      if (sortBy === "experience") {
        return b.totalYearsExperience - a.totalYearsExperience;
      }
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  }, [candidates, jobFilter, decisionFilter, search, sortBy, latestScreeningMap, jobMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Candidates
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect extracted resume profiles, run screening agents, and select finalists to compare.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={onGoToCompare}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Scale className="w-4 h-4" />
              Compare ({compareIds.length})
            </button>
          )}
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

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, skill, or location..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
          />
        </div>

        <select
          value={jobFilter}
          onChange={(e) => setJobFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
        >
          <option value="all">All roles</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>

        <select
          value={decisionFilter}
          onChange={(e) => setDecisionFilter(e.target.value as "all" | HumanDecision)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
        >
          <option value="all">All decisions</option>
          <option value="pending">Pending review</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="hold">On hold</option>
          <option value="rejected">Rejected</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "score" | "recent" | "experience")}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
        >
          <option value="score">Sort by score</option>
          <option value="recent">Sort by newest</option>
          <option value="experience">Sort by experience</option>
        </select>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              {candidates.length === 0
                ? "No candidate resumes uploaded yet"
                : "No candidates match your current filters"}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              {candidates.length === 0
                ? "Upload a PDF, DOCX, or TXT resume to extract structured skills and run screening."
                : "Try clearing the search query or selecting a different role."}
            </p>
            {candidates.length === 0 && (
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload resume
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-5 pr-2 w-10">
                    <span className="sr-only">Compare</span>
                  </th>
                  <th className="py-2.5 px-4">Candidate</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Top skills</th>
                  <th className="py-2.5 px-4 text-right">Exp.</th>
                  <th className="py-2.5 px-4 text-right">Score</th>
                  <th className="py-2.5 px-4">Recommendation</th>
                  <th className="py-2.5 px-5 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((cand) => {
                  const scr = latestScreeningMap.get(cand.id);
                  const job = jobMap.get(cand.jobId);
                  const selected = compareIds.includes(cand.id);
                  return (
                    <tr
                      key={cand.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-2">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => onToggleCompare(cand.id)}
                          aria-label={`Select ${cand.fullName} for comparison`}
                          className="rounded border-slate-300 text-blue-800 focus:ring-blue-700 cursor-pointer"
                        />
                      </td>
                      <td
                        onClick={() => onSelectCandidate(cand.id)}
                        className="py-3 px-4 cursor-pointer"
                      >
                        <div className="font-medium text-slate-900 hover:text-blue-800">
                          {cand.fullName}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[200px]">
                          {cand.location || cand.sourceFileName}
                        </div>
                      </td>
                      <td
                        onClick={() => onSelectCandidate(cand.id)}
                        className="py-3 px-4 text-xs text-slate-600 cursor-pointer max-w-[180px] truncate"
                      >
                        {job?.title || "Role removed"}
                      </td>
                      <td
                        onClick={() => onSelectCandidate(cand.id)}
                        className="py-3 px-4 text-xs text-slate-600 cursor-pointer max-w-[220px] truncate"
                      >
                        {cand.skills.slice(0, 4).join(", ") || "—"}
                      </td>
                      <td
                        onClick={() => onSelectCandidate(cand.id)}
                        className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums cursor-pointer whitespace-nowrap"
                      >
                        {cand.totalYearsExperience}y
                      </td>
                      <td
                        onClick={() => onSelectCandidate(cand.id)}
                        className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums cursor-pointer"
                      >
                        {scr ? scr.overallScore : "—"}
                      </td>
                      <td
                        onClick={() => onSelectCandidate(cand.id)}
                        className={`py-3 px-4 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          scr?.recommendation === "Strong Match"
                            ? "text-emerald-700"
                            : scr?.recommendation === "Potential Match"
                              ? "text-blue-800"
                              : scr?.recommendation === "Needs Review"
                                ? "text-amber-700"
                                : scr?.recommendation === "Not Recommended"
                                  ? "text-red-700"
                                  : "text-slate-400"
                        }`}
                      >
                        {scr ? scr.recommendation : "Pending"}
                      </td>
                      <td
                        onClick={() => onSelectCandidate(cand.id)}
                        className="py-3 px-5 text-right text-xs text-slate-700 cursor-pointer whitespace-nowrap capitalize"
                      >
                        {cand.humanDecision === "pending" ? "Pending" : cand.humanDecision}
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
  );
}
