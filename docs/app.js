import {
  AGENT_DEFINITIONS,
  buildLongSceneVisuals,
  buildPromoShortsFromLongScript,
  buildSceneVisuals,
  buildStrategy,
  checkFacts,
  encodeLongChapterWebCodecs,
  generateLongScript,
  generateLongSEO,
  generateScript,
  generateSEO,
  isWebCodecsSupported,
  muxLongChaptersMediabunny,
  preloadPiperVoice,
  renderLongFallbackMediaRecorder,
  renderVerticalShort,
  researchLongTopic,
  researchTopic,
  runLongQualityControl,
  runPromoShortQualityControl,
  runQualityControl,
  synthesizeVoicesForScenes,
} from "./engine.js?v=24";

const DB_NAME = "CuriousByteStudioDB";
const DB_VERSION = 2;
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
  longJobs: [],
  longQueue: [],
  reports: [],
  settings: loadSettings(),
  ytToken: null,
  ytTokenExpiresAt: 0,
  ytChannel: null,
  previewJobId: null,
  previewLongTarget: null,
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
      if (!db.objectStoreNames.contains("longJobs")) db.createObjectStore("longJobs", { keyPath: "id" });
      if (!db.objectStoreNames.contains("longChapters")) db.createObjectStore("longChapters", { keyPath: "key" });
      if (!db.objectStoreNames.contains("longVideos")) db.createObjectStore("longVideos", { keyPath: "key" });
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
window.openGenerateLongModal = () => openModal("modal-generate-long");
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
  state.previewLongTarget = null;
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
  state.previewLongTarget = null;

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
    const pausedLong = state.longJobs.find((j) => j.status === "PAUSED");
    if (pausedLong && !state.longQueue.includes(pausedLong.id)) {
      state.longQueue.push(pausedLong.id);
    }
    processQueueLoop();
  } else if (action === "stop") {
    state.factoryState = "STOPPED";
    state.queue = [];
    state.longQueue = [];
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

async function resumableUploadToYouTube(blob, mimeType, seo, fallbackTitle, label) {
  if (!isYouTubeConnected()) {
    throw new Error("YouTube sign-in required. Open 'YouTube & AI Setup' first.");
  }
  setAgent("youtube_publisher", "WORKING", `Uploading ${label}...`);
  const metadata = {
    snippet: {
      title: seo?.title || fallbackTitle,
      description: seo?.description || fallbackTitle,
      tags: seo?.tags || ["CuriousByte", "Facts"],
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
        "X-Upload-Content-Length": String(blob.size),
        "X-Upload-Content-Type": mimeType || "video/mp4",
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
    headers: { "Content-Type": mimeType || "video/mp4" },
    body: blob,
  });
  if (!putResp.ok) {
    const errText = await putResp.text();
    throw new Error(`Upload transfer failed (${putResp.status}): ${errText.slice(0, 140)}`);
  }
  return await putResp.json();
}

async function uploadJobToYouTube(jobId) {
  const job = state.jobs.find((j) => j.id === jobId);
  const rec = await idbGet("videos", jobId);
  if (!job || !rec?.blob) throw new Error("Video file missing");

  const uploadedData = await resumableUploadToYouTube(
    rec.blob,
    rec.mimeType,
    job.seo,
    `${job.topic} #Shorts`,
    `#${jobId}`
  );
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

async function uploadLongVideoToYouTube(longJobId, promoIdx = -1) {
  const job = state.longJobs.find((j) => j.id === longJobId);
  if (!job) throw new Error("Long job not found");
  const isPromo = promoIdx >= 0;
  const key = isPromo ? `long_${longJobId}_promo_${promoIdx}` : `long_${longJobId}`;
  const rec = await idbGet("longVideos", key);
  if (!rec?.blob) throw new Error("Video file missing");

  const promo = isPromo ? job.promoShorts?.[promoIdx] : null;
  const seo = isPromo ? promo?.seo : job.seo;
  const label = isPromo ? `L#${longJobId} Promo ${promoIdx + 1}` : `Long #${longJobId}`;
  const uploadedData = await resumableUploadToYouTube(
    rec.blob,
    rec.mimeType,
    seo,
    isPromo ? `${job.topic} #Shorts` : job.topic,
    label
  );

  const url = isPromo
    ? `https://youtube.com/shorts/${uploadedData.id}`
    : `https://www.youtube.com/watch?v=${uploadedData.id}`;

  if (isPromo && promo) {
    promo.youtubeVideoId = uploadedData.id;
    promo.youtubeUrl = url;
  } else {
    job.status = "UPLOADED";
    job.youtubeVideoId = uploadedData.id;
    job.youtubeUrl = url;
  }
  await idbPut("longJobs", job);
  setAgent("youtube_publisher", "IDLE", `Uploaded ${label}`);
  addLog(`Uploaded ${label} -> ${url}`, "SUCCESS", "youtube_publisher");
  renderLongJobs();
  return url;
}

window.uploadPreviewJob = async () => {
  if (!state.previewJobId && !state.previewLongTarget) return;
  try {
    showToast("Uploading to YouTube...");
    const url = state.previewLongTarget
      ? await uploadLongVideoToYouTube(state.previewLongTarget.longJobId, state.previewLongTarget.promoIdx)
      : await uploadJobToYouTube(state.previewJobId);
    showToast(`Uploaded: ${url}`);
  } catch (err) {
    setAgent("youtube_publisher", "ERROR", err.message);
    addLog(`Upload failed: ${err.message}`, "ERROR", "youtube_publisher");
    showToast(err.message);
  }
};

window.triggerUploadQueue = async () => {
  const ready = state.jobs.filter((j) => j.status === "READY_FOR_UPLOAD");
  const readyLong = state.longJobs.filter((j) => j.status === "READY_FOR_UPLOAD");
  if (!ready.length && !readyLong.length) {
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
  for (const lj of readyLong) {
    try {
      await uploadLongVideoToYouTube(lj.id, -1);
      count++;
    } catch (err) {
      addLog(`Upload queue error on L#${lj.id}: ${err.message}`, "ERROR", "youtube_publisher");
      showToast(err.message);
      break;
    }
  }
  if (count > 0) showToast(`Uploaded ${count} video(s) to YouTube.`);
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

async function runLongVideoJob(longJobId) {
  const job = state.longJobs.find((j) => j.id === longJobId);
  if (!job) return;
  const audioCtx = ensureAudioContext();
  job.status = "IN_PROGRESS";
  await idbPut("longJobs", job);
  renderLongJobs();

  try {
    // Stage 1: Research & Long Script (saved in IndexedDB so refresh-resume skips re-fetching!)
    if (!job.script || !job.assetsMeta) {
      setRenderBanner(true, `Long #${job.id}: Researching Wikipedia article...`, 5);
      setAgent("researcher", "WORKING", `Long research (${job.niche || "auto"})`);
      const usedTopics = state.longJobs.filter((j) => j.id !== job.id).map((j) => j.topic);
      const research = await researchLongTopic({
        preferredNiche: job.niche === "Auto" ? "" : job.niche,
        topicHint: job.topicHint,
        usedTopics,
      });
      job.topic = research.title;
      job.niche = research.niche;
      job.sourceUrl = research.sourceUrl;
      job.relatedSources = research.relatedSources || [];
      setAgent("researcher", "IDLE", `Verified: ${research.title}`);

      setRenderBanner(true, `Long #${job.id}: Building chapter script (${job.targetMinutes} min)...`, 12);
      setAgent("scriptwriter", "WORKING", "Structuring chapters & beats");
      const strategy = buildStrategy(research);
      const longScript = generateLongScript(strategy, job.targetMinutes);
      job.mood = strategy.mood;
      job.script = longScript;
      if (longScript.shortfallWarning) {
        addLog(`Long #${job.id}: ${longScript.shortfallWarning}`, "WARNING", "scriptwriter");
        showToast(longScript.shortfallWarning);
      }
      setAgent("scriptwriter", "IDLE", `${longScript.wordCount} words (${longScript.chapters.length} chapters)`);

      setRenderBanner(true, `Long #${job.id}: Fetching landscape Wikimedia visuals...`, 18);
      setAgent("visual_designer", "WORKING", "Scoring 16:9 images");
      const allBeats = longScript.chapters.flatMap((ch) =>
        ch.beats.map((b) => ({ ...b, chapterIndex: ch.chapterIndex }))
      );
      const assetsMeta = await buildLongSceneVisuals(job.niche, job.topic, allBeats, job.width);
      // Map beat indices back to each chapter
      let cursor = 0;
      for (const ch of longScript.chapters) {
        ch.assetRange = [cursor, cursor + ch.beats.length];
        cursor += ch.beats.length;
      }
      job.assetsMeta = assetsMeta;
      job.completedChapters = [];
      job.failedChapterIndex = null;
      await idbPut("longJobs", job);
      setAgent("visual_designer", "IDLE", `${assetsMeta.filter((a) => a.imgUrl).length}/${assetsMeta.length} matched`);
      renderLongJobs();
    }

    const chapters = job.script.chapters;
    const completedSet = new Set(job.completedChapters || []);
    const fps = state.settings.fps || 24;
    const webCodecsOk = isWebCodecsSupported();

    let renderRes = null;

    if (webCodecsOk) {
      // Stage 2: Per-chapter WebCodecs encode + IndexedDB checkpointing (keep only metadata in RAM!)
      let offsetSec = 0;
      const chapterMetaList = [];
      for (let ci = 0; ci < chapters.length; ci++) {
        if (state.factoryState === "PAUSED" || state.factoryState === "STOPPED") {
          job.status = state.factoryState === "PAUSED" ? "PAUSED" : "STOPPED";
          await idbPut("longJobs", job);
          addLog(`Long #${job.id} paused before chapter ${ci + 1}/${chapters.length}. Progress saved.`, "WARNING", "ceo_director");
          renderLongJobs();
          return;
        }

        const chKey = `${job.id}_ch_${ci}`;
        if (completedSet.has(ci)) {
          const existingRec = await idbGet("longChapters", chKey);
          if (existingRec) {
            chapterMetaList.push({ chKey, durationSec: existingRec.durationSec });
            offsetSec += existingRec.durationSec;
            continue;
          }
        }

        const ch = chapters[ci];
        const [startIdx, endIdx] = ch.assetRange || [0, ch.beats.length];
        const chAssets = job.assetsMeta.slice(startIdx, endIdx);
        const basePct = 22 + Math.round((ci / chapters.length) * 50);
        setRenderBanner(true, `Long #${job.id}: Encoding Chapter ${ci + 1}/${chapters.length} (${ch.title})...`, basePct);
        setAgent("video_editor", "WORKING", `Chapter ${ci + 1}/${chapters.length}: ${ch.title}`);

        try {
          const rec = await encodeLongChapterWebCodecs({
            chapter: ch,
            chapterAssets: chAssets,
            voiceId: state.settings.voiceId,
            niche: job.niche,
            topic: job.topic,
            mood: job.mood || "curiosity",
            width: job.width,
            height: job.height,
            fps,
            chapterStartOffsetSec: offsetSec,
            hookText: ci === 0 ? job.script.hook : "",
            audioCtx,
            shouldAbort: () => state.factoryState === "PAUSED" || state.factoryState === "STOPPED",
            onProgress: (chPct) => {
              const overall = 22 + Math.round(((ci + chPct / 100) / chapters.length) * 50);
              setRenderBanner(true, `Long #${job.id}: Chapter ${ci + 1}/${chapters.length} (${chPct}%)`, overall);
            },
            onWarning: (w) => addLog(w, "WARNING", "voice_generator"),
          });

          await idbPut("longChapters", { key: chKey, ...rec });
          completedSet.add(ci);
          job.completedChapters = [...completedSet].sort((a, b) => a - b);
          job.failedChapterIndex = null;
          await idbPut("longJobs", job);
          chapterMetaList.push({ chKey, durationSec: rec.durationSec });
          offsetSec += rec.durationSec;
          addLog(`Long #${job.id}: Chapter ${ci + 1}/${chapters.length} encoded (${rec.durationSec}s).`, "INFO", "video_editor");
          renderLongJobs();
        } catch (chErr) {
          if (state.factoryState === "PAUSED") {
            job.status = "PAUSED";
            await idbPut("longJobs", job);
            addLog(`Long #${job.id} paused during chapter ${ci + 1}. It will restart from chapter ${ci + 1} on Resume.`, "WARNING", "ceo_director");
            renderLongJobs();
            return;
          }
          job.status = "CHAPTER_FAILED";
          job.failedChapterIndex = ci;
          job.lastError = chErr.message;
          await idbPut("longJobs", job);
          setAgent("video_editor", "ERROR", `Chapter ${ci + 1} failed: ${chErr.message}`);
          addLog(`Long #${job.id}: Chapter ${ci + 1} failed (${chErr.message}). Use Retry Ch ${ci + 1}.`, "ERROR", "video_editor");
          renderLongJobs();
          return;
        }
      }

      // Stage 3: Load chapters sequentially from IndexedDB and mux ONCE via Mediabunny
      setRenderBanner(true, `Long #${job.id}: Muxing ${chapterMetaList.length} chapters via Mediabunny...`, 74);
      setAgent("video_editor", "WORKING", "Muxing chapters (Mediabunny)");
      const loadedChapters = [];
      for (const meta of chapterMetaList) {
        const rec = await idbGet("longChapters", meta.chKey);
        if (rec) loadedChapters.push(rec);
      }
      renderRes = await muxLongChaptersMediabunny(loadedChapters, (mPct) => {
        setRenderBanner(true, `Long #${job.id}: Muxing final MP4 (${mPct}%)`, 74 + Math.round(mPct * 0.08));
      });
      loadedChapters.length = 0;
      setAgent("video_editor", "IDLE", `${(renderRes.blob.size / (1024 * 1024)).toFixed(2)} MB (${renderRes.muxer})`);
    } else {
      // Fallback when browser lacks WebCodecs
      addLog(`Long #${job.id}: WebCodecs not supported in this browser; using MediaRecorder fallback (no cross-refresh chapter resume).`, "WARNING", "video_editor");
      setRenderBanner(true, `Long #${job.id}: Rendering via MediaRecorder fallback...`, 40);
      renderRes = await renderLongFallbackMediaRecorder({
        longScript: job.script,
        allAssets: job.assetsMeta,
        voiceId: state.settings.voiceId,
        niche: job.niche,
        topic: job.topic,
        mood: job.mood || "curiosity",
        width: job.width,
        height: job.height,
        fps,
        audioCtx,
        shouldStop: () => state.factoryState === "STOPPED",
        onProgress: (p) => setRenderBanner(true, `Long #${job.id}: Fallback encode (${p}%)`, 40 + Math.round(p * 0.4)),
        onWarning: (w) => addLog(w, "WARNING", "voice_generator"),
      });
    }

    // Store final Long Video
    await idbPut("longVideos", { key: `long_${job.id}`, blob: renderRes.blob, mimeType: renderRes.mimeType });
    const chapterRecs = await Promise.all(chapters.map((_, ci) => idbGet("longChapters", `${job.id}_ch_${ci}`)));
    const totalCues = chapterRecs.reduce((a, r) => a + (r?.cuesCount || 2), 0) || Math.max(6, Math.round(renderRes.duration / 4));
    const realPhotosCount = job.assetsMeta.filter((a) => a.imgUrl).length;
    job.durationSeconds = renderRes.duration;
    job.muxer = renderRes.muxer;
    job.qc = runLongQualityControl(job, renderRes, job.width, job.height, job.assetsMeta.length, totalCues, realPhotosCount);
    job.seo = generateLongSEO(job.niche, job.topic, job.sourceUrl, job.script, job.assetsMeta, job.relatedSources || []);
    await idbPut("longJobs", job);
    renderLongJobs();

    // Stage 4: Build 3 vertical 9:16 Promo Shorts (stopping before the answer — Revision 6)
    const answerChapter = chapters.find((ch) => ch.isAnswer);
    const promoScripts = buildPromoShortsFromLongScript(job.script, job.topic);
    job.promoShorts = [];
    for (let pi = 0; pi < promoScripts.length; pi++) {
      const pScript = promoScripts[pi];
      setRenderBanner(true, `Long #${job.id}: Rendering Promo Short ${pi + 1}/3 (${pScript.angle})...`, 84 + pi * 5);
      const pAssets = await buildSceneVisuals(job.niche, job.topic, pScript.scenes, 720);
      try {
        const pVoice = await synthesizeVoicesForScenes(pScript.scenes, state.settings.voiceId, audioCtx);
        const pRender = await renderVerticalShort({
          niche: job.niche,
          topic: job.topic,
          hookText: pScript.hook,
          mood: job.mood || "curiosity",
          assets: pAssets,
          voiceData: pVoice,
          audioCtx,
          width: 720,
          height: 1280,
          fps: 24,
        });
        const pQc = runPromoShortQualityControl(pScript, pAssets, pRender, answerChapter?.narration || "");
        const pSeo = generateSEO(job.niche, `${job.topic} (${pScript.angle})`, job.sourceUrl, pScript, pAssets);
        await idbPut("longVideos", { key: `long_${job.id}_promo_${pi}`, blob: pRender.blob, mimeType: pRender.mimeType });
        job.promoShorts.push({
          index: pi,
          angle: pScript.angle,
          hook: pScript.hook,
          durationSeconds: pQc.durationSeconds,
          qc: pQc,
          seo: pSeo,
        });
      } finally {
        for (const a of pAssets) {
          if (a.bitmap) { try { a.bitmap.close(); } catch {} }
        }
      }
    }

    job.status = job.qc.passed ? "READY_FOR_UPLOAD" : job.qc.needsReview ? "NEEDS_REVIEW" : "QC_REJECTED";
    await idbPut("longJobs", job);
    addLog(
      `Long #${job.id} ("${job.topic}", ${job.durationSeconds}s, ${job.muxer}) + ${job.promoShorts.length} Promo Shorts completed!`,
      job.qc.passed ? "SUCCESS" : "WARNING",
      "ceo_director"
    );
    showToast(`Long #${job.id} + 3 Promo Shorts ready!`);

    const shouldAutoUpload = Boolean(job.autoUpload || state.settings.autoPublish);
    if (shouldAutoUpload && job.qc.passed && isYouTubeConnected()) {
      try {
        await uploadLongVideoToYouTube(job.id, -1);
        for (const p of job.promoShorts) {
          if (p.qc?.passed) {
            await uploadLongVideoToYouTube(job.id, p.index);
          }
        }
      } catch (uErr) {
        addLog(`Auto-upload failed on Long #${job.id}: ${uErr.message}`, "ERROR", "youtube_publisher");
      }
    }
  } catch (err) {
    job.status = "FAILED";
    job.lastError = err.message;
    await idbPut("longJobs", job);
    resetAllAgentsIdle();
    addLog(`Long #${job.id} failed: ${err.message}`, "ERROR", "ceo_director");
    showToast(`Long #${job.id} failed: ${err.message}`);
  } finally {
    setRenderBanner(false);
    renderLongJobs();
    renderKPIs();
  }
}

window.submitGenerateLong = async (e) => {
  e.preventDefault();
  ensureAudioContext();
  const niche = document.getElementById("long-niche").value;
  const topicHint = document.getElementById("long-topic").value.trim();
  const targetMinutes = Number(document.getElementById("long-duration").value) || 1;
  const resStr = document.getElementById("long-resolution").value || "1280x720";
  const autoUpload = Boolean(document.getElementById("long-autoupload")?.checked);
  const [width, height] = resStr === "1920x1080" ? [1920, 1080] : [1280, 720];

  closeModal("modal-generate-long");
  const nextId = state.longJobs.reduce((mx, j) => Math.max(mx, j.id), 0) + 1;
  const longJob = {
    id: nextId,
    niche: niche || "Auto",
    topicHint,
    topic: topicHint || "Researching...",
    targetMinutes,
    width,
    height,
    autoUpload,
    status: "QUEUED",
    createdAt: new Date().toISOString(),
    durationSeconds: 0,
    completedChapters: [],
    failedChapterIndex: null,
    promoShorts: [],
    qc: null,
    seo: null,
    sourceUrl: "",
  };
  state.longJobs.unshift(longJob);
  await idbPut("longJobs", longJob);
  state.longQueue.push(longJob.id);
  if (state.factoryState === "STOPPED") state.factoryState = "RUNNING";
  addLog(`Queued Long Video #${longJob.id} (${targetMinutes} min · ${width}x${height}).`, "INFO", "ceo_director");
  renderHeaderState();
  renderLongJobs();
  processQueueLoop();
};

window.resumeLongJob = (longJobId) => {
  ensureAudioContext();
  if (!state.longQueue.includes(longJobId)) state.longQueue.push(longJobId);
  if (state.factoryState !== "RUNNING") state.factoryState = "RUNNING";
  addLog(`Resuming Long Video #${longJobId} from saved chapter checkpoint.`, "INFO", "ceo_director");
  renderHeaderState();
  processQueueLoop();
};

window.retryLongChapter = (longJobId, chapterIdx) => {
  const job = state.longJobs.find((j) => j.id === longJobId);
  if (!job) return;
  job.completedChapters = (job.completedChapters || []).filter((c) => c !== chapterIdx);
  job.failedChapterIndex = null;
  job.status = "QUEUED";
  idbPut("longJobs", job).then(() => window.resumeLongJob(longJobId));
};

window.deleteLongJob = async (longJobId) => {
  const job = state.longJobs.find((j) => j.id === longJobId);
  if (job?.script?.chapters) {
    for (let ci = 0; ci < job.script.chapters.length; ci++) {
      await idbDelete("longChapters", `${longJobId}_ch_${ci}`);
    }
  }
  await idbDelete("longVideos", `long_${longJobId}`);
  for (let pi = 0; pi < 3; pi++) {
    await idbDelete("longVideos", `long_${longJobId}_promo_${pi}`);
  }
  await idbDelete("longJobs", longJobId);
  state.longJobs = state.longJobs.filter((j) => j.id !== longJobId);
  renderLongJobs();
  showToast(`Deleted Long Job #${longJobId}.`);
};

window.previewLongVideo = async (longJobId, promoIdx = -1) => {
  const job = state.longJobs.find((j) => j.id === longJobId);
  if (!job) return;
  const key = promoIdx >= 0 ? `long_${longJobId}_promo_${promoIdx}` : `long_${longJobId}`;
  const rec = await idbGet("longVideos", key);
  if (!rec?.blob) {
    showToast("Video file not found in local storage.");
    return;
  }
  if (state.previewObjectUrl) URL.revokeObjectURL(state.previewObjectUrl);
  const url = URL.createObjectURL(rec.blob);
  state.previewObjectUrl = url;
  state.previewJobId = null;
  state.previewLongTarget = { longJobId, promoIdx };

  const promo = promoIdx >= 0 ? job.promoShorts?.[promoIdx] : null;
  document.getElementById("preview-title").textContent = promo
    ? `${job.topic} — Promo #${promoIdx + 1} (${promo.angle})`
    : `${job.topic} (16:9 Long)`;
  const vid = document.getElementById("preview-video");
  const statusEl = document.getElementById("preview-status");
  const dl = document.getElementById("preview-download");
  const ext = rec.mimeType?.includes("mp4") ? "mp4" : "webm";
  const slug = (job.topic || `long-${longJobId}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36);
  dl.href = url;
  dl.download = promo ? `curious-byte-${slug}-promo-${promoIdx + 1}.${ext}` : `curious-byte-${slug}-long.${ext}`;

  const seo = promo ? promo.seo : job.seo;
  document.getElementById("preview-seo").innerHTML = `
    <div><strong>Title:</strong> ${escapeHtml(seo?.title || job.topic)}</div>
    <div><strong>Description length:</strong> ${(seo?.description || "").length}/5000 chars</div>
    <div><strong>Source:</strong> <a class="btn-link" href="${escapeHtml(job.sourceUrl || "#")}" target="_blank" rel="noopener">Wikipedia</a></div>
  `;
  statusEl.textContent = "Loading video stream...";
  vid.onloadedmetadata = () => {
    statusEl.textContent = `Ready: ${vid.videoWidth}x${vid.videoHeight} (${vid.duration.toFixed(1)}s · ${(rec.blob.size / (1024 * 1024)).toFixed(2)} MB)`;
  };
  vid.src = url;
  vid.load();
  openModal("modal-preview");
  vid.play().catch(() => { statusEl.textContent = "Ready — press play above"; });
};

function renderLongJobs() {
  const tbody = document.getElementById("long-jobs-tbody");
  if (!tbody) return;
  tbody.innerHTML = state.longJobs.map((j) => {
    const totalCh = j.script?.chapters?.length || 0;
    const doneCh = (j.completedChapters || []).length;
    const qcText = j.qc
      ? `${j.qc.statusLabel || (j.qc.passed ? "PASS" : "FAIL")}${j.qc.warnings?.length ? " (Warn)" : ""}`
      : "Pending";
    const promoBtns = (j.promoShorts || [])
      .map((p) => `<button class="btn btn-control btn-sm" onclick="previewLongVideo(${j.id}, ${p.index})">P${p.index + 1}</button>`)
      .join(" ");
    const prevBtn = ["READY_FOR_UPLOAD", "UPLOADED", "QC_REJECTED", "NEEDS_REVIEW"].includes(j.status)
      ? `<button class="btn btn-control btn-sm" onclick="previewLongVideo(${j.id}, -1)">Preview</button>`
      : "";
    const resumeBtn = j.status === "PAUSED"
      ? `<button class="btn btn-primary btn-sm" onclick="resumeLongJob(${j.id})">Resume</button>`
      : "";
    const retryChBtn = j.status === "CHAPTER_FAILED" && j.failedChapterIndex !== null
      ? `<button class="btn btn-control btn-sm" onclick="retryLongChapter(${j.id}, ${j.failedChapterIndex})">Retry Ch ${j.failedChapterIndex + 1}</button>`
      : "";
    const delBtn = j.status !== "IN_PROGRESS"
      ? `<button class="btn btn-quiet btn-sm" onclick="deleteLongJob(${j.id})">Delete</button>`
      : "";
    return `
      <tr>
        <td>L#${j.id}</td>
        <td><strong>${escapeHtml(j.topic)}</strong><br /><span class="muted-note">${escapeHtml(j.niche)} · ${j.width}×${j.height} (${j.targetMinutes}m)</span></td>
        <td><span class="status-chip jc-${escapeHtml(j.status)}">${escapeHtml(formatStatusLabel(j.status))}</span> <span class="muted-note">${totalCh ? `(${doneCh}/${totalCh} ch)` : ""}</span></td>
        <td>${j.durationSeconds ? `${j.durationSeconds}s` : "--"}</td>
        <td>${escapeHtml(qcText)}</td>
        <td><div class="row-actions">${promoBtns || "--"}</div></td>
        <td><div class="row-actions">${prevBtn}${resumeBtn}${retryChBtn}${delBtn}</div></td>
      </tr>
    `;
  }).join("");
}

async function processQueueLoop() {
  if (state.isProcessing || state.factoryState !== "RUNNING") return;
  if (!state.queue.length && !state.longQueue.length) {
    state.factoryState = "STOPPED";
    renderHeaderState();
    return;
  }
  state.isProcessing = true;
  renderHeaderState();
  try {
    while (state.factoryState === "RUNNING" && (state.queue.length > 0 || state.longQueue.length > 0)) {
      if (state.longQueue.length > 0) {
        const nextLongId = state.longQueue.shift();
        await runLongVideoJob(nextLongId);
      } else if (state.queue.length > 0) {
        const nextSpec = state.queue.shift();
        renderKPIs();
        await runSingleJob(nextSpec);
      }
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
  renderLongJobs();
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
  const savedLongJobs = await idbGetAll("longJobs");
  for (const lj of savedLongJobs) {
    if (lj.status === "IN_PROGRESS" || lj.status === "QUEUED") {
      lj.status = "PAUSED";
      await idbPut("longJobs", lj);
    }
  }
  state.longJobs = savedLongJobs.sort((a, b) => b.id - a.id);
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
