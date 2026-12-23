import { useState } from "react";
import { ArrowRight, FileText, GitBranch, Scale, ShieldCheck } from "lucide-react";

const HERO_IMAGE = "/src/assets/images/hirewise_hero_office_1798020136251.jpg";

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

const CAPABILITIES = [
  {
    icon: FileText,
    title: "Structured resume parsing",
    desc: "Upload PDF or DOCX resumes to extract normalized skills, career history, education, and certifications.",
  },
  {
    icon: GitBranch,
    title: "Multi-step screening agents",
    desc: "Run a five-node evaluation graph powered by Google Gemini with live step tracing and transparent rubric weights.",
  },
  {
    icon: Scale,
    title: "Side-by-side comparison",
    desc: "Benchmark shortlisted candidates across technical fit, experience depth, skill gaps, and interview prompts.",
  },
  {
    icon: ShieldCheck,
    title: "Blind review and consistency checks",
    desc: "Redact personal identifiers during scoring and run repeat-pass reliability audits for human-reviewed hiring.",
  },
];

export function SignInView({ onSignIn, error }: SignInViewProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="flex items-center justify-between gap-8 px-6 lg:px-10 h-16 border-b border-slate-200 bg-white">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          HireWise AI
        </a>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Workflow
          </a>
          <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Capabilities
          </a>
          <a href="#governance" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Governance
          </a>
        </nav>
        <button
          type="button"
          onClick={handleClick}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {signingIn ? "Signing in..." : "Sign in"}
        </button>
      </header>

      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-10 lg:py-16">
        <section className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-800 tracking-wide mb-4">
              Recruitment Automation & Screening System
            </p>
            <h1 className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] mb-5">
              Consistent, explainable candidate screening for hiring teams
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              Parse PDF and DOCX resumes into structured profiles, match applicants against weighted
              job rubrics using a five-stage Gemini agent pipeline, and keep every shortlisting
              decision anchored to human review.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleClick}
                disabled={signingIn}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {signingIn ? "Connecting Google account..." : "Continue with Google"}
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-500">
                Private workspace · Data isolated per recruiter
              </span>
            </div>

            {error && (
              <div className="mt-5 p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
                {error}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[320px] lg:min-h-[440px] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
              {!imgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Modern executive conference room prepared for structured talent review"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600">
                  <Scale className="w-10 h-10 mb-3 text-blue-800" />
                  <span className="font-display text-lg font-semibold text-slate-900">
                    HireWise AI Workspace
                  </span>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-6">
                <p className="text-xs text-slate-200 mb-1">Five-step evaluation graph</p>
                <p className="font-display text-base font-semibold text-white">
                  Rubric analysis · Profile review · Semantic skills · Bias audit · Weighted score
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="mt-14 pt-10 border-t border-slate-200">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">01</div>
              <p className="text-sm font-medium text-slate-900 mt-1">Define role rubric</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Weight skills, experience, education, and domain criteria to sum to 100%.
              </p>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">02</div>
              <p className="text-sm font-medium text-slate-900 mt-1">Extract resume data</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Ingest PDF, DOCX, or plain-text resumes with confidence scoring.
              </p>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">03</div>
              <p className="text-sm font-medium text-slate-900 mt-1">Stream agent trace</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Watch each screening stage complete with explainable evidence.
              </p>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">04</div>
              <p className="text-sm font-medium text-slate-900 mt-1">Review and decide</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Compare finalists side by side and record human shortlisting outcomes.
              </p>
            </div>
          </div>
        </section>

        <section id="capabilities" className="mt-14 pt-10 border-t border-slate-200">
          <h2 className="font-display text-2xl font-semibold text-slate-900 mb-8">
            Built for transparent preliminary screening
          </h2>
          <div className="grid md:grid-cols-2 gap-x-10 gap-y-8">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-4">
                  <div className="w-9 h-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0 text-blue-800">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section id="governance" className="mt-14 pt-10 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Human-in-the-loop by default
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              HireWise AI assists initial evaluation and interview preparation. Final hiring and
              shortlisting decisions always belong to recruiters, supported by blind screening toggles
              and repeat-pass consistency checks.
            </p>
          </div>
          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Includes downloadable Python & LangGraph reference pipeline
          </span>
        </section>
      </main>
    </div>
  );
}
