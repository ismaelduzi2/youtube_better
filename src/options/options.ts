import {
  getSavedVideos,
  addSavedVideo,
  removeSavedVideo,
  exportAllData,
  importAllData,
} from "@shared/storage";
import type { SavedVideo } from "@shared/types";

/* ── Navigation ──────────────────────────────────────────── */
function initNavigation(): void {
  const links = document.querySelectorAll<HTMLAnchorElement>(".nav-link");
  links.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const sectionId = link.dataset.section;
      if (!sectionId) return;
      links.forEach((l) => l.classList.remove("active"));
      link.classList.add("active");
      document.querySelectorAll(".section").forEach((s) => s.classList.remove("active"));
      document.getElementById(`section-${sectionId}`)?.classList.add("active");
    });
  });
}

/* ── Videos list ─────────────────────────────────────────── */
async function renderVideos(): Promise<void> {
  const videos = await getSavedVideos();
  const list = document.getElementById("videos-list")!;
  const empty = document.getElementById("videos-empty")!;

  list.innerHTML = "";

  if (videos.length === 0) {
    empty.classList.remove("hidden");
    return;
  }

  empty.classList.add("hidden");

  for (const video of videos) {
    list.appendChild(buildVideoItem(video));
  }
}

function buildVideoItem(video: SavedVideo): HTMLElement {
  const item = document.createElement("div");
  item.className = "video-item";
  item.dataset.videoId = video.id;

  const thumb = document.createElement("img");
  thumb.className = "video-item-thumb";
  thumb.src = video.thumbnailUrl;
  thumb.alt = video.title;
  thumb.loading = "lazy";

  const info = document.createElement("div");
  info.className = "video-item-info";

  const titleLink = document.createElement("a");
  titleLink.className = "video-item-title";
  titleLink.href = video.url;
  titleLink.target = "_blank";
  titleLink.rel = "noopener";
  titleLink.textContent = video.title;

  const meta = document.createElement("div");
  meta.className = "video-item-meta";
  const parts: string[] = [];
  if (video.type === "playlist") parts.push("Playlist");
  if (video.videoCount != null) parts.push(`${video.videoCount} vídeos`);
  if (video.channelName) parts.push(video.channelName);
  parts.push(formatDate(video.addedAt));
  meta.textContent = parts.join(" · ");

  info.appendChild(titleLink);
  info.appendChild(meta);

  const removeBtn = document.createElement("button");
  removeBtn.className = "btn-ghost-danger";
  removeBtn.type = "button";
  removeBtn.textContent = "Remover";
  removeBtn.addEventListener("click", async () => {
    await removeSavedVideo(video.id);
    await renderVideos();
  });

  item.appendChild(thumb);
  item.appendChild(info);
  item.appendChild(removeBtn);
  return item;
}

/* ── Add video by URL ────────────────────────────────────── */
function initAddVideo(): void {
  const input = document.getElementById("video-url-input") as HTMLInputElement;
  const btn = document.getElementById("btn-add-video") as HTMLButtonElement;
  const status = document.getElementById("add-video-status")!;

  async function handleAdd(): Promise<void> {
    const value = input.value.trim();
    if (!value) return;

    const parsed = parseYoutubeUrl(value);
    if (!parsed) {
      setStatus(status, "error", "URL inválida. Use o formato https://www.youtube.com/watch?v=... ou /playlist?list=...");
      return;
    }

    const existing = (await getSavedVideos()).find((v) => v.id === parsed.id);
    if (existing) {
      setStatus(status, "error", `Este ${parsed.kind === "playlist" ? "playlist" : "vídeo"} já está na sua lista.`);
      return;
    }

    btn.disabled = true;

    let item: SavedVideo;
    if (parsed.kind === "playlist") {
      item = {
        id: parsed.id,
        type: "playlist",
        title: `Playlist ${parsed.id}`,
        channelName: "",
        thumbnailUrl: "",
        url: `https://www.youtube.com/playlist?list=${parsed.id}`,
        addedAt: Date.now(),
      };
      setStatus(status, "success", "Playlist adicionada! O título será exibido quando você abrí-la pelo YouTube.");
    } else {
      item = {
        id: parsed.id,
        type: "video",
        title: `Vídeo ${parsed.id}`,
        channelName: "",
        thumbnailUrl: `https://i.ytimg.com/vi/${parsed.id}/mqdefault.jpg`,
        url: `https://www.youtube.com/watch?v=${parsed.id}`,
        addedAt: Date.now(),
      };
      setStatus(status, "success", "Vídeo adicionado! O título será exibido quando você abrí-lo pelo YouTube.");
    }

    await addSavedVideo(item);
    await renderVideos();
    input.value = "";
    setTimeout(() => status.classList.add("hidden"), 4000);
    btn.disabled = false;
  }

  btn.addEventListener("click", handleAdd);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleAdd();
  });
}

