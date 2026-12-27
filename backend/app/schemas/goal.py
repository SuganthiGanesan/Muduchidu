from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


Language = Literal[
    "English", "Tamil", "Tanglish", "Hindi", "Telugu", "Kannada", "Malayalam",
    "Bengali", "Marathi", "Gujarati", "Punjabi", "Odia",
]


class GoalRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    goal: str = Field(min_length=3, max_length=2000)
    struggle: str = Field(default="", max_length=2000)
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
    recommended_approach: str = ""
    remembered: str = ""
    prism_type: str = ""
    prism_probability: float = 0
    trace: list[dict] = Field(default_factory=list)


class ResolveRequest(GoalRequest):
    document: str = Field(default="", max_length=8000)
    question: str = Field(min_length=1, max_length=500)
    answer: str = Field(min_length=1, max_length=2000)


class Draft(BaseModel):
    title: str = Field(min_length=1)
    content: str = Field(min_length=1)
    next_step: str
    trace: list[dict] = Field(default_factory=list)


class GoalPlanOut(BaseModel):
    milestones: list[str] = Field(min_length=1)
    first_task: str
    strategy_note: str = ""


class RescueAnalysisOut(BaseModel):
    feasible: bool
    feasibility_note: str
    critical_steps: list[str]
    postpone_or_drop: list[str]
    immediate_action: str
    time_budget_note: str = ""


class EmailDraftOut(BaseModel):
    subject: str = Field(min_length=1)
    body: str = Field(min_length=1)
    follow_up_tip: str = ""


class DailyRecommendationOut(BaseModel):
    headline: str
    recommendation: str
    focus_task_title: str = ""
    reason: str = ""


class ScheduleRecommendOut(BaseModel):
    ordered_task_ids: list[int]
    rationale: str


class ChatAction(BaseModel):
    type: Literal[
        "create_task",
        "complete_task",
        "create_goal",
        "schedule_block",
        "set_reminder",
        "save_memory",
    ]
    title: str = ""
    description: str = ""
    priority: Literal["Low", "Medium", "High", "Urgent"] = "Medium"
    task_id: int | None = None
    due_at: str | None = None
    remind_at: str | None = None
    target_date: str | None = None
    milestones: list[str] = Field(default_factory=list)
    block_date: str | None = None
    start_time: str | None = None
    end_time: str | None = None
    kind: Literal["worked", "failed", "preference", "note"] = "note"
    content: str = ""


class ChatReplyOut(BaseModel):
    reply: str = Field(min_length=1)
    actions: list[ChatAction] = Field(default_factory=list)
    suggested_followups: list[str] = Field(default_factory=list)
    navigate_to: str = ""
