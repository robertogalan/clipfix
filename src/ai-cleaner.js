// Cleaning code from https://robertogalan.github.io/ai-cleaner/
// Everything between the BEGIN and END lines is copied verbatim from the page's <script>.
// The regexes contain invisible characters: re-extract it, do not retype it.
'use strict';

// BEGIN verbatim
  /* ================================================================ cleaner */

  var GUTTER = /^[ \t]*([│┃┆┇┊┋╎╏▀-▟>»|])(?=[ \t]|$)/;
  var LINE_NUMBER = /^[ \t]*\d{1,6}[ \t]*[:|│]?[ \t]/;
  var STARTS_BLOCK = /^(?:\s*(?:[-*+•–—]\s|\d{1,3}[.)]\s|#{1,6}\s|>\s|```|~~~|\||\[\^?[^\]]*\]:)|\s{4,}\S)/;
  var NO_ABSORB = /^(?:\s*(?:#{1,6}\s|```|~~~|\||-{3,}$|={3,}$)|\s{4,}\S)/;

  var NBSP = /[  -   　]/g;
  var ZERO_WIDTH = /[​-‍⁠﻿­]/g;
  var EM_DASH = /[—―]/;
  var EM_DASH_G = /[—―]/g;
  var CURLY = /[‘’‚‛“”„‟]/g;
  var EMOJI = /(?:[\u{1F000}-\u{1FAFF}]|[\u{2600}-\u{27BF}]|[\u{2B00}-\u{2BFF}]|[\u{FE00}-\u{FE0F}]|\u{200D}|[\u{1F1E6}-\u{1F1FF}])/gu;
  var FANCY_BULLET = /^(\s*)[•◦▪▫‣⁃·●○∙]\s+/;
  var CITATION = /(?:\s*\[\^?\d{1,3}\]|【[^】]{0,40}】)/g;
  var TRACKING = /^(?:utm_[a-z_]+|fbclid|gclid|dclid|msclkid|yclid|twclid|igshid|mc_cid|mc_eid|_hsenc|_hsmi|si|spm|ref_src|vero_id|oly_enc_id)$/i;

  var lastNote = '';
  var lastStats = {};

  /* --------------------------------------------------------- line helpers */

  function stripGutter(line) {
    var s = line;
    for (;;) {
      var m = GUTTER.exec(s);
      if (!m) return s;
      if (m[1] === '|' && s.slice(m[0].length).indexOf('|') !== -1) return s;   // markdown table
      s = s.slice(m[0].length).replace(/^[ \t]/, '');
    }
  }

  function commonIndent(lines) {
    var min = Infinity;
    for (var i = 0; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var n = lines[i].match(/^ */)[0].length;
      if (n < min) min = n;
      if (min === 0) return 0;
    }
    return min === Infinity ? 0 : min;
  }

  function unwrapLines(lines, stats) {
    var maxWidth = 0;
    for (var i = 0; i < lines.length; i++) if (lines[i].length > maxWidth) maxWidth = lines[i].length;
    var wrapPoint = Math.max(40, Math.floor(maxWidth * 0.66));

    var out = [];
    for (var j = 0; j < lines.length; j++) {
      var line = lines[j];
      var prev = out.length ? out[out.length - 1] : null;
      var joinable = prev !== null && prev.trim() !== '' && line.trim() !== '' &&
        prev.length >= wrapPoint && !/ {2}$/.test(prev) &&
        !NO_ABSORB.test(prev) && !STARTS_BLOCK.test(line);
      if (joinable) {
        out[out.length - 1] = prev.replace(/\s+$/, '') + ' ' + line.replace(/^\s+/, '');
        stats.joined = (stats.joined || 0) + 1;
      } else {
        out.push(line);
      }
    }
    return out;
  }

  function applyBlankLinePolicy(lines, mode) {
    if (mode === 'keep') return lines;
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].trim() !== '') { out.push(lines[i]); continue; }
      if (mode === 'none') continue;
      if (out.length && out[out.length - 1].trim() !== '') out.push('');
    }
    while (out.length && out[out.length - 1].trim() === '') out.pop();
    return out;
  }

  /* ------------------------------------------------------ character fixes */

  // How each replacement sits against the words on either side.
  var DASH_STYLE = {
    ':': { text: ':', before: false, after: true },
    ',': { text: ',', before: false, after: true },
    '-': { text: '-', before: true,  after: true },
    '/': { text: '/', before: false, after: false },
    ' ': { text: '',  before: false, after: true },
    '':  { text: '',  before: false, after: false }
  };

  function killEmDashes(text, style, stats) {
    if (style === 'keep' || !(style in DASH_STYLE)) return text;
    var s = DASH_STYLE[style];
    var count = (text.match(EM_DASH_G) || []).length;
    if (!count) return text;
    stats.dashes = count;
    return text
      .replace(/^([ \t]*)[—―][ \t]*/gm, '$1- ')            // dash used as a bullet
      .replace(/[ \t]*[—―][ \t]*/g,
        (s.before ? ' ' : '') + s.text + (s.after ? ' ' : ''))
      .replace(/[ \t]+([.,;:!?)])/g, '$1');                          // no space before punctuation
  }

  function normalizePunctuation(text, stats) {
    var curly = (text.match(CURLY) || []).length;
    if (curly) stats.quotes = curly;
    return text
      .replace(/[‘’‚‛]/g, "'")
      .replace(/[“”„‟]/g, '"')
      .replace(/–/g, '-')          // en dash (ranges stay readable)
      .replace(/…/g, '...')
      .replace(/→/g, '->').replace(/←/g, '<-')
      .replace(/⇒/g, '=>').replace(/⇐/g, '<=')
      .replace(/≤/g, '<=').replace(/≥/g, '>=')
      .replace(/≠/g, '!=').replace(/×/g, 'x')
      .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl')
      .replace(/′/g, "'").replace(/″/g, '"')
      .replace(/«\s?/g, '"').replace(/\s?»/g, '"');
  }

  function stripMarkdown(text) {
    return text
      .replace(/^ {0,3}#{1,6}[ \t]+/gm, '')
      .replace(/^ {0,3}>[ \t]?/gm, '')
      .replace(/^ {0,3}```+[a-z0-9]*[ \t]*$/gim, '')
      .replace(/^ {0,3}~~~+[a-z0-9]*[ \t]*$/gim, '')
      .replace(/`([^`\n]+)`/g, '$1')
      .replace(/\*\*\*([^*\n]+)\*\*\*/g, '$1')
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1$2')
      .replace(/__([^_\n]+)__/g, '$1')
      .replace(/~~([^~\n]+)~~/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '$1 ($2)')
      .replace(/^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, '');
  }

  function cleanUrl(url) {
    var m = /^([^?#]+)\?([^#]*)(#.*)?$/.exec(url);
    if (!m) return url;
    var kept = m[2].split('&').filter(function (pair) {
      if (!pair) return false;
      return !TRACKING.test(pair.split('=')[0]);
    });
    return m[1] + (kept.length ? '?' + kept.join('&') : '') + (m[3] || '');
  }

  /* ------------------------------------------------------------- json prose */

  function isScalar(v) { return v === null || typeof v !== 'object'; }

  var ACRONYMS = /^(?:id|url|uri|api|sku|asin|upc|ean|isbn|roi|cpa|cpc|cpm|aov|ltv|utc|json|csv|pdf|html|css|us|uk|eu)$/i;

  function humanizeKey(key) {
    var words = String(key).replace(/[_\-.]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .trim().split(/\s+/).filter(Boolean);
    if (!words.length) return String(key);
    var out = words.map(function (w) {
      if (ACRONYMS.test(w)) return w.toUpperCase();
      if (/^[A-Z0-9]+$/.test(w) && w.length <= 4) return w;
      return w.toLowerCase();
    });
    out[0] = out[0].charAt(0).toUpperCase() + out[0].slice(1);
    return out.join(' ');
  }

  function formatScalar(v) {
    if (v === null || v === undefined) return 'none';
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    if (typeof v === 'number') return String(v);
    return String(v).replace(/\s+/g, ' ').trim();
  }

  function singular(label) { return label.replace(/ies$/, 'y').replace(/([^s])s$/, '$1'); }

  function parseLoosely(text) {
    var trimmed = text.trim();
    if (!trimmed) return { ok: false };
    try { return { ok: true, value: JSON.parse(trimmed) }; } catch (e) { /* keep trying */ }
    var first = trimmed.search(/[{[]/);
    var last = Math.max(trimmed.lastIndexOf('}'), trimmed.lastIndexOf(']'));
    if (first !== -1 && last > first) {
      try { return { ok: true, value: JSON.parse(trimmed.slice(first, last + 1)) }; } catch (e) { /* keep trying */ }
    }
    var rows = trimmed.split('\n').filter(function (l) { return l.trim() !== ''; });
    if (rows.length > 1) {
      var parsed = [];
      for (var i = 0; i < rows.length; i++) {
        try { parsed.push(JSON.parse(rows[i])); } catch (e) { return { ok: false }; }
      }
      return { ok: true, value: parsed };
    }
    return { ok: false };
  }

  function jsonToProse(value) {
    var out = [];
    render(value, 0, null);
    return out;

    function pad(depth) { return new Array(depth + 1).join('  '); }
    function blank() { if (out.length && out[out.length - 1].trim() !== '') out.push(''); }

    function render(v, depth, label) {
      var head = label ? label + ': ' : '';
      if (isScalar(v)) { out.push(pad(depth) + head + formatScalar(v)); return; }

      if (Array.isArray(v)) {
        if (!v.length) { out.push(pad(depth) + head + 'none'); return; }
        if (v.every(isScalar)) { out.push(pad(depth) + head + v.map(formatScalar).join(', ')); return; }
        var name = label ? singular(label) : 'Item';
        var itemDepth = depth;
        if (label) { blank(); out.push(pad(depth) + label + ':'); itemDepth = depth + 1; }
        v.forEach(function (item, i) {
          blank();
          out.push(pad(itemDepth) + name + ' ' + (i + 1));
          renderFields(item, itemDepth + 1);
        });
        blank();
        return;
      }

      var keys = Object.keys(v);
      if (!keys.length) { out.push(pad(depth) + head + 'none'); return; }
      var childDepth = depth;
      if (label) { blank(); out.push(pad(depth) + label + ':'); childDepth = depth + 1; }
      renderFields(v, childDepth);
      if (label) blank();
    }

    function renderFields(obj, depth) {
      if (isScalar(obj)) { out.push(pad(depth) + formatScalar(obj)); return; }
      if (Array.isArray(obj)) { render(obj, depth, null); return; }
      Object.keys(obj).forEach(function (k) { render(obj[k], depth, humanizeKey(k)); });
    }
  }

  /* ------------------------------------------------------------- pipeline */

  function clean(input, opts) {
    var stats = {};
    lastNote = '';

    var text = String(input == null ? '' : input)
      .replace(/\r\n?/g, '\n')
      .replace(NBSP, ' ')
      .replace(ZERO_WIDTH, '')
      .replace(/\t/g, '    ');

    var lines = text.split('\n');

    if (opts.stripGutters) {
      var before = lines.join('\n');
      lines = lines.map(stripGutter);
      if (lines.join('\n') !== before) stats.gutters = 1;
    }
    if (opts.stripLineNumbers) lines = lines.map(function (l) { return l.replace(LINE_NUMBER, ''); });
    lines = lines.map(function (l) { return l.replace(/[ \t]+$/, ''); });

    var isJson = false;
    if (opts.jsonMode) {
      var parsed = parseLoosely(lines.join('\n'));
      if (parsed.ok) { lines = jsonToProse(parsed.value); isJson = true; lastNote = 'JSON converted'; }
      else { lastNote = 'not valid JSON'; }
    }

    if (opts.indent !== 'keep') {
      var shared = commonIndent(lines);
      if (shared) lines = lines.map(function (l) { return l.slice(shared); });
    }
    if (opts.indent === 'flatten') lines = lines.map(function (l) { return l.replace(/^[ \t]+/, ''); });

    // Rejoin words split across a line break by a PDF or a justified column.
    if (opts.dehyphenate && !isJson) {
      lines = lines.join('\n').replace(/([a-zà-ÿ])-\n[ \t]*([a-zà-ÿ])/g, '$1$2').split('\n');
    }

    if (opts.normalizeBullets) lines = lines.map(function (l) { return l.replace(FANCY_BULLET, '$1- '); });

    if (opts.unwrap && !isJson) lines = unwrapLines(lines, stats);

    var body = lines.join('\n');

    body = killEmDashes(body, opts.dashKiller, stats);
    if (opts.normalizePunctuation) body = normalizePunctuation(body, stats);
    if (opts.stripEmoji) {
      var emoji = (body.match(EMOJI) || []).length;
      if (emoji) {
        stats.emoji = emoji;
        // Mark first, then drop the marker plus any space it was padded with,
        // so "\u2705 Done" does not leave a leading gap.
        body = body.replace(EMOJI, '\u0000').replace(/\u0000+[ \t]*/g, '');
      }
    }
    if (opts.stripMarkdown) body = stripMarkdown(body);
    if (opts.stripCitations) {
      var cites = (body.match(CITATION) || []).length;
      if (cites) { stats.citations = cites; body = body.replace(CITATION, ''); }
    }
    if (opts.cleanUrls) {
      body = body.replace(/https?:\/\/[^\s<>()\[\]"']+/g, function (url) {
        var cleaned = cleanUrl(url);
        if (cleaned !== url) stats.urls = (stats.urls || 0) + 1;
        return cleaned;
      });
    }

    lines = body.split('\n').map(function (l) {
      return l.replace(/[ \t]+$/, '').replace(/(\S) {2,}(?=\S)/g, '$1 ');
    });

    lines = applyBlankLinePolicy(lines, opts.blankLines);
    while (lines.length && lines[0].trim() === '') lines.shift();

    lastStats = stats;
    return lines.join('\n');
  }

// END verbatim

  // The form's settings on a fresh load (same as its Reset preset).
  var DEFAULTS = { stripGutters: 1, unwrap: 1, stripLineNumbers: 0, dehyphenate: 0, normalizePunctuation: 1,
                stripEmoji: 0, normalizeBullets: 1, stripMarkdown: 0, stripCitations: 0, cleanUrls: 0,
                jsonMode: 0, indent: 'common', blankLines: 'single', dashKiller: '-' };

  function describe() {
    var s = lastStats, bits = [];
    if (s.dashes) bits.push(s.dashes + ' em dash' + (s.dashes > 1 ? 'es' : ''));
    if (s.joined) bits.push(s.joined + ' line' + (s.joined > 1 ? 's' : '') + ' rejoined');
    if (s.quotes) bits.push(s.quotes + ' smart quote' + (s.quotes > 1 ? 's' : ''));
    if (s.gutters) bits.push('gutters stripped');
    return bits.join(' · ');
  }

module.exports = { clean: clean, DEFAULTS: DEFAULTS, describe: describe };
