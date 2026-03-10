import { getSettings, onSettingsChanged } from "@shared/storage";
import type { ExtensionSettings } from "@shared/types";
import { applyWatchPageModifications, removeSaveButton } from "./modules/watch";
import { redirectShortsToWatch, isShortsPage } from "./modules/shorts-blocker";
import { injectDashboard, removeDashboard, isHomePage } from "./modules/homepage";
import {
  isPlaylistPage,
  schedulePlaylistButtonInjection,
  removePlaylistButton,
  removeWatchPlaylistButton,
  injectWatchPlaylistButton,
} from "./modules/playlist";

let currentSettings: ExtensionSettings | null = null;

async function init(): Promise<void> {
  currentSettings = await getSettings();
  applyDataAttributes(currentSettings);
  await applyPageLogic(currentSettings);

  onSettingsChanged((settings) => {
    currentSettings = settings;
    applyDataAttributes(settings);
    applyPageLogic(settings);
  });

  listenForNavigation();
}

function applyDataAttributes(settings: ExtensionSettings): void {
  const root = document.documentElement;
  root.dataset.ytbHideHomeFeed = String(settings.hideHomeFeed);
  root.dataset.ytbHideSidebar = String(settings.hideSidebar);
  root.dataset.ytbHideEndScreen = String(settings.hideEndScreen);
  root.dataset.ytbBlockShorts = String(settings.blockShorts);
  root.dataset.ytbDisableAutoplay = String(settings.disableAutoplay);
  root.dataset.ytbHideComments = String(settings.hideComments);
  root.dataset.ytbHideMiniPlayer = String(settings.hideMiniPlayer);
}

async function applyPageLogic(settings: ExtensionSettings): Promise<void> {
  const path = window.location.pathname;

  if (settings.blockShorts && isShortsPage()) {
    redirectShortsToWatch();
    return;
  }

  if (isHomePage()) {
    removeSaveButton();
    removePlaylistButton();
    removeWatchPlaylistButton();
    if (settings.showDashboard) {
      await injectDashboard();
    } else {
      removeDashboard();
    }
    return;
  }

  if (isPlaylistPage()) {
    removeSaveButton();
    removeWatchPlaylistButton();
    removeDashboard();
    schedulePlaylistButtonInjection();
    return;
  }

  if (path.startsWith("/watch")) {
    removePlaylistButton();
    removeDashboard();
    applyWatchPageModifications(settings);
    // Injeta botão de playlist se o vídeo faz parte de uma playlist
    injectWatchPlaylistButton();
    return;
  }

  removeSaveButton();
  removePlaylistButton();
  removeWatchPlaylistButton();
  removeDashboard();
}

function listenForNavigation(): void {
  document.addEventListener("yt-navigate-finish", () => {
    if (currentSettings) {
      applyPageLogic(currentSettings);
    }
  });

  document.addEventListener("yt-page-data-updated", () => {
    if (!currentSettings) return;
    const path = window.location.pathname;

    if (isHomePage() && currentSettings.showDashboard) {
      if (!document.getElementById("ytb-dashboard")) {
        injectDashboard();
      }
    }

    if (path.startsWith("/watch")) {
      if (!document.getElementById("ytb-save-btn")) {
        applyWatchPageModifications(currentSettings);
      }
      if (!document.getElementById("ytb-save-playlist-watch-btn")) {
        injectWatchPlaylistButton();
      }
    }

    if (isPlaylistPage()) {
      if (!document.getElementById("ytb-save-playlist-btn")) {
        schedulePlaylistButtonInjection();
      }
    }
  });
}

init();
