import pytest


@pytest.mark.asyncio
async def test_forgot_password_always_returns_202(client):
    # Unregistered email — must not reveal whether the account exists.
    resp = await client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    assert resp.status_code == 202


@pytest.mark.asyncio
async def test_reset_password_end_to_end(client, monkeypatch):
    captured = {}

    async def fake_send_email(to_email, subject, body):
        captured["to"] = to_email
        captured["body"] = body

    monkeypatch.setattr("app.services.auth_service.send_email", fake_send_email)

    await client.post(
        "/api/v1/auth/signup",
        json={"email": "resetme@example.com", "password": "OldPassword1!"},
    )
    client.cookies.clear()

    forgot = await client.post("/api/v1/auth/forgot-password", json={"email": "resetme@example.com"})
    assert forgot.status_code == 202
    assert captured["to"] == "resetme@example.com"

    # Pull the raw token out of the email body the same way a user would
    # click the link: "...?token=<raw_token>"
    token = captured["body"].split("token=")[1].split("\n")[0].strip()

    reset = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "NewPassword1!"},
    )
    assert reset.status_code == 204

    old_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "resetme@example.com", "password": "OldPassword1!"},
    )
    assert old_login.status_code == 401

    new_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "resetme@example.com", "password": "NewPassword1!"},
    )
    assert new_login.status_code == 200

    # One-time use: the same token can't be replayed.
    replay = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "AnotherPass1!"},
    )
    assert replay.status_code == 401


@pytest.mark.asyncio
async def test_reset_password_rejects_bogus_token(client):
    resp = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": "not-a-real-token", "new_password": "NewPassword1!"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_change_password_requires_current_password(client):
    await client.post(
        "/api/v1/auth/signup",
        json={"email": "changeme@example.com", "password": "OldPassword1!"},
    )
    wrong = await client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "WrongOld1!", "new_password": "NewPassword1!"},
    )
    assert wrong.status_code == 401

    ok = await client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "OldPassword1!", "new_password": "NewPassword1!"},
    )
    assert ok.status_code == 204

    # Old cookie is invalidated (token_version bumped) — /me should be 401
    # until they log in again with the new password.
    me = await client.get("/api/v1/users/me")
    assert me.status_code == 401

    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "changeme@example.com", "password": "NewPassword1!"},
    )
    assert login.status_code == 200
