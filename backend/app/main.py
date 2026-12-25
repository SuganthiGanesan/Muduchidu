from fastapi import FastAPI

from app.routes.goals import router

app = FastAPI(title="MUDICHIDU")
app.include_router(router)
