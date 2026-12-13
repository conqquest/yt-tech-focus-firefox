(function () {
  'use strict';

  if (!globalThis.TechTubeDefaults && typeof importScripts === 'function') {
    importScripts('defaults.js');
  }

  const ext = typeof browser !== 'undefined' ? browser : chrome;
  const { DEFAULT_SETTINGS } = globalThis.TechTubeDefaults;

  ext.runtime.onInstalled.addListener(() => {
    ext.storage.local.get(null, (existing) => {
      const merged = { ...DEFAULT_SETTINGS, ...(existing || {}) };
      ext.storage.local.set(merged);
    });
  });

  ext.runtime.onMessage.addListener((msg, sender) => {
    if (!msg || msg.type !== 'UPDATE_BADGE' || !sender || !sender.tab) return;
    const count = Number(msg.hidden) || 0;
    const text = count > 0 ? String(count) : '';
    const action = ext.action || ext.browserAction;
    if (!action) return;

    action.setBadgeText({ text, tabId: sender.tab.id });
    if (action.setBadgeBackgroundColor) {
      action.setBadgeBackgroundColor({ color: '#0284c7', tabId: sender.tab.id });
    }
  });
})();
