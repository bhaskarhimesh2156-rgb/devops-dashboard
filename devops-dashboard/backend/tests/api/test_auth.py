import pytest


@pytest.mark.asyncio
async def test_signup_creates_user(client):
    resp = await client.post(
        "/api/v1/auth/signup",
        json={"email": "alice@example.com", "password": "StrongPass1!", "full_name": "Alice"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["user"]["email"] == "alice@example.com"
    assert "access_token" in resp.cookies


@pytest.mark.asyncio
async def test_signup_rejects_weak_password(client):
    resp = await client.post(
        "/api/v1/auth/signup",
        json={"email": "bob@example.com", "password": "weakpassword"},
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_signup_duplicate_email_rejected(client):
    payload = {"email": "dup@example.com", "password": "StrongPass1!"}
    first = await client.post("/api/v1/auth/signup", json=payload)
    assert first.status_code == 201
    second = await client.post("/api/v1/auth/signup", json=payload)
    assert second.status_code == 409


@pytest.mark.asyncio
async def test_login_wrong_password_then_me_unauthorized(client):
    await client.post(
        "/api/v1/auth/signup",
        json={"email": "carol@example.com", "password": "StrongPass1!"},
    )
    client.cookies.clear()  # signup itself logs the user in — start fresh
    bad = await client.post(
        "/api/v1/auth/login",
        json={"email": "carol@example.com", "password": "WrongPassword1!"},
    )
    assert bad.status_code == 401

    me = await client.get("/api/v1/users/me")
    assert me.status_code == 401


@pytest.mark.asyncio
async def test_login_success_then_me_and_delete(client):
    await client.post(
        "/api/v1/auth/signup",
        json={"email": "dave@example.com", "password": "StrongPass1!"},
    )
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "dave@example.com", "password": "StrongPass1!"},
    )
    assert login.status_code == 200

    me = await client.get("/api/v1/users/me")
    assert me.status_code == 200
    assert me.json()["email"] == "dave@example.com"

    delete = await client.request(
        "DELETE",
        "/api/v1/users/me",
        json={"password": "StrongPass1!", "confirm": True},
    )
    assert delete.status_code == 204

    me_after = await client.get("/api/v1/users/me")
    assert me_after.status_code == 401


@pytest.mark.asyncio
async def test_account_lockout_after_repeated_failures(client):
    await client.post(
        "/api/v1/auth/signup",
        json={"email": "erin@example.com", "password": "StrongPass1!"},
    )
    for _ in range(5):
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "erin@example.com", "password": "WrongPassword1!"},
        )
        assert resp.status_code == 401

    locked = await client.post(
        "/api/v1/auth/login",
        json={"email": "erin@example.com", "password": "StrongPass1!"},
    )
    assert locked.status_code == 403
