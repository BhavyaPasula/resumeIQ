import { useCallback, useEffect, useMemo, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  Briefcase,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  auth,
  googleProvider,
  testFirestoreConnection,
} from "./lib/firebase";
import {
  createCandidate,
  createJob,
  createScreening,
  deleteCandidate,
  deleteJob,
  deleteScreening,
  fetchWorkspaceData,
  updateCandidateDecision,
  updateJob,
  upsertUserProfile,
  type JobInput,
} from "./lib/repository";
import {
  runScreeningPipeline,
  type ExtractedResumeResponse,
} from "./lib/api";
import { PIPELINE_NODES } from "./lib/templates";
import type {
  AgentTraceStep,
  AppView,
  CandidateRecord,
  HumanDecision,
  JobRecord,
  ScreeningRecord,
} from "./types";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SignInView } from "./components/SignInView";
import { OverviewView } from "./components/OverviewView";
import { JobsView } from "./components/JobsView";
import { CandidatesView } from "./components/CandidatesView";
import { CompareView } from "./components/CompareView";
import { EvaluationLabView } from "./components/EvaluationLabView";
import { ResumeUploadModal } from "./components/ResumeUploadModal";
import { CandidateDrawer } from "./components/CandidateDrawer";

const AVATAR_FALLBACK = "/src/assets/images/hirewise_recruiter_avatar_1798020136370.jpg";

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "jobs", label: "Jobs & Rubrics", icon: Briefcase },
  { id: "candidates", label: "Candidates", icon: Users },
  { id: "compare", label: "Compare", icon: Scale },
  { id: "lab", label: "Evaluation Lab", icon: FlaskConical },
];

function HireWiseWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [screenings, setScreenings] = useState<ScreeningRecord[]>([]);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [activeCandidateId, setActiveCandidateId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [blindMode, setBlindMode] = useState(true);

  const [screeningActive, setScreeningActive] = useState(false);
  const [liveTrace, setLiveTrace] = useState<AgentTraceStep[]>([]);
  const [screenError, setScreenError] = useState<string | null>(null);

  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await upsertUserProfile({
            uid: nextUser.uid,
            displayName: nextUser.displayName,
            email: nextUser.email,
            photoURL: nextUser.photoURL,
          });
        } catch (err) {
          console.error("Failed to sync user profile:", err);
        }
      }
    });
    return unsub;
  }, []);

  const loadData = useCallback(async (uid: string) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const data = await fetchWorkspaceData(uid);
      setJobs(data.jobs);
      setCandidates(data.candidates);
      setScreenings(data.screenings);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : "Could not load your recruitment workspace."
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      void loadData(user.uid);
    } else if (authReady && !user) {
      setJobs([]);
      setCandidates([]);
      setScreenings([]);
      setActiveCandidateId(null);
      setCompareIds([]);
    }
  }, [authReady, user, loadData]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Google sign-in was cancelled or blocked. Please try again."
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView("overview");
  };

  const handleCreateJob = async (input: JobInput) => {
    if (!user) return;
    await createJob(user.uid, input);
    await loadData(user.uid);
  };

  const handleUpdateJob = async (jobId: string, input: JobInput) => {
    if (!user) return;
    await updateJob(jobId, input);
    await loadData(user.uid);
  };

  const handleDeleteJob = async (jobId: string) => {
    if (!user) return;
    await deleteJob(jobId);
    await loadData(user.uid);
  };

  const handleRunScreening = async (
    candidate: CandidateRecord,
    job: JobRecord,
    useBlindMode: boolean
  ) => {
    if (!user) return;
    setScreeningActive(true);
    setScreenError(null);
    setLiveTrace(
      PIPELINE_NODES.map((n) => ({
        nodeId: n.id,
        label: n.label,
        status: "pending",
        durationMs: 0,
        summary: "",
      }))
    );

    try {
      const result = await runScreeningPipeline(candidate, job, useBlindMode, {
        onNodeStart: (nodeId) => {
          setLiveTrace((prev) =>
            prev.map((step) =>
              step.nodeId === nodeId ? { ...step, status: "running" } : step
            )
          );
        },
        onNodeComplete: (completedStep) => {
          setLiveTrace((prev) =>
            prev.map((step) =>
              step.nodeId === completedStep.nodeId ? completedStep : step
            )
          );
        },
      });

      const saved = await createScreening(user.uid, {
        jobId: job.id,
        candidateId: candidate.id,
        ...result,
      });

      setScreenings((prev) => [saved, ...prev]);
    } catch (err) {
      setScreenError(
        err instanceof Error ? err.message : "AI screening pipeline failed."
      );
      setLiveTrace((prev) =>
        prev.map((s) => (s.status === "running" ? { ...s, status: "error" } : s))
      );
    } finally {
      setScreeningActive(false);
    }
  };

  const handleSaveCandidate = async (
    jobId: string,
    extracted: ExtractedResumeResponse,
    autoScreen: boolean
  ): Promise<CandidateRecord> => {
    if (!user) throw new Error("You must be signed in.");
    const created = await createCandidate(user.uid, {
      jobId,
      fullName: extracted.fullName,
      email: extracted.email,
      phone: extracted.phone,
      location: extracted.location,
      summary: extracted.summary,
      skills: extracted.skills,
      experience: extracted.experience,
      education: extracted.education,
      certifications: extracted.certifications,
      totalYearsExperience: extracted.totalYearsExperience,
      sourceFileName: extracted.sourceFileName,
      parserEngine: extracted.parserEngine,
      rawTextExcerpt: extracted.rawTextExcerpt,
      extractionConfidence: extracted.extractionConfidence,
    });

    await loadData(user.uid);
    setActiveCandidateId(created.id);
    setLiveTrace([]);
    setScreenError(null);

    if (autoScreen) {
      const targetJob = jobs.find((j) => j.id === jobId);
      if (targetJob) {
        void handleRunScreening(created, targetJob, blindMode);
      }
    }
    return created;
  };

  const handleSaveDecision = async (
    candidateId: string,
    decision: HumanDecision,
    notes: string
  ) => {
    await updateCandidateDecision(candidateId, decision, notes);
    setCandidates((prev) =>
      prev.map((c) =>
        c.id === candidateId ? { ...c, humanDecision: decision, recruiterNotes: notes } : c
      )
    );
  };

  const handleDeleteCandidate = async (candidateId: string) => {
    if (!user) return;
    const relatedScreenings = screenings.filter((s) => s.candidateId === candidateId);
    for (const scr of relatedScreenings) {
      await deleteScreening(scr.id);
    }
    await deleteCandidate(candidateId);
    setCompareIds((prev) => prev.filter((id) => id !== candidateId));
    await loadData(user.uid);
  };

  const handleToggleCompare = (candidateId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(candidateId)) return prev.filter((id) => id !== candidateId);
      if (prev.length >= 4) return [...prev.slice(1), candidateId];
      return [...prev, candidateId];
    });
  };

  const candidateCountByJob = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of candidates) {
      map.set(c.jobId, (map.get(c.jobId) || 0) + 1);
    }
    return map;
  }, [candidates]);

  const activeCandidate = useMemo(
    () => candidates.find((c) => c.id === activeCandidateId) || null,
    [candidates, activeCandidateId]
  );

  const activeJob = useMemo(
    () => (activeCandidate ? jobs.find((j) => j.id === activeCandidate.jobId) : undefined),
    [activeCandidate, jobs]
  );

  const activeScreening = useMemo(
    () =>
      activeCandidate
        ? screenings.find((s) => s.candidateId === activeCandidate.id)
        : undefined,
    [activeCandidate, screenings]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Loading HireWise AI...</div>
      </div>
    );
  }

  if (!user) {
    return <SignInView onSignIn={handleSignIn} error={authError} />;
  }

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === view)?.label || "Overview";
  const avatarSrc = !avatarFailed && user.photoURL ? user.photoURL : AVATAR_FALLBACK;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 shrink-0">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            HireWise AI
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-blue-50 text-blue-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-blue-800" : "text-slate-400"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 shrink-0">
          <div className="flex items-center gap-3 mb-3">
            <img
              src={avatarSrc}
              alt={user.displayName || "Recruiter profile"}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {user.displayName || "Recruiter"}
              </div>
              <div className="text-xs text-slate-500 truncate">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile slide-over nav */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/35">
          <div className="w-64 bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-lg font-bold text-slate-900">HireWise AI</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setView(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                      active ? "bg-blue-50 text-blue-900" : "text-slate-600"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-5 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0">
              <span className="hidden sm:inline whitespace-nowrap">Workspace</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">{currentNavLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload resume
          </button>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-5 lg:px-8 py-8">
          {dataError && (
            <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
              {dataError}
            </div>
          )}

          {loadingData && jobs.length === 0 && candidates.length === 0 ? (
            <div className="space-y-4">
              <div className="h-8 w-56 bg-slate-200/70 rounded animate-pulse" />
              <div className="h-28 w-full bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-64 w-full bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {view === "overview" && (
                <OverviewView
                  jobs={jobs}
                  candidates={candidates}
                  screenings={screenings}
                  onNavigate={setView}
                  onOpenUpload={() => setUploadOpen(true)}
                  onSelectCandidate={(id) => {
                    setActiveCandidateId(id);
                    setLiveTrace([]);
                    setScreenError(null);
                  }}
                />
              )}
              {view === "jobs" && (
                <JobsView
                  jobs={jobs}
                  candidateCountByJob={candidateCountByJob}
                  onCreateJob={handleCreateJob}
                  onUpdateJob={handleUpdateJob}
                  onDeleteJob={handleDeleteJob}
                />
              )}
              {view === "candidates" && (
                <CandidatesView
                  jobs={jobs}
                  candidates={candidates}
                  screenings={screenings}
                  compareIds={compareIds}
                  onToggleCompare={handleToggleCompare}
                  onGoToCompare={() => setView("compare")}
                  onOpenUpload={() => setUploadOpen(true)}
                  onSelectCandidate={(id) => {
                    setActiveCandidateId(id);
                    setLiveTrace([]);
                    setScreenError(null);
                  }}
                />
              )}
              {view === "compare" && (
                <CompareView
                  jobs={jobs}
                  candidates={candidates}
                  screenings={screenings}
                  selectedIds={compareIds}
                  onToggleId={handleToggleCompare}
                  onSelectCandidate={(id) => {
                    setActiveCandidateId(id);
                    setLiveTrace([]);
                    setScreenError(null);
                  }}
                />
              )}
              {view === "lab" && (
                <EvaluationLabView
                  jobs={jobs}
                  candidates={candidates}
                  screenings={screenings}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ResumeUploadModal
        open={uploadOpen}
        jobs={jobs}
        onClose={() => setUploadOpen(false)}
        onSaveCandidate={handleSaveCandidate}
      />

      <CandidateDrawer
        candidate={activeCandidate}
        job={activeJob}
        screening={activeScreening}
        screeningActive={screeningActive}
        liveTrace={liveTrace}
        blindMode={blindMode}
        onToggleBlindMode={setBlindMode}
        onClose={() => setActiveCandidateId(null)}
        onRunScreening={handleRunScreening}
        onSaveDecision={handleSaveDecision}
        onDeleteCandidate={handleDeleteCandidate}
        screenError={screenError}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HireWiseWorkspace />
    </ErrorBoundary>
  );
}
