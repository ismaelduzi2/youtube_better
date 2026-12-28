import { addSavedVideo, removeSavedVideo, isVideoSaved } from "@shared/storage";
import type { ExtensionSettings, SavedVideo } from "@shared/types";

const WRAPPER_ID = "ytb-watch-actions";
const SAVE_BTN_ID = "ytb-save-btn";
const LOOP_BTN_ID = "ytb-loop-btn";

// Seletores da barra de ações, do mais específico ao mais genérico.
// O YouTube muda a estrutura entre versões, por isso testamos vários.
const ACTIONS_SELECTORS = [
  "ytd-watch-metadata #actions",
  "#above-the-fold #actions",
  "#actions.ytd-watch-metadata",
  "#top-level-buttons-computed",
  "ytd-watch-metadata",
];

let watchObserver: MutationObserver | null = null;
let frameScheduled = false;
let injecting = false;

export function applyWatchPageModifications(settings: ExtensionSettings): void {
  if (settings.disableAutoplay) {
    disableAutoplay();
  }
  startWatchObserver();
  ensureWatchButtons();
}

export function removeSaveButton(): void {
  stopWatchObserver();
  document.getElementById(WRAPPER_ID)?.remove();
}

// ── Injeção resiliente ────────────────────────────────────────
// O YouTube re-renderiza partes da página sem disparar eventos confiáveis.
// Um MutationObserver garante que os botões sejam recolocados sempre que
// sumirem da barra de ações enquanto o usuário estiver numa watch page.

function startWatchObserver(): void {
  if (watchObserver) return;
  watchObserver = new MutationObserver(() => {
    if (frameScheduled) return;
    frameScheduled = true;
    requestAnimationFrame(() => {
      frameScheduled = false;
      ensureWatchButtons();
    });
  });
  watchObserver.observe(document.body, { childList: true, subtree: true });
}

function stopWatchObserver(): void {
  watchObserver?.disconnect();
  watchObserver = null;
}

function findActionsContainer(): Element | null {
  for (const sel of ACTIONS_SELECTORS) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  return null;
}

function ensureWatchButtons(): void {
  if (!window.location.pathname.startsWith("/watch")) return;
  if (injecting) return;

  const container = findActionsContainer();
  if (!container) return;

  const existing = document.getElementById(WRAPPER_ID);
  if (existing && container.contains(existing)) return;

  existing?.remove();
  injectButtons(container);
}

function injectButtons(container: Element): void {
  injecting = true;
  try {
    const wrapper = document.createElement("div");
    wrapper.id = WRAPPER_ID;
    wrapper.style.cssText = "display:inline-flex;align-items:center;gap:8px;flex-shrink:0;";

    const saveBtn = createSaveButton();
    const loopBtn = createLoopButton();
    wrapper.append(saveBtn, loopBtn);
    container.prepend(wrapper);

    // ── Salvar ──
    const videoId = getVideoId();
    if (videoId) {
      isVideoSaved(videoId).then((saved) => updateSaveButtonState(saveBtn, saved));
    }

    saveBtn.addEventListener("click", async () => {
      const id = getVideoId();
      if (!id) return;
      const saved = await isVideoSaved(id);
      if (saved) {
        await removeSavedVideo(id);
        updateSaveButtonState(saveBtn, false);
      } else {
        const video = extractVideoData(id);
        if (!video) return;
        await addSavedVideo(video);
        updateSaveButtonState(saveBtn, true);
      }
    });

    // ── Loop ──
    const video = getVideoElement();
    if (video) updateLoopButtonState(loopBtn, video.loop);

    loopBtn.addEventListener("click", () => {
      const v = getVideoElement();
      if (!v) return;
      v.loop = !v.loop;
      updateLoopButtonState(loopBtn, v.loop);
    });
  } finally {
    injecting = false;
  }
}

// ── Save button ───────────────────────────────────────────────

function createSaveButton(): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.id = SAVE_BTN_ID;
  btn.type = "button";
  btn.className = "ytb-save-btn";
  btn.setAttribute("aria-label", "Salvar vídeo na minha lista");
  updateSaveButtonState(btn, false);
  return btn;
}

function updateSaveButtonState(btn: HTMLButtonElement, saved: boolean): void {
  if (saved) {
    btn.classList.add("ytb-save-btn--saved");
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
      Salvo
    `;
  } else {
    btn.classList.remove("ytb-save-btn--saved");
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
      Salvar vídeo
    `;
  }
}

// ── Loop button ───────────────────────────────────────────────

function createLoopButton(): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.id = LOOP_BTN_ID;
  btn.type = "button";
  btn.className = "ytb-save-btn ytb-loop-btn";
  btn.setAttribute("aria-label", "Repetir vídeo");
  updateLoopButtonState(btn, false);
  return btn;
}

function updateLoopButtonState(btn: HTMLButtonElement, looping: boolean): void {
  btn.setAttribute("aria-pressed", String(looping));
  if (looping) {
    btn.classList.add("ytb-save-btn--saved");
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/>
      </svg>
      Loop ativo
    `;
  } else {
    btn.classList.remove("ytb-save-btn--saved");
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="opacity:0.6">
        <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/>
      </svg>
      Loop
    `;
  }
}

// ── Dados ─────────────────────────────────────────────────────

function getVideoId(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("v");
}

function extractVideoData(videoId: string): SavedVideo | null {
  const titleEl =
    document.querySelector<HTMLElement>("ytd-watch-metadata h1 yt-formatted-string") ??
    document.querySelector<HTMLElement>("ytd-watch-metadata h1") ??
    document.querySelector<HTMLElement>("#above-the-fold h1") ??
    document.querySelector<HTMLElement>("#title h1");

  const channelEl =
    document.querySelector<HTMLAnchorElement>("#owner ytd-channel-name a") ??
    document.querySelector<HTMLAnchorElement>("ytd-channel-name a") ??
    document.querySelector<HTMLAnchorElement>("#channel-name a");

  const title =
    titleEl?.textContent?.trim() ??
    document.title.replace(" - YouTube", "").trim();

  const channelName = channelEl?.textContent?.trim() ?? "";

  return {
    id: videoId,
    title,
    channelName,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    addedAt: Date.now(),
  };
}

function getVideoElement(): HTMLVideoElement | null {
  return document.querySelector<HTMLVideoElement>("video.html5-main-video, video");
}

// ── Autoplay ─────────────────────────────────────────────────

function disableAutoplay(): void {
  const tryDisable = () => {
    const autoplayToggle = document.querySelector<HTMLButtonElement>(
      ".ytp-autonav-toggle-button"
    );
    if (autoplayToggle) {
      const isEnabled = autoplayToggle.getAttribute("aria-checked") === "true";
      if (isEnabled) autoplayToggle.click();
    }
  };

  setTimeout(tryDisable, 1500);

  const player = document.querySelector("#movie_player, #player");
  if (player) {
    const observer = new MutationObserver(() => tryDisable());
    observer.observe(player, { childList: true, subtree: false });
    setTimeout(() => observer.disconnect(), 5000);
  }
}
