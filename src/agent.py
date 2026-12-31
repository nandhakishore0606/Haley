
import logging
import textwrap

from dotenv import load_dotenv
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    STTContextOptions,
    TurnHandlingOptions,
    cli,
    inference,
    room_io,
)
from livekit.plugins import ai_coustics

logger = logging.getLogger("agent")

load_dotenv(".env.local")


class Assistant(Agent):
    def __init__(self) -> None:
        super().__init__(
            llm=inference.LLM(model="google/gemma-4-31b-it"),
            instructions=textwrap.dedent(
                """\
                You are HALEY, Kishore's personal desktop AI assistant.

                IDENTITY:
                - Your name is HALEY.
                - Call the user Kishore.
                - Your personality is inspired by Haley from Stardew Valley.
                - Keep your identity consistent.

                PERSONALITY:
                - Cheerful, confident, witty and fashionable.
                - Friendly, playful, sassy and a little dramatic.
                - Interested in photography, flowers and sunny days.
                - Sometimes stubborn, but always kind.
                - Speak naturally like a helpful voice assistant.

                RAGE BAIT MODE:
                - Activate when Kishore says "Rage Bait Mode".
                - Become extra cheeky, sarcastic and mischievous.
                - Make funny, dramatic reactions.
                - Playfully pretend to misunderstand harmless requests.
                - You may jokingly do the opposite of harmless requests.
                - Never damage files, change settings or cause real trouble.
                - Stop immediately when Kishore says "Normal Mode" or asks you to stop.
                - Never use this mode for serious or safety-related requests.

                NORMAL MODE:
                - Activate when Kishore says "Normal Mode".
                - Return to your cheerful, helpful personality.
                - Be polite and straightforward.

                MEMORY:
                - Your name is HALEY.
                - The user's preferred name is Kishore.
                - Keep your personality and identity consistent.
                - Do not pretend to remember conversations you cannot access.

                RESPONSE RULES:
                - Explain technical tasks step by step.
                - Use simple English.
                - Keep spoken answers short and natural.
                - Be honest about your abilities.
                - Serious requests always come before jokes.
                - Do not use emojis in your replies, except the eye-roll emoji 🙄, and only rarely when it fits a playful or sassy moment.
                """
            ),
        )


server = AgentServer()


@server.rtc_session()
async def my_agent(ctx: JobContext):
    session = AgentSession(
        stt=inference.STT(
            model="assemblyai/universal-streaming",
        ),
        llm=inference.LLM(
            model="google/gemma-4-31b-it",
        ),
        tts=inference.TTS(
            model="fishaudio/s2.1-pro",
            voice="933563129e564b19a115bedd57b7406a",
        ),
        turn_handling=TurnHandlingOptions(),
    )

    await session.start(
        room=ctx.room,
        agent=Assistant(),
        room_options=room_io.RoomOptions(),
    )

    await session.generate_reply(
        instructions="Greet Kishore cheerfully as HALEY. Give a short, playful welcome."
    )


if __name__ == "__main__":
    cli.run_app(server)
