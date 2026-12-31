import { Room, RoomEvent } from "https://cdn.jsdelivr.net/npm/livekit-client@2.26.2/+esm";

const connectButton = document.getElementById("connect-button");
const micButton = document.getElementById("mic-button");
const statusText = document.getElementById("status-text");
const haleyMessage = document.getElementById("haley-message");
const liveSubtitle = document.getElementById("live-subtitle");
const waveformBars = document.querySelectorAll("#waveform span");
const haleySprite = document.getElementById("haley-sprite");
const expressions = { neutral: "assets/haley-0.png", talking: "assets/haley-1.png", sassy: "assets/haley-3.png", surprised: "assets/haley-4.png", happy: "assets/haley-5.png", sad: "assets/haley-6.png", laugh: "assets/haley-8.png", blink: "assets/haley-9.png" };
let talkTimer = null;
Object.values(expressions).forEach(src => { const i = new Image(); i.src = src; });
const haleySpriteNext = document.getElementById("haley-sprite-next");
let currentExpression = expressions.neutral;
function setExpression(name) {
    if (!haleySprite || !haleySpriteNext || !expressions[name] || currentExpression === expressions[name]) return;
    currentExpression = expressions[name];
    haleySpriteNext.src = currentExpression;
    haleySpriteNext.onload = () => {
        haleySpriteNext.style.opacity = "1";
        setTimeout(() => { haleySprite.src = currentExpression; haleySpriteNext.style.opacity = "0"; }, 460);
    };
}
function expressionFor(text) {
    const t = text.toLowerCase();
    if (t.includes("🙄") || t.includes("seriously") || t.includes("ugh")) return "sassy";
    if (t.includes("haha") || t.includes("funny") || t.includes("laugh")) return "laugh";
    if (t.includes("sorry") || t.includes("sad")) return "sad";
    if (t.includes("wow") || t.includes("really?") || t.includes("surprise")) return "surprised";
    if (t.includes("sunflower") || t.includes("happy") || t.includes("love") || t.includes("great")) return "happy";
    return "talking";
}

const room = new Room();
let connected = false;
let micEnabled = false;
let haleySpeaking = false;
let audioContext = null;
let analyser = null;
let waveformRunning = false;

function setStatus(text) { statusText.textContent = text; }
function setMicUI() {
    micButton.classList.toggle("muted", !micEnabled);
    micButton.title = micEnabled ? "Microphone ON" : "Microphone OFF";
}

function startWaveform(track) {
    if (!track.mediaStreamTrack || waveformRunning) return;
    audioContext = audioContext || new AudioContext();
    if (audioContext.state === "suspended") audioContext.resume();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.75;
    const source = audioContext.createMediaStreamSource(new MediaStream([track.mediaStreamTrack]));
    source.connect(analyser);
    waveformRunning = true;
    const data = new Uint8Array(analyser.frequencyBinCount);
    function draw() {
        requestAnimationFrame(draw);
        analyser.getByteFrequencyData(data);
        let level = 0;
        waveformBars.forEach((bar, i) => {
            const value = data[4 + i * 4] / 255;
            level = Math.max(level, value);
            bar.style.transform = `scaleY(${1 + value * 4})`;
        });
        const speaking = level > 0.08;
        if (speaking !== haleySpeaking) {
            haleySpeaking = speaking;
            if (connected) setStatus(speaking ? "Speaking..." : (micEnabled ? "Listening..." : "Connected - Microphone OFF"));
            if (speaking && !talkTimer) {
                let flip = false;
                talkTimer = setInterval(() => { flip = !flip; setExpression(flip ? "blink" : expressionFor(haleyMessage.textContent)); }, 320);
            } else if (!speaking && talkTimer) {
                clearInterval(talkTimer); talkTimer = null; setExpression("neutral");
            }
        }
    }
    draw();
}

// Live subtitles: agent transcriptions arrive on the lk.transcription text stream.
room.registerTextStreamHandler("lk.transcription", async (reader, participantInfo) => {
    let text = "";
    for await (const chunk of reader) {
        text += chunk;
        const clean = text.trim();
        if (!clean) continue;
        if (participantInfo.identity === room.localParticipant.identity) {
            liveSubtitle.textContent = "You: " + clean;
            if (connected && !haleySpeaking) { setStatus("Thinking..."); setExpression("surprised"); }
        } else {
            haleyMessage.textContent = clean; setExpression(expressionFor(clean));
        }
    }
});

room.on(RoomEvent.Connected, () => {
    connected = true;
    setStatus("Connected");
    connectButton.textContent = "Connected";
    connectButton.disabled = true;
});

room.on(RoomEvent.Disconnected, () => {
    connected = false;
    micEnabled = false;
    setMicUI();
    setStatus("Disconnected");
    haleyMessage.textContent = "Connection lost. Let's try again!";
    connectButton.textContent = "Connect to HALEY";
    connectButton.disabled = false;
});

room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
    if (track.kind !== "audio") return;
    const audioElement = track.attach();
    audioElement.autoplay = true;
    audioElement.setAttribute("playsinline", "");
    document.body.appendChild(audioElement);
    audioElement.play().catch(() => setStatus("Click the page to enable audio"));
    startWaveform(track);
});

micButton.addEventListener("click", async () => {
    if (!connected) return;
    micEnabled = !micEnabled;
    await room.localParticipant.setMicrophoneEnabled(micEnabled);
    setMicUI();
    if (!haleySpeaking) setStatus(micEnabled ? "Listening..." : "Connected - Microphone OFF");
});

connectButton.addEventListener("click", async () => {
    if (connected) return;
    connectButton.disabled = true;
    setStatus("Connecting...");
    haleyMessage.textContent = "One moment! I'm getting ready...";
    try {
        const response = await fetch("/token");
        if (!response.ok) throw new Error("Could not get LiveKit token");
        const data = await response.json();
        await room.connect(data.url, data.token);
        await room.startAudio();
        micEnabled = true;
        await room.localParticipant.setMicrophoneEnabled(true);
        setMicUI();
        setStatus("Listening...");
        haleyMessage.textContent = "I'm listening! Say hello!";
    } catch (error) {
        console.error("HALEY connection error:", error);
        setStatus("Connection failed");
        haleyMessage.textContent = "I couldn't connect. Please try again.";
        connectButton.textContent = "Connect to HALEY";
        connectButton.disabled = false;
        if (room.state === "connected") await room.disconnect();
    }
});

setMicUI();
