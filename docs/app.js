import {
  AGENT_DEFINITIONS,
  buildSceneVisuals,
  buildStrategy,
  checkFacts,
  generateScript,
  generateSEO,
  preloadPiperVoice,
  renderVerticalShort,
  researchTopic,
  runQualityControl,
  synthesizeVoicesForScenes,
} from "./engine.js?v=12";

const DB_NAME = "CuriousByteStudioDB";
const DB_VERSION = 1;
const STORAGE_KEY_SETTINGS = "cb_web_settings_v1";
const STORAGE_KEY_AUTH = "cb_web_yt_auth_v1";

const DEFAULT_SETTINGS = {
  batchTarget: 3,
  dailyUploadLimit: 3,
  privacyStatus: "unlisted",
  voiceId: "en_US-ryan-low",
  resolution: "720x1280",
  fps: 24,
  autoPublish: false,
  ytClientId: "",
  geminiApiKey: "",
};

const state = {
  factoryState: "STOPPED", // STOPPED | RUNNING | PAUSED
  isProcessing: false,
  queue: [],
  agents: AGENT_DEFINITIONS.map((a) => ({
    ...a,
    status: "IDLE",
    lastMessage: a.role,
  })),
  logs: [],
  jobs: [],
  reports: [],
  settings: loadSettings(),
  ytToken: null,
  ytTokenExpiresAt: 0,
  ytChannel: null,
  previewJobId: null,
  previewObjectUrl: null,
  sharedAudioCtx: null,
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettingsStorage() {
  localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(state.settings));
}

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("jobs")) db.createObjectStore("jobs", { keyPath: "id" });
      if (!db.objectStoreNames.contains("videos")) db.createObjectStore("videos", { keyPath: "id" });
      if (!db.objectStoreNames.contains("reports")) db.createObjectStore("reports", { keyPath: "reportDate" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(storeName, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function ensureAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!state.sharedAudioCtx) {
    state.sharedAudioCtx = new Ctx();
  }
  if (state.sharedAudioCtx.state === "suspended") {
    state.sharedAudioCtx.resume().catch(() => {});
  }
  return state.sharedAudioCtx;
}

function showToast(msg) {
  const area = document.getElementById("toast-area");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  area.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatStatusLabel(raw) {
  const s = String(raw || "").trim();
  if (!s) return "Unknown";
  const lower = s.toLowerCase().replace(/_/g, " ");
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function addLog(message, level = "INFO", agentId = "system") {
  const now = new Date();
  const time = now.toTimeString().slice(0, 8);
  state.logs.unshift({ time, agentId, message, level });
  if (state.logs.length > 80) state.logs.pop();
  renderLogs();
}

function setAgent(agentId, status, message) {
  const a = state.agents.find((x) => x.id === agentId);
  if (a) {
    a.status = status;
    a.lastMessage = message;
    renderAgents();
  }
}

function resetAllAgentsIdle() {
  for (const a of state.agents) {
    if (a.status === "WORKING") a.status = "IDLE";
  }
  renderAgents();
}

function setRenderBanner(visible, text = "", pct = 0) {
  const banner = document.getElementById("render-banner");
  if (!visible) {
    banner.classList.add("hidden");
    return;
  }
  banner.classList.remove("hidden");
  document.getElementById("render-stage-text").textContent = text;
  document.getElementById("render-pct-text").textContent = `${pct}%`;
  document.getElementById("render-progress-fill").style.width = `${pct}%`;
}

function openModal(id) { document.getElementById(id).classList.remove("hidden"); }
function closeModal(id) { document.getElementById(id).classList.add("hidden"); }

window.openGenerateModal = () => openModal("modal-generate");
window.closeModal = closeModal;
window.openYouTubeModal = () => {
  document.getElementById("yt-client-id").value = state.settings.ytClientId || "";
  document.getElementById("gemini-api-key").value = state.settings.geminiApiKey || "";
  const originEl = document.getElementById("origin-display");
  if (originEl) originEl.textContent = window.location.origin;
  openModal("modal-youtube");
};

window.closePreview = () => {
  const vid = document.getElementById("preview-video");
  vid.pause();
  vid.removeAttribute("src");
  if (state.previewObjectUrl) {
    URL.revokeObjectURL(state.previewObjectUrl);
    state.previewObjectUrl = null;
  }
  state.previewJobId = null;
  closeModal("modal-preview");
};

window.previewJob = async (jobId) => {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) return;
  const rec = await idbGet("videos", jobId);
  if (!rec || !rec.blob) {
    showToast("Video blob not found in local storage.");
    return;
  }
  if (state.previewObjectUrl) URL.revokeObjectURL(state.previewObjectUrl);
  const url = URL.createObjectURL(rec.blob);
  state.previewObjectUrl = url;
  state.previewJobId = jobId;

  document.getElementById("preview-title").textContent = job.topic || `Short #${jobId}`;
  const vid = document.getElementById("preview-video");
  const statusEl = document.getElementById("preview-status");
  const dl = document.getElementById("preview-download");
  const ext = rec.mimeType?.includes("mp4") ? "mp4" : "webm";
  const slug = (job.topic || `short-${jobId}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  dl.href = url;
  dl.download = `curious-byte-${slug}.${ext}`;

  const seoBox = document.getElementById("preview-seo");
  const seo = job.seo || {};
  seoBox.innerHTML = `
    <div><strong>Title:</strong> ${escapeHtml(seo.title || job.topic)}</div>
    <div><strong>Tags:</strong> ${escapeHtml((seo.hashtags || []).join(" "))}</div>
    <div><strong>Source:</strong> <a class="btn-link" href="${escapeHtml(job.sourceUrl || "#")}" target="_blank" rel="noopener">Wikipedia</a></div>
  `;

  statusEl.textContent = "Loading video stream...";
  vid.onloadedmetadata = () => {
    statusEl.textContent = `Ready: ${vid.videoWidth}x${vid.videoHeight} (${vid.duration.toFixed(1)}s · ${(rec.blob.size / (1024 * 1024)).toFixed(2)} MB)`;
  };
  vid.src = url;
  vid.load();
  openModal("modal-preview");
  vid.play().catch(() => {
    statusEl.textContent = "Ready — press play above";
  });
};

window.factoryAction = async (action) => {
  ensureAudioContext();
  if (action === "start") {
    state.factoryState = "RUNNING";
    addLog("Autonomous session started (Sequential browser engine).", "SUCCESS", "ceo_director");
    if (!state.queue.length && !state.isProcessing) {
      for (let i = 0; i < Math.min(2, state.settings.batchTarget); i++) {
        state.queue.push({ niche: "", topicHint: "", autoUpload: state.settings.autoPublish });
      }
    }
    processQueueLoop();
  } else if (action === "pause") {
    state.factoryState = "PAUSED";
    addLog("Production paused after active job finishes.", "WARNING", "ceo_director");
  } else if (action === "resume") {
    state.factoryState = "RUNNING";
    addLog("Production resumed.", "INFO", "ceo_director");
    processQueueLoop();
  } else if (action === "stop") {
    state.factoryState = "STOPPED";
    state.queue = [];
    addLog("Production stopped by operator.", "INFO", "ceo_director");
  }
  renderHeaderState();
  renderKPIs();
};

window.submitGenerate = async (e) => {
  e.preventDefault();
  ensureAudioContext();
  const niche = document.getElementById("gen-niche").value;
  const topicHint = document.getElementById("gen-topic").value.trim();
  const autoUpload = document.getElementById("gen-autoupload").checked;

  closeModal("modal-generate");
  state.queue.push({ niche, topicHint, autoUpload });
  if (state.factoryState === "STOPPED") state.factoryState = "RUNNING";
  addLog(`Queued production job (${niche || "auto niche"}${topicHint ? ` · ${topicHint}` : ""}).`, "INFO", "ceo_director");
  renderHeaderState();
  renderKPIs();
  processQueueLoop();
};

function parseResolution(resStr) {
  if (resStr === "1080x1920") return { width: 1080, height: 1920 };
  return { width: 720, height: 1280 };
}

function readSettingsFromForm(showFeedback = false) {
  const autoPubEl = document.getElementById("set-autopub");
  let autoPub = autoPubEl.checked;
  if (autoPub && !isYouTubeConnected()) {
    autoPub = false;
    autoPubEl.checked = false;
    if (showFeedback) {
      showToast("Sign in to YouTube first before enabling Auto-upload (other settings saved).");
    }
  }
  state.settings.batchTarget = Number(document.getElementById("set-vpd").value) || 3;
  state.settings.dailyUploadLimit = Number(document.getElementById("set-limit").value) || 3;
  state.settings.privacyStatus = document.getElementById("set-privacy").value || "unlisted";
  state.settings.voiceId = document.getElementById("set-voice").value || "en_US-ryan-low";
  state.settings.resolution = document.getElementById("set-resolution").value || "720x1280";
  state.settings.fps = Number(document.getElementById("set-fps").value) || 24;
  state.settings.autoPublish = autoPub;
  saveSettingsStorage();
  renderHealthStrip();
}

window.saveSettings = (e) => {
  e.preventDefault();
  readSettingsFromForm(true);
  addLog(`Studio policy saved (${state.settings.resolution} @ ${state.settings.fps}fps, ${state.settings.voiceId}).`, "INFO", "ceo_director");
  showToast("Studio policy saved.");
};

window.testNeuralVoice = async () => {
  const btn = document.getElementById("btn-test-voice");
  const audioCtx = ensureAudioContext();
  readSettingsFromForm(false);
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Loading...";
  }
  try {
    setRenderBanner(true, `Preparing ${state.settings.voiceId} neural voice...`, 10);
    const session = await preloadPiperVoice(state.settings.voiceId, (pct) => {
      setRenderBanner(true, `Downloading ${state.settings.voiceId} (${pct}%)`, pct);
    });
    const wavBlob = await session.predict("Curious Byte neural voice is ready for production.");
    const arrBuf = await wavBlob.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrBuf);
    const src = audioCtx.createBufferSource();
    src.buffer = decoded;
    src.connect(audioCtx.destination);
    src.start();
    addLog(`Neural voice "${state.settings.voiceId}" cached & verified.`, "SUCCESS", "voice_generator");
    showToast("Voice ready & playing!");
  } catch (err) {
    addLog(`Voice test failed: ${err.message}`, "ERROR", "voice_generator");
    showToast(`Voice test failed: ${err.message}`);
  } finally {
    setRenderBanner(false);
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Test Voice";
    }
  }
};

window.saveCredentialsConfig = () => {
  state.settings.ytClientId = document.getElementById("yt-client-id").value.trim();
  state.settings.geminiApiKey = document.getElementById("gemini-api-key").value.trim();
  saveSettingsStorage();
  renderHealthStrip();
  showToast("Configuration saved locally.");
};

function isYouTubeConnected() {
  return Boolean(state.ytToken && Date.now() < state.ytTokenExpiresAt - 15_000);
}

window.connectYouTubeGIS = () => {
  const clientId = document.getElementById("yt-client-id").value.trim() || state.settings.ytClientId;
  if (!clientId) {
    showToast("Enter your Google OAuth 2.0 Web Client ID first.");
    return;
  }
  state.settings.ytClientId = clientId;
  saveSettingsStorage();

  if (!window.google?.accounts?.oauth2) {
    showToast("Google Identity Services library still loading — retry in 2 seconds.");
    return;
  }

  const tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
    callback: async (resp) => {
      if (resp.error) {
        showToast(`Google sign-in failed: ${resp.error}`);
        return;
      }
      state.ytToken = resp.access_token;
      state.ytTokenExpiresAt = Date.now() + Number(resp.expires_in || 3500) * 1000;
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({
        token: state.ytToken,
        expiresAt: state.ytTokenExpiresAt,
      }));
      addLog("YouTube OAuth 2.0 connected via Google Identity Services.", "SUCCESS", "youtube_publisher");
      showToast("YouTube connected!");
      await syncYouTubeStats();
      renderHealthStrip();
    },
  });
  tokenClient.requestAccessToken({ prompt: "consent" });
};

window.syncYouTubeStats = async () => {
  if (!isYouTubeConnected()) {
    showToast("Sign in to YouTube first.");
    return;
  }
  try {
    const resp = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true", {
      headers: { Authorization: `Bearer ${state.ytToken}` },
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const ch = data?.items?.[0];
    if (ch) {
      state.ytChannel = {
        title: ch.snippet?.title || "Connected Channel",
        views: Number(ch.statistics?.viewCount || 0),
        subs: Number(ch.statistics?.subscriberCount || 0),
      };
      renderKPIs();
      renderHealthStrip();
      showToast(`Synced: ${state.ytChannel.title}`);
    }
  } catch (err) {
    showToast(`Sync failed: ${err.message}`);
  }
};

window.disconnectYouTube = () => {
  if (state.ytToken && window.google?.accounts?.oauth2) {
    try { window.google.accounts.oauth2.revoke(state.ytToken); } catch {}
  }
  state.ytToken = null;
  state.ytTokenExpiresAt = 0;
  state.ytChannel = null;
  state.settings.autoPublish = false;
  saveSettingsStorage();
  localStorage.removeItem(STORAGE_KEY_AUTH);
  renderHealthStrip();
  renderKPIs();
  showToast("YouTube disconnected.");
};

async function uploadJobToYouTube(jobId) {
  if (!isYouTubeConnected()) {
    throw new Error("YouTube sign-in required. Open 'YouTube & AI Setup' first.");
  }
  const job = state.jobs.find((j) => j.id === jobId);
  const rec = await idbGet("videos", jobId);
  if (!job || !rec?.blob) throw new Error("Video file missing");

  setAgent("youtube_publisher", "WORKING", `Uploading #${jobId}...`);
  const metadata = {
    snippet: {
      title: job.seo?.title || `${job.topic} #Shorts`,
      description: job.seo?.description || job.topic,
      tags: job.seo?.tags || ["Shorts", "Facts"],
      categoryId: "27",
    },
    status: {
      privacyStatus: state.settings.privacyStatus || "unlisted",
      selfDeclaredMadeForKids: false,
    },
  };

  const initResp = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${state.ytToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(rec.blob.size),
        "X-Upload-Content-Type": rec.mimeType || "video/webm",
      },
      body: JSON.stringify(metadata),
    }
  );
  if (!initResp.ok) {
    const errText = await initResp.text();
    throw new Error(`Upload init failed (${initResp.status}): ${errText.slice(0, 140)}`);
  }
  const uploadUrl = initResp.headers.get("Location");
  if (!uploadUrl) throw new Error("Missing resumable upload URL");

  const putResp = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": rec.mimeType || "video/webm" },
    body: rec.blob,
  });
  if (!putResp.ok) {
    const errText = await putResp.text();
    throw new Error(`Upload transfer failed (${putResp.status}): ${errText.slice(0, 140)}`);
  }
  const uploadedData = await putResp.json();
  job.status = "UPLOADED";
  job.currentStage = "uploaded";
  job.uploadStatus = "uploaded";
  job.youtubeVideoId = uploadedData.id;
  job.youtubeUrl = `https://youtube.com/shorts/${uploadedData.id}`;
  await idbPut("jobs", job);

  setAgent("youtube_publisher", "IDLE", `Uploaded #${jobId}`);
  addLog(`Uploaded Short #${jobId} -> ${job.youtubeUrl}`, "SUCCESS", "youtube_publisher");
  renderJobs();
  renderKPIs();
  return job.youtubeUrl;
}

