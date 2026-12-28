import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.routes.auth import router as auth_router
from app.routes.chat import router as chat_router
from app.routes.coach import router as coach_router
from app.routes.dashboard import router as dashboard_router
from app.routes.document import router as document_router
from app.routes.dub import router as dub_router
from app.routes.email_assistant import router as email_router
from app.routes.goals import router
from app.routes.goals_crud import router as goals_crud_router
from app.routes.history import router as history_router
from app.routes.insights import router as insights_router
from app.routes.memory import router as memory_router
from app.routes.recovery import recovery_router, router as recovery_router_tasks
from app.routes.rescue import router as rescue_router
from app.routes.review import router as review_router
from app.routes.schedule import router as schedule_router
from app.routes.settings import router as settings_router
from app.routes.tasks import router as task_router
from app.routes.voice import router as voice_router
from app.security import rate_limit_middleware

app = FastAPI(title="MUDICHIDU")

origins = [o.strip().rstrip("/") for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
has_wildcard_origin = "*" in origins or not origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=not has_wildcard_origin,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Guest-Token", "X-Visitor-Id"],
)
app.middleware("http")(rate_limit_middleware)

app.include_router(router)
app.include_router(voice_router)
app.include_router(task_router)
app.include_router(recovery_router_tasks)
app.include_router(recovery_router)
app.include_router(history_router)
app.include_router(dashboard_router)
app.include_router(goals_crud_router)
app.include_router(memory_router)
app.include_router(insights_router)
app.include_router(schedule_router)
app.include_router(rescue_router)
app.include_router(email_router)
app.include_router(settings_router)
app.include_router(document_router)
app.include_router(dub_router)
app.include_router(coach_router)
app.include_router(review_router)
app.include_router(chat_router)
app.include_router(auth_router)

# In production, serve the built frontend from the same service (after `npm run build`).
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
else:
    @app.get("/")
    def root_status():
        return {"service": "MUDICHIDU API", "status": "ok", "health": "/api/health"}
