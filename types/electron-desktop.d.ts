export {};

declare global {
  interface Window {
    /** Exposed by Electron preload for desktop builds */
    airasoftDesktop?: {
      isOnline: () => boolean;
    };
  }
}