window.uploadPreviewJob = async () => {
  if (!state.previewJobId) return;
  try {
    showToast("Uploading to YouTube...");
    const url = await uploadJobToYouTube(state.previewJobId);
    showToast(`Uploaded: ${url}`);
  } catch (err) {
    setAgent("youtube_publisher", "ERROR", err.message);
    addLog(`Upload failed: ${err.message}`, "ERROR", "youtube_publisher");
    showToast(err.message);
  }
};

window.triggerUploadQueue = async () => {
  const ready = state.jobs.filter((j) => j.status === "READY_FOR_UPLOAD");
  if (!ready.length) {
    showToast("No videos waiting in upload queue.");
    return;
  }
  let count = 0;
  for (const j of ready.slice(0, state.settings.dailyUploadLimit)) {
    try {
      await uploadJobToYouTube(j.id);
      count++;
    } catch (err) {
      addLog(`Upload queue error on #${j.id}: ${err.message}`, "ERROR", "youtube_publisher");
      showToast(err.message);
      break;
    }
  }
  if (count > 0) showToast(`Uploaded ${count} Short(s) to YouTube.`);
};

window.generateReportNow = async () => {
  const today = new Date().toISOString().slice(0, 10);
  const dayJobs = state.jobs.filter((j) => (j.createdAt || "").startsWith(today));
  const produced = dayJobs.filter((j) => ["READY_FOR_UPLOAD", "UPLOADED"].includes(j.status)).length;
  const uploaded = dayJobs.filter((j) => j.youtubeVideoId).length;
  const failed = dayJobs.filter((j) => j.status === "FAILED").length;
  const rejected = dayJobs.filter((j) => j.status === "QC_REJECTED").length;
  const md = [
    `# Curious Byte — Daily CEO Report (${today})`,
    "",
    `- **Batch Target:** ${state.settings.batchTarget} Shorts`,
    `- **Produced:** ${produced}`,
    `- **Uploaded:** ${uploaded}`,
    `- **QC Rejections:** ${rejected}`,
    `- **Failed:** ${failed}`,
    "",
    ...dayJobs.map((j) => `- **#${j.id}** [${j.niche}] ${j.topic} -> \`${j.status}\` (${j.durationSeconds || 0}s)`),
  ].join("\n");

  const rep = { reportDate: today, producedCount: produced, uploadedCount: uploaded, qcRejectedCount: rejected, failedCount: failed, summaryMarkdown: md };
  await idbPut("reports", rep);
  state.reports = (await idbGetAll("reports")).sort((a, b) => b.reportDate.localeCompare(a.reportDate));
  openReportsModal();
};

