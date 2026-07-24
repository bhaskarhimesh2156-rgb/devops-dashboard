"""
Aggregates all v1 domain routers into a single APIRouter, mounted once
in main.py under settings.API_V1_PREFIX. Each new feature adds its router
here — main.py never needs to change again.
"""
from fastapi import APIRouter

from app.api.v1.routers import ai, auth, deployments, logs, projects, users

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(projects.router, prefix="/projects", tags=["Projects"])
api_router.include_router(deployments.router, prefix="/deployments", tags=["Deployments"])
api_router.include_router(logs.router, prefix="/logs", tags=["Logs"])
api_router.include_router(ai.router, prefix="/ai", tags=["AI"])
