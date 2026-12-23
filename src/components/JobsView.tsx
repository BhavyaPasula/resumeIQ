import { useState } from "react";
import { Archive, Edit3, Plus, Trash2, X } from "lucide-react";
import type { JobRecord, JobStatus, RubricWeights } from "../types";
import type { JobInput } from "../lib/repository";
import { ROLE_TEMPLATES } from "../lib/templates";

interface JobsViewProps {
  jobs: JobRecord[];
  candidateCountByJob: Map<string, number>;
  onCreateJob: (input: JobInput) => Promise<void>;
  onUpdateJob: (jobId: string, input: JobInput) => Promise<void>;
  onDeleteJob: (jobId: string) => Promise<void>;
}

const DEFAULT_FORM: JobInput = {
  title: "",
  department: "",
  location: "",
  experienceYears: 3,
  description: "",
  requiredSkills: [],
  preferredSkills: [],
  rubricWeights: { skills: 40, experience: 30, education: 15, domain: 15 },
  status: "active",
};

export function JobsView({
  jobs,
  candidateCountByJob,
  onCreateJob,
  onUpdateJob,
  onDeleteJob,
}: JobsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<JobInput>(DEFAULT_FORM);
  const [requiredText, setRequiredText] = useState("");
  const [preferredText, setPreferredText] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const weightTotal =
    form.rubricWeights.skills +
    form.rubricWeights.experience +
    form.rubricWeights.education +
    form.rubricWeights.domain;

  const openCreate = (template?: JobInput) => {
    setEditingId(null);
    const seed = template ? { ...template, rubricWeights: { ...template.rubricWeights } } : DEFAULT_FORM;
    setForm(seed);
    setRequiredText(seed.requiredSkills.join(", "));
    setPreferredText(seed.preferredSkills.join(", "));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (job: JobRecord) => {
    setEditingId(job.id);
    setForm({
      title: job.title,
      department: job.department,
      location: job.location,
      experienceYears: job.experienceYears,
      description: job.description,
      requiredSkills: [...job.requiredSkills],
      preferredSkills: [...job.preferredSkills],
      rubricWeights: { ...job.rubricWeights },
      status: job.status,
    });
    setRequiredText(job.requiredSkills.join(", "));
    setPreferredText(job.preferredSkills.join(", "));
    setFormError(null);
    setModalOpen(true);
  };

  const setWeight = (key: keyof RubricWeights, value: number) => {
    const safe = Math.max(0, Math.min(100, Math.round(value)));
    setForm((prev) => ({
      ...prev,
      rubricWeights: { ...prev.rubricWeights, [key]: safe },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.title.trim().length < 2) {
      setFormError("Job title must be at least 2 characters.");
      return;
    }
    if (form.description.trim().length < 20) {
      setFormError("Please enter a meaningful job description (at least 20 characters).");
      return;
    }
    if (weightTotal !== 100) {
      setFormError(`Rubric weights must sum to 100% (currently ${weightTotal}%).`);
      return;
    }

    const payload: JobInput = {
      ...form,
      requiredSkills: requiredText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 30),
      preferredSkills: preferredText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 30),
    };

    setSaving(true);
    try {
      if (editingId) {
        await onUpdateJob(editingId, payload);
      } else {
        await onCreateJob(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save job rubric.");
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (job: JobRecord) => {
    await onUpdateJob(job.id, {
      title: job.title,
      department: job.department,
      location: job.location,
      experienceYears: job.experienceYears,
      description: job.description,
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
      rubricWeights: job.rubricWeights,
      status: "archived",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Jobs & Screening Rubrics
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Configure job requirements, mandatory skills, and scoring weights used by the AI agent graph.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreate()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New job rubric
        </button>
      </div>

      {/* Explicit user-triggered templates */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">Starter role templates</h2>
          <span className="text-xs text-slate-500">Click any template to customize and save</span>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {ROLE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              onClick={() => openCreate(tpl)}
              className="text-left p-4 rounded-lg border border-slate-200 hover:border-blue-700 hover:bg-blue-50/40 transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold text-slate-900">{tpl.title}</div>
              <div className="text-xs text-slate-500 mt-1">
                {tpl.department} · {tpl.experienceYears}+ yrs
              </div>
              <div className="text-xs text-slate-600 mt-2 truncate">
                {tpl.requiredSkills.slice(0, 4).join(", ")}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Existing jobs list */}
      {jobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900">No job rubrics saved yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Create a custom posting or choose a starter template above.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {jobs.map((job) => {
            const count = candidateCountByJob.get(job.id) || 0;
            const statusText =
              job.status === "active"
                ? "Active"
                : job.status === "paused"
                  ? "Paused"
                  : "Archived (locked)";
            return (
              <div key={job.id} className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {job.title}
                    </h3>
                    <span
                      className={`text-xs font-medium ${
                        job.status === "active"
                          ? "text-emerald-700"
                          : job.status === "paused"
                            ? "text-amber-700"
                            : "text-slate-500"
                      }`}
                    >
                      {statusText}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                    <span>{job.department || "General"}</span>
                    <span aria-hidden="true">·</span>
                    <span>{job.location || "Flexible"}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{job.experienceYears}+ yrs required</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{count} candidate{count === 1 ? "" : "s"}</span>
                  </div>
                  <p className="text-sm text-slate-600 mt-3 leading-relaxed line-clamp-2 max-w-3xl">
                    {job.description}
                  </p>
                  <div className="mt-3 text-xs text-slate-600">
                    <span className="font-medium text-slate-800">Required:</span>{" "}
                    {job.requiredSkills.length > 0 ? job.requiredSkills.join(" · ") : "None specified"}
                  </div>
                </div>

                <div className="lg:w-64 shrink-0 flex flex-col gap-3">
                  <div className="text-xs text-slate-600 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500">Skills</span>
                      <span className="font-semibold text-slate-900">{job.rubricWeights.skills}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500">Experience</span>
                      <span className="font-semibold text-slate-900">{job.rubricWeights.experience}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500">Education</span>
                      <span className="font-semibold text-slate-900">{job.rubricWeights.education}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500">Domain</span>
                      <span className="font-semibold text-slate-900">{job.rubricWeights.domain}%</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    {job.status !== "archived" && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(job)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(job)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          Archive
                        </button>
                      </>
                    )}
                    {confirmDeleteId === job.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteJob(job.id);
                          setConfirmDeleteId(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-700 rounded-md hover:bg-red-800 transition-colors cursor-pointer"
                      >
                        Confirm delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(job.id)}
                        className="ml-auto inline-flex items-center gap-1 p-1.5 text-slate-400 hover:text-red-700 transition-colors cursor-pointer"
                        aria-label={`Delete ${job.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {editingId ? "Edit job rubric" : "Create job rubric"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Job title
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Senior Applied AI Engineer"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    placeholder="e.g., Platform Intelligence"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Location
                  </label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Hybrid · San Francisco"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Target years exp.
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as JobStatus })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  >
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Job description
                </label>
                <textarea
                  required
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe core responsibilities, technical environment, and outcomes expected in this role..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Required skills (comma separated)
                  </label>
                  <input
                    type="text"
                    value={requiredText}
                    onChange={(e) => setRequiredText(e.target.value)}
                    placeholder="Python, TypeScript, LangGraph, GCP"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Preferred skills (comma separated)
                  </label>
                  <input
                    type="text"
                    value={preferredText}
                    onChange={(e) => setPreferredText(e.target.value)}
                    placeholder="Vertex AI, React, Docker, PostgreSQL"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-900">
                    Evaluation rubric weights
                  </span>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      weightTotal === 100 ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    Total: {weightTotal}%
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    [
                      ["skills", "Skills"],
                      ["experience", "Experience"],
                      ["education", "Education"],
                      ["domain", "Domain"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-xs text-slate-600 mb-1">{label} (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={form.rubricWeights[key]}
                        onChange={(e) => setWeight(key, Number(e.target.value))}
                        className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {formError && (
                <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Saving..." : editingId ? "Save changes" : "Create rubric"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
