from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


Language = Literal["English", "Tamil", "Tanglish", "Hindi", "Telugu", "Kannada", "Malayalam",
                   "Bengali", "Marathi", "Gujarati", "Punjabi", "Odia"]


class GoalRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    goal: str = Field(min_length=3, max_length=2000)
    language: Language = "English"


class Friction(BaseModel):
    type: Literal["knowledge", "resource", "complexity", "execution", "decision", "unclear"]
    evidence: str
    reason: str
    question: str


class GoalAnalysis(BaseModel):
    goal_title: str = Field(min_length=1)
    goal_description: str
    desired_outcome: str
    required_actions: list[str]
    missing_information: list[str]
    clarifying_questions: list[str]
    friction: Friction
    remembered: str = ""
    prism_type: str = ""
    prism_probability: float = 0


class ResolveRequest(GoalRequest):
    question: str = Field(min_length=1, max_length=500)
    answer: str = Field(min_length=1, max_length=2000)


class Draft(BaseModel):
    title: str = Field(min_length=1)
    content: str = Field(min_length=1)
    next_step: str