window.openReportsModal = async () => {
  openModal("modal-reports");
  const box = document.getElementById("reports-container");
  if (!state.reports.length) {
    box.innerHTML = `<p class="muted-note">No daily reports yet. Click "Compile Report" to generate today's summary.</p>`;
    return;
  }
  box.innerHTML = state.reports.map((r) => `
    <div class="report-card">
      <strong>${escapeHtml(r.reportDate)}</strong> — Produced: ${r.producedCount}, Uploaded: ${r.uploadedCount}, QC Rejected: ${r.qcRejectedCount}, Failed: ${r.failedCount}
      <pre class="report-pre">${escapeHtml(r.summaryMarkdown)}</pre>
    </div>
  `).join("");
};

async function runSingleJob(spec) {
  const nextId = state.jobs.reduce((mx, j) => Math.max(mx, j.id), 0) + 1;
  const job = {
    id: nextId,
    niche: spec.niche || "Auto",
    topic: spec.topicHint || "Researching...",
    status: "IN_PROGRESS",
    currentStage: "researcher",
    createdAt: new Date().toISOString(),
    durationSeconds: 0,
    qc: null,
    seo: null,
    sourceUrl: "",
    uploadStatus: "pending",
    youtubeVideoId: null,
    youtubeUrl: null,
  };
  state.jobs.unshift(job);
  await idbPut("jobs", job);
  renderJobs();
  renderKPIs();

  const audioCtx = ensureAudioContext();
  let assets = [];

  try {
    setRenderBanner(true, `Job #${job.id}: Researching verified facts...`, 6);
    setAgent("researcher", "WORKING", `Searching Wikipedia (${spec.niche || "auto"})`);
    const usedTopics = state.jobs.filter((j) => j.id !== job.id).map((j) => j.topic);
    const research = await researchTopic({ preferredNiche: spec.niche, topicHint: spec.topicHint, usedTopics });
    job.topic = research.title;
    job.niche = research.niche;
    job.sourceUrl = research.sourceUrl;
    setAgent("researcher", "IDLE", `Verified: ${research.title}`);
    addLog(`Verified topic "${research.title}" (${research.niche})`, "INFO", "researcher");
    renderJobs();

    setRenderBanner(true, `Job #${job.id}: Planning strategy & 5-part script...`, 14);
    job.currentStage = "scriptwriter";
    setAgent("content_strategist", "WORKING", "Selecting hook & visual queries");
    const strategy = buildStrategy(research);
    setAgent("content_strategist", "IDLE", `Hook: ${strategy.hookStyle}`);

    setAgent("scriptwriter", "WORKING", "Writing 5-part English script");
    const script = await generateScript(strategy, state.settings.geminiApiKey);
    setAgent("scriptwriter", "IDLE", `${script.narration.split(/\s+/).length} words (${script.method})`);

    setAgent("fact_checker", "WORKING", "Verifying claim grounding");
    const fc = checkFacts(strategy, script);
    if (!fc.passed) throw new Error(`Fact grounding below threshold (${fc.groundingScore})`);
    setAgent("fact_checker", "IDLE", `Grounded (${fc.groundingScore})`);

    const { width, height } = parseResolution(state.settings.resolution);
    setRenderBanner(true, `Job #${job.id}: Scoring Wikimedia Commons images...`, 24);
    job.currentStage = "visual_designer";
    setAgent("visual_designer", "WORKING", "Fetching & scoring Wikimedia images");
    assets = await buildSceneVisuals(job.niche, job.topic, script.scenes, width);
    const realPhotos = assets.filter((a) => a.bitmap !== null).length;
    setAgent("visual_designer", "IDLE", `${realPhotos}/${assets.length} verified photos`);
    addLog(`Visuals matched: ${realPhotos}/${assets.length} Wikimedia photos`, "INFO", "visual_designer");

    setRenderBanner(true, `Job #${job.id}: Synthesizing Piper neural voiceover...`, 35);
    job.currentStage = "voice_generator";
    setAgent("voice_generator", "WORKING", `Synthesizing ${state.settings.voiceId}`);
    const voiceData = await synthesizeVoicesForScenes(
      script.scenes,
      state.settings.voiceId,
      audioCtx,
      (idx, total, msg) => {
        const pct = 35 + Math.round((idx / Math.max(1, total)) * 20);
        setRenderBanner(true, `Job #${job.id}: Voice beat ${idx}/${total} — ${msg}`, pct);
      },
      (warnMsg) => {
        addLog(warnMsg, "WARNING", "voice_generator");
      }
    );
    setAgent("voice_generator", "IDLE", `${voiceData.totalDuration}s (${voiceData.neuralActive ? "Piper Neural" : "Silent timed"})`);
    addLog(
      `Audio ready (${voiceData.totalDuration}s, ${voiceData.cues.length} cues, ${voiceData.neuralActive ? "Piper Neural" : "No voice audio"})`,
      voiceData.neuralActive ? "INFO" : "WARNING",
      "voice_generator"
    );

    const fps = state.settings.fps || 24;
    setRenderBanner(true, `Job #${job.id}: Rendering ${width}x${height} @ ${fps}fps video...`, 55);
    job.currentStage = "video_editor";
    setAgent("video_editor", "WORKING", `Rendering ${width}x${height} canvas & mixing audio`);
    const renderRes = await renderVerticalShort({
      niche: job.niche,
      topic: job.topic,
      hookText: script.hook,
      mood: strategy.mood,
      assets,
      voiceData,
      audioCtx,
      width,
      height,
      fps,
      shouldStop: () => state.factoryState === "STOPPED",
      onProgress: (pct, elapsed, total) => {
        const overall = 55 + Math.round((pct / 100) * 38);
        setRenderBanner(true, `Job #${job.id}: Encoding ${width}x${height} (${elapsed.toFixed(1)}s / ${total.toFixed(1)}s)`, overall);
      },
    });
    setAgent("video_editor", "IDLE", `${(renderRes.blob.size / (1024 * 1024)).toFixed(2)} MB`);

    setRenderBanner(true, `Job #${job.id}: Running Quality Control & SEO...`, 95);
    job.currentStage = "quality_control";
    setAgent("quality_control", "WORKING", "Inspecting duration, visuals & size");
    const qc = runQualityControl(strategy, script, assets, renderRes);
    job.qc = qc;
    job.durationSeconds = qc.durationSeconds;
    if (!qc.passed) {
      job.status = "QC_REJECTED";
      setAgent("quality_control", "ERROR", qc.reasons.join("; "));
      await idbPut("jobs", job);
      addLog(`Job #${job.id} rejected by QC: ${qc.reasons.join("; ")}`, "WARNING", "quality_control");
      renderJobs();
      renderKPIs();
      return;
    }
    setAgent("quality_control", "IDLE", "QC Passed");

    setAgent("seo_specialist", "WORKING", "Generating YouTube SEO metadata");
    job.seo = generateSEO(job.niche, job.topic, job.sourceUrl, script, assets);
    setAgent("seo_specialist", "IDLE", job.seo.title);

    job.status = "READY_FOR_UPLOAD";
    job.currentStage = "ready_for_upload";
    await idbPut("videos", { id: job.id, blob: renderRes.blob, mimeType: renderRes.mimeType });
    await idbPut("jobs", job);
    addLog(`Job #${job.id} ("${job.topic}") completed! Ready for preview & download.`, "SUCCESS", "ceo_director");
    showToast(`Short #${job.id} ready!`);

    if (spec.autoUpload && isYouTubeConnected()) {
      try {
        await uploadJobToYouTube(job.id);
      } catch (uErr) {
        addLog(`Auto-upload failed on #${job.id}: ${uErr.message}`, "ERROR", "youtube_publisher");
      }
    }
  } catch (err) {
    job.status = "FAILED";
    job.currentStage = "failed";
    await idbPut("jobs", job);
    resetAllAgentsIdle();
    addLog(`Job #${job.id} failed: ${err.message}`, "ERROR", "ceo_director");
    showToast(`Job #${job.id} failed: ${err.message}`);
  } finally {
    for (const a of assets) {
      if (a.bitmap) {
        try { a.bitmap.close(); } catch {}
      }
    }
    setRenderBanner(false);
    renderJobs();
    renderKPIs();
  }
}

