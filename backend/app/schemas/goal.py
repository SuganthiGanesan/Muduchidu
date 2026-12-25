from pydantic import BaseModel, ConfigDict, Field


class GoalRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    goal: str = Field(min_length=3, max_length=2000)


class GoalAnalysis(BaseModel):
    goal_title: str = Field(min_length=1)
    goal_description: str
    desired_outcome: str
    required_actions: list[str]
    missing_information: list[str]
    clarifying_questions: list[str]
