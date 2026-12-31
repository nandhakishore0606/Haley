
import { Room, RoomEvent } from "https://cdn.jsdelivr.net/npm/livekit-client@2.26.2/+esm";

// =====================================
// HALEY CHARACTER ELEMENTS
// =====================================

const haleySprite = document.getElementById("haley-sprite");
const characterPlaceholder = document.getElementById("character-placeholder");

if (haleySprite) {
    haleySprite.addEventListener("load", () => {
        haleySprite.style.display = "block";

        if (characterPlaceholder) {
            characterPlaceholder.style.display = "none";
        }
    });

    haleySprite.addEventListener("error", () => {
        haleySprite.style.display = "none";

        if (characterPlaceholder) {
            characterPlaceholder.style.display = "block";
        }
    });
}

// =====================================
// WEBPAGE ELEMENTS
// =====================================

const connectButton = document.getElementById("connect-button");
const voiceStatus = document.getElementById("voice-status");
const haleyMessage = document.getElementById("haley-message");
const waveformBars = document.querySelectorAll("#waveform span");
let audioContext = null;
let analyser = null;
let waveformRunning = false;

function startWaveform(track) {
    if (!track.mediaStreamTrack || waveformRunning) return;
    audioContext = audioContext || new AudioContext();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.75;
    const source = audioContext.createMediaStreamSource(
        new MediaStream([track.mediaStreamTrack])
    );
    source.connect(analyser);
    waveformRunning = true;

    const data = new Uint8Array(analyser.frequencyBinCount);
    function draw() {
        requestAnimationFrame(draw);
        analyser.getByteFrequencyData(data);
        waveformBars.forEach((bar, i) => {
            const value = data[4 + i * 4] / 255;
            bar.style.transform = `scaleY(${1 + value * 4})`;
        });
    }
    draw();
}

// =====================================
// LIVEKIT ROOM
// =====================================

const room = new Room();

let connected = false;

console.log("HALEY system ready!");

// =====================================
// CONNECTION EVENT
// =====================================

room.on(RoomEvent.Connected, () => {
    connected = true;

    voiceStatus.textContent = "Connected to HALEY";
    haleyMessage.textContent = "Hello! I'm HALEY. Let's talk!";

    connectButton.textContent = "Connected";
    connectButton.disabled = true;

    console.log("HALEY connected to LiveKit!");
});

// =====================================
// DISCONNECTION EVENT
// =====================================

room.on(RoomEvent.Disconnected, () => {
    connected = false;

    voiceStatus.textContent = "Disconnected";
    haleyMessage.textContent = "Connection lost. Let's try again!";

    connectButton.textContent = "Connect to Haley";
    connectButton.disabled = false;

    console.log("HALEY disconnected.");
});

// =====================================
// RECEIVE HALEY'S VOICE
// =====================================

room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
    console.log("Received a track from:", participant.identity);

    if (track.kind === "audio") {
        const audioElement = track.attach();

        audioElement.autoplay = true;
        audioElement.setAttribute("playsinline", "");

        document.body.appendChild(audioElement);

        audioElement.play().catch((error) => {
            console.error("Audio playback error:", error);
            voiceStatus.textContent = "Click the page to enable audio";
        });

        startWaveform(track);
        console.log("HALEY audio connected!");
    }
});

// =====================================
// CONNECT BUTTON
// =====================================

connectButton.addEventListener("click", async () => {
    if (connected) return;

    connectButton.disabled = true;

    voiceStatus.textContent = "Connecting...";
    haleyMessage.textContent = "One moment! I'm getting ready...";

    try {
        // Get a secure room token from our server
        const response = await fetch("/token");

        if (!response.ok) {
            throw new Error("Could not get LiveKit token");
        }

        const data = await response.json();

        // Connect to LiveKit
        await room.connect(data.url, data.token);

        console.log("Connected to LiveKit room!");

        // Enable browser audio playback
        await room.startAudio();

        // Enable and publish microphone audio
        await room.localParticipant.setMicrophoneEnabled(true);

        console.log("Microphone enabled and published!");

        voiceStatus.textContent = "Connected - Microphone ON";
        haleyMessage.textContent = "I'm listening! Say hello!";

    } catch (error) {
        console.error("HALEY connection error:", error);

        voiceStatus.textContent = "Connection failed";
        haleyMessage.textContent = "I couldn't connect. Please try again.";

        connectButton.textContent = "Connect to Haley";
        connectButton.disabled = false;

        if (room.state === "connected") {
            await room.disconnect();
        }
    }
});