async function processQueueLoop() {
  if (state.isProcessing || state.factoryState !== "RUNNING") return;
  if (!state.queue.length) {
    state.factoryState = "STOPPED";
    renderHeaderState();
    return;
  }
  state.isProcessing = true;
  renderHeaderState();
  try {
    while (state.factoryState === "RUNNING" && state.queue.length > 0) {
      const nextSpec = state.queue.shift();
      renderKPIs();
      await runSingleJob(nextSpec);
    }
  } finally {
    state.isProcessing = false;
    if (state.factoryState === "RUNNING" && !state.queue.length) {
      state.factoryState = "STOPPED";
    }
    renderHeaderState();
    renderKPIs();
  }
}

function renderHeaderState() {
  const pill = document.getElementById("factory-state-pill");
  const st = state.factoryState;
  pill.textContent = formatStatusLabel(st);
  pill.className = `state-pill state-${st.toLowerCase()}`;
}

function renderHealthStrip() {
  const dotVoice = document.getElementById("dot-voice");
  const lblVoice = document.getElementById("lbl-voice");
  dotVoice.className = "dot ok";
  lblVoice.textContent = state.settings.voiceId;

  const dotYt = document.getElementById("dot-yt");
  const lblYt = document.getElementById("lbl-yt");
  if (isYouTubeConnected()) {
    dotYt.className = "dot ok";
    lblYt.textContent = state.ytChannel?.title || "Connected";
  } else if (state.settings.ytClientId) {
    dotYt.className = "dot warn";
    lblYt.textContent = "Sign-in needed";
  } else {
    dotYt.className = "dot err";
    lblYt.textContent = "Not configured";
  }
  document.getElementById("lbl-autopub").textContent = state.settings.autoPublish ? "Enabled" : "Manual approval";
}

