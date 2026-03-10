import {
  DEFAULT_SETTINGS,
  type ExtensionSettings,
  type SavedVideo,
  type StorageSchema,
} from "./types";

type StorageKey = keyof StorageSchema;

async function get<K extends StorageKey>(
  key: K
): Promise<StorageSchema[K] | undefined> {
  return new Promise((resolve) => {
    chrome.storage.local.get(key, (result) => {
      resolve(result[key] as StorageSchema[K] | undefined);
    });
  });
}

async function set<K extends StorageKey>(
  key: K,
  value: StorageSchema[K]
): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [key]: value }, resolve);
  });
}

// ── Settings ────────────────────────────────────────────────

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await get("settings");
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function setSettings(
  partial: Partial<ExtensionSettings>
): Promise<ExtensionSettings> {
  const current = await getSettings();
  const updated = { ...current, ...partial };
  await set("settings", updated);
  return updated;
}

export function onSettingsChanged(
  callback: (settings: ExtensionSettings) => void
): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes["settings"]) {
      const newSettings = changes["settings"].newValue as ExtensionSettings;
      callback({ ...DEFAULT_SETTINGS, ...newSettings });
    }
  });
}

// ── Saved Videos ─────────────────────────────────────────────

export async function getSavedVideos(): Promise<SavedVideo[]> {
  return (await get("savedVideos")) ?? [];
}

export async function addSavedVideo(video: SavedVideo): Promise<void> {
  const videos = await getSavedVideos();
  if (videos.find((v) => v.id === video.id)) return;
  await set("savedVideos", [video, ...videos]);
}

export async function removeSavedVideo(videoId: string): Promise<void> {
  const videos = await getSavedVideos();
  await set(
    "savedVideos",
    videos.filter((v) => v.id !== videoId)
  );
}

export async function isVideoSaved(videoId: string): Promise<boolean> {
  const videos = await getSavedVideos();
  return videos.some((v) => v.id === videoId);
}

/** Alias genérico que funciona tanto para vídeos quanto para playlists */
export async function isSaved(id: string): Promise<boolean> {
  return isVideoSaved(id);
}

export function onSavedVideosChanged(
  callback: (videos: SavedVideo[]) => void
): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes["savedVideos"]) {
      callback((changes["savedVideos"].newValue as SavedVideo[]) ?? []);
    }
  });
}

// ── Import / Export ───────────────────────────────────────────

export async function exportAllData(): Promise<string> {
  const [settings, savedVideos] = await Promise.all([
    getSettings(),
    getSavedVideos(),
  ]);
  return JSON.stringify({ settings, savedVideos }, null, 2);
}

export async function importAllData(json: string): Promise<void> {
  const data = JSON.parse(json) as Partial<StorageSchema>;
  if (data.settings) await set("settings", { ...DEFAULT_SETTINGS, ...data.settings });
  if (data.savedVideos) await set("savedVideos", data.savedVideos);
}
