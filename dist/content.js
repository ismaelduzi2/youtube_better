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
  async function isSaved(id) {
    return isVideoSaved(id);
  }
  function onSavedVideosChanged(callback) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes["savedVideos"]) {
        callback(changes["savedVideos"].newValue ?? []);
      }
    });
  }
  const SAVE_BTN_ID = "ytb-save-btn";
  const LOOP_BTN_ID = "ytb-loop-btn";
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
    var _a, _b;
    (_a = document.getElementById(SAVE_BTN_ID)) == null ? void 0 : _a.remove();
    (_b = document.getElementById(LOOP_BTN_ID)) == null ? void 0 : _b.remove();
    const actionsContainer = await waitForActions(3e3);
    if (!actionsContainer) return false;
    if (!window.location.pathname.startsWith("/watch")) return false;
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
        const video2 = extractVideoData(id);
        if (!video2) return;
        await addSavedVideo(video2);
        updateSaveButtonState(saveBtn, true);
      }
    });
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
  function removeSaveButton() {
    var _a, _b;
    (_a = document.getElementById(SAVE_BTN_ID)) == null ? void 0 : _a.remove();
    (_b = document.getElementById(LOOP_BTN_ID)) == null ? void 0 : _b.remove();
  }
  function createSaveButton() {
    const btn = document.createElement("button");
    btn.id = SAVE_BTN_ID;
    btn.type = "button";
    btn.className = "ytb-save-btn";
    btn.setAttribute("aria-label", "Salvar vídeo na minha lista");
    updateSaveButtonState(btn, false);
    return btn;
  }
  function updateSaveButtonState(btn, saved) {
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
  function createLoopButton() {
    const btn = document.createElement("button");
    btn.id = LOOP_BTN_ID;
    btn.type = "button";
    btn.className = "ytb-save-btn ytb-loop-btn";
    btn.setAttribute("aria-label", "Repetir vídeo");
    updateLoopButtonState(btn, false);
    return btn;
  }
  function updateLoopButtonState(btn, looping) {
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
  function getVideoElement() {
    return document.querySelector("video.html5-main-video, video");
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
      <p class="ytb-empty-hint">Abra um vídeo ou playlist e clique em <strong>+ Salvar</strong> para adicioná-lo aqui.</p>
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
    const metaParts = [];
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
  const SAVE_PLAYLIST_BTN_ID = "ytb-save-playlist-btn";
  function isPlaylistPage() {
    return window.location.pathname === "/playlist";
  }
  function getPlaylistId() {
    return new URLSearchParams(window.location.search).get("list");
  }
  function schedulePlaylistButtonInjection() {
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
  async function injectPlaylistButton() {
    var _a;
    (_a = document.getElementById(SAVE_PLAYLIST_BTN_ID)) == null ? void 0 : _a.remove();
    const header = await waitForPlaylistHeader(4e3);
    if (!header) return false;
    if (!isPlaylistPage()) return false;
    const playlistId = getPlaylistId();
    if (!playlistId) return false;
    const btn = createBtn("Salvar playlist");
    header.appendChild(btn);
    isSaved(playlistId).then((saved) => updateBtn(btn, saved));
    btn.addEventListener("click", async () => {
      const id = getPlaylistId();
      if (!id) return;
      const saved = await isSaved(id);
      if (saved) {
        await removeSavedVideo(id);
        updateBtn(btn, false);
      } else {
        const data = extractPlaylistData(id);
        await addSavedVideo(data);
        updateBtn(btn, true);
      }
    });
    return true;
  }
  function removePlaylistButton() {
    var _a;
    (_a = document.getElementById(SAVE_PLAYLIST_BTN_ID)) == null ? void 0 : _a.remove();
  }
  const SAVE_PLAYLIST_WATCH_BTN_ID = "ytb-save-playlist-watch-btn";
  function injectWatchPlaylistButton() {
    var _a;
    const listId = new URLSearchParams(window.location.search).get("list");
    if (!listId) {
      (_a = document.getElementById(SAVE_PLAYLIST_WATCH_BTN_ID)) == null ? void 0 : _a.remove();
      return;
    }
    if (document.getElementById(SAVE_PLAYLIST_WATCH_BTN_ID)) return;
    waitForPlaylistPanel(3e3).then((panel) => {
      if (!panel) return;
      if (document.getElementById(SAVE_PLAYLIST_WATCH_BTN_ID)) return;
      const btn = createBtn("Salvar playlist");
      btn.id = SAVE_PLAYLIST_WATCH_BTN_ID;
      panel.prepend(btn);
      isSaved(listId).then((saved) => updateBtn(btn, saved));
      btn.addEventListener("click", async () => {
        const id = new URLSearchParams(window.location.search).get("list");
        if (!id) return;
        const saved = await isSaved(id);
        if (saved) {
          await removeSavedVideo(id);
          updateBtn(btn, false);
        } else {
          const data = extractPlaylistDataFromWatch(id);
          await addSavedVideo(data);
          updateBtn(btn, true);
        }
      });
    });
  }
  function removeWatchPlaylistButton() {
    var _a;
    (_a = document.getElementById(SAVE_PLAYLIST_WATCH_BTN_ID)) == null ? void 0 : _a.remove();
  }
  function extractPlaylistData(playlistId) {
    var _a, _b, _c;
    const titleEl = document.querySelector("ytd-playlist-header-renderer h1 yt-formatted-string") ?? document.querySelector("ytd-playlist-header-renderer h1") ?? document.querySelector("#title");
    const channelEl = document.querySelector("#owner-text a") ?? document.querySelector("ytd-playlist-header-renderer #channel-name a");
    const statsEl = document.querySelector("#stats yt-formatted-string");
    const videoCount = statsEl ? parseVideoCount(statsEl.textContent ?? "") : void 0;
    const firstThumb = document.querySelector(
      "ytd-playlist-video-renderer img, ytd-playlist-thumbnail img"
    );
    const thumbnailUrl = ((_a = firstThumb == null ? void 0 : firstThumb.src) == null ? void 0 : _a.replace(/=w\d+-h\d+.*/, "=w480-h270-c")) ?? `https://i.ytimg.com/vi/default/mqdefault.jpg`;
    return {
      id: playlistId,
      type: "playlist",
      title: ((_b = titleEl == null ? void 0 : titleEl.textContent) == null ? void 0 : _b.trim()) ?? `Playlist ${playlistId}`,
      channelName: ((_c = channelEl == null ? void 0 : channelEl.textContent) == null ? void 0 : _c.trim()) ?? "",
      thumbnailUrl,
      url: `https://www.youtube.com/playlist?list=${playlistId}`,
      addedAt: Date.now(),
      videoCount
    };
  }
  function extractPlaylistDataFromWatch(playlistId) {
    var _a, _b;
    const panel = document.querySelector("ytd-playlist-panel-renderer");
    const titleEl = (panel == null ? void 0 : panel.querySelector("#playlist-action-menu ~ * .title")) ?? (panel == null ? void 0 : panel.querySelector("#playlist-header-content #title")) ?? (panel == null ? void 0 : panel.querySelector(".title"));
    const firstThumb = panel == null ? void 0 : panel.querySelector("ytd-playlist-panel-video-renderer img");
    const videoId = new URLSearchParams(window.location.search).get("v");
    const thumbnailUrl = ((_a = firstThumb == null ? void 0 : firstThumb.src) == null ? void 0 : _a.replace(/=w\d+-h\d+.*/, "=w480-h270-c")) ?? (videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : "");
    const statsEl = panel == null ? void 0 : panel.querySelector("#owner-name + * .index-message");
    const videoCount = statsEl ? parseVideoCount(statsEl.textContent ?? "") : void 0;
    return {
      id: playlistId,
      type: "playlist",
      title: ((_b = titleEl == null ? void 0 : titleEl.textContent) == null ? void 0 : _b.trim()) ?? `Playlist ${playlistId}`,
      channelName: "",
      thumbnailUrl,
      url: `https://www.youtube.com/playlist?list=${playlistId}`,
      addedAt: Date.now(),
      videoCount
    };
  }
  function parseVideoCount(text) {
    const match = text.match(/(\d+[\d.,]*)/);
    if (!match) return void 0;
    return parseInt(match[1].replace(/[.,]/g, ""), 10);
  }
  function createBtn(label) {
    const btn = document.createElement("button");
    btn.id = SAVE_PLAYLIST_BTN_ID;
    btn.type = "button";
    btn.className = "ytb-save-btn";
    btn.setAttribute("aria-label", `${label} na minha lista`);
    updateBtn(btn, false);
    return btn;
  }
  function updateBtn(btn, saved, _type) {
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
  function waitForPlaylistHeader(timeout = 4e3) {
    const SELECTORS = [
      "ytd-playlist-header-renderer #action-buttons",
      "ytd-playlist-header-renderer #stats",
      "ytd-playlist-header-renderer"
    ];
    return waitForFirst(SELECTORS, timeout);
  }
  function waitForPlaylistPanel(timeout = 3e3) {
    const SELECTORS = [
      "#playlist-action-menu",
      "ytd-playlist-panel-renderer #playlist-header",
      "ytd-playlist-panel-renderer"
    ];
    return waitForFirst(SELECTORS, timeout);
  }
  function waitForFirst(selectors, timeout) {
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
      injectWatchPlaylistButton();
      return;
    }
    removeSaveButton();
    removePlaylistButton();
    removeWatchPlaylistButton();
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
})();
//# sourceMappingURL=content.js.map
