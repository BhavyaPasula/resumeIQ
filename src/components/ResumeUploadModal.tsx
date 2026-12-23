import { useRef, useState } from "react";
import { Check, FileText, Loader2, Upload, X } from "lucide-react";
import type { CandidateRecord, JobRecord } from "../types";
import {
  extractResumeFile,
  extractResumeText,
  type ExtractedResumeResponse,
} from "../lib/api";
import { SAMPLE_RESUME_TEXTS } from "../lib/templates";

interface ResumeUploadModalProps {
  open: boolean;
  jobs: JobRecord[];
  defaultJobId?: string;
  onClose: () => void;
  onSaveCandidate: (
    jobId: string,
    extracted: ExtractedResumeResponse,
    autoScreen: boolean
  ) => Promise<CandidateRecord>;
}

export function ResumeUploadModal({
  open,
  jobs,
  defaultJobId,
  onClose,
  onSaveCandidate,
}: ResumeUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [selectedJobId, setSelectedJobId] = useState<string>(
    defaultJobId || jobs.find((j) => j.status === "active")?.id || jobs[0]?.id || ""
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [pastedFileName, setPastedFileName] = useState("pasted_resume.txt");
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoScreen, setAutoScreen] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedResumeResponse | null>(null);

  if (!open) return null;

  const activeJobs = jobs.filter((j) => j.status !== "archived");
  const effectiveJobId =
    selectedJobId && activeJobs.some((j) => j.id === selectedJobId)
      ? selectedJobId
      : activeJobs[0]?.id || "";

  const resetAll = () => {
    setSelectedFile(null);
    setPastedText("");
    setExtracted(null);
    setError(null);
    setExtracting(false);
    setSaving(false);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!["pdf", "docx", "txt"].includes(ext)) {
      setError("Unsupported format. Please choose a PDF, DOCX, or TXT resume.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File exceeds the 10 MB upload limit.");
      return;
    }
    setSelectedFile(file);
    setExtracted(null);
  };

  const handleExtract = async () => {
    setError(null);
    setExtracting(true);
    try {
      const result =
        mode === "file"
          ? await (async () => {
              if (!selectedFile) throw new Error("Choose a PDF, DOCX, or TXT file first.");
              return extractResumeFile(selectedFile);
            })()
          : await extractResumeText(pastedText, pastedFileName);
      setExtracted(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract resume information.");
    } finally {
      setExtracting(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!extracted) return;
    if (!effectiveJobId) {
      setError("Create an active job rubric before adding candidates.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveCandidate(effectiveJobId, extracted, autoScreen);
      resetAll();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save candidate record.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Upload & parse resume
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Supports PDF, DOCX, and TXT files up to 10 MB
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Close upload modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {activeJobs.length === 0 ? (
            <div className="p-4 rounded-lg border border-amber-200 bg-amber-50 text-sm text-amber-900">
              Create at least one active job rubric in the Jobs section before uploading resumes.
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Target job rubric
              </label>
              <select
                value={effectiveJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              >
                {activeJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} ({j.department || "General"})
                  </option>
                ))}
              </select>
            </div>
          )}

          {!extracted ? (
            <>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => {
                    setMode("file");
                    setError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === "file"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Upload PDF / DOCX
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("text");
                    setError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === "text"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Paste resume text
                </button>
              </div>

              {mode === "file" ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    handleFilePick(e.dataTransfer.files[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                    dragOver
                      ? "border-blue-700 bg-blue-50/40"
                      : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    className="hidden"
                    onChange={(e) => handleFilePick(e.target.files?.[0])}
                  />
                  {selectedFile ? (
                    <div className="flex flex-col items-center">
                      <FileText className="w-8 h-8 text-blue-800 mb-2" />
                      <p className="text-sm font-medium text-slate-900">{selectedFile.name}</p>
                      <p className="text-xs text-slate-500 mt-1 tabular-nums">
                        {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center">
                      <Upload className="w-8 h-8 text-slate-400 mb-2" />
                      <p className="text-sm font-medium text-slate-800">
                        Drop a resume here, or click to browse
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        PDF documents parsed multimodally · DOCX parsed via Mammoth
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500">Load sample text:</span>
                    {SAMPLE_RESUME_TEXTS.map((sample) => (
                      <button
                        key={sample.fileName}
                        type="button"
                        onClick={() => {
                          setPastedText(sample.content);
                          setPastedFileName(sample.fileName);
                          setError(null);
                        }}
                        className="text-blue-800 hover:underline font-medium cursor-pointer"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={8}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Paste full resume text including experience, education, and skills..."
                    className="w-full px-3 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
              )}

              {error && (
                <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExtract}
                  disabled={extracting || (mode === "file" ? !selectedFile : pastedText.trim().length < 40)}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
                >
                  {extracting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {extracting ? "Extracting profile..." : "Extract candidate info"}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
                <Check className="w-4 h-4" />
                <span>
                  Extracted via {extracted.parserEngine} · Confidence{" "}
                  <span className="font-mono tabular-nums">{extracted.extractionConfidence}%</span>
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    {extracted.fullName}
                  </h3>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {extracted.totalYearsExperience} yrs experience
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  {extracted.email && <span>{extracted.email}</span>}
                  {extracted.phone && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{extracted.phone}</span>
                    </>
                  )}
                  {extracted.location && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{extracted.location}</span>
                    </>
                  )}
                </div>
                {extracted.summary && (
                  <p className="text-sm text-slate-700 leading-relaxed">{extracted.summary}</p>
                )}
                <div className="pt-3 border-t border-slate-100 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Skills ({extracted.skills.length}):</span>{" "}
                  {extracted.skills.join(" · ") || "None detected"}
                </div>
                <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">
                      Experience ({extracted.experience.length})
                    </div>
                    {extracted.experience.slice(0, 3).map((exp, i) => (
                      <div key={i} className="text-slate-600 mb-1">
                        {exp.role} — {exp.company} ({exp.duration})
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">
                      Education ({extracted.education.length})
                    </div>
                    {extracted.education.slice(0, 3).map((edu, i) => (
                      <div key={i} className="text-slate-600 mb-1">
                        {edu.degree}, {edu.institution} {edu.year && `(${edu.year})`}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoScreen}
                  onChange={(e) => setAutoScreen(e.target.checked)}
                  className="rounded border-slate-300 text-blue-800 focus:ring-blue-700"
                />
                <span>Open candidate drawer and run AI screening pipeline immediately</span>
              </label>

              {error && (
                <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setExtracted(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Re-upload
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSave}
                  disabled={saving || activeJobs.length === 0}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving ? "Saving..." : "Save candidate profile"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
