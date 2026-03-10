import "./chunks/modulepreload-polyfill-DaKOjhqt.js";
import { g as getSettings, s as setSettings } from "./chunks/storage-DTE5mv21.js";
const TOGGLE_IDS = [
  ["toggle-hideHomeFeed", "hideHomeFeed"],
  ["toggle-showDashboard", "showDashboard"],
  ["toggle-hideSidebar", "hideSidebar"],
  ["toggle-hideEndScreen", "hideEndScreen"],
  ["toggle-disableAutoplay", "disableAutoplay"],
  ["toggle-hideComments", "hideComments"],
  ["toggle-blockShorts", "blockShorts"]
];
async function init() {
  const settings = await getSettings();
  for (const [id, key] of TOGGLE_IDS) {
    const input = document.getElementById(id);
    if (!input) continue;
    input.checked = Boolean(settings[key]);
    input.addEventListener("change", async () => {
      await setSettings({ [key]: input.checked });
      notifyActiveTab();
    });
  }
  const btnSettings = document.getElementById("btn-settings");
  btnSettings == null ? void 0 : btnSettings.addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
  const btnOptions = document.getElementById("btn-open-options");
  btnOptions == null ? void 0 : btnOptions.addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
}
function notifyActiveTab() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    var _a;
    const tab = tabs[0];
    if ((tab == null ? void 0 : tab.id) && ((_a = tab.url) == null ? void 0 : _a.includes("youtube.com"))) {
      chrome.tabs.reload(tab.id);
    }
  });
}
init();
//# sourceMappingURL=popup.js.map
