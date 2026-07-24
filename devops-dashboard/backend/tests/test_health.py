import pytest


@pytest.mark.asyncio
async def test_health_check(client):
    """Against the real Postgres/Redis this test suite runs against
    (see conftest.py), both dependencies should be reachable."""
    response = await client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["checks"]["database"] == "ok"
    assert body["checks"]["redis"] == "ok"
