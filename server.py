
import os

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from livekit import api

load_dotenv(".env.local")

app = FastAPI()

LIVEKIT_URL = os.getenv("LIVEKIT_URL")
LIVEKIT_API_KEY = os.getenv("LIVEKIT_API_KEY")
LIVEKIT_API_SECRET = os.getenv("LIVEKIT_API_SECRET")


@app.get("/token")
async def get_token():
    if not LIVEKIT_URL or not LIVEKIT_API_KEY or not LIVEKIT_API_SECRET:
        raise HTTPException(
            status_code=500,
            detail="LiveKit credentials are missing from .env.local",
        )

    token = (
        api.AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET)
        .with_identity("haley-user")
        .with_grants(
            api.VideoGrants(
                room_join=True,
                room="haley-room",
            )
        )
    )

    return {
        "token": token.to_jwt(),
        "url": LIVEKIT_URL,
    }


app.mount(
    "/",
    StaticFiles(directory="web", html=True),
    name="web",
)