function renderKPIs() {
  const produced = state.jobs.filter((j) => ["READY_FOR_UPLOAD", "UPLOADED"].includes(j.status)).length;
  const qcPassed = state.jobs.filter((j) => j.qc?.passed).length;
  const uploaded = state.jobs.filter((j) => j.status === "UPLOADED").length;
  const today = new Date().toISOString().slice(0, 10);
  const uploadsToday = state.jobs.filter((j) => j.status === "UPLOADED" && (j.createdAt || "").startsWith(today)).length;
  const failed = state.jobs.filter((j) => ["FAILED", "QC_REJECTED"].includes(j.status)).length;
  const durs = state.jobs.map((j) => j.durationSeconds).filter((d) => d > 0);
  const avgDur = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0;

  document.getElementById("kpi-produced").textContent = produced;
  document.getElementById("kpi-qc").textContent = `QC Passed: ${qcPassed}`;
  document.getElementById("kpi-uploaded").textContent = uploaded;
  document.getElementById("kpi-today-uploads").textContent = `Today: ${uploadsToday}`;
  document.getElementById("kpi-queue").textContent = state.queue.length + (state.isProcessing ? 1 : 0);
  document.getElementById("kpi-avg-dur").textContent = `Avg Duration: ${avgDur}s`;
  document.getElementById("kpi-failed").textContent = failed;

  if (state.ytChannel) {
    document.getElementById("kpi-views").textContent = state.ytChannel.views.toLocaleString();
    document.getElementById("kpi-channel-name").textContent = state.ytChannel.title;
    document.getElementById("kpi-subs").textContent = state.ytChannel.subs.toLocaleString();
    document.getElementById("kpi-likes").textContent = "Channel synced";
  } else {
    document.getElementById("kpi-views").textContent = "--";
    document.getElementById("kpi-channel-name").textContent = "Not connected";
    document.getElementById("kpi-subs").textContent = "--";
    document.getElementById("kpi-likes").textContent = "Likes: --";
  }
}

