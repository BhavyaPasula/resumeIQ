export const PYTHON_CURRICULUM_REFERENCE = `"""
HireWise AI — Reference Python Pipeline (Curriculum Modules 2, 3 & 5)
Demonstrates PDF/DOCX extraction, structured LLM parsing, and a multi-node
LangGraph candidate screening workflow backed by Google Gemini / Vertex AI.

Dependencies:
  pip install pdfplumber python-docx pydantic langchain-google-genai langgraph
"""

from __future__ import annotations
from typing import TypedDict, List, Literal
from pathlib import Path

import pdfplumber
import docx
from pydantic import BaseModel, Field
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import StateGraph, END


# ---------------------------------------------------------------------------
# Module 2: Resume Parsing & Candidate Information Extraction
# ---------------------------------------------------------------------------

def extract_raw_text(file_path: str) -> str:
    path = Path(file_path)
    suffix = path.suffix.lower()

    if suffix == ".pdf":
        pages = []
        with pdfplumber.open(path) as pdf:
            for page in pdf.pages:
                text = page.extract_text() or ""
                if text.strip():
                    pages.append(text)
        return "\\n\\n".join(pages)

    if suffix == ".docx":
        document = docx.Document(path)
        return "\\n".join(p.text for p in document.paragraphs if p.text.strip())

    raise ValueError(f"Unsupported format: {suffix}. Expected .pdf or .docx")


class ExperienceItem(BaseModel):
    role: str
    company: str
    duration: str
    highlights: List[str] = Field(default_factory=list)


class CandidateProfile(BaseModel):
    full_name: str
    email: str = ""
    location: str = ""
    total_years_experience: float = 0.0
    skills: List[str] = Field(default_factory=list)
    education: List[str] = Field(default_factory=list)
    experience: List[ExperienceItem] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Module 3: LangGraph Screening State Machine
# ---------------------------------------------------------------------------

class ScreeningState(TypedDict, total=False):
    raw_resume: str
    job_description: str
    rubric_weights: dict[str, float]
    blind_mode: bool
    profile: dict
    jd_requirements: dict
    skill_match: dict
    bias_audit_notes: str
    dimension_scores: dict[str, int]
    overall_score: int
    recommendation: Literal["Strong Match", "Potential Match", "Needs Review", "Not Recommended"]
    rationale: str
    interview_questions: List[str]


llm = ChatGoogleGenerativeAI(model="gemini-helium")


def node_analyze_jd(state: ScreeningState) -> ScreeningState:
    prompt = f"""Extract mandatory skills, preferred skills, seniority level, and
    domain keywords from this job description:\\n\\n{state["job_description"]}"""
    res = llm.invoke(prompt)
    return {"jd_requirements": {"summary": res.content}}


def node_evaluate_profile(state: ScreeningState) -> ScreeningState:
    profile = dict(state["profile"])
    if state.get("blind_mode"):
        for pii_key in ("full_name", "email", "phone", "location"):
            profile.pop(pii_key, None)
    prompt = f"""Evaluate experience depth, quantified outcomes, and education
    relevance against the job requirements.\\n\\nProfile: {profile}"""
    res = llm.invoke(prompt)
    return {"profile": {**profile, "evaluation_summary": res.content}}


def node_match_skills(state: ScreeningState) -> ScreeningState:
    prompt = f"""Perform semantic skill alignment (including synonyms/transferable skills)
    between the candidate and the job requirements.
    Requirements: {state["jd_requirements"]}
    Candidate skills: {state["profile"].get("skills", [])}"""
    res = llm.invoke(prompt)
    return {"skill_match": {"analysis": res.content}}


def node_bias_audit(state: ScreeningState) -> ScreeningState:
    prompt = f"""Audit this screening draft for any bias markers (age, gender,
    institution prestige, non-job-relevant phrasing). Return governance notes.
    Draft: {state["skill_match"]}"""
    res = llm.invoke(prompt)
    return {"bias_audit_notes": str(res.content)}


def node_synthesize_score(state: ScreeningState) -> ScreeningState:
    weights = state.get("rubric_weights", {
        "skills": 0.40,
        "experience": 0.30,
        "education": 0.15,
        "domain": 0.15,
    })
    scores = state.get("dimension_scores", {
        "skills": 80,
        "experience": 75,
        "education": 85,
        "domain": 70,
    })
    weighted = round(sum(scores[k] * weights[k] for k in weights))
    tier = (
        "Strong Match" if weighted >= 80 else
        "Potential Match" if weighted >= 65 else
        "Needs Review" if weighted >= 45 else
        "Not Recommended"
    )
    return {
        "overall_score": weighted,
        "recommendation": tier,
    }


def build_screening_graph():
    graph = StateGraph(ScreeningState)
    graph.add_node("jd_analyzer", node_analyze_jd)
    graph.add_node("profile_evaluator", node_evaluate_profile)
    graph.add_node("skill_matcher", node_match_skills)
    graph.add_node("bias_governance_audit", node_bias_audit)
    graph.add_node("synthesis_scorer", node_synthesize_score)

    graph.set_entry_point("jd_analyzer")
    graph.add_edge("jd_analyzer", "profile_evaluator")
    graph.add_edge("profile_evaluator", "skill_matcher")
    graph.add_edge("skill_matcher", "bias_governance_audit")
    graph.add_edge("bias_governance_audit", "synthesis_scorer")
    graph.add_edge("synthesis_scorer", END)
    return graph.compile()
`;
