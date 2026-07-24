# DevOps Dashboard — Backend

Production-grade backend for an AI-powered DevOps Dashboard. FastAPI +
PostgreSQL + Redis, with a pluggable AI provider layer (OpenAI / Gemini /
OpenRouter) for log summarization, root cause analysis, deployment failure
prediction, error classification, and incident recommendations.

## Architecture

Single FastAPI application, modular versioned routers, layered architecture:

```
Router (app/api/v1/routers)
   → Service (app/services)         business logic
     → Repository (app/repositories) data access, repository pattern
       → Model (app/models)          SQLAlchemy ORM
Schema (app/schemas) — Pydantic request/response models, decoupled from ORM
AI (app/ai) — provider-agnostic LLM abstraction
Core (app/core) — config, security, logging, exceptions, redis
```

## Local Development

```bash
cp .env.example .env
# fill in JWT_SECRET_KEY at minimum

docker compose up --build
```

API available at `http://localhost:8000`, interactive docs at `/docs`.

## Running Tests

```bash
pip install -r requirements.txt
pytest
```

## Migrations

```bash
alembic revision --autogenerate -m "description"
alembic upgrade head
```

## Deployment

- **API**: Render (Docker deploy from this repo)
- **Database**: Neon PostgreSQL
- **Cache**: Upstash Redis
- **CI/CD**: GitHub Actions
- **Monitoring**: Prometheus + Grafana