function renderAgents() {
  const el = document.getElementById("agents-list");
  el.innerHTML = state.agents.map((a) => `
    <div class="agent-row">
      <div>
        <div class="agent-name">${escapeHtml(a.name)}</div>
        <div class="agent-msg">${escapeHtml(a.lastMessage)}</div>
      </div>
      <span class="agent-badge st-${escapeHtml(a.status)}">${escapeHtml(formatStatusLabel(a.status))}</span>
    </div>
  `).join("");
}

function renderLogs() {
  const feed = document.getElementById("activity-feed");
  document.getElementById("log-count").textContent = `${state.logs.length} events`;
  feed.innerHTML = state.logs.map((l) => `
    <div class="log-line lvl-${escapeHtml(l.level)}">
      <span class="log-time">[${escapeHtml(l.time)}]</span>
      <span class="log-agent">${escapeHtml(l.agentId)}</span>
      <span class="log-msg">${escapeHtml(l.message)}</span>
    </div>
  `).join("");
}

window.retryJob = (jobId) => {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) return;
  ensureAudioContext();
  state.queue.push({ niche: job.niche === "Auto" ? "" : job.niche, topicHint: job.topic, autoUpload: state.settings.autoPublish });
  if (state.factoryState === "STOPPED") state.factoryState = "RUNNING";
  addLog(`Re-queued job #${jobId} (${job.topic}).`, "INFO", "ceo_director");
  renderHeaderState();
  renderKPIs();
  processQueueLoop();
};

