(function() {
  "use strict";
  const DEFAULT_SETTINGS = {
    hideHomeFeed: true,
    hideSidebar: true,
    hideEndScreen: true,
    blockShorts: true,
    disableAutoplay: true,
    showDashboard: true,
    hideComments: false,
    hideMiniPlayer: false
  };
  async function get(key) {
    return new Promise((resolve) => {
      chrome.storage.local.get(key, (result) => {
        resolve(result[key]);
      });
    });
  }
  async function set(key, value) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, resolve);
    });
  }
  async function getSettings() {
    const stored = await get("settings");
    return { ...DEFAULT_SETTINGS, ...stored };
  }
  function onSettingsChanged(callback) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes["settings"]) {
        const newSettings = changes["settings"].newValue;
        callback({ ...DEFAULT_SETTINGS, ...newSettings });
      }
    });
  }
  async function getSavedVideos() {
    return await get("savedVideos") ?? [];
  }
  async function addSavedVideo(video) {
    const videos = await getSavedVideos();
    if (videos.find((v) => v.id === video.id)) return;
    await set("savedVideos", [video, ...videos]);
  }
  async function removeSavedVideo(videoId) {
    const videos = await getSavedVideos();
    await set(
      "savedVideos",
      videos.filter((v) => v.id !== videoId)
    );
  }
  async function isVideoSaved(videoId) {
    const videos = await getSavedVideos();
    return videos.some((v) => v.id === videoId);
  }
  function onSavedVideosChanged(callback) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes["savedVideos"]) {
        callback(changes["savedVideos"].newValue ?? []);
      }
    });
  }
  const SAVE_BTN_ID = "ytb-save-btn";
  function applyWatchPageModifications(settings) {
    if (settings.disableAutoplay) {
      disableAutoplay();
    }
    scheduleButtonInjection();
  }
  function scheduleButtonInjection() {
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
  async function injectSaveButton() {
    var _a;
    (_a = document.getElementById(SAVE_BTN_ID)) == null ? void 0 : _a.remove();
    const actionsContainer = await waitForActions(3e3);
    if (!actionsContainer) return false;
    if (!window.location.pathname.startsWith("/watch")) return false;
    const btn = createSaveButton();
    actionsContainer.prepend(btn);
    const videoId = getVideoId();
    if (videoId) {
      isVideoSaved(videoId).then((saved) => updateButtonState(btn, saved));
    }
    btn.addEventListener("click", async () => {
      const id = getVideoId();
      if (!id) return;
      const saved = await isVideoSaved(id);
      if (saved) {
        await removeSavedVideo(id);
        updateButtonState(btn, false);
      } else {
        const video = extractVideoData(id);
        if (!video) return;
        await addSavedVideo(video);
        updateButtonState(btn, true);
      }
    });
    return true;
  }
  function removeSaveButton() {
    var _a;
    (_a = document.getElementById(SAVE_BTN_ID)) == null ? void 0 : _a.remove();
  }
  function createSaveButton() {
    const btn = document.createElement("button");
    btn.id = SAVE_BTN_ID;
    btn.type = "button";
    btn.className = "ytb-save-btn";
    btn.setAttribute("aria-label", "Salvar vídeo na minha lista");
    updateButtonState(btn, false);
    return btn;
  }
  function updateButtonState(btn, saved) {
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
  function getVideoId() {
    const params = new URLSearchParams(window.location.search);
    return params.get("v");
  }
  function extractVideoData(videoId) {
    var _a, _b;
    const titleEl = document.querySelector("ytd-watch-metadata h1 yt-formatted-string") ?? document.querySelector("ytd-watch-metadata h1") ?? document.querySelector("#above-the-fold h1") ?? document.querySelector("#title h1");
    const channelEl = document.querySelector("#owner ytd-channel-name a") ?? document.querySelector("ytd-channel-name a") ?? document.querySelector("#channel-name a");
    const title = ((_a = titleEl == null ? void 0 : titleEl.textContent) == null ? void 0 : _a.trim()) ?? document.title.replace(" - YouTube", "").trim();
    const channelName = ((_b = channelEl == null ? void 0 : channelEl.textContent) == null ? void 0 : _b.trim()) ?? "";
    return {
      id: videoId,
      title,
      channelName,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      addedAt: Date.now()
    };
  }
  function disableAutoplay() {
    const tryDisable = () => {
      const autoplayToggle = document.querySelector(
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
      setTimeout(() => observer.disconnect(), 5e3);
    }
  }
  function waitForActions(timeout = 4e3) {
    const SELECTORS = [
      "ytd-watch-metadata #actions",
      "#above-the-fold #actions",
      "ytd-watch-flexy #actions.ytd-watch-metadata",
      "#actions.ytd-watch-metadata",
      // Fallback: barra de botões (like/dislike) como container
      "#top-level-buttons-computed",
      "ytd-watch-metadata"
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
  function isShortsPage() {
    return window.location.pathname.startsWith("/shorts");
  }
  function redirectShortsToWatch() {
    if (!isShortsPage()) return;
    const videoId = window.location.pathname.replace("/shorts/", "").split("?")[0];
    if (videoId) {
      window.location.replace(`https://www.youtube.com/watch?v=${videoId}`);
    }
  }
  const DASHBOARD_ID = "ytb-dashboard";
  function isHomePage() {
    return window.location.pathname === "/" || window.location.pathname === "/feed/trending";
  }
  async function injectDashboard() {
    if (!isHomePage()) return;
    if (document.getElementById(DASHBOARD_ID)) return;
    const container = await waitForElement(
      "ytd-browse[page-subtype='home'] #primary, ytd-browse #primary.ytd-page-manager, #primary.ytd-page-manager"
    );
    if (!container) return;
    if (document.getElementById(DASHBOARD_ID)) return;
    const isDark = document.documentElement.hasAttribute("dark") || document.documentElement.hasAttribute("darker-dark-theme");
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
    onSavedVideosChanged((updated) => {
      const existing = document.getElementById(DASHBOARD_ID);
      if (existing) renderDashboard(existing, updated);
    });
  }
  function removeDashboard() {
    var _a;
    (_a = document.getElementById(DASHBOARD_ID)) == null ? void 0 : _a.remove();
  }
  function renderDashboard(dashboard, videos) {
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
      <p class="ytb-empty-hint">Abra um vídeo e clique em <strong>+ Salvar vídeo</strong> para adicioná-lo aqui.</p>
    `;
      dashboard.appendChild(empty);
      return;
    }
    const grid = document.createElement("div");
    grid.className = "ytb-videos-grid";
    dashboard.appendChild(grid);
    for (const video of videos) {
      grid.appendChild(buildVideoCard(video));
    }
  }
  function buildVideoCard(video, _grid) {
    const card = document.createElement("div");
    card.className = "ytb-video-card";
    card.dataset.videoId = video.id;
    const link = document.createElement("a");
    link.className = "ytb-video-card-link";
    link.href = video.url;
    link.target = "_self";
    const thumb = document.createElement("div");
    thumb.className = "ytb-video-card-thumb";
    const img = document.createElement("img");
    img.src = video.thumbnailUrl;
    img.alt = video.title;
    img.loading = "lazy";
    img.className = "ytb-video-card-img";
    thumb.appendChild(img);
    const info = document.createElement("div");
    info.className = "ytb-video-card-info";
    const title = document.createElement("div");
    title.className = "ytb-video-card-title";
    title.textContent = video.title;
    const meta = document.createElement("div");
    meta.className = "ytb-video-card-meta";
    meta.textContent = video.channelName ? `${video.channelName} · ${formatDate(video.addedAt)}` : formatDate(video.addedAt);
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
      if (dashboard) renderDashboard(dashboard, updatedVideos);
    });
    card.appendChild(link);
    card.appendChild(removeBtn);
    return card;
  }
  function formatDate(ts) {
    if (!ts) return "";
    try {
      const diffMs = Date.now() - ts;
      const diffDays = Math.floor(diffMs / 864e5);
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
  function waitForElement(selectors, timeout = 5e3) {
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
  let currentSettings = null;
  async function init() {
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
  function applyDataAttributes(settings) {
    const root = document.documentElement;
    root.dataset.ytbHideHomeFeed = String(settings.hideHomeFeed);
    root.dataset.ytbHideSidebar = String(settings.hideSidebar);
    root.dataset.ytbHideEndScreen = String(settings.hideEndScreen);
    root.dataset.ytbBlockShorts = String(settings.blockShorts);
    root.dataset.ytbDisableAutoplay = String(settings.disableAutoplay);
    root.dataset.ytbHideComments = String(settings.hideComments);
    root.dataset.ytbHideMiniPlayer = String(settings.hideMiniPlayer);
  }
  async function applyPageLogic(settings) {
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
  function listenForNavigation() {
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
      }
    });
  }
  init();
})();
//# sourceMappingURL=content.js.map
