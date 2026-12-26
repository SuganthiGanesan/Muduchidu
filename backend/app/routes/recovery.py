import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.routes.tasks import run
from app.services import sarvam

router = APIRouter(prefix="/api/tasks")


class Question(BaseModel):
    question: str = Field(min_length=1)


class Plan(BaseModel):
    blocker: str
    same_blocker: bool
    action: str = Field(min_length=1)
    why_easier: str


class Answer(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    answer: str = Field(min_length=1, max_length=2000)


ASK = """The user has not finished a task. Ask ONE short, specific, non-judgmental question about
what stopped them this time, based on the task and history. Reply in the language the user used
earlier, otherwise English. Return only JSON: {"question": ""}"""

PLAN = """The user is still stuck. Use their answer, the task and the earlier attempts.
Give ONE concrete action that takes about 5 minutes, smaller than before and not already tried.
blocker: a short phrase for what is stopping them now. same_blocker: true if it matches the earlier one.
why_easier: one sentence. Do not diagnose psychological conditions or invent facts.
Reply in the language of the user's answer. Return only JSON:
{"blocker": "", "same_blocker": false, "action": "", "why_easier": ""}"""


def load(task_id: int):
    rows, _ = run("select * from tasks where id = ?", (task_id,))
    if not rows:
        raise HTTPException(404, "Task not found.")
    task = rows[0]
    history = json.loads(task["history"])
    text = (f"Task: {task['title']}\nOriginal context: {task['context'][:2000]}\n"
            f"Earlier attempts: {json.dumps(history[-5:], ensure_ascii=False)}")
    return task, history, text


async def ask(system, user, model):
    try:
        return await sarvam.ask(system, user, model)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))


@router.post("/{task_id}/stuck")
async def stuck(task_id: int):
    _, _, text = load(task_id)
    return await ask(ASK, text, Question)


@router.post("/{task_id}/recover")
async def recover(task_id: int, payload: Answer):
    _, history, text = load(task_id)
    plan = await ask(PLAN, f"{text}\nQuestion: {payload.question}\nAnswer: {payload.answer}", Plan)
    history.append({**payload.model_dump(), **plan.model_dump()})
    saved = json.dumps(history, ensure_ascii=False)
    run("update tasks set history = ? where id = ?", (saved, task_id))
    run("insert into tasks (title, notes, context, history) values (?, ?, ?, ?)",
        (plan.action[:200], f"5-minute restart. {plan.why_easier}",
         text[:2000], saved))
    return plan
