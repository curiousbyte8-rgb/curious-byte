let eventSource = null;
window.__jobsMap = {};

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

function openModal(id) { document.getElementById(id).classList.remove("hidden"); }
function closeModal(id) { document.getElementById(id).classList.add("hidden"); }
function openGenerateModal() { openModal("modal-generate"); }
function openYouTubeModal() { openModal("modal-youtube"); }

function closePreview() {
  const vid = document.getElementById("preview-video");
  vid.pause();
  vid.removeAttribute("src");
  closeModal("modal-preview");
}

function previewJob(jobId) {
  const job = window.__jobsMap[jobId] || {};
  document.getElementById("preview-title").textContent = job.topic || `Short #${jobId}`;
  const vid = document.getElementById("preview-video");
  const statusEl = document.getElementById("preview-status");
  const baseUrl = `/api/jobs/${jobId}/video`;
  const url = `${baseUrl}?t=${Date.now()}`;

  const dl = document.getElementById("preview-download");
  if (dl) dl.href = baseUrl;
  const op = document.getElementById("preview-open");
  if (op) op.href = url;

  if (statusEl) statusEl.textContent = "Loading video stream...";
  vid.onloadedmetadata = () => {
    if (statusEl) {
      statusEl.textContent = `Ready: ${vid.videoWidth}x${vid.videoHeight} (${vid.duration.toFixed(1)}s)`;
    }
  };
  vid.onerror = () => {
    const code = vid.error ? vid.error.code : "unknown";
    if (statusEl) {
      statusEl.textContent = `Playback error (code ${code}). Try "Open in New Tab" or "Download MP4".`;
    }
  };

  vid.src = url;
  vid.load();
  openModal("modal-preview");
  vid.play().catch(() => {
    if (statusEl && vid.paused) {
      statusEl.textContent = "Ready — press play on the video player above";
    }
  });
}

async function apiJson(url, options = {}) {
  const resp = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.detail || `HTTP ${resp.status}`);
  }
  return data;
}

async function factoryAction(action) {
  try {
    const res = await apiJson(`/api/factory/${action}`, { method: "POST" });
    showToast(res.message);
    await refreshDashboard();
  } catch (err) {
    showToast(`Error: ${err.message}`);
  }
}

async function triggerUploadQueue() {
  try {
    const res = await apiJson("/api/factory/upload-queue", { method: "POST" });
    showToast(`Upload queue processed: ${res.processed} item(s).`);
    await refreshDashboard();
  } catch (err) {
    showToast(`Upload Queue error: ${err.message}`);
  }
}

