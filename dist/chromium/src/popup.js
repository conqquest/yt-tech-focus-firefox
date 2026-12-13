(function () {
  'use strict';

  const ext = typeof browser !== 'undefined' ? browser : chrome;
  const { DEFAULT_SETTINGS } = globalThis.TechTubeDefaults;

  const BOOLEAN_KEYS = [
    'enabled',
    'filterHome',
    'filterSidebar',
    'filterSearch',
    'hideShorts',
    'hideComments',
    'hideEndscreens',
    'hideClutterShelves',
    'showTopicBar',
    'watchGuard',
    'redirectHomeToTech'
  ];

  const ARRAY_KEYS = [
    'customAllowKeywords',
    'customAllowChannels',
    'customBlockKeywords'
  ];

  function parseCsv(value) {
    return String(value || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function setStatus(text) {
    const el = document.getElementById('save-status');
    if (!el) return;
    el.textContent = text;
    if (text) {
      setTimeout(() => {
        if (el.textContent === text) el.textContent = '';
      }, 2200);
    }
  }

  function renderSettings(items) {
    for (const key of BOOLEAN_KEYS) {
      const el = document.getElementById(key);
      if (el) el.checked = Boolean(items[key]);
    }

    const mode = items.focusMode === 'zen' ? 'zen' : 'filter';
    const filterRadio = document.getElementById('mode-filter');
    const zenRadio = document.getElementById('mode-zen');
    if (filterRadio && zenRadio) {
      filterRadio.checked = mode === 'filter';
      zenRadio.checked = mode === 'zen';
    }

    for (const key of ARRAY_KEYS) {
      const el = document.getElementById(key);
      if (el) {
        const arr = Array.isArray(items[key]) ? items[key] : [];
        el.value = arr.join(', ');
      }
    }
  }

  function loadAndRender() {
    ext.storage.local.get(DEFAULT_SETTINGS, (items) => {
      renderSettings({ ...DEFAULT_SETTINGS, ...(items || {}) });
    });
  }

  function queryActiveTabStats() {
    const statsEl = document.getElementById('live-stats');
    if (!statsEl) return;

    ext.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || (tab.url && !tab.url.includes('youtube.com'))) {
        statsEl.textContent = 'Open YouTube to see live filter stats';
        return;
      }
      ext.tabs.sendMessage(tab.id, { type: 'GET_PAGE_STATS' }, (resp) => {
        if (ext.runtime.lastError || !resp || !resp.stats) {
          statsEl.textContent = tab.url ? 'Active on YouTube' : 'Open YouTube to see live filter stats';
          return;
        }
        const { kept, hidden } = resp.stats;
        statsEl.textContent = `${kept} tech kept • ${hidden} distractions hidden`;
      });
    });
  }

  function bindEvents() {
    for (const key of BOOLEAN_KEYS) {
      const el = document.getElementById(key);
      if (!el) continue;
      el.addEventListener('change', () => {
        ext.storage.local.set({ [key]: el.checked });
      });
    }

    document.querySelectorAll('input[name="focusMode"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        if (radio.checked) {
          ext.storage.local.set({ focusMode: radio.value });
        }
      });
    });

    const saveBtn = document.getElementById('save-rules');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const update = {};
        for (const key of ARRAY_KEYS) {
          const el = document.getElementById(key);
          update[key] = parseCsv(el ? el.value : '');
        }
        ext.storage.local.set(update, () => {
          setStatus('Custom rules saved.');
        });
      });
    }

    const resetBtn = document.getElementById('reset-defaults');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        ext.storage.local.set({ ...DEFAULT_SETTINGS }, () => {
          renderSettings(DEFAULT_SETTINGS);
          setStatus('Reset to default settings.');
        });
      });
    }

    const openBtn = document.getElementById('open-tech-yt');
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        ext.tabs.create({
          url: 'https://www.youtube.com/results?search_query=software+engineering+programming+computer+science+systems'
        });
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadAndRender();
    bindEvents();
    queryActiveTabStats();
  });
})();
