var _a, _b;
import { g as getSettings } from "./chunks/storage-DTE5mv21.js";
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") {
    chrome.tabs.create({ url: chrome.runtime.getURL("src/options/options.html") });
  }
});
chrome.runtime.onMessage.addListener((message, _sender, _sendResponse) => {
  if (message.type === "openOptions") {
    chrome.runtime.openOptionsPage();
  }
  return false;
});
(_b = (_a = chrome.webNavigation.onBeforeNavigate) == null ? void 0 : _a.addListener) == null ? void 0 : _b.call(
  _a,
  async (details) => {
    if (!details.url.includes("youtube.com/shorts/")) return;
    const settings = await getSettings();
    if (!settings.blockShorts) return;
    const videoId = new URL(details.url).pathname.replace("/shorts/", "").split("?")[0];
    if (videoId) {
      chrome.tabs.update(details.tabId, {
        url: `https://www.youtube.com/watch?v=${videoId}`
      });
    }
  },
  { url: [{ hostEquals: "www.youtube.com", pathPrefix: "/shorts/" }] }
);
//# sourceMappingURL=background.js.map