window.deleteJob = async (jobId) => {
  await idbDelete("jobs", jobId);
  await idbDelete("videos", jobId);
  state.jobs = state.jobs.filter((j) => j.id !== jobId);
  renderJobs();
  renderKPIs();
  showToast(`Deleted Job #${jobId}.`);
};

function renderJobs() {
  const tbody = document.getElementById("jobs-tbody");
  tbody.innerHTML = state.jobs.map((j) => {
    const qcText = j.qc ? (j.qc.passed ? "PASS" : `FAIL (${j.qc.reasons.length})`) : "Pending";
    const ytCell = j.youtubeUrl
      ? `<a class="btn-link" href="${escapeHtml(j.youtubeUrl)}" target="_blank" rel="noopener">Open Short</a>`
      : `<span class="muted-note">${escapeHtml(j.uploadStatus || "pending")}</span>`;
    const previewBtn = ["READY_FOR_UPLOAD", "UPLOADED"].includes(j.status)
      ? `<button class="btn btn-control btn-sm" onclick="previewJob(${j.id})">Preview</button>`
      : "";
    const retryBtn = ["FAILED", "QC_REJECTED"].includes(j.status)
      ? `<button class="btn btn-control btn-sm" onclick="retryJob(${j.id})">Retry</button>`
      : "";
    const delBtn = j.status !== "IN_PROGRESS"
      ? `<button class="btn btn-quiet btn-sm" onclick="deleteJob(${j.id})">Delete</button>`
      : "";
    return `
      <tr>
        <td>#${j.id}</td>
        <td>
          <strong>${escapeHtml(j.topic)}</strong><br />
          <span class="muted-note">${escapeHtml(j.niche)}</span>
        </td>
        <td>
          <span class="status-chip jc-${escapeHtml(j.status)}">${escapeHtml(formatStatusLabel(j.status))}</span>
          <span class="muted-note">(${escapeHtml(j.currentStage)})</span>
        </td>
        <td>${j.durationSeconds ? `${j.durationSeconds}s` : "--"}</td>
        <td>${escapeHtml(qcText)}</td>
        <td>${ytCell}</td>
        <td><div class="row-actions">${previewBtn}${retryBtn}${delBtn}</div></td>
      </tr>
    `;
  }).join("");
}

