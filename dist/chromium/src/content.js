(function () {
  'use strict';

  const ext = typeof browser !== 'undefined' ? browser : chrome;
  const { DEFAULT_SETTINGS, TECH_TOPICS } = globalThis.TechTubeDefaults;
  const { classifyVideo } = globalThis.TechTubeClassifier;

  let settings = { ...DEFAULT_SETTINGS };
  let stats = { kept: 0, hidden: 0, shortsHidden: 0 };
  let scanScheduled = false;
  let lastUrl = location.href;
  let allowedOnceVideoId = null;

  const CARD_SELECTOR = [
    'ytd-rich-item-renderer',
    'ytd-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-playlist-renderer',
    'ytd-compact-playlist-renderer',
    'yt-lockup-view-model'
  ].join(',');

  function loadSettings() {
    return new Promise((resolve) => {
      try {
        ext.storage.local.get(DEFAULT_SETTINGS, (items) => {
          settings = { ...DEFAULT_SETTINGS, ...(items || {}) };
          resolve(settings);
        });
      } catch (_err) {
        resolve(settings);
      }
    });
  }

  function applyRootAttributes() {
    const root = document.documentElement;
    if (!root) return;
    root.dataset.ytfEnabled = String(Boolean(settings.enabled));
    root.dataset.ytfMode = settings.focusMode === 'zen' ? 'zen' : 'filter';
    root.dataset.ytfHideShorts = String(Boolean(settings.hideShorts));
    root.dataset.ytfHideComments = String(Boolean(settings.hideComments));
    root.dataset.ytfHideEndscreens = String(Boolean(settings.hideEndscreens));
    root.dataset.ytfHideClutter = String(Boolean(settings.hideClutterShelves));
  }

  function getPageType() {
    const path = location.pathname;
    if (path === '/' || path === '/home') return 'home';
    if (path.startsWith('/results')) return 'search';
    if (path.startsWith('/watch')) return 'watch';
    if (path.startsWith('/shorts')) return 'shorts';
    if (path.startsWith('/feed/subscriptions')) return 'subscriptions';
    if (path.startsWith('/feed/')) return 'feed';
    if (path.startsWith('/@') || path.startsWith('/channel/') || path.startsWith('/c/')) return 'channel';
    return 'other';
  }

  function handleRedirects() {
    if (!settings.enabled) return false;
    const path = location.pathname;

    // Redirect Shorts pages to normal watch player (or tech search if invalid)
    if (settings.hideShorts && path.startsWith('/shorts/')) {
      const id = path.split('/shorts/')[1]?.split(/[/?#]/)[0];
      if (id) {
        location.replace(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`);
      } else {
        location.replace('https://www.youtube.com/results?search_query=software+engineering+coding');
      }
      return true;
    }

    // Optional: auto-redirect Home directly to curated tech/coding feed
    if (settings.redirectHomeToTech && (path === '/' || path === '/home')) {
      const q = encodeURIComponent('software engineering programming computer science systems');
      location.replace(`https://www.youtube.com/results?search_query=${q}`);
      return true;
    }

    return false;
  }

  function getPageChannelFallback() {
    const pageType = getPageType();
    if (pageType !== 'channel') return '';
    const el = document.querySelector(
      'ytd-channel-name#channel-name yt-formatted-string, yt-page-header-view-model h1, #channel-header #text'
    );
    return el ? el.textContent.trim() : '';
  }

  function extractCardMetadata(card, pageChannelFallback) {
    // Title candidates across old Polymer and newer lockup view-models
    const titleEl = card.querySelector(
      [
        '#video-title',
        'a#video-title-link',
        '.yt-lockup-metadata-view-model__title',
        'h3 a',
        'h3 span',
        '#title'
      ].join(',')
    );

    const linkEl = card.querySelector('a[href*="/watch"], a[href*="/shorts/"], a[href*="/playlist"]');
    const url = linkEl ? linkEl.getAttribute('href') || '' : '';

    let title = titleEl ? titleEl.textContent.trim() : '';
    if (!title && linkEl && linkEl.getAttribute('aria-label')) {
      title = linkEl.getAttribute('aria-label').trim();
    }

    const channelEl = card.querySelector(
      [
        'ytd-channel-name yt-formatted-string a',
        'ytd-channel-name #text',
        '#channel-name a',
        '.yt-content-metadata-view-model__metadata-row a',
        '.yt-lockup-metadata-view-model__metadata a'
      ].join(',')
    );
    let channel = channelEl ? channelEl.textContent.trim() : '';
    if (!channel && pageChannelFallback) {
      channel = pageChannelFallback;
    }

    const descEl = card.querySelector('#description-text, .metadata-snippet-text, #metadata-line');
    const description = descEl ? descEl.textContent.trim() : '';

    return { title, channel, description, url };
  }

  function shouldFilterContext(card, pageType) {
    if (pageType === 'watch') {
      if (card.closest('#related') || card.closest('#secondary')) {
        return settings.filterSidebar;
      }
      return false;
    }
    if (pageType === 'search') {
      return settings.filterSearch;
    }
    if (pageType === 'home' || pageType === 'subscriptions' || pageType === 'feed' || pageType === 'channel') {
      return settings.filterHome;
    }
    return settings.filterHome;
  }

  function hideNonTechShelves() {
    if (!settings.enabled || !settings.hideClutterShelves) return;
    const shelves = document.querySelectorAll('ytd-rich-section-renderer, ytd-shelf-renderer');
    for (const shelf of shelves) {
      if (shelf.querySelector('ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer')) {
        if (settings.hideShorts) shelf.classList.add('ytf-hidden');
        continue;
      }
      const header = shelf.querySelector('#title, h2, .yt-shelf-header-layout__title');
      const headerText = header ? header.textContent.toLowerCase() : '';
      if (
        headerText.includes('playable') ||
        headerText.includes('breaking news') ||
        headerText.includes('top news') ||
        headerText.includes('primetime') ||
        headerText.includes('trending') ||
        headerText.includes('shorts')
      ) {
        shelf.classList.add('ytf-hidden');
      }
    }
  }

  function scanCards() {
    if (!document.body) return;

    const pageType = getPageType();
    if (!settings.enabled) {
      // Unhide everything if user disabled the extension
      document.querySelectorAll('.ytf-hidden').forEach((el) => el.classList.remove('ytf-hidden'));
      document.querySelectorAll('[data-ytf-sig]').forEach((el) => {
        delete el.dataset.ytfSig;
        delete el.dataset.ytfDecision;
      });
      stats = { kept: 0, hidden: 0, shortsHidden: 0 };
      removeFocusBar();
      removeWatchGuard();
      return;
    }

    hideNonTechShelves();

    const pageChannelFallback = getPageChannelFallback();
    const cards = document.querySelectorAll(CARD_SELECTOR);
    let kept = 0;
    let hidden = 0;
    let shortsHidden = 0;

    for (const card of cards) {
      // Avoid double-counting yt-lockup-view-model inside ytd-rich-item-renderer
      if (
        card.tagName.toLowerCase() === 'yt-lockup-view-model' &&
        card.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer')
      ) {
        continue;
      }

      if (!shouldFilterContext(card, pageType)) {
        card.classList.remove('ytf-hidden');
        continue;
      }

      const meta = extractCardMetadata(card, pageChannelFallback);
      if (!meta.title) {
        continue;
      }

      if (settings.hideShorts && meta.url.includes('/shorts/')) {
        card.classList.add('ytf-hidden');
        shortsHidden++;
        hidden++;
        continue;
      }

      const sig = `${meta.title}|${meta.channel}|${meta.url}`;
      const result = classifyVideo(meta, settings);
      card.dataset.ytfSig = sig;
      card.dataset.ytfDecision = result.isTech ? 'keep' : 'hide';

      if (result.isTech) {
        card.classList.remove('ytf-hidden');
        kept++;
      } else {
        card.classList.add('ytf-hidden');
        hidden++;
      }
    }

    stats = { kept, hidden, shortsHidden };
    updateFocusBar(pageType);

    if (pageType === 'watch') {
      checkWatchGuard();
    } else {
      removeWatchGuard();
    }

    reportStatsToBackground();
  }

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(() => {
      setTimeout(() => {
        scanScheduled = false;
        scanCards();
      }, 120);
    });
  }

  function removeFocusBar() {
    const existing = document.getElementById('ytf-focus-bar');
    if (existing) existing.remove();
  }

  function navigateToTechSearch(query) {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    location.href = url;
  }

  function updateFocusBar(pageType) {
    if (!settings.enabled || !settings.showTopicBar || (pageType !== 'home' && pageType !== 'search')) {
      removeFocusBar();
      return;
    }

    const hostContainer =
      pageType === 'home'
        ? document.querySelector('ytd-browse[page-subtype="home"] #primary, ytd-browse[page-subtype="home"]')
        : document.querySelector('ytd-search #primary, ytd-search');

    if (!hostContainer) return;

    let bar = document.getElementById('ytf-focus-bar');
    if (!bar) {
      bar = document.createElement('section');
      bar.id = 'ytf-focus-bar';
      bar.setAttribute('aria-label', 'TechTube Focus Controls');

      const topRow = document.createElement('div');
      topRow.className = 'ytf-bar-top';

      const brand = document.createElement('div');
      brand.className = 'ytf-brand';
      brand.textContent = '</> TechTube Focus — Engineering & Coding Only';

      const statsWrap = document.createElement('div');
      statsWrap.className = 'ytf-stats';

      const keptPill = document.createElement('span');
      keptPill.className = 'ytf-pill';
      keptPill.id = 'ytf-kept-pill';

      const hiddenPill = document.createElement('span');
      hiddenPill.className = 'ytf-pill-muted';
      hiddenPill.id = 'ytf-hidden-pill';

      statsWrap.append(keptPill, hiddenPill);
      topRow.append(brand, statsWrap);

      const topicsRow = document.createElement('div');
      topicsRow.className = 'ytf-topics';
      for (const topic of TECH_TOPICS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ytf-topic-btn';
        btn.textContent = topic.label;
        btn.addEventListener('click', () => navigateToTechSearch(topic.query));
        topicsRow.appendChild(btn);
      }

      const emptyHint = document.createElement('div');
      emptyHint.className = 'ytf-empty-hint';
      emptyHint.id = 'ytf-empty-hint';
      emptyHint.hidden = true;

      const hintText = document.createElement('span');
      hintText.textContent = 'Few tech videos in your current Home feed.';

      const ctaBtn = document.createElement('button');
      ctaBtn.type = 'button';
      ctaBtn.className = 'ytf-cta-btn';
      ctaBtn.textContent = 'Load Fresh Tech & Coding Feed';
      ctaBtn.addEventListener('click', () =>
        navigateToTechSearch('software engineering coding computer science systems')
      );

      emptyHint.append(hintText, ctaBtn);

      bar.append(topRow, topicsRow, emptyHint);
      hostContainer.prepend(bar);
    }

    const keptPill = document.getElementById('ytf-kept-pill');
    const hiddenPill = document.getElementById('ytf-hidden-pill');
    const emptyHint = document.getElementById('ytf-empty-hint');

    if (keptPill) {
      keptPill.textContent =
        settings.focusMode === 'zen'
          ? 'Zen Mode Active'
          : `${stats.kept} tech kept`;
    }
    if (hiddenPill) {
      hiddenPill.textContent = `${stats.hidden} distractions hidden`;
    }
    if (emptyHint) {
      const showHint = pageType === 'home' && settings.focusMode === 'filter' && stats.kept < 4 && stats.hidden > 0;
      emptyHint.hidden = !showHint;
    }
  }

  function removeWatchGuard() {
    const overlay = document.getElementById('ytf-watch-guard');
    if (overlay) overlay.remove();
  }

  function checkWatchGuard() {
    if (!settings.enabled || !settings.watchGuard) {
      removeWatchGuard();
      return;
    }

    const videoId = new URLSearchParams(location.search).get('v');
    if (!videoId || allowedOnceVideoId === videoId) {
      removeWatchGuard();
      return;
    }

    const titleEl = document.querySelector('ytd-watch-metadata h1 yt-formatted-string, h1.ytd-video-primary-info-renderer');
    const channelEl = document.querySelector('ytd-watch-metadata ytd-channel-name a, #owner #channel-name a');
    const title = titleEl ? titleEl.textContent.trim() : '';
    const channel = channelEl ? channelEl.textContent.trim() : '';

    if (!title) return;

    const res = classifyVideo({ title, channel, url: location.href }, settings);
    if (res.isTech) {
      removeWatchGuard();
      return;
    }

    const video = document.querySelector('video.html5-main-video');
    if (video && !video.paused) {
      video.pause();
    }

    if (document.getElementById('ytf-watch-guard')) return;

    const overlay = document.createElement('div');
    overlay.id = 'ytf-watch-guard';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    const card = document.createElement('div');
    card.className = 'ytf-guard-card';

    const heading = document.createElement('h2');
    heading.textContent = 'Focus Guard: Non-Tech Video Detected';

    const desc = document.createElement('p');
    desc.textContent =
      'This video does not match your tech, coding, or engineering filters. Stay in deep focus or choose an option below.';

    const titleBox = document.createElement('div');
    titleBox.className = 'ytf-guard-video-title';
    titleBox.textContent = channel ? `${title} — ${channel}` : title;

    const actions = document.createElement('div');
    actions.className = 'ytf-guard-actions';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'ytf-btn-primary';
    backBtn.textContent = 'Go to Tech & Coding Feed';
    backBtn.addEventListener('click', () => {
      navigateToTechSearch('software engineering programming systems');
    });

    const allowBtn = document.createElement('button');
    allowBtn.type = 'button';
    allowBtn.className = 'ytf-btn-secondary';
    allowBtn.textContent = 'Watch Anyway (Once)';
    allowBtn.addEventListener('click', () => {
      allowedOnceVideoId = videoId;
      removeWatchGuard();
      if (video) video.play().catch(() => {});
    });

    actions.append(backBtn, allowBtn);
    card.append(heading, desc, titleBox, actions);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  function reportStatsToBackground() {
    try {
      const maybePromise = ext.runtime.sendMessage({ type: 'UPDATE_BADGE', hidden: stats.hidden });
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch (_err) {
      // Ignore if popup/background asleep
    }
  }

  function setupListeners() {
    window.addEventListener('yt-navigate-finish', () => {
      lastUrl = location.href;
      if (!handleRedirects()) {
        scheduleScan();
      }
    });

    window.addEventListener('yt-page-data-updated', scheduleScan);
    window.addEventListener('popstate', () => {
      if (!handleRedirects()) scheduleScan();
    });

    // Fallback URL watcher for SPA transitions that bypass yt-navigate-finish
    setInterval(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        if (!handleRedirects()) scheduleScan();
      }
    }, 600);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length > 0) {
          scheduleScan();
          break;
        }
      }
    });

    const startObserving = () => {
      if (!document.body) {
        requestAnimationFrame(startObserving);
        return;
      }
      observer.observe(document.body, { childList: true, subtree: true });
      scanCards();
    };
    startObserving();

    ext.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      for (const [key, change] of Object.entries(changes)) {
        settings[key] = change.newValue;
      }
      applyRootAttributes();
      if (!handleRedirects()) {
        scheduleScan();
      }
    });

    ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.type === 'GET_PAGE_STATS') {
        sendResponse({ stats, pageType: getPageType() });
      }
    });
  }

  async function init() {
    await loadSettings();
    applyRootAttributes();
    if (handleRedirects()) return;
    setupListeners();
  }

  init();
})();
