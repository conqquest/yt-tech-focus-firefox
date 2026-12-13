(function (root) {
  'use strict';

  const defaults =
    root.TechTubeDefaults ||
    (typeof require !== 'undefined' ? require('./defaults.js') : null);

  if (!defaults) {
    throw new Error('TechTubeDefaults must be loaded before classifier.js');
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function compileKeywordList(list) {
    return list
      .map((kw) => kw.trim().toLowerCase())
      .filter(Boolean)
      .map((kw) => {
        const endsWithSymbol = /[+#]$/.test(kw);
        const afterBoundary = endsWithSymbol ? '(?![a-z_])' : '(?![a-z0-9_])';
        return {
          term: kw,
          regex: new RegExp(`(?<![a-z0-9_])${escapeRegex(kw)}${afterBoundary}`, 'i')
        };
      });
  }

  const STRONG_COMPILED = compileKeywordList(defaults.STRONG_TECH_KEYWORDS);
  const MEDIUM_COMPILED = compileKeywordList(defaults.MEDIUM_TECH_KEYWORDS);
  const DISTRACTION_COMPILED = compileKeywordList(defaults.DISTRACTION_KEYWORDS);
  const CHANNEL_SET = new Set(defaults.KNOWN_TECH_CHANNELS.map((c) => c.toLowerCase()));

  const RUST_GAME_RE = /(?<![a-z0-9_])(wipe|raid|raiding|pvp|oil rig|cargo ship|base design|solo survival|rust movie|rust gameplay)(?![a-z0-9_])/i;
  const RUST_LANG_RE = /(?<![a-z0-9_])(rust)(?![a-z0-9_])/i;
  const RUST_TECH_CTX_RE = /(?<![a-z0-9_])(programming|code|coding|cargo|crate|crates|compiler|borrow|tokio|serde|async|systems|memory|wasm|linux|c\+\+|zig|backend|cli|rewrite)(?![a-z0-9_])/i;

  function normalizeChannel(name) {
    return (name || '')
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function channelMatches(channelText, customAllowChannels) {
    const norm = normalizeChannel(channelText);
    if (!norm) return { known: false, custom: false };

    for (const custom of customAllowChannels || []) {
      const c = normalizeChannel(custom);
      if (c && (norm === c || norm.includes(c))) {
        return { known: true, custom: true };
      }
    }

    if (CHANNEL_SET.has(norm)) {
      return { known: true, custom: false };
    }

    for (const known of CHANNEL_SET) {
      if (known.length >= 5 && norm.includes(known)) {
        return { known: true, custom: false };
      }
    }

    return { known: false, custom: false };
  }

  /**
   * Classifies a YouTube video/item metadata object.
   * @param {{ title?: string, channel?: string, description?: string, url?: string }} meta
   * @param {object} settings
   * @returns {{ isTech: boolean, score: number, reason: string }}
   */
  function classifyVideo(meta, settings = {}) {
    const title = (meta && meta.title ? meta.title : '').trim();
    const channel = (meta && meta.channel ? meta.channel : '').trim();
    const description = (meta && meta.description ? meta.description : '').trim();
    const url = (meta && meta.url ? meta.url : '').trim();

    if (!title && !channel) {
      return { isTech: false, score: 0, reason: 'missing-metadata' };
    }

    const fullText = `${title} ${description}`.trim();
    const titleLower = title.toLowerCase();

    // Hard block Shorts URLs if classified directly
    if (url.includes('/shorts/')) {
      return { isTech: false, score: -10, reason: 'shorts-url' };
    }

    // 1. User custom block keywords (highest negative priority)
    const customBlock = compileKeywordList(settings.customBlockKeywords || []);
    for (const item of customBlock) {
      if (item.regex.test(fullText) || item.regex.test(channel)) {
        return { isTech: false, score: -10, reason: `blocked-keyword:${item.term}` };
      }
    }

    // 2. User custom allowlisted channels (highest positive priority)
    const chMatch = channelMatches(channel, settings.customAllowChannels);
    if (chMatch.custom) {
      return { isTech: true, score: 10, reason: `custom-channel:${channel}` };
    }

    // 3. User custom allow keywords
    const customAllow = compileKeywordList(settings.customAllowKeywords || []);
    for (const item of customAllow) {
      if (item.regex.test(fullText)) {
        return { isTech: true, score: 6, reason: `custom-keyword:${item.term}` };
      }
    }

    let score = 0;
    const reasons = [];

    // 4. Known tech/engineering channels
    if (chMatch.known) {
      score += 4.5;
      reasons.push(`channel:${channel}`);
    }

    // 5. Rust game vs Rust language disambiguation
    if (RUST_LANG_RE.test(fullText)) {
      if (RUST_GAME_RE.test(fullText) && !RUST_TECH_CTX_RE.test(fullText)) {
        score -= 5;
        reasons.push('rust-game');
      } else if (RUST_TECH_CTX_RE.test(fullText) || chMatch.known) {
        score += 3;
        reasons.push('rust-lang');
      }
    }

    // 6. Strong tech keywords (weighted slightly higher if in title)
    let strongHits = 0;
    for (const item of STRONG_COMPILED) {
      if (item.regex.test(titleLower)) {
        score += 3;
        strongHits++;
        reasons.push(`+${item.term}`);
        if (strongHits >= 3) break;
      } else if (description && item.regex.test(description)) {
        score += 2;
        strongHits++;
        reasons.push(`+desc:${item.term}`);
        if (strongHits >= 3) break;
      }
    }

    // 7. Medium tech keywords
    let medHits = 0;
    for (const item of MEDIUM_COMPILED) {
      if (item.regex.test(fullText)) {
        score += 1.5;
        medHits++;
        reasons.push(`~${item.term}`);
        if (medHits >= 3) break;
      }
    }

    // 8. Distraction / entertainment penalty
    let distHits = 0;
    for (const item of DISTRACTION_COMPILED) {
      if (item.regex.test(fullText)) {
        score -= 4;
        distHits++;
        reasons.push(`-${item.term}`);
        if (distHits >= 2) break;
      }
    }

    // 9. Extra coding pattern bonuses (e.g., "v1.2", "RFC", "O(n)", "HTTP/2", "C++20")
    if (/\bO\((1|n|log n|n log n|n\^?2)\)/i.test(title) || /\bRFC\s?\d{3,5}\b/i.test(title)) {
      score += 3;
      reasons.push('+cs-notation');
    }

    const isTech = score >= 2;
    return {
      isTech,
      score,
      reason: reasons.slice(0, 4).join(', ') || 'neutral'
    };
  }

  const exportsObj = {
    classifyVideo,
    normalizeChannel
  };

  root.TechTubeClassifier = exportsObj;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
