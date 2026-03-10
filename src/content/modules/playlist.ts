import { addSavedVideo, removeSavedVideo, isSaved } from "@shared/storage";
import type { SavedVideo } from "@shared/types";

const SAVE_PLAYLIST_BTN_ID = "ytb-save-playlist-btn";

export function isPlaylistPage(): boolean {
  return window.location.pathname === "/playlist";
}

export function getPlaylistId(): string | null {
  return new URLSearchParams(window.location.search).get("list");
}

// ── Injeção na página /playlist ───────────────────────────────

export function schedulePlaylistButtonInjection(): void {
  injectPlaylistButton().then((ok) => {
    if (!ok) {
      const handler = () => {
        injectPlaylistButton();
        document.removeEventListener("yt-page-data-updated", handler);
      };
      document.addEventListener("yt-page-data-updated", handler);
    }
  });
}

async function injectPlaylistButton(): Promise<boolean> {
  document.getElementById(SAVE_PLAYLIST_BTN_ID)?.remove();

  const header = await waitForPlaylistHeader(4000);
  if (!header) return false;
  if (!isPlaylistPage()) return false;

  const playlistId = getPlaylistId();
  if (!playlistId) return false;

  const btn = createBtn("Salvar playlist");
  header.appendChild(btn);

  isSaved(playlistId).then((saved) => updateBtn(btn, saved, "playlist"));

  btn.addEventListener("click", async () => {
    const id = getPlaylistId();
    if (!id) return;
    const saved = await isSaved(id);
    if (saved) {
      await removeSavedVideo(id);
      updateBtn(btn, false, "playlist");
    } else {
      const data = extractPlaylistData(id);
      await addSavedVideo(data);
      updateBtn(btn, true, "playlist");
    }
  });

  return true;
}

export function removePlaylistButton(): void {
  document.getElementById(SAVE_PLAYLIST_BTN_ID)?.remove();
}

// ── Injeção no watch page quando há playlist ─────────────────

const SAVE_PLAYLIST_WATCH_BTN_ID = "ytb-save-playlist-watch-btn";

export function injectWatchPlaylistButton(): void {
  const listId = new URLSearchParams(window.location.search).get("list");
  if (!listId) {
    document.getElementById(SAVE_PLAYLIST_WATCH_BTN_ID)?.remove();
    return;
  }

  if (document.getElementById(SAVE_PLAYLIST_WATCH_BTN_ID)) return;

  waitForPlaylistPanel(3000).then((panel) => {
    if (!panel) return;
    if (document.getElementById(SAVE_PLAYLIST_WATCH_BTN_ID)) return;

    const btn = createBtn("Salvar playlist");
    btn.id = SAVE_PLAYLIST_WATCH_BTN_ID;
    panel.prepend(btn);

    isSaved(listId).then((saved) => updateBtn(btn, saved, "playlist"));

    btn.addEventListener("click", async () => {
      const id = new URLSearchParams(window.location.search).get("list");
      if (!id) return;
      const saved = await isSaved(id);
      if (saved) {
        await removeSavedVideo(id);
        updateBtn(btn, false, "playlist");
      } else {
        const data = extractPlaylistDataFromWatch(id);
        await addSavedVideo(data);
        updateBtn(btn, true, "playlist");
      }
    });
  });
}

export function removeWatchPlaylistButton(): void {
  document.getElementById(SAVE_PLAYLIST_WATCH_BTN_ID)?.remove();
}

// ── Extração de dados ─────────────────────────────────────────

