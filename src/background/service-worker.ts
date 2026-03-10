import { getSettings } from "@shared/storage";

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

chrome.webNavigation.onBeforeNavigate?.addListener?.(
  async (details) => {
    if (!details.url.includes("youtube.com/shorts/")) return;

    const settings = await getSettings();
    if (!settings.blockShorts) return;

    const videoId = new URL(details.url).pathname.replace("/shorts/", "").split("?")[0];
    if (videoId) {
      chrome.tabs.update(details.tabId, {
        url: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
  },
  { url: [{ hostEquals: "www.youtube.com", pathPrefix: "/shorts/" }] }
);
