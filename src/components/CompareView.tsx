import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CandidateRecord, JobRecord, ScreeningRecord } from "../types";

interface CompareViewProps {
  jobs: JobRecord[];
  candidates: CandidateRecord[];
  screenings: ScreeningRecord[];
  selectedIds: string[];
  onToggleId: (id: string) => void;
  onSelectCandidate: (id: string) => void;
}

const SERIES_COLORS = ["#1e40af", "#0f766e", "#b45309", "#475569"];

export function CompareView({
  jobs,
  candidates,
  screenings,
  selectedIds,
  onToggleId,
  onSelectCandidate,
}: CompareViewProps) {
  const [jobId, setJobId] = useState<string>(jobs[0]?.id || "all");

  const latestScreeningMap = useMemo(() => {
    const m = new Map<string, ScreeningRecord>();
    for (const s of screenings) {
      if (!m.has(s.candidateId)) m.set(s.candidateId, s);
    }
    return m;
  }, [screenings]);

  const pool = useMemo(() => {
    if (jobId === "all") return candidates;
    return candidates.filter((c) => c.jobId === jobId);
  }, [candidates, jobId]);

  const compared = useMemo(() => {
    const chosen = selectedIds
      .map((id) => candidates.find((c) => c.id === id))
      .filter((c): c is CandidateRecord => Boolean(c));
    if (chosen.length >= 2) return chosen.slice(0, 4);
    return pool.slice(0, Math.min(3, pool.length));
  }, [selectedIds, candidates, pool]);

  const activeJob =
    jobId !== "all"
      ? jobs.find((j) => j.id === jobId)
      : compared[0]
        ? jobs.find((j) => j.id === compared[0].jobId)
        : undefined;

  const chartData = useMemo(() => {
    const dims: Array<["skills" | "experience" | "education" | "domain", string]> = [
      ["skills", "Skills"],
      ["experience", "Experience"],
      ["education", "Education"],
      ["domain", "Domain"],
    ];
    return dims.map(([key, label]) => {
      const row: Record<string, string | number> = { dimension: label };
      for (const c of compared) {
        row[c.fullName] = latestScreeningMap.get(c.id)?.dimensionScores[key] ?? 0;
      }
      return row;
    });
  }, [compared, latestScreeningMap]);

  const allSkills = useMemo(() => {
    const base = activeJob?.requiredSkills || [];
    if (base.length > 0) return base;
    const set = new Set<string>();
    for (const c of compared) {
      for (const s of c.skills.slice(0, 8)) set.add(s);
    }
    return Array.from(set).slice(0, 10);
  }, [activeJob, compared]);

  const hasSkillStatus = (cand: CandidateRecord, skill: string) => {
    const scr = latestScreeningMap.get(cand.id);
    const low = skill.toLowerCase();
    if (scr?.matchedSkills.some((s) => s.toLowerCase().includes(low) || low.includes(s.toLowerCase()))) {
      return { label: "Matched", cls: "text-emerald-700 font-medium" };
    }
    if (cand.skills.some((s) => s.toLowerCase().includes(low) || low.includes(s.toLowerCase()))) {
      return { label: "Listed", cls: "text-emerald-700 font-medium" };
    }
    if (scr?.transferableSkills.some((s) => s.toLowerCase().includes(low) || low.includes(s.toLowerCase()))) {
      return { label: "Transferable", cls: "text-blue-800" };
    }
    return { label: "Missing", cls: "text-slate-400" };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Compare Candidates
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review up to four finalists side by side across rubric dimensions and required skills.
          </p>
        </div>
        <select
          value={jobId}
          onChange={(e) => setJobId(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 shrink-0"
        >
          <option value="all">All roles</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
      </div>

      {candidates.length < 2 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            Upload at least two candidates to compare profiles
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Once parsed and screened, finalists appear here with dimension charts and skill matrices.
          </p>
        </div>
      ) : (
        <>
          {/* Candidate selector strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-500 mr-1">
              Selected ({compared.length}/4):
            </span>
            {pool.slice(0, 12).map((c) => {
              const active = compared.some((x) => x.id === c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onToggleId(c.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-blue-800 text-white border-blue-800"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {c.fullName}
                </button>
              );
            })}
          </div>

          {/* Grouped Rubric Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
              Rubric dimension scores
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Zero indicates a candidate has not yet been evaluated by the screening graph.
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="dimension"
                    tick={{ fill: "#475569", fontSize: 12 }}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: "#64748b", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "none",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {compared.map((c, idx) => (
                    <Bar
                      key={c.id}
                      dataKey={c.fullName}
                      fill={SERIES_COLORS[idx % SERIES_COLORS.length]}
                      radius={[3, 3, 0, 0]}
                      maxBarSize={36}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Comparison matrix table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 text-xs font-medium text-slate-500 w-48">Criterion</th>
                  {compared.map((c) => (
                    <th key={c.id} className="py-3 px-4 text-sm font-semibold text-slate-900">
                      <button
                        type="button"
                        onClick={() => onSelectCandidate(c.id)}
                        className="hover:text-blue-800 text-left cursor-pointer"
                      >
                        {c.fullName}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                <tr>
                  <td className="py-3 px-5 font-medium text-slate-600">Weighted score</td>
                  {compared.map((c) => {
                    const scr = latestScreeningMap.get(c.id);
                    return (
                      <td key={c.id} className="py-3 px-4 font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {scr ? `${scr.overallScore}/100` : "Not screened"}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-medium text-slate-600">Recommendation</td>
                  {compared.map((c) => {
                    const scr = latestScreeningMap.get(c.id);
                    return (
                      <td key={c.id} className="py-3 px-4 font-medium text-slate-800">
                        {scr?.recommendation || "Pending"}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-medium text-slate-600">Total experience</td>
                  {compared.map((c) => (
                    <td key={c.id} className="py-3 px-4 font-mono text-slate-700 tabular-nums">
                      {c.totalYearsExperience} years
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-medium text-slate-600">Human decision</td>
                  {compared.map((c) => (
                    <td key={c.id} className="py-3 px-4 capitalize text-slate-700">
                      {c.humanDecision}
                    </td>
                  ))}
                </tr>
                {allSkills.map((skill) => (
                  <tr key={skill}>
                    <td className="py-2.5 px-5 text-slate-600">{skill}</td>
                    {compared.map((c) => {
                      const st = hasSkillStatus(c, skill);
                      return (
                        <td key={c.id} className={`py-2.5 px-4 ${st.cls}`}>
                          {st.label}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
