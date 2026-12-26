from fastapi import FastAPI

from app.routes.history import router as history_router
from app.routes.recovery import router as recovery_router
from app.routes.tasks import router as task_router
from app.routes.goals import router
from app.routes.voice import router as voice_router

app = FastAPI(title="MUDICHIDU")
app.include_router(router)
app.include_router(voice_router)
app.include_router(task_router)
app.include_router(recovery_router)
app.include_router(history_router)
