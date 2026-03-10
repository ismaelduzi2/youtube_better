import { getSettings, setSettings } from "@shared/storage";
import type { ExtensionSettings } from "@shared/types";

const TOGGLE_IDS: Array<[string, keyof ExtensionSettings]> = [
  ["toggle-hideHomeFeed", "hideHomeFeed"],
  ["toggle-showDashboard", "showDashboard"],
  ["toggle-hideSidebar", "hideSidebar"],
  ["toggle-hideEndScreen", "hideEndScreen"],
  ["toggle-disableAutoplay", "disableAutoplay"],
  ["toggle-hideComments", "hideComments"],
  ["toggle-blockShorts", "blockShorts"],
];

async function init(): Promise<void> {
  const settings = await getSettings();

  for (const [id, key] of TOGGLE_IDS) {
    const input = document.getElementById(id) as HTMLInputElement | null;
    if (!input) continue;

    input.checked = Boolean(settings[key]);

    input.addEventListener("change", async () => {
      await setSettings({ [key]: input.checked });
      notifyActiveTab();
    });
  }

  const btnSettings = document.getElementById("btn-settings");
  btnSettings?.addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });

  const btnOptions = document.getElementById("btn-open-options");
  btnOptions?.addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
}

function notifyActiveTab(): void {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (tab?.id && tab.url?.includes("youtube.com")) {
      chrome.tabs.reload(tab.id);
    }
  });
}

init();