function populatePolicyInputs() {
  document.getElementById("set-vpd").value = state.settings.batchTarget;
  document.getElementById("set-limit").value = state.settings.dailyUploadLimit;
  document.getElementById("set-privacy").value = state.settings.privacyStatus;
  document.getElementById("set-voice").value = state.settings.voiceId;
  document.getElementById("set-resolution").value = state.settings.resolution || "720x1280";
  document.getElementById("set-fps").value = String(state.settings.fps);
  document.getElementById("set-autopub").checked = Boolean(state.settings.autoPublish);
}

window.refreshUI = () => {
  renderHeaderState();
  renderHealthStrip();
  renderKPIs();
  renderAgents();
  renderLogs();
  renderJobs();
};

window.addEventListener("DOMContentLoaded", async () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").then((reg) => reg.update()).catch(() => {});
  }
  try {
    const authRaw = localStorage.getItem(STORAGE_KEY_AUTH);
    if (authRaw) {
      const a = JSON.parse(authRaw);
      if (a.token && Date.now() < a.expiresAt - 15_000) {
        state.ytToken = a.token;
        state.ytTokenExpiresAt = a.expiresAt;
        syncYouTubeStats();
      }
    }
  } catch {}

  const savedJobs = await idbGetAll("jobs");
  // Clean up any jobs interrupted mid-render if browser tab was closed
  for (const j of savedJobs) {
    if (j.status === "IN_PROGRESS") {
      j.status = "FAILED";
      j.currentStage = "interrupted";
      await idbPut("jobs", j);
    }
  }
  state.jobs = savedJobs.sort((a, b) => b.id - a.id);
  state.reports = (await idbGetAll("reports")).sort((a, b) => b.reportDate.localeCompare(a.reportDate));

  populatePolicyInputs();
  for (const fieldId of ["set-vpd", "set-limit", "set-privacy", "set-voice", "set-resolution", "set-fps"]) {
    const el = document.getElementById(fieldId);
    if (el) {
      el.addEventListener("change", () => readSettingsFromForm(false));
    }
  }
  addLog("Curious Byte Web Production Studio ready.", "INFO", "ceo_director");
  window.refreshUI();
});