function extractPlaylistData(playlistId: string): SavedVideo {
  const titleEl =
    document.querySelector<HTMLElement>("ytd-playlist-header-renderer h1 yt-formatted-string") ??
    document.querySelector<HTMLElement>("ytd-playlist-header-renderer h1") ??
    document.querySelector<HTMLElement>("#title");

  const channelEl =
    document.querySelector<HTMLAnchorElement>("#owner-text a") ??
    document.querySelector<HTMLAnchorElement>("ytd-playlist-header-renderer #channel-name a");

  const statsEl = document.querySelector<HTMLElement>("#stats yt-formatted-string");
  const videoCount = statsEl ? parseVideoCount(statsEl.textContent ?? "") : undefined;

  const firstThumb = document.querySelector<HTMLImageElement>(
    "ytd-playlist-video-renderer img, ytd-playlist-thumbnail img"
  );
  const thumbnailUrl =
    firstThumb?.src?.replace(/=w\d+-h\d+.*/, "=w480-h270-c") ??
    `https://i.ytimg.com/vi/default/mqdefault.jpg`;

  return {
    id: playlistId,
    type: "playlist",
    title: titleEl?.textContent?.trim() ?? `Playlist ${playlistId}`,
    channelName: channelEl?.textContent?.trim() ?? "",
    thumbnailUrl,
    url: `https://www.youtube.com/playlist?list=${playlistId}`,
    addedAt: Date.now(),
    videoCount,
  };
}

function extractPlaylistDataFromWatch(playlistId: string): SavedVideo {
  const panel = document.querySelector("ytd-playlist-panel-renderer");

  const titleEl =
    panel?.querySelector<HTMLElement>("#playlist-action-menu ~ * .title") ??
    panel?.querySelector<HTMLElement>("#playlist-header-content #title") ??
    panel?.querySelector<HTMLElement>(".title");

  const firstThumb = panel?.querySelector<HTMLImageElement>("ytd-playlist-panel-video-renderer img");
  const videoId = new URLSearchParams(window.location.search).get("v");

  const thumbnailUrl =
    firstThumb?.src?.replace(/=w\d+-h\d+.*/, "=w480-h270-c") ??
    (videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : "");

  const statsEl = panel?.querySelector<HTMLElement>("#owner-name + * .index-message");
  const videoCount = statsEl ? parseVideoCount(statsEl.textContent ?? "") : undefined;

  return {
    id: playlistId,
    type: "playlist",
    title: titleEl?.textContent?.trim() ?? `Playlist ${playlistId}`,
    channelName: "",
    thumbnailUrl,
    url: `https://www.youtube.com/playlist?list=${playlistId}`,
    addedAt: Date.now(),
    videoCount,
  };
}

function parseVideoCount(text: string): number | undefined {
  const match = text.match(/(\d+[\d.,]*)/);
  if (!match) return undefined;
  return parseInt(match[1].replace(/[.,]/g, ""), 10);
}

// ── Botão genérico ────────────────────────────────────────────

function createBtn(label: string): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.id = SAVE_PLAYLIST_BTN_ID;
  btn.type = "button";
  btn.className = "ytb-save-btn";
  btn.setAttribute("aria-label", `${label} na minha lista`);
  updateBtn(btn, false, "playlist");
  return btn;
}

function updateBtn(
  btn: HTMLButtonElement,
  saved: boolean,
  _type: "playlist"
): void {
  const playlistIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6h15v2H3V6zm0 4h15v2H3v-2zm0 4h10v2H3v-2zm14 0v6l5-3-5-3z"/></svg>`;
  const checkIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>`;

  if (saved) {
    btn.classList.add("ytb-save-btn--saved");
    btn.innerHTML = `${checkIcon} Playlist salva`;
  } else {
    btn.classList.remove("ytb-save-btn--saved");
    btn.innerHTML = `${playlistIcon} Salvar playlist`;
  }
}

// ── Helpers ───────────────────────────────────────────────────

function waitForPlaylistHeader(timeout = 4000): Promise<Element | null> {
  const SELECTORS = [
    "ytd-playlist-header-renderer #action-buttons",
    "ytd-playlist-header-renderer #stats",
    "ytd-playlist-header-renderer",
  ];
  return waitForFirst(SELECTORS, timeout);
}

function waitForPlaylistPanel(timeout = 3000): Promise<Element | null> {
  const SELECTORS = [
    "#playlist-action-menu",
    "ytd-playlist-panel-renderer #playlist-header",
    "ytd-playlist-panel-renderer",
  ];
  return waitForFirst(SELECTORS, timeout);
}

function waitForFirst(selectors: string[], timeout: number): Promise<Element | null> {
  return new Promise((resolve) => {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return resolve(el);
    }

    const observer = new MutationObserver(() => {
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el) {
          observer.disconnect();
          return resolve(el);
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el) return resolve(el);
      }
      resolve(null);
    }, timeout);
  });
}
