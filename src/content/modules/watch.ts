import { addSavedVideo, removeSavedVideo, isVideoSaved } from "@shared/storage";
import type { ExtensionSettings, SavedVideo } from "@shared/types";

const SAVE_BTN_ID = "ytb-save-btn";
const LOOP_BTN_ID = "ytb-loop-btn";

export function applyWatchPageModifications(settings: ExtensionSettings): void {
  if (settings.disableAutoplay) {
    disableAutoplay();
  }
  // Aguarda o yt-page-data-updated para garantir que o DOM do vídeo está pronto
  scheduleButtonInjection();
}

// ── Botão de salvar vídeo ────────────────────────────────────

function scheduleButtonInjection(): void {
  // Tenta imediatamente; se falhar, tenta após yt-page-data-updated
  injectSaveButton().then((ok) => {
    if (!ok) {
      const handler = () => {
        injectSaveButton();
        document.removeEventListener("yt-page-data-updated", handler);
      };
      document.addEventListener("yt-page-data-updated", handler);
    }
  });
}

async function injectSaveButton(): Promise<boolean> {
  document.getElementById(SAVE_BTN_ID)?.remove();
  document.getElementById(LOOP_BTN_ID)?.remove();

  const actionsContainer = await waitForActions(3000);
  if (!actionsContainer) return false;

  if (!window.location.pathname.startsWith("/watch")) return false;

  // ── Botão salvar ──
  const saveBtn = createSaveButton();
  actionsContainer.prepend(saveBtn);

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

  // ── Botão loop ──
  const loopBtn = createLoopButton();
  saveBtn.insertAdjacentElement("afterend", loopBtn);

  const video = getVideoElement();
  if (video) updateLoopButtonState(loopBtn, video.loop);

  loopBtn.addEventListener("click", () => {
    const v = getVideoElement();
    if (!v) return;
    v.loop = !v.loop;
    updateLoopButtonState(loopBtn, v.loop);
  });

  return true;
}

export function removeSaveButton(): void {
  document.getElementById(SAVE_BTN_ID)?.remove();
  document.getElementById(LOOP_BTN_ID)?.remove();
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

// ── Helpers ───────────────────────────────────────────────────

/**
 * Procura a barra de ações (#actions) dentro da área de metadata do vídeo.
 * O YouTube muda a estrutura entre versões, por isso testamos vários seletores.
 */
function waitForActions(timeout = 4000): Promise<Element | null> {
  const SELECTORS = [
    "ytd-watch-metadata #actions",
    "#above-the-fold #actions",
    "ytd-watch-flexy #actions.ytd-watch-metadata",
    "#actions.ytd-watch-metadata",
    // Fallback: barra de botões (like/dislike) como container
    "#top-level-buttons-computed",
    "ytd-watch-metadata",
  ];

  return new Promise((resolve) => {
    for (const sel of SELECTORS) {
      const el = document.querySelector(sel);
      if (el) return resolve(el);
    }

    const observer = new MutationObserver(() => {
      for (const sel of SELECTORS) {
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
      for (const sel of SELECTORS) {
        const el = document.querySelector(sel);
        if (el) return resolve(el);
      }
      resolve(null);
    }, timeout);
  });
}
