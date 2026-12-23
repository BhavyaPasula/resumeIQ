import type { JobInput } from "./repository";

export const ROLE_TEMPLATES: JobInput[] = [
  {
    title: "Senior Applied AI Engineer",
    department: "Platform Intelligence",
    location: "Hybrid · San Francisco",
    experienceYears: 4,
    description:
      "Design and ship production LLM-powered workflows, document parsing pipelines, and multi-agent orchestration graphs on Google Cloud. Collaborate closely with product engineers and applied scientists to ensure low latency, explainable evaluations, structured JSON extraction, and strong fairness governance.",
    requiredSkills: [
      "Python",
      "TypeScript",
      "Google Cloud Platform",
      "LangGraph",
      "Prompt Engineering",
      "REST APIs",
      "NLP",
    ],
    preferredSkills: ["Vertex AI", "React", "PostgreSQL", "Docker", "CI/CD", "LLM Evaluation"],
    rubricWeights: {
      skills: 40,
      experience: 30,
      education: 15,
      domain: 15,
    },
    status: "active",
  },
  {
    title: "Full-Stack Product Engineer",
    department: "Talent Systems",
    location: "Remote · North America",
    experienceYears: 3,
    description:
      "Build responsive, accessible web applications using React, TypeScript, and Node.js. Own end-to-end delivery across frontend interfaces, structured database schemas, API integrations, and automated testing pipelines for enterprise workflow software.",
    requiredSkills: [
      "React",
      "TypeScript",
      "Node.js",
      "Tailwind CSS",
      "SQL / NoSQL",
      "Git",
    ],
    preferredSkills: ["Firebase", "Vite", "Express", "Accessibility", "Playwright"],
    rubricWeights: {
      skills: 45,
      experience: 30,
      education: 10,
      domain: 15,
    },
    status: "active",
  },
  {
    title: "Cloud Data & ML Engineer",
    department: "Analytics Infrastructure",
    location: "Hybrid · London",
    experienceYears: 3,
    description:
      "Develop reliable data ingestion and machine learning evaluation pipelines on Google Cloud Platform. Implement automated extraction workflows, model monitoring dashboards, and scalable vector retrieval systems supporting business decision tools.",
    requiredSkills: [
      "Python",
      "SQL",
      "Google Cloud Platform",
      "Machine Learning",
      "ETL Pipelines",
      "BigQuery",
    ],
    preferredSkills: ["Vertex AI", "Terraform", "Airflow", "dbt", "Kubernetes"],
    rubricWeights: {
      skills: 40,
      experience: 35,
      education: 15,
      domain: 10,
    },
    status: "active",
  },
];

export const SAMPLE_RESUME_TEXTS: Array<{ label: string; fileName: string; content: string }> = [
  {
    label: "Priya Nair — AI Systems Engineer",
    fileName: "priya_nair_resume.txt",
    content: `Priya Nair
Seattle, WA | priya.nair@example.com | (206) 555-0194

SUMMARY
Applied AI Engineer with 5.5 years of experience architecting document processing pipelines, multi-step LLM agent systems, and cloud-native web APIs on Google Cloud Platform. Focused on reproducible evaluation metrics and human-reviewed automation.

EXPERIENCE
Senior AI Engineer — Northwind Talent Labs (2023 – Present)
- Built a LangGraph-based resume screening orchestration pipeline parsing PDF and DOCX submissions into validated Pydantic schemas.
- Reduced manual analyst triage time by 58% while maintaining 93% agreement against human hiring panel decisions.
- Deployed containerized Python and TypeScript APIs on GCP Cloud Run with Vertex AI evaluation harnesses.

Machine Learning Engineer — Cedar Analytics (2021 – 2023)
- Implemented semantic NLP matching across 120k candidate profiles using embeddings and hybrid keyword retrieval.
- Designed automated bias-auditing regression checks to flag non-job-relevant scoring variance before release.

Software Engineer — Cascade Cloud Systems (2019 – 2021)
- Developed REST APIs in Python (FastAPI) and React dashboards backed by PostgreSQL.

EDUCATION
M.S. in Computer Science, University of Washington (2019)
B.S. in Electrical Engineering, Purdue University (2017)

SKILLS
Python, TypeScript, Google Cloud Platform, Vertex AI, LangChain, LangGraph, Prompt Engineering, NLP, FastAPI, React, PostgreSQL, Docker, REST APIs, LLM Evaluation

CERTIFICATIONS
Google Cloud Professional Machine Learning Engineer`,
  },
  {
    label: "Marcus Chen — Full-Stack Engineer",
    fileName: "marcus_chen_resume.txt",
    content: `Marcus Chen
Austin, TX | marcus.chen@example.com | (512) 555-0148

SUMMARY
Full-stack engineer with 3.5 years of experience building enterprise SaaS dashboards in React, TypeScript, and Node.js. Recently began integrating structured LLM extraction APIs into internal operations tools.

EXPERIENCE
Full-Stack Software Engineer — Brightpath HR Software (2023 – Present)
- Led frontend architecture for candidate comparison tables using React, TypeScript, Vite, and Tailwind CSS.
- Built Express REST endpoints and Firestore security rules protecting multi-tenant customer data.
- Integrated automated document summarization for HR onboarding packets.

Frontend Developer — Oakridge Digital (2021 – 2023)
- Created accessible, responsive reporting interfaces with Recharts and automated unit tests.
- Improved dashboard initial load performance by 41%.

EDUCATION
B.S. in Computer Science, University of Texas at Austin (2021)

SKILLS
React, TypeScript, Node.js, Express, Tailwind CSS, Vite, Firebase, Firestore, REST APIs, Git, SQL, Docker, Prompt Engineering

CERTIFICATIONS
AWS Certified Developer – Associate`,
  },
];

export const PIPELINE_NODES = [
  { id: "jd_analyzer", label: "Analyze job rubric" },
  { id: "profile_evaluator", label: "Evaluate experience & education" },
  { id: "skill_matcher", label: "Match semantic skills" },
  { id: "bias_governance_audit", label: "Audit fairness & governance" },
  { id: "synthesis_scorer", label: "Synthesize rubric score" },
] as const;