type ParsedUrl =
  | { kind: "video"; id: string }
  | { kind: "playlist"; id: string }
  | null;

function parseYoutubeUrl(url: string): ParsedUrl {
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    if (u.hostname.includes("youtube.com")) {
      // Playlist dedicada: /playlist?list=xxx
      if (u.pathname === "/playlist") {
        const list = u.searchParams.get("list");
        if (list) return { kind: "playlist", id: list };
      }
      // Vídeo normal
      const v = u.searchParams.get("v");
      if (v) return { kind: "video", id: v };
      // Shorts
      const shorts = u.pathname.match(/^\/shorts\/([\w-]+)/);
      if (shorts) return { kind: "video", id: shorts[1] };
    }
    if (u.hostname === "youtu.be") {
      const id = u.pathname.slice(1).split("?")[0];
      if (id) return { kind: "video", id };
    }
  } catch {
    const listMatch = url.match(/[?&]list=([\w-]+)/);
    if (listMatch && !url.includes("v=")) return { kind: "playlist", id: listMatch[1] };
    const vMatch = url.match(/(?:v=|youtu\.be\/)([\w-]{11})/);
    if (vMatch) return { kind: "video", id: vMatch[1] };
  }
  return null;
}

/* ── Data import/export ──────────────────────────────────── */
function initDataSection(): void {
  const exportBtn = document.getElementById("btn-export")!;
  const importFileInput = document.getElementById("import-file-input") as HTMLInputElement;
  const importStatus = document.getElementById("import-status")!;
  const clearBtn = document.getElementById("btn-clear-all")!;

  exportBtn.addEventListener("click", async () => {
    const json = await exportAllData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `youtube-better-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  importFileInput.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importAllData(text);
      setStatus(importStatus, "success", "Configurações importadas com sucesso!");
      await renderVideos();
    } catch {
      setStatus(importStatus, "error", "Arquivo inválido. Verifique se é um JSON exportado pelo YouTube Better.");
    }
    importFileInput.value = "";
  });

  clearBtn.addEventListener("click", async () => {
    if (!confirm("Tem certeza que deseja apagar TODOS os dados? Esta ação não pode ser desfeita.")) return;
    await chrome.storage.local.clear();
    await renderVideos();
    alert("Todos os dados foram apagados.");
  });
}

/* ── Helpers ─────────────────────────────────────────────── */
function setStatus(el: HTMLElement, type: "success" | "error", msg: string): void {
  el.className = `status-msg ${type}`;
  el.textContent = msg;
}

function formatDate(ts: number): string {
  if (!ts) return "";
  const diffDays = Math.floor((Date.now() - ts) / 86400000);
  if (diffDays === 0) return "Hoje";
  if (diffDays === 1) return "Ontem";
  if (diffDays < 7) return `${diffDays} dias atrás`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} sem. atrás`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} meses atrás`;
  return `${Math.floor(diffDays / 365)} anos atrás`;
}

/* ── Init ────────────────────────────────────────────────── */
async function init(): Promise<void> {
  initNavigation();
  initAddVideo();
  initDataSection();
  await renderVideos();
}

init();
