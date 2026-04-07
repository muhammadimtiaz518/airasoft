const { contextBridge } = require("electron");

/**
 * Hybrid desktop bridge: offline-first POS + online awareness for sync features.
 */
contextBridge.exposeInMainWorld("airasoftDesktop", {
  isOnline: () => typeof navigator !== "undefined" && navigator.onLine === true,
});
