export function isShortsPage(): boolean {
  return window.location.pathname.startsWith("/shorts");
}

export function redirectShortsToWatch(): void {
  if (!isShortsPage()) return;
  const videoId = window.location.pathname.replace("/shorts/", "").split("?")[0];
  if (videoId) {
    window.location.replace(`https://www.youtube.com/watch?v=${videoId}`);
  }
}
