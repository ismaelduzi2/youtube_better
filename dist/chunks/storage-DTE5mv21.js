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
async function setSettings(partial) {
  const current = await getSettings();
  const updated = { ...current, ...partial };
  await set("settings", updated);
  return updated;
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
async function exportAllData() {
  const [settings, savedVideos] = await Promise.all([
    getSettings(),
    getSavedVideos()
  ]);
  return JSON.stringify({ settings, savedVideos }, null, 2);
}
async function importAllData(json) {
  const data = JSON.parse(json);
  if (data.settings) await set("settings", { ...DEFAULT_SETTINGS, ...data.settings });
  if (data.savedVideos) await set("savedVideos", data.savedVideos);
}
export {
  getSavedVideos as a,
  addSavedVideo as b,
  exportAllData as e,
  getSettings as g,
  importAllData as i,
  removeSavedVideo as r,
  setSettings as s
};
//# sourceMappingURL=storage-DTE5mv21.js.map