async function submitGenerate(e) {
  e.preventDefault();
  try {
    const payload = {
      niche: document.getElementById("gen-niche").value || null,
      topic_hint: document.getElementById("gen-topic").value.trim() || null,
      auto_upload: document.getElementById("gen-autoupload").checked,
    };
    const res = await apiJson("/api/factory/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    closeModal("modal-generate");
    showToast(res.message);
    await refreshDashboard();
  } catch (err) {
    showToast(`Generate failed: ${err.message}`);
  }
}

async function saveSettings(e) {
  e.preventDefault();
  try {
    const payload = {
      videos_per_day: Number(document.getElementById("set-vpd").value),
      daily_upload_limit: Number(document.getElementById("set-limit").value),
      upload_hours: document.getElementById("set-hours").value.trim(),
      privacy_status: document.getElementById("set-privacy").value,
      tts_voice: document.getElementById("set-voice").value,
      ollama_model: document.getElementById("set-model").value.trim(),
      daily_report_hour: document.getElementById("set-report-hour").value.trim(),
      autonomous_publishing_enabled: document.getElementById("set-autopub").checked,
    };
    await apiJson("/api/settings", { method: "PUT", body: JSON.stringify(payload) });
    showToast("Factory policy saved.");
    await refreshDashboard();
  } catch (err) {
    showToast(`Policy update blocked: ${err.message}`);
    await refreshDashboard();
  }
}

async function openReportsModal() {
  openModal("modal-reports");
  const container = document.getElementById("reports-container");
  container.innerHTML = `<p class="muted-note">Loading CEO reports...</p>`;
  try {
    const data = await apiJson("/api/reports");
    if (!data.reports.length) {
      container.innerHTML = `<p class="muted-note">No daily reports yet. Click "Generate Report Now" to compile today's report.</p>`;
      return;
    }
    container.innerHTML = data.reports.map((r) => `
      <div class="report-card">
        <strong>${escapeHtml(r.report_date)}</strong> — Produced: ${r.produced_count}, Uploaded: ${r.uploaded_count}, QC Rejected: ${r.qc_rejected_count}, Failed: ${r.failed_count}
        <pre class="report-pre">${escapeHtml(r.summary_markdown)}</pre>
      </div>
    `).join("");
  } catch (err) {
    container.innerHTML = `<p class="text-danger">${escapeHtml(err.message)}</p>`;
  }
}

async function generateReportNow() {
  try {
    await apiJson("/api/reports/generate", { method: "POST" });
    showToast("CEO Daily Report compiled.");
    await openReportsModal();
  } catch (err) {
    showToast(`Report error: ${err.message}`);
  }
}

async function saveClientSecret() {
  const raw = document.getElementById("yt-client-secret").value.trim();
  if (!raw) return showToast("Paste client_secret.json first.");
  try {
    await apiJson("/api/youtube/client-secret", {
      method: "POST",
      body: JSON.stringify({ client_secret_json: raw }),
    });
    document.getElementById("yt-client-secret").value = "";
    showToast("Encrypted client_secret.json saved.");
    await refreshDashboard();
  } catch (err) {
    showToast(`Invalid secret JSON: ${err.message}`);
  }
}

async function startYouTubeOAuth() {
  try {
    const res = await apiJson("/api/youtube/oauth/start");
    window.location.href = res.auth_url;
  } catch (err) {
    showToast(`OAuth error: ${err.message}`);
  }
}

async function syncYouTubeStats() {
  try {
    await apiJson("/api/youtube/sync-stats", { method: "POST" });
    showToast("YouTube channel stats synced.");
    await refreshDashboard();
  } catch (err) {
    showToast(`Sync error: ${err.message}`);
  }
}

async function disconnectYouTube() {
  try {
    await apiJson("/api/youtube/disconnect", { method: "POST" });
    showToast("YouTube disconnected.");
    await refreshDashboard();
  } catch (err) {
    showToast(`Disconnect error: ${err.message}`);
  }
}

async function retryJob(jobId) {
  try {
    await apiJson(`/api/jobs/${jobId}/retry`, { method: "POST" });
    showToast(`Job #${jobId} re-queued.`);
    await refreshDashboard();
  } catch (err) {
    showToast(`Retry failed: ${err.message}`);
  }
}

function formatStatusLabel(raw) {
  const s = String(raw || "").trim();
  if (!s) return "Unknown";
  const lower = s.toLowerCase().replace(/_/g, " ");
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function renderDashboard(data) {
  // State pill
  const pill = document.getElementById("factory-state-pill");
  const st = data.factory_state || "STOPPED";
  pill.textContent = formatStatusLabel(st);
  pill.className = `state-pill state-${st.toLowerCase()}`;

  // Health strip
  const olDot = document.getElementById("dot-ollama");
  const olLbl = document.getElementById("lbl-ollama");
  if (data.ollama?.available) {
    olDot.className = "dot ok";
    olLbl.textContent = `Online (${(data.ollama.models || []).join(", ") || "ready"})`;
  } else {
    olDot.className = "dot warn";
    olLbl.textContent = "Offline (Fallback Active)";
  }

  const ytDot = document.getElementById("dot-yt");
  const ytLbl = document.getElementById("lbl-yt");
  if (data.youtube_auth?.authenticated) {
    ytDot.className = "dot ok";
    ytLbl.textContent = "OAuth Connected";
  } else if (data.youtube_auth?.has_client_secrets) {
    ytDot.className = "dot warn";
    ytLbl.textContent = "Needs Authorization";
  } else {
    ytDot.className = "dot err";
    ytLbl.textContent = "Not Configured";
  }

  const autoPub = data.youtube_auth?.autonomous_publishing_enabled;
  document.getElementById("lbl-autopub").textContent = autoPub ? "Authorized" : "Locked (owner approval required)";

  // KPIs
  const m = data.metrics || {};
  document.getElementById("kpi-produced").textContent = m.total_produced ?? 0;
  document.getElementById("kpi-qc").textContent = `QC Passed: ${m.qc_passed ?? 0}`;
  document.getElementById("kpi-uploaded").textContent = m.total_uploaded ?? 0;
  document.getElementById("kpi-today-uploads").textContent = `Today: ${m.uploads_today ?? 0}`;
  document.getElementById("kpi-queue").textContent = m.in_queue ?? 0;
  document.getElementById("kpi-avg-dur").textContent = `Avg Duration: ${m.avg_duration ?? 0}s`;
  document.getElementById("kpi-failed").textContent = m.total_failed ?? 0;

  const yt = m.youtube || {};
  if (yt.connected) {
    document.getElementById("kpi-views").textContent = Number(yt.total_views || 0).toLocaleString();
    document.getElementById("kpi-channel-name").textContent = yt.channel_title || "Connected";
    document.getElementById("kpi-subs").textContent = Number(yt.subscribers || 0).toLocaleString();
    document.getElementById("kpi-likes").textContent = `Likes: ${Number(yt.total_likes || 0).toLocaleString()}`;
  } else {
    document.getElementById("kpi-views").textContent = "--";
    document.getElementById("kpi-channel-name").textContent = "Connect YouTube API";
    document.getElementById("kpi-subs").textContent = "--";
    document.getElementById("kpi-likes").textContent = "Likes: --";
  }

  // Agents
  const agentsEl = document.getElementById("agents-list");
  agentsEl.innerHTML = (data.agents || []).map((a) => `
    <div class="agent-row">
      <div>
        <div class="agent-name">${escapeHtml(a.display_name)}</div>
        <div class="agent-msg">${escapeHtml(a.last_message || a.role)}</div>
      </div>
      <span class="agent-badge st-${escapeHtml(a.status)}">${escapeHtml(formatStatusLabel(a.status))}</span>
    </div>
  `).join("");

  // Logs
  const feedEl = document.getElementById("activity-feed");
  const logs = data.logs || [];
  document.getElementById("log-count").textContent = `${logs.length} recent events`;
  feedEl.innerHTML = logs.map((l) => {
    const t = (l.created_at || "").slice(11, 19);
    return `
      <div class="log-line lvl-${escapeHtml(l.level)}">
        <span class="log-time">[${escapeHtml(t)}]</span>
        <span class="log-agent">${escapeHtml(l.agent_id || "system")}</span>
        <span class="log-msg">${escapeHtml(l.message)}</span>
      </div>
    `;
  }).join("");

  // Settings (populate only if inputs aren't focused)
  const s = data.settings || {};
  if (document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "SELECT") {
    document.getElementById("set-vpd").value = s.videos_per_day || "3";
    document.getElementById("set-limit").value = s.daily_upload_limit || "3";
    document.getElementById("set-hours").value = s.upload_hours || "09:00,15:00,21:00";
    document.getElementById("set-privacy").value = s.privacy_status || "public";
    document.getElementById("set-voice").value = s.tts_voice || "en-US-AndrewNeural";
    document.getElementById("set-model").value = s.ollama_model || "qwen2.5:0.5b";
    document.getElementById("set-report-hour").value = s.daily_report_hour || "23:30";
    document.getElementById("set-autopub").checked = s.autonomous_publishing_enabled === "true";
  }

  // Upcoming slots
  const slotsEl = document.getElementById("schedule-slots");
  const slots = data.schedule?.upcoming_slots || [];
  slotsEl.innerHTML = slots.map((sl) => `<span class="slot-pill">${escapeHtml(sl.slot)}</span>`).join("");

  // Jobs table
  const tbody = document.getElementById("jobs-tbody");
  window.__jobsMap = {};
  tbody.innerHTML = (data.jobs || []).map((j) => {
    window.__jobsMap[j.id] = j;
    let qcText = "Pending";
    if (j.qc_report_json) {
      try {
        const q = JSON.parse(j.qc_report_json);
        qcText = q.passed ? `PASS (${j.qc_attempts || 1})` : `FAIL (${(q.reasons || []).length})`;
      } catch {}
    }
    const ytCell = j.youtube_url
      ? `<a class="btn-link" href="${escapeHtml(j.youtube_url)}" target="_blank" rel="noopener">Open Short</a>`
      : `<span class="muted-note">${escapeHtml(j.upload_status || "pending")}</span>`;
    const previewBtn = j.video_path
      ? `<button class="btn btn-control btn-sm" onclick="previewJob(${j.id})">Preview</button>`
      : "";
    const retryBtn = ["FAILED", "QC_REJECTED", "UPLOAD_FAILED"].includes(j.status)
      ? `<button class="btn btn-quiet btn-sm" onclick="retryJob(${j.id})">Retry</button>`
      : "";

    return `
      <tr>
        <td>#${j.id}</td>
        <td>
          <strong>${escapeHtml(j.topic || "Researching...")}</strong><br />
          <span class="muted-note">${escapeHtml(j.niche || "Auto")}</span>
        </td>
        <td>
          <span class="status-chip jc-${escapeHtml(j.status)}">${escapeHtml(formatStatusLabel(j.status))}</span>
          <span class="muted-note">(${escapeHtml(j.current_stage)})</span>
        </td>
        <td>${j.duration_seconds ? `${j.duration_seconds}s` : "--"}</td>
        <td>${escapeHtml(qcText)}</td>
        <td>${ytCell}</td>
        <td><div class="row-actions">${previewBtn}${retryBtn}</div></td>
      </tr>
    `;
  }).join("");
}

async function refreshDashboard() {
  try {
    const data = await apiJson("/api/dashboard");
    renderDashboard(data);
  } catch (err) {
    console.error("Dashboard refresh error:", err);
  }
}

function connectSSE() {
  if (eventSource) eventSource.close();
  eventSource = new EventSource("/api/events");
  eventSource.onopen = () => {
    document.getElementById("dot-sse").className = "dot ok";
    document.getElementById("lbl-sse").textContent = "Live";
  };
  eventSource.onmessage = () => {
    refreshDashboard();
  };
  eventSource.onerror = () => {
    document.getElementById("dot-sse").className = "dot warn";
    document.getElementById("lbl-sse").textContent = "Reconnecting";
  };
}

window.addEventListener("DOMContentLoaded", async () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get("oauth") === "connected") showToast("YouTube OAuth 2.0 connected");
  if (params.get("oauth") === "error") showToast("YouTube OAuth 2.0 failed or cancelled");
  await refreshDashboard();
  connectSSE();
  setInterval(refreshDashboard, 6000);
});
