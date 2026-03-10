import { getSettings, onSettingsChanged } from "@shared/storage";
import type { ExtensionSettings } from "@shared/types";
import { applyWatchPageModifications, removeSaveButton } from "./modules/watch";
import { redirectShortsToWatch, isShortsPage } from "./modules/shorts-blocker";
import { injectDashboard, removeDashboard, isHomePage } from "./modules/homepage";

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
    if (settings.showDashboard) {
      await injectDashboard();
    } else {
      removeDashboard();
    }
    return;
  }

  if (path.startsWith("/watch")) {
    removeDashboard();
    applyWatchPageModifications(settings);
    return;
  }

  removeSaveButton();
  removeDashboard();
}

function listenForNavigation(): void {
  // Dispara em toda navegação SPA do YouTube
  document.addEventListener("yt-navigate-finish", () => {
    if (currentSettings) {
      applyPageLogic(currentSettings);
    }
  });

  // Dispara quando os dados da página foram renderizados (mais confiável para watch page)
  document.addEventListener("yt-page-data-updated", () => {
    if (!currentSettings) return;

    const path = window.location.pathname;

    if (isHomePage() && currentSettings.showDashboard) {
      if (!document.getElementById("ytb-dashboard")) {
        injectDashboard();
      }
    }

    if (path.startsWith("/watch")) {
      // Re-injeta o botão se sumiu (YouTube re-renderizou o DOM)
      if (!document.getElementById("ytb-save-btn")) {
        applyWatchPageModifications(currentSettings);
      }
    }
  });
}

init();
