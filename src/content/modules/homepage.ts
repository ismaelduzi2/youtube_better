import { getSavedVideos, removeSavedVideo, onSavedVideosChanged } from "@shared/storage";
import type { SavedVideo } from "@shared/types";

const DASHBOARD_ID = "ytb-dashboard";

export function isHomePage(): boolean {
  return (
    window.location.pathname === "/" ||
    window.location.pathname === "/feed/trending"
  );
}

export async function injectDashboard(): Promise<void> {
  if (!isHomePage()) return;
  if (document.getElementById(DASHBOARD_ID)) return;

  const container = await waitForElement(
    "ytd-browse[page-subtype='home'] #primary, ytd-browse #primary.ytd-page-manager, #primary.ytd-page-manager"
  );
  if (!container) return;

  if (document.getElementById(DASHBOARD_ID)) return;

  const isDark =
    document.documentElement.hasAttribute("dark") ||
    document.documentElement.hasAttribute("darker-dark-theme");

  const dashboard = document.createElement("div");
  dashboard.id = DASHBOARD_ID;
  if (isDark) dashboard.classList.add("ytb-dark");

  const videos = await getSavedVideos();
  renderDashboard(dashboard, videos);

  const feed = container.querySelector("ytd-rich-grid-renderer");
  if (feed) {
    container.insertBefore(dashboard, feed);
  } else {
    container.prepend(dashboard);
  }

  // Atualiza em tempo real quando o usuário salva/remove um vídeo em outra aba
  onSavedVideosChanged((updated) => {
    const existing = document.getElementById(DASHBOARD_ID);
    if (existing) renderDashboard(existing as HTMLElement, updated);
  });
}

export function removeDashboard(): void {
  document.getElementById(DASHBOARD_ID)?.remove();
}

function renderDashboard(dashboard: HTMLElement, videos: SavedVideo[]): void {
  dashboard.innerHTML = "";

  const header = document.createElement("div");
  header.id = "ytb-dashboard-header";
  header.innerHTML = `<h2 id="ytb-dashboard-title">Para assistir</h2>`;
  dashboard.appendChild(header);

  if (videos.length === 0) {
    const empty = document.createElement("div");
    empty.id = "ytb-dashboard-empty";
    empty.innerHTML = `
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity:0.25;margin-bottom:14px">
        <rect x="2" y="3" width="20" height="14" rx="2"/>
        <path d="M8 21h8M12 17v4"/>
        <path d="M10 10l5-3-5-3v6z" fill="currentColor" stroke="none"/>
      </svg>
      <p>Sua lista está vazia.</p>
      <p class="ytb-empty-hint">Abra um vídeo ou playlist e clique em <strong>+ Salvar</strong> para adicioná-lo aqui.</p>
    `;
    dashboard.appendChild(empty);
    return;
  }

  const grid = document.createElement("div");
  grid.className = "ytb-videos-grid";
  dashboard.appendChild(grid);

  for (const video of videos) {
    grid.appendChild(buildVideoCard(video, grid));
  }
}

function buildVideoCard(video: SavedVideo, _grid: HTMLElement): HTMLElement {
  const card = document.createElement("div");
  card.className = "ytb-video-card";
  card.dataset.videoId = video.id;

  const link = document.createElement("a");
  link.className = "ytb-video-card-link";
  link.href = video.url;
  link.target = "_self";

  const isPlaylist = video.type === "playlist";

  const thumb = document.createElement("div");
  thumb.className = "ytb-video-card-thumb";

  const img = document.createElement("img");
  img.src = video.thumbnailUrl;
  img.alt = video.title;
  img.loading = "lazy";
  img.className = "ytb-video-card-img";
  thumb.appendChild(img);

  if (isPlaylist) {
    const badge = document.createElement("div");
    badge.className = "ytb-playlist-badge";
    badge.innerHTML = `
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        <path d="M3 6h15v2H3V6zm0 4h15v2H3v-2zm0 4h10v2H3v-2zm14 0v6l5-3-5-3z"/>
      </svg>
      ${video.videoCount != null ? `${video.videoCount} vídeos` : "Playlist"}
    `;
    thumb.appendChild(badge);
  }

  const info = document.createElement("div");
  info.className = "ytb-video-card-info";

  const title = document.createElement("div");
  title.className = "ytb-video-card-title";
  title.textContent = video.title;

  const metaParts: string[] = [];
  if (isPlaylist) metaParts.push("Playlist");
  if (video.channelName) metaParts.push(video.channelName);
  metaParts.push(formatDate(video.addedAt));

  const meta = document.createElement("div");
  meta.className = "ytb-video-card-meta";
  meta.textContent = metaParts.join(" · ");

  info.appendChild(title);
  info.appendChild(meta);
  link.appendChild(thumb);
  link.appendChild(info);

  const removeBtn = document.createElement("button");
  removeBtn.className = "ytb-video-card-remove";
  removeBtn.type = "button";
  removeBtn.title = "Remover da lista";
  removeBtn.setAttribute("aria-label", "Remover da lista");
  removeBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>`;

  removeBtn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    await removeSavedVideo(video.id);
    const updatedVideos = await getSavedVideos();
    const dashboard = document.getElementById(DASHBOARD_ID);
    if (dashboard) renderDashboard(dashboard as HTMLElement, updatedVideos);
  });

  card.appendChild(link);
  card.appendChild(removeBtn);

  return card;
}

function formatDate(ts: number): string {
  if (!ts) return "";
  try {
    const diffMs = Date.now() - ts;
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffDays === 0) return "Adicionado hoje";
    if (diffDays === 1) return "Adicionado ontem";
    if (diffDays < 7) return `Há ${diffDays} dias`;
    if (diffDays < 30) return `Há ${Math.floor(diffDays / 7)} sem.`;
    if (diffDays < 365) return `Há ${Math.floor(diffDays / 30)} meses`;
    return `Há ${Math.floor(diffDays / 365)} anos`;
  } catch {
    return "";
  }
}

function waitForElement(selectors: string, timeout = 5000): Promise<Element | null> {
  return new Promise((resolve) => {
    const el = document.querySelector(selectors);
    if (el) return resolve(el);

    const observer = new MutationObserver(() => {
      const found = document.querySelector(selectors);
      if (found) {
        observer.disconnect();
        resolve(found);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      resolve(document.querySelector(selectors));
    }, timeout);
  });
}
