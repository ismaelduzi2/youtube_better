export type SavedItemType = "video" | "playlist";

export interface SavedVideo {
  id: string;
  type?: SavedItemType; // undefined = "video" (retrocompatível)
  title: string;
  channelName: string;
  thumbnailUrl: string;
  url: string;
  addedAt: number;
  videoCount?: number; // somente para playlists
}

export interface ExtensionSettings {
  hideHomeFeed: boolean;
  hideSidebar: boolean;
  hideEndScreen: boolean;
  blockShorts: boolean;
  disableAutoplay: boolean;
  showDashboard: boolean;
  hideComments: boolean;
  hideMiniPlayer: boolean;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  hideHomeFeed: true,
  hideSidebar: true,
  hideEndScreen: true,
  blockShorts: true,
  disableAutoplay: true,
  showDashboard: true,
  hideComments: false,
  hideMiniPlayer: false,
};

export interface StorageSchema {
  settings: ExtensionSettings;
  savedVideos: SavedVideo[];
}
