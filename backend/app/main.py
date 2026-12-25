from fastapi import FastAPI

from app.routes.goals import router
from app.routes.voice import router as voice_router

app = FastAPI(title="MUDICHIDU")
app.include_router(router)
app.include_router(voice_router)
