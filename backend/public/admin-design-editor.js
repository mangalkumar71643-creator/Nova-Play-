/*
 * NovaPlay admin: the design editor (owner, 2026-11-28: "an editor app inside the admin: decide the page's height and edit
 * everything on it freely"; 2026-11-29: "better backgrounds, my own background, and the options it is missing"). A page (or part
 * of one) is designed like in a phone editor app: a canvas 360 units wide whose height the admin sets (drag the bar under it), with
 * text, pictures, stickers, buttons and shapes placed anywhere: drag to move, the handles to resize and turn, a sheet below for
 * everything else. Undo / redo, layers, lock, align, ready designs.
 *
 *  - Background: ready backgrounds (one tap), or the admin's own: one to three colours (top to bottom, diagonal or a glow), light
 *    rays, sparkles, glow lights, a pattern and dark corners in any colour, and/or a picture from the phone (fill, darken, soften).
 *  - Text: 14 fonts (3 for Hindi), size, colour or a metal / neon style (gold, silver, fire…), weight, align, italic, ALL CAPS,
 *    letter gap, line gap, outline, shadow, glow, a label behind it.
 *  - Pictures: from the phone or the banner; the app's own art as stickers; remove a plain background (black, white or one colour),
 *    flip, corners, border, brightness / contrast / colour, shadow, glow.
 *  - Shapes: box, circle, star, burst, triangle, heart, ribbon, line, in a colour or a metal style. Buttons in 5 colours.
 *
 * Everything is drawn by one piece of code (drawBackground / drawElement) both on the screen while editing and into the saved
 * picture, so the page looks in the app exactly as it does here. Saving draws the design as a sharp picture (1080 px wide), in parts
 * at most 2400 px tall one under the other (an older or smaller phone can't draw one very tall picture), and lists the areas that
 * open something when tapped: the app shows the parts full width, one under the other, with those areas on them.
 *
 * On a phone a finger first taps a part to choose it and then drags it (a swipe that starts on a part that isn't chosen scrolls
 * the page, so a long page full of pictures still scrolls); a mouse chooses and drags at once.
 *
 *   NovaDesignEditor.open({ design, title, imageUrl(id), choosePicture() -> File|null, uploadPicture(file) -> picture, bannerPicture(),
 *                           targetOptionsHtml(value) })
 *     -> Promise<{ design, exported: [{ base64, mimeType, width, height, dataUrl }, ...] (top to bottom), links }
 *                | null (closed without saving)>
 */
(function () {
  'use strict';

  var W = 360; // the canvas width in design units (a phone's width); the app scales it to the screen
  var MIN_H = 200;
  var MAX_H = 4000;
  var EXPORT_SCALE = 3; // the saved picture: 1080 px wide
  var PART_PX = 2400; // ... in parts at most this tall
  var STICKER_URL = '/editor/stickers/';
  var FONTS = [
    ['Montserrat', ['400', '600', '700', '800', '900']],
    ['Poppins', ['400', '600', '700', '800']],
    ['Baloo 2', ['400', '600', '700', '800'], 'हिंदी + English'],
    ['Rozha One', ['400'], 'हिंदी'],
    ['Kalam', ['400', '700'], 'हिंदी'],
    ['Bebas Neue', ['400']],
    ['Anton', ['400']],
    ['Russo One', ['400']],
    ['Bangers', ['400']],
    ['Righteous', ['400']],
    ['Cinzel', ['700', '900']],
    ['Playfair Display', ['700', '900']],
    ['Lobster', ['400']],
    ['Pacifico', ['400']],
  ];
  var COLORS = ['#FFFFFF', '#000000', '#FFE07A', '#F0B93D', '#C8800C', '#FF3B4F', '#E3162C', '#7A0614', '#FF8A00', '#FF4FA3', '#B57BFF', '#8B3DFF',
    '#3B1478', '#4FB2FF', '#2F7BFF', '#0B1E4A', '#4BE39A', '#1DB36B', '#0B5E34', '#00C2D1', '#2A2418', '#170709'];
  var TONES = {
    red: ['#FF6B6B', '#E3162C', '#A1081C', '#C4102A'],
    gold: ['#FFF1B8', '#F2C14E', '#C88A16', '#E0A830'],
    green: ['#6EE7A8', '#1DB36B', '#0B7A45', '#15924F'],
    blue: ['#7DB8FF', '#2F7BFF', '#1446B8', '#2160D8'],
    purple: ['#C99BFF', '#8B3DFF', '#5A16B0', '#7428D8'],
    orange: ['#FFC27A', '#FF8A00', '#C45A00', '#E07000'],
    pink: ['#FFB3DA', '#FF4FA3', '#C21D74', '#E0378C'],
    cyan: ['#A8F4FF', '#00C2D1', '#00808C', '#00A3B0'],
    black: ['#5A5A5A', '#2A2A2A', '#0A0A0A', '#1A1A1A'],
  };
  var TONE_CHOICES = [['red', 'Red'], ['gold', 'Gold'], ['green', 'Green'], ['blue', 'Blue'], ['purple', 'Purple'], ['orange', 'Orange'], ['pink', 'Pink'], ['cyan', 'Cyan'], ['black', 'Black']];
  var ICON_CHOICES = [['', 'None'], ['play', 'Play'], ['rupee', 'Rupee'], ['gift', 'Gift'], ['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'], ['phone', 'Call'], ['globe', 'Website'],
    ['download', 'Download'], ['arrow', 'Arrow'], ['fire', 'Fire'], ['star', 'Star'], ['crown', 'Crown'], ['users', 'Friends']];
  // ready buttons (the Button tool): a look, an icon, words and what it opens; the link ones ask for the link
  var BUTTONS = [
    ['deposit', 'Deposit', { label: 'DEPOSIT NOW', style: 'glossy', tone: 'red', icon: 'rupee', target: 'Deposit' }],
    ['play', 'Play a game', { label: 'PLAY NOW', style: 'glossy', tone: 'gold', icon: 'play', target: '' }],
    ['telegram', 'Telegram', { label: 'JOIN TELEGRAM', style: 'flat', fill: '#229ED9', icon: 'telegram', target: 'url:' }],
    ['whatsapp', 'WhatsApp', { label: 'WHATSAPP US', style: 'flat', fill: '#25D366', icon: 'whatsapp', target: 'url:' }],
    ['website', 'Website link', { label: 'VISIT WEBSITE', style: 'outline', fill: '#F0B93D', icon: 'globe', target: 'url:' }],
    ['support', 'Customer service', { label: 'CUSTOMER SERVICE', style: 'outline', fill: '#FFFFFF', icon: 'phone', target: 'Help' }],
    ['bonus', 'Gift code', { label: 'CLAIM BONUS', style: 'glossy', tone: 'green', icon: 'gift', target: 'GiftCode' }],
    ['vip', 'VIP', { label: 'VIP REWARDS', style: 'metal', grad: 'gold', icon: 'crown', target: 'Vip' }],
    ['invite', 'Invite & earn', { label: 'INVITE & EARN', style: 'glossy', tone: 'blue', icon: 'users', target: 'Earn' }],
    ['tasks', 'Betting tasks', { label: 'BETTING TASKS', style: 'glossy', tone: 'purple', icon: 'star', target: 'BettingTasks' }],
    ['neon', 'Neon', { label: 'LIMITED OFFER', style: 'neon', fill: '#FF3DBB', icon: 'fire', target: '' }],
    ['black', 'Black & gold', { label: 'JOIN NOW', style: 'flat', fill: '#111111', border: '#F0B93D', borderWidth: 2, textColor: '#FFD45E', icon: 'arrow', target: '' }],
    ['update', 'Update the app', { label: 'UPDATE APP', style: 'glossy', tone: 'orange', icon: 'download', target: 'url:https://novaplay-games.vercel.app/download/NovaPlay.apk' }],
    ['silver', 'Silver', { label: 'SEE DETAILS', style: 'metal', grad: 'silver', icon: 'arrow', target: '' }],
    ['tg-round', 'Telegram (round)', { label: '', style: 'flat', fill: '#229ED9', icon: 'telegram', w: 64, h: 64, radius: 999, target: 'url:' }],
    ['wa-round', 'WhatsApp (round)', { label: '', style: 'flat', fill: '#25D366', icon: 'whatsapp', w: 64, h: 64, radius: 999, target: 'url:' }],
  ];
  // metal / neon fills for text and shapes (top to bottom, with a bright band in the middle like polished metal)
  var GRADS = {
    gold: ['#FFF7D1', '#FFE07A', '#F2B530', '#C8800C'],
    silver: ['#FFFFFF', '#EEF2F6', '#B4BFCA', '#7D8996'],
    fire: ['#FFF4A3', '#FFC23D', '#FF6A1F', '#D3112D'],
    neon: ['#FFFFFF', '#FFB3EC', '#FF3DBB', '#C4008F'],
    ice: ['#FFFFFF', '#D6F6FF', '#6CD2FF', '#1F86E0'],
    ruby: ['#FFD0D5', '#FF5A6B', '#D8102C', '#7E0716'],
    emerald: ['#E0FFEF', '#5BEBA5', '#15A85D', '#0A5C33'],
    royal: ['#F0E2FF', '#BF8CFF', '#8235F5', '#431091'],
  };
  var GRAD_CHOICES = [['', 'Plain colour'], ['gold', 'Gold'], ['silver', 'Silver'], ['fire', 'Fire'], ['neon', 'Neon pink'], ['ice', 'Ice'], ['ruby', 'Ruby'], ['emerald', 'Emerald'], ['royal', 'Royal']];
  var STICKERS = [
    ['gift', 'Gift'], ['gem', 'Diamond'], ['coin-500x', '500x coin'], ['coin-100x', '100x coin'], ['coin-50x', '50x coin'], ['seven-gold', 'Gold 7'],
    ['seven-red', 'Red 7'], ['seven-flame', 'Flame 7'], ['x10', '10x'], ['x5', '5x'], ['x2', '2x'], ['fire', 'Fire'], ['water', 'Water'], ['leaf', 'Leaf'],
    ['sun', 'Sun'], ['buy-bonus', 'Buy bonus'], ['bomb', 'Bomb'], ['dragon', 'Dragon'], ['tiger', 'Tiger'], ['vs', 'VS'], ['garuda', 'Garuda'],
    ['chicken', 'Chicken'], ['plane', 'Plane'], ['novaplay', 'NovaPlay'],
  ];
  var BG_BASE = { color: '#170709', color2: null, color3: null, dir: 'down', glowY: 0.3, imageId: null, fit: 'cover', shade: 0, blur: 0, rays: 0, sparkles: 0, bokeh: 0, vignette: 0, pattern: 'none', patternAlpha: 0.15, fxColor: '#FFD45E', seed: 7, preset: null };
  var BG_PRESETS = [
    ['royal', 'Royal red', { color: '#FF3B4F', color3: '#A1081C', color2: '#1A0306', dir: 'glow', glowY: 0.22, rays: 0.45, sparkles: 0.5, bokeh: 0.2, vignette: 0.5, fxColor: '#FFD45E' }],
    ['stage', 'Purple stage', { color: '#B57BFF', color3: '#4B1A9E', color2: '#0B0418', dir: 'glow', glowY: 0.2, rays: 0.35, sparkles: 0.3, bokeh: 0.45, vignette: 0.45, fxColor: '#E9D6FF' }],
    ['midnight', 'Midnight gold', { color: '#16306E', color2: '#03060F', dir: 'down', sparkles: 0.85, bokeh: 0.3, vignette: 0.4, fxColor: '#FFD45E' }],
    ['casino', 'Casino green', { color: '#26C27A', color3: '#0B5E34', color2: '#021A0D', dir: 'glow', glowY: 0.35, pattern: 'diamonds', patternAlpha: 0.12, vignette: 0.6, sparkles: 0.2, fxColor: '#FFE07A' }],
    ['gold', 'Gold rush', { color: '#FFE59A', color3: '#D49A1C', color2: '#3A2200', dir: 'glow', glowY: 0.25, rays: 0.5, sparkles: 0.6, vignette: 0.45, fxColor: '#FFFFFF' }],
    ['fire', 'Fire', { color: '#FFB020', color3: '#E3162C', color2: '#1E0303', dir: 'down', bokeh: 0.7, sparkles: 0.3, vignette: 0.5, fxColor: '#FFB020' }],
    ['ocean', 'Ocean blue', { color: '#4FB2FF', color3: '#1446B8', color2: '#030B24', dir: 'glow', glowY: 0.25, rays: 0.35, bokeh: 0.35, vignette: 0.45, fxColor: '#9FE3FF' }],
    ['party', 'Pink party', { color: '#FF6FB8', color3: '#8B3DFF', color2: '#14042A', dir: 'diag', sparkles: 0.6, bokeh: 0.55, vignette: 0.35, fxColor: '#FFD1F0' }],
    ['festival', 'Festival night', { color: '#3B1478', color2: '#0E0410', dir: 'down', bokeh: 0.9, sparkles: 0.5, vignette: 0.35, fxColor: '#FFB347' }],
    ['blackgold', 'Black & gold', { color: '#2A2418', color2: '#050505', dir: 'glow', glowY: 0.3, pattern: 'diamonds', patternAlpha: 0.1, sparkles: 0.35, vignette: 0.6, fxColor: '#E0A830' }],
    ['neon', 'Neon green', { color: '#6BFFB8', color3: '#0F8F55', color2: '#01140A', dir: 'glow', glowY: 0.2, rays: 0.4, sparkles: 0.3, vignette: 0.5, fxColor: '#CFFFE6' }],
    ['classic', 'Classic dark', { color: '#2C0F55', color2: '#170709', dir: 'down', vignette: 0.2 }],
  ];
  var PW_URL = '__url';

  // ---------- small helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function uid() { return 'e' + Math.random().toString(36).slice(2, 9); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function num(v, d) { return v == null || v === '' || !isFinite(v) ? d : Number(v); }
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hexA(hex, a) {
    var h = /^#([0-9a-f]{6})$/i.exec(hex || '') ? hex.slice(1) : 'FFD45E';
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }
  function fontInfo(name) { return FONTS.find(function (x) { return x[0] === name; }) || FONTS[0]; }
  function weightOf(el) {
    var f = fontInfo(el.font);
    return f[1].indexOf(String(el.weight)) >= 0 ? String(el.weight) : f[1][f[1].length - 1];
  }
  function textOf(el) { var t = String(el.text || ''); return el.upper ? t.toUpperCase() : t; }
  // (single quotes round the font's name: the same string also goes inside style="…" attributes)
  function fontCss(el, s) { return (el.italic ? 'italic ' : '') + weightOf(el) + ' ' + el.size * s + "px '" + el.font + "', Montserrat, sans-serif"; }

  // Text is broken into lines here, for the editor and for the picture alike (the same breaks in both).
  var measureCtx = document.createElement('canvas').getContext('2d');
  var HAS_SPACING = 'letterSpacing' in measureCtx;
  function layoutText(el) {
    measureCtx.font = fontCss(el, 1);
    if (HAS_SPACING) measureCtx.letterSpacing = num(el.spacing, 0) + 'px';
    var maxW = Math.max(4, el.w);
    var fits = function (t) { return measureCtx.measureText(t).width <= maxW; };
    var lines = [];
    textOf(el).split('\n').forEach(function (para) {
      var line = '';
      para.split(' ').forEach(function (word) {
        var tryLine = line ? line + ' ' + word : word;
        if (fits(tryLine)) { line = tryLine; return; }
        if (line) lines.push(line);
        // a word wider than the box is cut into pieces
        line = '';
        var piece = '';
        for (var k = 0; k < word.length; k++) {
          if (!fits(piece + word[k]) && piece) { lines.push(piece); piece = word[k]; } else piece += word[k];
        }
        line = piece;
      });
      lines.push(line);
    });
    if (HAS_SPACING) measureCtx.letterSpacing = '0px';
    var lh = el.size * num(el.lineHeight, 1.2);
    return { lines: lines, lineHeight: lh, height: Math.max(1, lines.length) * lh };
  }
  function buttonFontCss(el, px) {
    var f = fontInfo(el.font || 'Montserrat');
    return f[1][f[1].length - 1] + ' ' + px + "px '" + f[0] + "', Montserrat, sans-serif";
  }
  // A button's words: as big as fits (no more than 40 % of its height; with its icon, 80 % of its width).
  function buttonFontSize(el) {
    var label = String(el.label || '');
    if (!label) return 0;
    measureCtx.font = buttonFontCss(el, 100);
    var at100 = Math.max(1, measureCtx.measureText(label).width);
    var iconPart = el.icon ? 155 : 0; // the icon (1.1 x the letters' size) and the gap after it, per 100 px of letters
    return Math.max(4, Math.min(el.h * 0.4, (el.w * 0.8 * 100) / (at100 + iconPart)));
  }
  function isLight(hex) {
    var m = /^#([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return false;
    var n = parseInt(m[1], 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.62;
  }
  // The buttons' icons, drawn on a 24 x 24 grid around (cx, cy), `size` pixels across.
  function drawIcon(ctx, name, cx, cy, size, color) {
    var u = size / 24;
    var P = function (d) { return new Path2D(d); };
    ctx.save();
    ctx.translate(cx - 12 * u, cy - 12 * u);
    ctx.scale(u, u);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (name === 'play') ctx.fill(P('M7 4.5 L20 12 L7 19.5 Z'));
    else if (name === 'rupee') ctx.stroke(P('M6 4 H18 M6 8.5 H18 M8.5 4 C15 4 15 13 8.5 13 H6 L15 21'));
    else if (name === 'gift') ctx.stroke(P('M4 9.5 H20 V13 H4 Z M5.5 13 V20.5 H18.5 V13 M12 9.5 V20.5 M12 9.5 C9 9.5 6.5 8 7.5 6 C8.5 4 11 6 12 9.5 C13 6 15.5 4 16.5 6 C17.5 8 15 9.5 12 9.5'));
    else if (name === 'telegram') ctx.fill(P('M2.5 11.2 L20.6 4.2 C21.5 3.9 22.2 4.5 21.9 5.6 L18.8 19.9 C18.6 20.9 17.9 21.1 17.1 20.6 L12.5 17.2 L10.3 19.3 C10 19.6 9.8 19.8 9.3 19.8 L9.6 15 L18.2 7.2 C18.6 6.9 18.1 6.7 17.6 7 L7 13.7 L2.4 12.3 C1.4 12 1.4 11.6 2.5 11.2 Z'));
    else if (name === 'whatsapp') {
      ctx.lineWidth = 2;
      ctx.stroke(P('M4.2 19.8 L5.4 15.5 A8.3 8.3 0 1 1 8.6 18.6 Z'));
      ctx.fill(P('M9 7.6 C9.3 7.3 9.9 7.3 10.1 7.8 L10.9 9.6 C11 9.9 10.9 10.2 10.7 10.4 L10.1 11 C10.7 12.3 11.7 13.3 13 13.9 L13.6 13.3 C13.8 13.1 14.1 13 14.4 13.1 L16.2 13.9 C16.7 14.1 16.7 14.7 16.4 15 L15.7 15.8 C15.2 16.3 14.4 16.5 13.7 16.2 C11 15.2 8.8 13 7.8 10.3 C7.5 9.6 7.7 8.8 8.2 8.3 Z'));
    } else if (name === 'phone') ctx.fill(P('M6.6 3.5 C7.1 3 7.9 3 8.3 3.6 L10.4 6.6 C10.7 7.1 10.6 7.7 10.2 8.1 L8.9 9.4 C9.9 11.6 11.7 13.6 14.1 14.9 L15.4 13.6 C15.8 13.2 16.4 13.1 16.9 13.4 L19.9 15.5 C20.5 15.9 20.5 16.7 20 17.2 L18.6 18.6 C17.6 19.6 16 19.9 14.7 19.3 C9.8 17.2 6.3 13.6 4.3 8.8 C3.8 7.5 4.1 5.9 5.1 4.9 Z'));
    else if (name === 'globe') { ctx.lineWidth = 2; ctx.stroke(P('M21 12 A9 9 0 1 1 3 12 A9 9 0 1 1 21 12 Z M3 12 H21 M12 3 C8.5 6.5 8.5 17.5 12 21 M12 3 C15.5 6.5 15.5 17.5 12 21')); }
    else if (name === 'download') ctx.stroke(P('M12 3.5 V15 M7 10.5 L12 15.5 L17 10.5 M4.5 19.5 H19.5'));
    else if (name === 'arrow') ctx.stroke(P('M4 12 H19 M13.5 6 L19.5 12 L13.5 18'));
    else if (name === 'fire') ctx.fill(P('M12 2.5 C13 6.5 18.5 8.5 18.5 14 C18.5 18 15.5 21.5 12 21.5 C8.5 21.5 5.5 18.5 5.5 14.5 C5.5 11.5 7.5 9.5 8.5 8 C8.8 10 9.6 11.2 10.8 11.8 C10.3 8.5 11 5 12 2.5 Z'));
    else if (name === 'star') ctx.fill(P('M12 2.5 L14.9 8.6 L21.5 9.4 L16.6 13.9 L17.9 20.5 L12 17.2 L6.1 20.5 L7.4 13.9 L2.5 9.4 L9.1 8.6 Z'));
    else if (name === 'crown') { ctx.fill(P('M3 7.5 L7.5 11.5 L12 4 L16.5 11.5 L21 7.5 L19 17.5 H5 Z')); ctx.fillRect(5, 18.8, 14, 2.4); }
    else if (name === 'users') {
      ctx.beginPath(); ctx.arc(9, 8, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16.6, 9, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fill(P('M2.5 20.5 C2.5 15.8 5.5 13.6 9 13.6 C12.5 13.6 15.5 15.8 15.5 20.5 Z'));
      ctx.fill(P('M14.8 14.1 C17.8 13.6 21.5 15.2 21.5 20.5 H17 C17 17.8 16.3 15.6 14.8 14.1 Z'));
    }
    ctx.restore();
  }

  // A pasted link as the app opens it: "t.me/abc" becomes "https://t.me/abc".
  function normUrl(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
    return v;
  }
  function validUrl(v) {
    if (!/^https?:\/\/[^\s"'<>]+$/i.test(v)) return false;
    try { var u = new URL(v); return !!u.hostname && u.hostname.indexOf('.') > 0; } catch (e) { return false; }
  }

  // ---------- drawing (the same on the screen and in the saved picture) ----------
  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawImageFit(ctx, img, x, y, w, h, fit) {
    var ir = img.naturalWidth / img.naturalHeight;
    var br = w / h;
    var dw, dh;
    if ((fit === 'contain') === (ir > br)) { dw = w; dh = w / ir; } else { dh = h; dw = h * ir; }
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  function gradStyle(ctx, name, y0, y1) {
    var c = GRADS[name] || GRADS.gold;
    var g = ctx.createLinearGradient(0, y0, 0, Math.max(y0 + 1, y1));
    g.addColorStop(0, c[0]);
    g.addColorStop(0.42, c[1]);
    g.addColorStop(0.58, c[2]);
    g.addColorStop(1, c[3]);
    return g;
  }
  function noShadow(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }
  function dropShadow(ctx, s) { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10 * s; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 4 * s; }
  function glowOn(ctx, el, s) { ctx.shadowColor = el.glow; ctx.shadowBlur = num(el.glowSize, 14) * s; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }
  function picKey(el) { return el.sticker ? 'st:' + el.sticker : 'id:' + el.imageId; }

  // The background: colours, the admin's picture, then the pattern, light rays, glow lights, sparkles and dark corners.
  function drawBackground(ctx, design, s, pics) {
    var bg = design.bg || {};
    var w = W * s, h = design.h * s;
    var c1 = bg.color || '#170709', c2 = bg.color2 || null, c3 = bg.color3 || null;
    var dir = bg.dir || 'down';
    var gy = h * num(bg.glowY, 0.3);
    var fill = c1;
    if (c2 && dir !== 'flat') {
      if (dir === 'glow') fill = ctx.createRadialGradient(w / 2, gy, 0, w / 2, gy, Math.max(w * 1.15, Math.min(h, w * 2.4)));
      else if (dir === 'diag') fill = ctx.createLinearGradient(0, 0, w, Math.min(h, w * 1.8));
      else fill = ctx.createLinearGradient(0, 0, 0, h);
      fill.addColorStop(0, c1);
      if (c3) fill.addColorStop(0.45, c3);
      fill.addColorStop(1, c2);
    }
    ctx.save();
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
    var img = bg.imageId && pics['id:' + bg.imageId];
    if (img) {
      ctx.save();
      var blur = num(bg.blur, 0);
      var pad = blur * 2 * s;
      if (blur) ctx.filter = 'blur(' + blur * s + 'px)';
      if (bg.fit === 'width') ctx.drawImage(img, -pad, -pad, w + pad * 2, (w + pad * 2) * img.naturalHeight / img.naturalWidth);
      else drawImageFit(ctx, img, -pad, -pad, w + pad * 2, h + pad * 2, 'cover');
      ctx.restore();
      if (bg.shade) { ctx.fillStyle = 'rgba(12,3,5,' + bg.shade + ')'; ctx.fillRect(0, 0, w, h); }
    }
    var fx = bg.fxColor || '#FFD45E';
    var screens = design.h / 640;
    // a pattern over everything
    var pa = num(bg.patternAlpha, 0.15);
    if (bg.pattern && bg.pattern !== 'none' && pa > 0) {
      ctx.save();
      ctx.globalAlpha = pa;
      ctx.strokeStyle = fx;
      ctx.fillStyle = fx;
      ctx.lineWidth = Math.max(1, 1.2 * s);
      var step = 26 * s;
      ctx.beginPath();
      if (bg.pattern === 'diamonds' || bg.pattern === 'stripes') {
        for (var x = -h; x < w + h; x += step) {
          ctx.moveTo(x, 0); ctx.lineTo(x + h, h);
          if (bg.pattern === 'diamonds') { ctx.moveTo(x, h); ctx.lineTo(x + h, 0); }
        }
        if (bg.pattern === 'stripes') ctx.lineWidth = 7 * s;
        ctx.stroke();
      } else if (bg.pattern === 'grid') {
        for (var gx = 0; gx <= w; gx += step) { ctx.moveTo(gx, 0); ctx.lineTo(gx, h); }
        for (var gy2 = 0; gy2 <= h; gy2 += step) { ctx.moveTo(0, gy2); ctx.lineTo(w, gy2); }
        ctx.stroke();
      } else if (bg.pattern === 'dots') {
        for (var dy = step / 2; dy < h; dy += step * 0.7) {
          for (var dx = ((dy / (step * 0.7)) % 2 ? step / 2 : 0); dx < w; dx += step) { ctx.moveTo(dx + 2 * s, dy); ctx.arc(dx, dy, 2 * s, 0, Math.PI * 2); }
        }
        ctx.fill();
      }
      ctx.restore();
    }
    // light rays from the glow (or near the top)
    var rays = num(bg.rays, 0);
    if (rays > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      var cx = w / 2, cy = dir === 'glow' ? gy : h * 0.22;
      var R = Math.max(w, Math.min(h, w * 2.6)) * 1.1;
      var n = 16;
      var rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      rg.addColorStop(0, hexA(fx, 0.55 * rays));
      rg.addColorStop(0.35, hexA(fx, 0.22 * rays));
      rg.addColorStop(1, hexA(fx, 0));
      ctx.fillStyle = rg;
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var a0 = (i / n) * Math.PI * 2 + 0.12;
        var a1 = a0 + (Math.PI * 2) / n * 0.45;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
        ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();
    }
    var seed = num(bg.seed, 7);
    // soft glow lights (out-of-focus lights)
    var bokeh = num(bg.bokeh, 0);
    if (bokeh > 0) {
      var rb = rng(seed * 31 + 3);
      var nb = Math.round(bokeh * 22 * screens);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (var b = 0; b < nb; b++) {
        var bx = rb() * w, by = rb() * h, br = (8 + rb() * 28) * s, ba = 0.12 + rb() * 0.3;
        var g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        g.addColorStop(0, hexA(fx, ba));
        g.addColorStop(0.7, hexA(fx, ba * 0.6));
        g.addColorStop(1, hexA(fx, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // sparkles: little four-point stars and dots that shine
    var sp = num(bg.sparkles, 0);
    if (sp > 0) {
      var rs = rng(seed * 17 + 11);
      var ns = Math.round(sp * 46 * screens);
      ctx.save();
      for (var k = 0; k < ns; k++) {
        var sx = rs() * w, sy = rs() * h, size = (1.5 + rs() * rs() * 7) * s, star = rs() > 0.45;
        ctx.shadowColor = fx;
        ctx.shadowBlur = size * 2.2;
        ctx.fillStyle = rs() > 0.5 ? '#FFFFFF' : fx;
        ctx.globalAlpha = 0.55 + rs() * 0.45;
        ctx.beginPath();
        if (star) {
          ctx.moveTo(sx, sy - size * 2); ctx.quadraticCurveTo(sx, sy, sx + size * 2, sy); ctx.quadraticCurveTo(sx, sy, sx, sy + size * 2);
          ctx.quadraticCurveTo(sx, sy, sx - size * 2, sy); ctx.quadraticCurveTo(sx, sy, sx, sy - size * 2);
        } else ctx.arc(sx, sy, size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // dark corners
    var vig = num(bg.vignette, 0);
    if (vig > 0) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(1, h / w);
      var vg = ctx.createRadialGradient(0, 0, w * 0.3, 0, 0, w * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,' + 0.85 * vig + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(-w / 2, -w / 2, w, w);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawText(ctx, el, s) {
    var lay = layoutText(el);
    var w = el.w * s, h = el.h * s;
    if (el.label) {
      var p = num(el.labelPad, 6) * s;
      ctx.save();
      if (el.shadow) dropShadow(ctx, s);
      roundRect(ctx, -p, -p, w + 2 * p, h + 2 * p, num(el.labelRadius, 8) * s);
      ctx.fillStyle = el.label;
      ctx.fill();
      ctx.restore();
    }
    ctx.font = fontCss(el, s);
    var sp = num(el.spacing, 0) * s;
    if (HAS_SPACING) ctx.letterSpacing = sp + 'px';
    ctx.textBaseline = 'middle';
    ctx.textAlign = el.align === 'left' ? 'left' : el.align === 'right' ? 'right' : 'center';
    // (the gap after each letter also follows the last one: half of it moves centred text back, all of it right-aligned text)
    var tx = el.align === 'left' ? 0 : el.align === 'right' ? w + sp : w / 2 + sp / 2;
    var lh = lay.lineHeight * s;
    lay.lines.forEach(function (line, i) {
      var ty = (i + 0.5) * lh;
      var fill = el.grad && GRADS[el.grad] ? gradStyle(ctx, el.grad, i * lh + lh * 0.12, (i + 1) * lh - lh * 0.12) : el.color || '#FFFFFF';
      if (el.stroke && el.strokeWidth) {
        ctx.save();
        if (el.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 5 * s; ctx.shadowOffsetY = 2 * s; }
        ctx.lineJoin = 'round';
        ctx.lineWidth = el.strokeWidth * 2 * s;
        ctx.strokeStyle = el.stroke;
        ctx.strokeText(line, tx, ty);
        ctx.restore();
      }
      if (el.glow) {
        ctx.save();
        glowOn(ctx, el, s);
        ctx.fillStyle = fill;
        ctx.fillText(line, tx, ty);
        ctx.fillText(line, tx, ty);
        ctx.restore();
      }
      ctx.save();
      if (el.shadow && !(el.stroke && el.strokeWidth)) { ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 5 * s; ctx.shadowOffsetY = 2 * s; }
      ctx.fillStyle = fill;
      ctx.fillText(line, tx, ty);
      ctx.restore();
    });
    if (HAS_SPACING) ctx.letterSpacing = '0px';
  }

  function imageFilter(el) {
    var b = num(el.bright, 1), c = num(el.contrast, 1), t = num(el.sat, 1);
    return b === 1 && c === 1 && t === 1 ? '' : 'brightness(' + b + ') contrast(' + c + ') saturate(' + t + ')';
  }
  function drawImageEl(ctx, el, s, pics) {
    var w = el.w * s, h = el.h * s, rad = num(el.radius, 0) * s;
    var img = pics[picKey(el)];
    ctx.save();
    if (el.flipX || el.flipY) {
      ctx.translate(el.flipX ? w : 0, el.flipY ? h : 0);
      ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
    }
    if (!img) {
      // still loading (only on the screen; the saved picture waits for every picture)
      roundRect(ctx, 0, 0, w, h, rad);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fill();
      ctx.restore();
      return;
    }
    var filt = imageFilter(el);
    var ir = img.naturalWidth / img.naturalHeight, br = w / Math.max(1e-6, h);
    var clip = rad > 0.5 || (el.fit !== 'contain' && Math.abs(ir - br) / br > 0.01);
    if (clip) {
      if (el.shadow || el.glow) {
        ctx.save();
        if (el.glow) glowOn(ctx, el, s); else dropShadow(ctx, s);
        roundRect(ctx, 0, 0, w, h, rad);
        ctx.fillStyle = el.glow || '#000';
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      roundRect(ctx, 0, 0, w, h, rad);
      ctx.clip();
      if (filt) ctx.filter = filt;
      drawImageFit(ctx, img, 0, 0, w, h, el.fit || 'cover');
      ctx.restore();
    } else {
      // (no clipping: a shadow or glow follows the picture's own outline, a sticker's or a cut-out's)
      ctx.save();
      if (el.glow) glowOn(ctx, el, s); else if (el.shadow) dropShadow(ctx, s);
      if (filt) ctx.filter = filt;
      drawImageFit(ctx, img, 0, 0, w, h, el.fit || 'cover');
      if (el.glow && el.shadow) { dropShadow(ctx, s); drawImageFit(ctx, img, 0, 0, w, h, el.fit || 'cover'); }
      ctx.restore();
    }
    if (el.border && el.borderWidth) {
      var bw = el.borderWidth * s;
      roundRect(ctx, bw / 2, bw / 2, w - bw, h - bw, Math.max(0, rad - bw / 2));
      ctx.lineWidth = bw;
      ctx.strokeStyle = el.border;
      ctx.stroke();
    }
    ctx.restore();
  }

  function shapePath(ctx, el, w, h, s) {
    var shape = el.shape || 'rect';
    if (shape === 'circle') { ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.closePath(); return; }
    if (shape === 'star' || shape === 'burst') {
      var n = Math.round(num(el.points, shape === 'star' ? 5 : 16));
      var inner = shape === 'star' ? 0.45 : 0.78;
      ctx.beginPath();
      for (var i = 0; i < n * 2; i++) {
        var a = -Math.PI / 2 + (i * Math.PI) / n;
        var r = i % 2 ? inner : 1;
        var x = w / 2 + Math.cos(a) * (w / 2) * r, y = h / 2 + Math.sin(a) * (h / 2) * r;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      return;
    }
    if (shape === 'triangle') { ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); return; }
    if (shape === 'heart') {
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.28);
      ctx.bezierCurveTo(w * 0.5, h * 0.02, w * 0.02, h * -0.02, w * 0.02, h * 0.32);
      ctx.bezierCurveTo(w * 0.02, h * 0.62, w * 0.34, h * 0.78, w / 2, h);
      ctx.bezierCurveTo(w * 0.66, h * 0.78, w * 0.98, h * 0.62, w * 0.98, h * 0.32);
      ctx.bezierCurveTo(w * 0.98, h * -0.02, w * 0.5, h * 0.02, w / 2, h * 0.28);
      ctx.closePath();
      return;
    }
    if (shape === 'ribbon') {
      var nt = Math.min(h * 0.5, w * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w - nt, h / 2); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.lineTo(nt, h / 2);
      ctx.closePath();
      return;
    }
    roundRect(ctx, 0, 0, w, h, num(el.radius, 0) * s);
  }
  function drawShape(ctx, el, s) {
    var w = el.w * s, h = el.h * s;
    shapePath(ctx, el, w, h, s);
    var hasFill = el.grad ? true : el.fill && el.fill !== 'transparent';
    if (hasFill) {
      ctx.save();
      if (el.glow) glowOn(ctx, el, s); else if (el.shadow) dropShadow(ctx, s);
      ctx.fillStyle = el.grad && GRADS[el.grad] ? gradStyle(ctx, el.grad, 0, h) : el.fill;
      ctx.fill();
      ctx.restore();
    }
    if (el.border && el.borderWidth) {
      ctx.save();
      if (!hasFill && el.shadow) dropShadow(ctx, s);
      ctx.lineJoin = 'round';
      ctx.lineWidth = el.borderWidth * s;
      ctx.strokeStyle = el.border;
      ctx.stroke();
      ctx.restore();
    }
  }
  // A button: glossy (a gold rim and a shiny face in one of the colours), metal (gold, silver… face), flat (one colour, maybe a border),
  // outline (a line round see-through) or neon (a glowing line); its words and icon centred together.
  function drawButton(ctx, el, s) {
    var w = el.w * s, h = el.h * s;
    var rad = (el.radius == null ? 999 : el.radius) * s;
    var style = el.style || 'glossy';
    var col = el.fill && el.fill !== 'transparent' ? el.fill : (TONES[el.tone] || TONES.red)[1];
    var txt;
    ctx.save();
    if (style === 'flat') {
      ctx.save();
      if (el.shadow) dropShadow(ctx, s);
      roundRect(ctx, 0, 0, w, h, rad);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.restore();
      ctx.save();
      roundRect(ctx, 0, 0, w, h, rad);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.restore();
      if (el.border && el.borderWidth) {
        var bw = el.borderWidth * s;
        roundRect(ctx, bw / 2, bw / 2, w - bw, h - bw, Math.max(0, rad - bw / 2));
        ctx.lineWidth = bw;
        ctx.strokeStyle = el.border;
        ctx.stroke();
      }
      txt = el.textColor || (isLight(col) ? '#1A1000' : '#FFFFFF');
    } else if (style === 'outline' || style === 'neon') {
      var lw = num(el.borderWidth, 0) > 0 ? el.borderWidth * s : 2.5 * s;
      roundRect(ctx, lw / 2, lw / 2, w - lw, h - lw, Math.max(0, rad - lw / 2));
      ctx.save();
      if (el.shadow) dropShadow(ctx, s);
      ctx.fillStyle = style === 'neon' ? 'rgba(12,4,24,0.6)' : 'rgba(0,0,0,0.2)';
      ctx.fill();
      ctx.restore();
      ctx.save();
      if (style === 'neon') { ctx.shadowColor = col; ctx.shadowBlur = 12 * s; }
      ctx.lineWidth = lw;
      ctx.strokeStyle = col;
      ctx.stroke();
      if (style === 'neon') ctx.stroke();
      ctx.restore();
      txt = el.textColor || (style === 'neon' ? '#FFFFFF' : col);
    } else {
      ctx.save();
      if (el.shadow) dropShadow(ctx, s);
      roundRect(ctx, 0, 0, w, h, rad);
      var rim = ctx.createLinearGradient(0, 0, 0, h);
      rim.addColorStop(0, '#FFE9A8'); rim.addColorStop(0.5, '#E3A92E'); rim.addColorStop(1, '#8F5A0C');
      ctx.fillStyle = rim;
      ctx.fill();
      ctx.restore();
      var inset = 2.2 * s;
      roundRect(ctx, inset, inset, w - inset * 2, h - inset * 2, Math.max(0, rad - inset));
      if (style === 'metal') ctx.fillStyle = gradStyle(ctx, GRADS[el.grad] ? el.grad : 'gold', 0, h);
      else {
        var tone = TONES[el.tone] || TONES.red;
        var face = ctx.createLinearGradient(0, 0, 0, h);
        face.addColorStop(0, tone[0]); face.addColorStop(0.45, tone[1]); face.addColorStop(0.55, tone[2]); face.addColorStop(1, tone[3]);
        ctx.fillStyle = face;
      }
      ctx.fill();
      ctx.save();
      roundRect(ctx, h * 0.3, inset + 1, w - h * 0.6, (h - inset * 2) * 0.42, h);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
      ctx.restore();
      txt = el.textColor || (style === 'metal' ? (el.grad === 'silver' || el.grad === 'ice' ? '#1E2A36' : '#3A2200') : el.tone === 'gold' ? '#4A2A00' : '#FFFFFF');
    }
    var label = String(el.label || '');
    var shade = function () {
      if (style === 'neon') { ctx.shadowColor = col; ctx.shadowBlur = 8 * s; return; }
      if (style === 'outline') return;
      var light = style === 'metal' || (style === 'glossy' && el.tone === 'gold') || isLight(txt) === false && isLight(col);
      ctx.shadowColor = light ? 'rgba(255,246,210,0.6)' : 'rgba(40,0,0,0.6)';
      ctx.shadowBlur = 3 * s;
      ctx.shadowOffsetY = 1.5 * s;
    };
    if (el.icon && !label) {
      ctx.save();
      shade();
      drawIcon(ctx, el.icon, w / 2, h / 2, Math.min(w, h) * 0.56, txt);
      ctx.restore();
    } else if (label) {
      var fs = buttonFontSize(el) * s;
      ctx.font = buttonFontCss(el, fs);
      var tw = ctx.measureText(label).width;
      var isz = el.icon ? fs * 1.1 : 0, gap = el.icon ? fs * 0.45 : 0;
      var x0 = w / 2 - (tw + isz + gap) / 2;
      ctx.save();
      shade();
      if (el.icon) drawIcon(ctx, el.icon, x0 + isz / 2, h / 2, isz, txt);
      ctx.fillStyle = txt;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x0 + isz + gap, h / 2, w * 0.92);
      ctx.restore();
    }
    ctx.restore();
  }
  /** One part of the design, its top left corner at (0, 0), `s` pixels per design unit. */
  function drawElement(ctx, el, s, pics) {
    ctx.save();
    ctx.globalAlpha *= el.opacity == null ? 1 : el.opacity;
    if (el.kind === 'text') drawText(ctx, el, s);
    else if (el.kind === 'image') drawImageEl(ctx, el, s, pics);
    else if (el.kind === 'button') drawButton(ctx, el, s);
    else if (el.kind === 'shape') drawShape(ctx, el, s);
    ctx.restore();
  }

  // The picture of the design at `scale` (3: 1080 px wide), or only the part of it from `part.top` (px), `part.height` px tall.
  function renderDesign(design, scale, opts, pics, part) {
    var cw = Math.round(W * scale);
    var ch = Math.round(design.h * scale);
    var cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = part ? part.height : ch;
    var ctx = cv.getContext('2d');
    if (part) ctx.translate(0, -part.top);
    drawBackground(ctx, design, scale, pics);
    design.els.forEach(function (el) {
      ctx.save();
      ctx.translate((el.x + el.w / 2) * scale, (el.y + el.h / 2) * scale);
      ctx.rotate(((el.rot || 0) * Math.PI) / 180);
      ctx.translate((-el.w / 2) * scale, (-el.h / 2) * scale);
      drawElement(ctx, el, scale, pics);
      ctx.restore();
    });
    return cv;
  }

  // What a tap opens, for the app: each part that opens something, as the box around it (turned boxes included).
  function linksOf(design) {
    return design.els.filter(function (el) { return el.target && el.target !== 'url:'; }).map(function (el) {
      var pad = el.kind === 'text' && el.label ? num(el.labelPad, 6) : 0;
      var ew = el.w + pad * 2, eh = el.h + pad * 2;
      var a = ((el.rot || 0) * Math.PI) / 180;
      var cw2 = (Math.abs(ew * Math.cos(a)) + Math.abs(eh * Math.sin(a))) / 2;
      var ch2 = (Math.abs(ew * Math.sin(a)) + Math.abs(eh * Math.cos(a))) / 2;
      var cx = el.x + el.w / 2, cy = el.y + el.h / 2;
      var x0 = clamp(cx - cw2, 0, W), y0 = clamp(cy - ch2, 0, design.h), x1 = clamp(cx + cw2, 0, W), y1 = clamp(cy + ch2, 0, design.h);
      return { x: r1(x0), y: r1(y0), w: r1(Math.max(4, x1 - x0)), h: r1(Math.max(4, y1 - y0)), target: el.target, label: el.kind === 'button' ? el.label || '' : el.kind === 'text' ? String(el.text || '').slice(0, 40) : '' };
    }); // back to front, like the parts: the app lays each tap area over the ones before it, so a tap goes to the part in front
  }

  // ---------- removing a plain background from a picture (black, white or one colour) ----------
  // Like the owner's Garuda on black: the background colour comes from the picture's edges; what of it reaches in from the edges
  // (and big patches of it seen through the figure) goes, its soft edge un-blended so no dark or light fringe stays; small
  // specks far from the figure (a mark in a corner) go too. Returns a canvas cut to what is left, or null (no plain background).
  function cutOut(img) {
    var sc = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    var w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    var data = ctx.getImageData(0, 0, w, h), px = data.data, N = w * h, i, p;
    var edge = [];
    for (i = 0; i < w; i++) edge.push(i, (h - 1) * w + i);
    for (i = 0; i < h; i++) edge.push(i * w, i * w + w - 1);
    // the background colour: the edges' own colour (the most common of their colours, so a figure touching an edge doesn't move it)
    var buckets = {};
    edge.forEach(function (q) { if (px[q * 4 + 3] < 20) return; var k = (px[q * 4] >> 4) + ',' + (px[q * 4 + 1] >> 4) + ',' + (px[q * 4 + 2] >> 4); buckets[k] = (buckets[k] || 0) + 1; });
    var best = null, bestN = 0;
    Object.keys(buckets).forEach(function (k) { if (buckets[k] > bestN) { bestN = buckets[k]; best = k; } });
    var transparentEdge = edge.filter(function (q) { return px[q * 4 + 3] < 20; }).length > edge.length * 0.5;
    var bgc = [0, 0, 0];
    if (!transparentEdge) {
      if (!best) return null;
      var bk = best.split(',').map(Number), sum = [0, 0, 0], n = 0;
      edge.forEach(function (q) { if ((px[q * 4] >> 4) === bk[0] && (px[q * 4 + 1] >> 4) === bk[1] && (px[q * 4 + 2] >> 4) === bk[2]) { sum[0] += px[q * 4]; sum[1] += px[q * 4 + 1]; sum[2] += px[q * 4 + 2]; n++; } });
      bgc = [sum[0] / n, sum[1] / n, sum[2] / n];
    }
    var dist = new Float32Array(N);
    for (p = 0; p < N; p++) {
      if (px[p * 4 + 3] < 20) { dist[p] = 0; continue; }
      var dr = px[p * 4] - bgc[0], dg = px[p * 4 + 1] - bgc[1], db = px[p * 4 + 2] - bgc[2];
      dist[p] = transparentEdge ? 999 : Math.sqrt(dr * dr + dg * dg + db * db);
    }
    var near = edge.filter(function (q) { return px[q * 4 + 3] < 20 || dist[q] < 40; }).length;
    if (near < edge.length * 0.6) return null; // no plain background around the picture
    var LO = 16, HI = 70;
    var bg = new Uint8Array(N), stack = new Int32Array(N), top = 0;
    edge.forEach(function (q) { if (!bg[q] && (px[q * 4 + 3] < 20 || dist[q] < HI)) { bg[q] = 1; stack[top++] = q; } });
    function flood() {
      while (top) {
        var c = stack[--top], x = c % w;
        if (x > 0 && !bg[c - 1] && (px[(c - 1) * 4 + 3] < 20 || dist[c - 1] < HI)) { bg[c - 1] = 1; stack[top++] = c - 1; }
        if (x < w - 1 && !bg[c + 1] && (px[(c + 1) * 4 + 3] < 20 || dist[c + 1] < HI)) { bg[c + 1] = 1; stack[top++] = c + 1; }
        if (c >= w && !bg[c - w] && (px[(c - w) * 4 + 3] < 20 || dist[c - w] < HI)) { bg[c - w] = 1; stack[top++] = c - w; }
        if (c < N - w && !bg[c + w] && (px[(c + w) * 4 + 3] < 20 || dist[c + w] < HI)) { bg[c + w] = 1; stack[top++] = c + w; }
      }
    }
    flood();
    // the background seen through the figure: big patches of nearly the background colour
    if (!transparentEdge) {
      var seen = new Uint8Array(N), minHole = Math.max(60, N * 0.0012);
      for (p = 0; p < N; p++) {
        if (seen[p] || bg[p] || dist[p] >= 24) continue;
        var region = [p], k2 = 0;
        seen[p] = 1;
        while (k2 < region.length) {
          var c2 = region[k2++], x2 = c2 % w;
          [x2 > 0 ? c2 - 1 : -1, x2 < w - 1 ? c2 + 1 : -1, c2 - w, c2 + w].forEach(function (q) {
            if (q >= 0 && q < N && !seen[q] && !bg[q] && dist[q] < 24) { seen[q] = 1; region.push(q); }
          });
        }
        if (region.length >= minHole) region.forEach(function (q) { bg[q] = 1; stack[top++] = q; });
      }
      flood();
    }
    // alpha: none in the background, rising with the distance from its colour at the edge; the colour un-blended from it
    for (p = 0; p < N; p++) {
      if (!bg[p]) continue;
      var a = transparentEdge ? px[p * 4 + 3] / 255 : clamp((dist[p] - LO) / (HI - LO), 0, 1);
      if (a <= 0.01) { px[p * 4 + 3] = 0; continue; }
      if (!transparentEdge) {
        for (var ch = 0; ch < 3; ch++) px[p * 4 + ch] = clamp(Math.round((px[p * 4 + ch] - (1 - a) * bgc[ch]) / a), 0, 255);
      }
      px[p * 4 + 3] = Math.round(a * 255);
    }
    // keep the figure: pieces at least 3 % of the biggest one
    var lab = new Int32Array(N), sizes = [0], nl = 0;
    for (p = 0; p < N; p++) {
      if (lab[p] || px[p * 4 + 3] <= 10) continue;
      nl++;
      var cnt = 0;
      top = 0; stack[top++] = p; lab[p] = nl;
      while (top) {
        var c3 = stack[--top], x3 = c3 % w;
        cnt++;
        if (x3 > 0 && !lab[c3 - 1] && px[(c3 - 1) * 4 + 3] > 10) { lab[c3 - 1] = nl; stack[top++] = c3 - 1; }
        if (x3 < w - 1 && !lab[c3 + 1] && px[(c3 + 1) * 4 + 3] > 10) { lab[c3 + 1] = nl; stack[top++] = c3 + 1; }
        if (c3 >= w && !lab[c3 - w] && px[(c3 - w) * 4 + 3] > 10) { lab[c3 - w] = nl; stack[top++] = c3 - w; }
        if (c3 < N - w && !lab[c3 + w] && px[(c3 + w) * 4 + 3] > 10) { lab[c3 + w] = nl; stack[top++] = c3 + w; }
      }
      sizes.push(cnt);
    }
    var biggest = Math.max.apply(null, sizes);
    if (!biggest) return null;
    var minx = w, miny = h, maxx = -1, maxy = -1;
    for (p = 0; p < N; p++) {
      if (px[p * 4 + 3] <= 10) { px[p * 4 + 3] = 0; continue; }
      if (sizes[lab[p]] < biggest * 0.03) { px[p * 4 + 3] = 0; continue; }
      var xx = p % w, yy = (p - xx) / w;
      if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; if (yy < miny) miny = yy; if (yy > maxy) maxy = yy;
    }
    ctx.putImageData(data, 0, 0);
    var out = document.createElement('canvas');
    out.width = maxx - minx + 1; out.height = maxy - miny + 1;
    out.getContext('2d').drawImage(cv, minx, miny, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  // ---------- ready designs ----------
  function T(text, font, size, extra) {
    return Object.assign({ kind: 'text', text: text, font: font, size: size, weight: '900', color: '#FFFFFF', align: 'center', lineHeight: 1.12, shadow: false, stroke: null, strokeWidth: 0, x: 10, y: 0, w: 340, h: size * 1.2, rot: 0, opacity: 1, target: '' }, extra);
  }
  function S(name, x, y, w, h, extra) { return Object.assign({ kind: 'image', sticker: name, fit: 'contain', radius: 0, x: x, y: y, w: w, h: h, rot: 0, opacity: 1, target: '' }, extra); }
  function B(label, x, y, w, h, extra) { return Object.assign({ kind: 'button', label: label, tone: 'red', textColor: '', radius: 999, x: x, y: y, w: w, h: h, rot: 0, opacity: 1, target: '' }, extra); }
  function Sh(shape, x, y, w, h, extra) { return Object.assign({ kind: 'shape', shape: shape, fill: '#E3162C', radius: 0, border: null, borderWidth: 0, x: x, y: y, w: w, h: h, rot: 0, opacity: 1, target: '' }, extra); }
  function presetBg(name) { var p = BG_PRESETS.find(function (x) { return x[0] === name; }); return Object.assign({}, BG_BASE, p ? p[2] : {}, { preset: name }); }
  var TEMPLATES = [
    ['deposit', 'Deposit offer', function () {
      return { w: W, h: 640, bg: presetBg('royal'), els: [
        S('coin-500x', 22, 118, 72, 72, { rot: -14, shadow: true }),
        S('coin-100x', 272, 96, 64, 64, { rot: 12, shadow: true }),
        S('gift', 110, 34, 140, 140, { glow: '#FFD45E', glowSize: 22 }),
        T('DEPOSIT\nBONUS', 'Anton', 62, { y: 186, grad: 'gold', stroke: '#4A0812', strokeWidth: 2.5, shadow: true, spacing: 2, lineHeight: 1.02 }),
        Sh('ribbon', 50, 338, 260, 42, { grad: 'ruby', shadow: true }),
        T('LIMITED TIME', 'Montserrat', 17, { x: 50, y: 348, w: 260, spacing: 3, weight: '800' }),
        T('Write your offer here: what the player gets and how.', 'Poppins', 16, { x: 30, y: 404, w: 300, weight: '600', lineHeight: 1.4 }),
        B('DEPOSIT NOW', 55, 506, 250, 58, { tone: 'gold', target: 'Deposit', shadow: true }),
        T('T&C apply', 'Poppins', 11, { x: 30, y: 586, w: 300, weight: '400', color: '#E8CDB8' }),
      ] };
    }],
    ['game', 'Game: Garuda Gold', function () {
      return { w: W, h: 640, bg: presetBg('blackgold'), els: [
        S('garuda', 10, 30, 340, 237, { glow: '#E0A830', glowSize: 18 }),
        T('GARUDA GOLD', 'Cinzel', 33, { y: 284, grad: 'gold', shadow: true, spacing: 1 }),
        Sh('rect', 90, 340, 180, 2, { fill: '#E0A830', radius: 1 }),
        T('A multiplier reel of up to 500x', 'Poppins', 16, { x: 30, y: 356, w: 300, weight: '600', color: '#F2E6C9', lineHeight: 1.4 }),
        S('coin-500x', 60, 418, 70, 70, { rot: -10 }),
        S('coin-100x', 145, 410, 70, 70),
        S('coin-50x', 230, 418, 70, 70, { rot: 10 }),
        B('PLAY NOW', 55, 520, 250, 58, { tone: 'gold', target: 'GarudaGold', shadow: true }),
      ] };
    }],
    ['festival', 'Festival (हिंदी)', function () {
      return { w: W, h: 680, bg: presetBg('festival'), els: [
        S('gift', 26, 40, 96, 96, { rot: -12, shadow: true }),
        S('gem', 248, 52, 86, 70, { rot: 10, glow: '#9FE3FF', glowSize: 16 }),
        T('त्योहार धमाका', 'Rozha One', 52, { y: 150, grad: 'gold', glow: '#FF8A00', glowSize: 16, weight: '400' }),
        T('FESTIVAL OFFER', 'Montserrat', 22, { y: 226, spacing: 4, weight: '800', color: '#FFE07A' }),
        Sh('burst', 120, 276, 120, 120, { grad: 'ruby', points: 16, border: '#FFD45E', borderWidth: 3, shadow: true }),
        T('NEW', 'Bangers', 34, { x: 120, y: 314, w: 120, weight: '400', spacing: 1 }),
        T('Write your festival offer here.', 'Baloo 2', 18, { x: 30, y: 418, w: 300, weight: '700', lineHeight: 1.35 }),
        B('JOIN NOW', 55, 520, 250, 58, { target: 'Deposit', shadow: true }),
      ] };
    }],
    ['refer', 'Invite friends', function () {
      return { w: W, h: 640, bg: presetBg('stage'), els: [
        S('coin-50x', 30, 70, 64, 64, { rot: -12 }),
        S('seven-gold', 130, 30, 100, 102, { glow: '#FFD45E', glowSize: 18 }),
        S('coin-100x', 266, 70, 64, 64, { rot: 12 }),
        T('INVITE &\nEARN', 'Bangers', 64, { y: 150, grad: 'gold', stroke: '#2C0F55', strokeWidth: 2, shadow: true, weight: '400', spacing: 2, lineHeight: 1.0 }),
        T('Write how it works: what your friend does, what you get.', 'Poppins', 16, { x: 30, y: 300, w: 300, weight: '600', lineHeight: 1.4 }),
        Sh('rect', 40, 386, 280, 86, { fill: '#170709', radius: 16, border: '#F0B93D', borderWidth: 2, opacity: 0.85 }),
        T('Your text here', 'Righteous', 26, { x: 40, y: 410, w: 280, weight: '400', grad: 'gold' }),
        B('INVITE NOW', 55, 510, 250, 58, { tone: 'purple', icon: 'users', target: 'Earn', shadow: true }),
      ] };
    }],
  ];

  // ---------- styles ----------
  var css = '' +
    '.de-root{position:fixed;inset:0;z-index:4000;background:#0b0f0e;display:flex;flex-direction:column;color:#f4f6f5;font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}' +
    '.de-top{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid rgba(255,255,255,0.08);background:#101614;flex:none;touch-action:none;}' +
    '.de-top .t{flex:1;font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.de-btn{border:1px solid rgba(255,255,255,0.14);background:#18201e;color:#f4f6f5;border-radius:10px;padding:8px 11px;font-size:13px;font-weight:800;cursor:pointer;}' +
    '.de-btn:disabled{opacity:.35;}' +
    '.de-btn.go{background:#22c55e;color:#06210f;border-color:#22c55e;}' +
    '.de-btn.bad{background:#ef4444;color:#fff;border-color:#ef4444;}' +
    '.de-btn.on{border-color:#f0b93d;color:#f0b93d;background:rgba(240,185,61,0.12);}' +
    '.de-stage{flex:1;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px 0 30px;background:repeating-conic-gradient(#121816 0% 25%,#0e1412 0% 50%) 50%/22px 22px;}' +
    '.de-wrap{position:relative;margin:0 auto;}' +
    '.de-canvas{position:relative;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.6);touch-action:pan-y;}' +
    '.de-canvas>canvas.de-bgc{position:absolute;left:0;top:0;pointer-events:none;}' +
    '.de-el{position:absolute;touch-action:pan-y;cursor:move;user-select:none;-webkit-user-select:none;}' +
    '.de-el.on{touch-action:none;}' +
    '.de-el>canvas{position:absolute;pointer-events:none;}' +
    '.de-sel{position:absolute;border:1.5px solid #f0b93d;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,0.5);}' +
    '.de-sel.locked{border-style:dashed;}' +
    '.de-lock{position:absolute;right:-10px;top:-12px;background:#f0b93d;color:#1a1000;border-radius:999px;font-size:11px;padding:1px 6px;font-weight:800;}' +
    '.de-h{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:#fff;border:2px solid #f0b93d;pointer-events:auto;touch-action:none;box-shadow:0 1px 4px rgba(0,0,0,0.6);}' +
    '.de-h.side{width:14px;height:26px;margin:-13px 0 0 -7px;border-radius:7px;}' +
    '.de-h.sideh{width:26px;height:14px;margin:-7px 0 0 -13px;border-radius:7px;}' +
    '.de-h.rot{background:#f0b93d;border-color:#fff;}' +
    '.de-rotline{position:absolute;left:50%;top:-30px;height:30px;border-left:1.5px dashed #f0b93d;}' +
    '.de-guide{position:absolute;background:#ff4fa3;pointer-events:none;}' +
    '.de-grip{margin:8px auto 0;display:flex;align-items:center;justify-content:center;gap:8px;height:34px;border-radius:10px;background:#18201e;border:1px dashed rgba(240,185,61,0.7);color:#ffde8c;font-size:12.5px;font-weight:800;touch-action:none;cursor:ns-resize;user-select:none;}' +
    '.de-sheet{flex:none;max-height:46vh;overflow:auto;overscroll-behavior:contain;background:#101614;border-top:1px solid rgba(255,255,255,0.1);padding:10px 12px 14px;}' +
    '.de-tools{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;}' +
    '.de-tool{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 4px;border-radius:12px;border:1px solid rgba(255,255,255,0.12);background:#18201e;color:#f4f6f5;font-size:12px;font-weight:700;cursor:pointer;text-align:center;}' +
    '.de-tool b{font-size:19px;line-height:1;color:#f0b93d;}' +
    '.de-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0;}' +
    '.de-row label{font-size:12px;color:#a6b0ae;min-width:64px;}' +
    '.de-lbl{font-size:12px;color:#a6b0ae;margin:10px 0 4px;}' +
    '.de-sec{font-size:12.5px;font-weight:800;color:#f0b93d;letter-spacing:.04em;margin:14px 0 2px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);}' +
    '.de-sheet input[type=text],.de-sheet input[type=number],.de-sheet textarea,.de-sheet select{width:100%;padding:9px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:#18201e;color:#f4f6f5;font-size:14px;font-family:inherit;box-sizing:border-box;}' +
    '.de-sheet textarea{min-height:64px;}' +
    '.de-sheet input[type=range]{flex:1;min-width:120px;accent-color:#f0b93d;}' +
    '.de-sw{width:28px;height:28px;border-radius:50%;border:2px solid rgba(255,255,255,0.25);cursor:pointer;padding:0;}' +
    '.de-sw.on{border-color:#f0b93d;box-shadow:0 0 0 2px #f0b93d;}' +
    '.de-sw.none{background:repeating-linear-gradient(45deg,#fff 0 4px,#e33 4px 6px);}' +
    '.de-chip{padding:6px 10px;border-radius:999px;border:1px solid rgba(255,255,255,0.16);background:transparent;color:#f4f6f5;font-size:12px;font-weight:700;cursor:pointer;}' +
    '.de-chip.on{border-color:#f0b93d;background:rgba(240,185,61,0.14);color:#f0b93d;}' +
    '.de-chip .gr{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px;}' +
    '.de-head{display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;}' +
    '.de-head .n{flex:1;font-weight:800;color:#f0b93d;font-size:13px;letter-spacing:.04em;}' +
    '.de-num{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;}' +
    '.de-num div{font-size:10.5px;color:#a6b0ae;}' +
    '.de-num input{padding:6px !important;font-size:13px !important;}' +
    '.de-layer{display:flex;align-items:center;gap:6px;padding:8px;border-radius:10px;border:1px solid rgba(255,255,255,0.1);margin-bottom:6px;cursor:pointer;}' +
    '.de-layer.on{border-color:#f0b93d;}' +
    '.de-layer .nm{flex:1;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.de-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:8px;}' +
    '.de-thumb{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px;border-radius:12px;border:1px solid rgba(255,255,255,0.12);background:#18201e;color:#f4f6f5;font-size:11px;font-weight:700;cursor:pointer;text-align:center;}' +
    '.de-thumb.on{border-color:#f0b93d;box-shadow:0 0 0 1px #f0b93d;}' +
    '.de-thumb canvas,.de-thumb img{display:block;border-radius:8px;max-width:100%;}' +
    '.de-thumb img{width:56px;height:56px;object-fit:contain;}' +
    '.de-busy{position:absolute;inset:0;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;z-index:5;text-align:center;padding:20px;}' +
    '.de-hint{font-size:12px;color:#a6b0ae;text-align:center;margin:6px 0 0;}' +
    '.de-link{border:1px solid rgba(240,185,61,0.55);background:rgba(240,185,61,0.07);border-radius:12px;padding:10px;margin:4px 0 10px;}' +
    '.de-linkst{font-size:12px;margin-top:6px;font-weight:700;word-break:break-all;}' +
    '.de-linkst.ok{color:#4be39a;}' +
    '.de-linkst.bad{color:#ff9b9b;}';

  var styleOn = false;
  function addStyle() {
    if (styleOn) return;
    styleOn = true;
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
  }

  // ---------- the editor ----------
  function open(opts) {
    addStyle();
    return new Promise(function (resolveOpen) {
      var design = opts.design ? JSON.parse(JSON.stringify(opts.design)) : { w: W, h: 640, bg: Object.assign({}, BG_BASE), els: [] };
      design.w = W;
      design.bg = Object.assign({}, BG_BASE, design.bg || {});
      var local = {}; // picture id -> a data URL picked in this browser (shows before the server has it)
      var pics = {}; // 'id:<id>' / 'st:<name>' -> a loaded picture
      var loading = {};
      var sel = null;
      var sheet = 'tools'; // tools | element | background | height | layers | stickers | shapes | templates
      var hist = [JSON.stringify(design)];
      var fut = [];
      var dirty = false;
      var scale = 1;

      var root = document.createElement('div');
      root.className = 'de-root';
      root.innerHTML =
        '<div class="de-top"><button class="de-btn" data-a="close">&times; Close</button><div class="t">' + esc(opts.title || 'Design') + '</div>' +
        '<button class="de-btn" data-a="undo" title="Undo">&#8630;</button><button class="de-btn" data-a="redo" title="Redo">&#8631;</button>' +
        '<button class="de-btn go" data-a="save">Save &#10003;</button></div>' +
        '<div class="de-stage"><div class="de-wrap"><div class="de-canvas"></div><div class="de-grip" data-grip>&#8597; Drag to make the page longer or shorter</div></div></div>' +
        '<div class="de-sheet"></div>';
      document.body.appendChild(root);
      document.body.style.overflow = 'hidden';
      var stage = root.querySelector('.de-stage');
      var wrap = root.querySelector('.de-wrap');
      var canvas = root.querySelector('.de-canvas');
      var sheetEl = root.querySelector('.de-sheet');

      function fitScale() {
        // room on both sides of the page: the handles of a part that sticks out past its edge stay on the screen
        var avail = Math.min(stage.clientWidth - 64, 440);
        scale = Math.max(0.6, avail / W);
        wrap.style.width = W * scale + 'px';
      }
      function find(id) { return design.els.find(function (e) { return e.id === id; }); }
      function srcOfKey(key) {
        if (key.indexOf('st:') === 0) return STICKER_URL + key.slice(3) + '.webp';
        var id = key.slice(3);
        return local[id] || opts.imageUrl(id);
      }
      // a picture needed on the screen: loaded once, then whatever shows it is drawn again
      function need(key) {
        if (pics[key] || loading[key]) return;
        loading[key] = true;
        loadImage(srcOfKey(key)).then(function (img) {
          loading[key] = false;
          if (!img || !root.isConnected) return;
          pics[key] = img;
          if (design.bg.imageId && key === 'id:' + design.bg.imageId) drawBg();
          design.els.forEach(function (e) { if (e.kind === 'image' && picKey(e) === key) paintEl(e); });
        });
      }

      // ----- drawing the canvas: the background on its own canvas, each part on its own (the same drawing as the saved picture)
      function marginOf(el) {
        var m = 4;
        if (el.shadow) m = Math.max(m, 18);
        if (el.glow) m = Math.max(m, num(el.glowSize, 14) * 1.8);
        if (el.kind === 'text') {
          m = Math.max(m, el.size * 0.35 + (el.stroke ? num(el.strokeWidth, 0) * 2 : 0));
          if (el.label) m = Math.max(m, num(el.labelPad, 6) + 14);
        }
        return m;
      }
      function elBoxStyle(el) {
        return 'left:' + el.x * scale + 'px;top:' + el.y * scale + 'px;width:' + el.w * scale + 'px;height:' + el.h * scale + 'px;transform:rotate(' + (el.rot || 0) + 'deg);';
      }
      function paintEl(el, node) {
        node = node || canvas.querySelector('.de-el[data-id="' + el.id + '"]');
        if (!node) return;
        if (el.kind === 'text') el.h = Math.max(8, r1(layoutText(el).height));
        node.setAttribute('style', elBoxStyle(el));
        if (el.kind === 'image') need(picKey(el));
        var M = marginOf(el);
        var cssW = (el.w + 2 * M) * scale, cssH = (el.h + 2 * M) * scale;
        var pr = Math.min(window.devicePixelRatio || 1, 2.5);
        if (cssW * cssH * pr * pr > 3e6) pr = Math.sqrt(3e6 / (cssW * cssH));
        var cv = node.querySelector('canvas');
        cv.width = Math.max(1, Math.round(cssW * pr));
        cv.height = Math.max(1, Math.round(cssH * pr));
        cv.style.left = -M * scale + 'px';
        cv.style.top = -M * scale + 'px';
        cv.style.width = cssW + 'px';
        cv.style.height = cssH + 'px';
        var ctx = cv.getContext('2d');
        var s = scale * pr;
        ctx.translate(M * s, M * s);
        drawElement(ctx, el, s, pics);
      }
      function drawBg() {
        var c = canvas.querySelector('canvas.de-bgc');
        if (!c) return;
        var cssW = W * scale, cssH = design.h * scale;
        var pr = Math.min(window.devicePixelRatio || 1, 2);
        if (cssW * cssH * pr * pr > 6e6) pr = Math.sqrt(6e6 / (cssW * cssH));
        c.width = Math.max(1, Math.round(cssW * pr));
        c.height = Math.max(1, Math.round(cssH * pr));
        c.style.width = cssW + 'px';
        c.style.height = cssH + 'px';
        if (design.bg.imageId) need('id:' + design.bg.imageId);
        drawBackground(c.getContext('2d'), design, scale * pr, pics);
      }
      function drawCanvas() {
        canvas.style.width = W * scale + 'px';
        canvas.style.height = design.h * scale + 'px';
        canvas.style.background = design.bg.color || '#170709';
        canvas.innerHTML = '<canvas class="de-bgc"></canvas>' + design.els.map(function (el) { return '<div class="de-el" data-id="' + el.id + '"><canvas></canvas></div>'; }).join('');
        drawBg();
        design.els.forEach(function (el) { paintEl(el); });
        drawSel();
      }
      function redrawEl(el) {
        paintEl(el);
        drawSel();
      }
      function moveEl(el) {
        var n = canvas.querySelector('.de-el[data-id="' + el.id + '"]');
        if (n) n.setAttribute('style', elBoxStyle(el));
        drawSel();
      }
      function drawSel() {
        var old = wrap.querySelector('.de-sel');
        if (old) old.remove();
        // the chosen part takes a finger's drags (the others let it scroll the page)
        canvas.querySelectorAll('.de-el').forEach(function (n) { n.classList.toggle('on', n.getAttribute('data-id') === sel && !(find(sel) || {}).locked); });
        var el = sel && find(sel);
        if (!el) return;
        var box = document.createElement('div');
        box.className = 'de-sel' + (el.locked ? ' locked' : '');
        box.setAttribute('style', 'left:' + el.x * scale + 'px;top:' + el.y * scale + 'px;width:' + el.w * scale + 'px;height:' + el.h * scale + 'px;transform:rotate(' + (el.rot || 0) + 'deg);');
        if (el.locked) {
          box.innerHTML = '<span class="de-lock">&#128274; locked</span>';
        } else {
          var hs = el.kind === 'text' ? ['nw', 'ne', 'sw', 'se', 'e', 'w'] : ['nw', 'ne', 'sw', 'se', 'e', 'w', 's', 'n'];
          var pos = { nw: [0, 0], ne: [1, 0], sw: [0, 1], se: [1, 1], e: [1, 0.5], w: [0, 0.5], s: [0.5, 1], n: [0.5, 0] };
          var h = '<div class="de-rotline"></div><div class="de-h rot" data-h="rot" style="left:50%;top:-30px;"></div>';
          hs.forEach(function (k) {
            var cls = k === 'e' || k === 'w' ? 'de-h side' : k === 's' || k === 'n' ? 'de-h sideh' : 'de-h';
            h += '<div class="' + cls + '" data-h="' + k + '" style="left:' + pos[k][0] * 100 + '%;top:' + pos[k][1] * 100 + '%;"></div>';
          });
          box.innerHTML = h;
        }
        // over the page, not in it (the page hides what sticks out of it; the handles must stay reachable)
        wrap.appendChild(box);
      }

      // ----- history
      function commit() {
        var s = JSON.stringify(design);
        if (hist[hist.length - 1] === s) return;
        hist.push(s);
        if (hist.length > 60) hist.shift();
        fut = [];
        dirty = true;
        updateTop();
      }
      function updateTop() {
        root.querySelector('[data-a="undo"]').disabled = hist.length < 2;
        root.querySelector('[data-a="redo"]').disabled = !fut.length;
      }
      function restore(s) {
        design = JSON.parse(s);
        if (sel && !find(sel)) sel = null;
        if (!sel && sheet === 'element') sheet = 'tools';
        drawCanvas();
        drawSheet();
        updateTop();
      }
      var typingTimer = null;
      function commitSoon() { clearTimeout(typingTimer); typingTimer = setTimeout(commit, 450); }

      // ----- adding things
      function visibleY(h) {
        var top = Math.max(0, (stage.scrollTop - wrap.offsetTop + 40) / scale);
        return clamp(top + 20, 0, Math.max(0, design.h - h));
      }
      function add(el) {
        el.id = uid();
        el.rot = el.rot || 0;
        el.opacity = el.opacity == null ? 1 : el.opacity;
        el.target = el.target || '';
        design.els.push(el);
        sel = el.id;
        sheet = 'element';
        drawCanvas();
        drawSheet();
        commit();
      }
      function addText() {
        add({ kind: 'text', text: 'Your text', font: 'Montserrat', size: 30, weight: '900', color: '#FFD45E', align: 'center', lineHeight: 1.2, shadow: true, stroke: null, strokeWidth: 0, x: 30, y: visibleY(40), w: 300, h: 40 });
        setTimeout(function () { var t = sheetEl.querySelector('[data-p="text"]'); if (t) { t.focus(); t.select(); } }, 60);
      }
      function addPicture(pic) {
        var w = 300, h = Math.round(300 * pic.height / pic.width);
        if (pic.localUrl) local[pic.id] = pic.localUrl;
        add({ kind: 'image', imageId: pic.id, fit: 'cover', radius: 0, x: 30, y: visibleY(h), w: w, h: h });
      }
      function addSticker(name) {
        var key = 'st:' + name;
        var place = function (img) {
          var w = 130, h = img ? Math.round(130 * img.naturalHeight / img.naturalWidth) : 130;
          add({ kind: 'image', sticker: name, fit: 'contain', radius: 0, x: (W - w) / 2, y: visibleY(h), w: w, h: h });
        };
        if (pics[key]) return place(pics[key]);
        busy('Adding the sticker…');
        loadImage(srcOfKey(key)).then(function (img) { busy(null); if (img) pics[key] = img; place(img); });
      }
      function addButton(id) {
        var preset = (BUTTONS.find(function (b) { return b[0] === id; }) || BUTTONS[0])[2];
        var el = Object.assign({ kind: 'button', label: 'DEPOSIT NOW', tone: 'red', style: 'glossy', textColor: '', radius: 999, w: 250, h: 56, target: '', shadow: true }, JSON.parse(JSON.stringify(preset)));
        el.x = (W - el.w) / 2;
        el.y = visibleY(el.h);
        add(el);
        // a link button: straight to where the link goes
        if (el.target === 'url:') setTimeout(function () { var u = sheetEl.querySelector('[data-url]'); if (u) u.focus(); }, 80);
      }
      var SHAPES = {
        rect: { shape: 'rect', fill: '#4A0812', radius: 0, border: '#F0B93D', borderWidth: 2, w: 320, h: 160 },
        round: { shape: 'rect', fill: '#2C0F55', radius: 24, border: '#F0B93D', borderWidth: 2, w: 320, h: 160 },
        circle: { shape: 'circle', fill: '#F0B93D', w: 120, h: 120 },
        star: { shape: 'star', grad: 'gold', points: 5, w: 120, h: 116, shadow: true },
        burst: { shape: 'burst', grad: 'ruby', points: 16, border: '#FFD45E', borderWidth: 3, w: 130, h: 130, shadow: true },
        triangle: { shape: 'triangle', fill: '#F0B93D', w: 120, h: 104 },
        heart: { shape: 'heart', grad: 'ruby', w: 120, h: 110, shadow: true },
        ribbon: { shape: 'ribbon', grad: 'ruby', w: 300, h: 54, shadow: true },
        line: { shape: 'rect', fill: '#F0B93D', radius: 2, w: 280, h: 4 },
      };
      function addShape(kind) {
        var s = JSON.parse(JSON.stringify(SHAPES[kind] || SHAPES.rect));
        var el = Object.assign({ kind: 'shape', fill: '#E3162C', radius: 0, border: null, borderWidth: 0 }, s);
        el.x = (W - el.w) / 2;
        el.y = visibleY(el.h);
        add(el);
      }

      // ----- the sheet under the canvas
      function swatches(prop, value, withNone) {
        return '<div class="de-row">' + (withNone ? '<button type="button" class="de-sw none' + (!value || value === 'transparent' ? ' on' : '') + '" data-set="' + prop + '" data-v="" title="None"></button>' : '') +
          COLORS.map(function (c) { return '<button type="button" class="de-sw' + (String(value).toLowerCase() === c.toLowerCase() ? ' on' : '') + '" style="background:' + c + ';" data-set="' + prop + '" data-v="' + c + '"></button>'; }).join('') +
          '<input type="color" data-color="' + prop + '" value="' + (/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#ffffff') + '" style="width:34px;height:30px;padding:0;border:none;background:none;" title="Any colour" /></div>';
      }
      function chips(prop, items, value) {
        return '<div class="de-row">' + items.map(function (c) { return '<button type="button" class="de-chip' + (String(value) === String(c[0]) ? ' on' : '') + '" data-set="' + prop + '" data-v="' + c[0] + '">' + (c[2] || '') + esc(c[1]) + '</button>'; }).join('') + '</div>';
      }
      function gradChips(prop, value) {
        return chips(prop, GRAD_CHOICES.map(function (g) {
          var c = GRADS[g[0]];
          return [g[0], g[1], c ? '<span class="gr" style="background:linear-gradient(' + c[0] + ',' + c[1] + ' 42%,' + c[2] + ' 58%,' + c[3] + ');"></span>' : ''];
        }), value || '');
      }
      function slider(prop, label, value, min, max, step) {
        return '<div class="de-row"><label>' + esc(label) + '</label><input type="range" data-range="' + prop + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + value + '" /><span data-show="' + prop + '" style="min-width:34px;text-align:right;font-size:12px;">' + value + '</span></div>';
      }
      function onOff(prop, value, onLabel, offLabel) { return chips(prop, [['true', onLabel], ['false', offLabel]], String(!!value)); }
      var URL_HINTS = { telegram: 'https://t.me/your_channel', whatsapp: 'https://wa.me/91XXXXXXXXXX', globe: 'https://your-website.com' };
      function linkHint(el) { return URL_HINTS[el.icon] || 'https://t.me/your_channel'; }
      function linkStatus(el) {
        var raw = (el.target || '').slice(4);
        if (!raw.trim()) return ['bad', 'Paste the link above, for example ' + linkHint(el)];
        var n = normUrl(raw);
        return validUrl(n) ? ['ok', '\u2713 Opens ' + n] : ['bad', '\u2717 Not a full link yet. It should look like ' + linkHint(el)];
      }
      // what a tap opens: nothing, a link (Telegram, WhatsApp, a website: pasted), or a page of the app, a game, one of the admin's pages
      function linkHtml(el) {
        var value = el.target || '';
        var isUrl = value.indexOf('url:') === 0;
        var o = opts.targetOptionsHtml(isUrl ? '' : value);
        o = o.replace('<option value="">Opens: nothing</option>', '<option value="">Opens nothing</option><option value="' + PW_URL + '"' + (isUrl ? ' selected' : '') + '>\ud83c\udf10 A link: Telegram, WhatsApp, a website\u2026</option>');
        var st = isUrl ? linkStatus(el) : null;
        return '<div class="de-link"><div class="de-lbl" style="margin-top:0;">\ud83d\udd17 When tapped, open</div><select data-target>' + o + '</select>' +
          (isUrl ? '<input type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" data-url placeholder="' + esc(linkHint(el)) + '" value="' + esc(value.slice(4)) + '" style="margin-top:6px;" />' +
            '<div class="de-linkst ' + st[0] + '">' + esc(st[1]) + '</div>' : '') + '</div>';
      }
      function showLinkStatus(el) {
        var d = sheetEl.querySelector('.de-linkst');
        if (!d) return;
        var st = linkStatus(el);
        d.className = 'de-linkst ' + st[0];
        d.textContent = st[1];
      }
      function nameOf(el) {
        if (el.kind === 'text') return 'Text: ' + String(el.text || '').split('\n')[0].slice(0, 24);
        if (el.kind === 'button') return 'Button: ' + (el.label || '');
        if (el.kind === 'image') return el.sticker ? 'Sticker: ' + ((STICKERS.find(function (s) { return s[0] === el.sticker; }) || [0, el.sticker])[1]) : 'Picture';
        return { circle: 'Circle', star: 'Star', burst: 'Burst', triangle: 'Triangle', heart: 'Heart', ribbon: 'Ribbon' }[el.shape] || 'Box';
      }
      var SHAPE_ICONS = {
        rect: '<svg width="30" height="22"><rect x="2" y="3" width="26" height="16" fill="#F0B93D"/></svg>',
        round: '<svg width="30" height="22"><rect x="2" y="3" width="26" height="16" rx="6" fill="#F0B93D"/></svg>',
        circle: '<svg width="30" height="22"><circle cx="15" cy="11" r="9" fill="#F0B93D"/></svg>',
        star: '<svg width="30" height="22"><polygon points="15,1 18,8 26,8 20,13 22,21 15,16 8,21 10,13 4,8 12,8" fill="#F0B93D"/></svg>',
        burst: '<svg width="30" height="22"><polygon points="15,1 17,5 21,2 21,7 26,6 24,10 28,12 24,14 26,18 21,17 21,21 17,18 15,22 13,18 9,21 9,17 4,18 6,14 2,12 6,10 4,6 9,7 9,2 13,5" fill="#F0B93D"/></svg>',
        triangle: '<svg width="30" height="22"><polygon points="15,2 27,20 3,20" fill="#F0B93D"/></svg>',
        heart: '<svg width="30" height="22"><path d="M15 6 C15 1 6 0 6 7 C6 12 12 16 15 20 C18 16 24 12 24 7 C24 0 15 1 15 6Z" fill="#F0B93D"/></svg>',
        ribbon: '<svg width="30" height="22"><polygon points="1,5 29,5 25,11 29,17 1,17 5,11" fill="#F0B93D"/></svg>',
        line: '<svg width="30" height="22"><rect x="2" y="10" width="26" height="3" rx="1" fill="#F0B93D"/></svg>',
      };
      function bgThumbs() {
        return '<div class="de-grid">' + BG_PRESETS.map(function (p) {
          return '<button type="button" class="de-thumb' + (design.bg.preset === p[0] ? ' on' : '') + '" data-a="bgPreset:' + p[0] + '"><canvas data-bgthumb="' + p[0] + '" width="64" height="100" style="width:56px;height:88px;"></canvas>' + esc(p[1]) + '</button>';
        }).join('') + '</div>';
      }
      function paintBgThumbs() {
        sheetEl.querySelectorAll('[data-bgthumb]').forEach(function (c) {
          var p = BG_PRESETS.find(function (x) { return x[0] === c.getAttribute('data-bgthumb'); });
          if (!p) return;
          drawBackground(c.getContext('2d'), { h: 640, bg: Object.assign({}, BG_BASE, p[2]) }, 64 / W, {});
        });
      }
      function paintTemplateThumbs() {
        sheetEl.querySelectorAll('[data-tthumb]').forEach(function (c) {
          var t = TEMPLATES.find(function (x) { return x[0] === c.getAttribute('data-tthumb'); });
          if (!t) return;
          var d = t[2]();
          var keys = {};
          var fonts = { '900 40px Montserrat': 1 };
          d.els.forEach(function (e) {
            if (e.kind === 'image') keys[picKey(e)] = 1;
            if (e.kind === 'text') fonts[fontCss(e, 1).replace(/[\d.]+px/, '40px')] = 1;
          });
          // its fonts and stickers first, so the small picture shows the design as it is
          var loads = Object.keys(keys).map(function (k) { return pics[k] ? null : loadImage(srcOfKey(k)).then(function (img) { if (img) pics[k] = img; }); });
          if (document.fonts && document.fonts.load) Object.keys(fonts).forEach(function (f) { loads.push(document.fonts.load(f).catch(function () {})); });
          Promise.all(loads).then(function () {
            var s = c.width / W;
            c.height = Math.round(d.h * s);
            var g = c.getContext('2d');
            var cv = renderDesign(d, s, opts, pics);
            g.drawImage(cv, 0, 0);
          });
        });
      }
      function drawSheet() {
        var el = sel && find(sel);
        if (sheet === 'element' && !el) sheet = 'tools';
        var h = '';
        var bg = design.bg;
        var doneBtn = '<button class="de-btn" data-a="sheet:tools">&#10003; Done</button>';
        if (sheet === 'tools') {
          h = '<div class="de-tools">' +
            '<button class="de-tool" data-a="addText"><b>T</b>Text</button>' +
            '<button class="de-tool" data-a="addPicture"><b>&#128444;</b>Picture</button>' +
            '<button class="de-tool" data-a="sheet:stickers"><b>&#127873;</b>Stickers</button>' +
            '<button class="de-tool" data-a="sheet:buttons"><b>&#9654;</b>Buttons</button>' +
            '<button class="de-tool" data-a="sheet:shapes"><b>&#9733;</b>Shapes</button>' +
            (opts.bannerPicture ? '<button class="de-tool" data-a="addBanner"><b>&#127915;</b>Banner picture</button>' : '') +
            '<button class="de-tool" data-a="sheet:background"><b>&#127912;</b>Background</button>' +
            '<button class="de-tool" data-a="sheet:templates"><b>&#10024;</b>Ready designs</button>' +
            '<button class="de-tool" data-a="sheet:height"><b>&#8597;</b>Page height</button>' +
            '<button class="de-tool" data-a="sheet:layers"><b>&#9776;</b>Layers</button>' +
            '</div><div class="de-hint">Tap a part of the page to choose it and change it, then drag it to move it: the round handles resize it, the top one turns it.</div>';
        } else if (sheet === 'stickers') {
          h = '<div class="de-head"><span class="n">STICKERS</span>' + doneBtn + '</div><div class="de-grid">' +
            STICKERS.map(function (s) { return '<button type="button" class="de-thumb" data-a="sticker:' + s[0] + '"><img src="' + STICKER_URL + s[0] + '.webp" alt="" loading="lazy" />' + esc(s[1]) + '</button>'; }).join('') +
            '</div><div class="de-hint">Tap one to put it on the page. Your own pictures: the Picture tool.</div>';
        } else if (sheet === 'buttons') {
          h = '<div class="de-head"><span class="n">BUTTONS</span>' + doneBtn + '</div><div class="de-grid" style="grid-template-columns:repeat(auto-fill,minmax(104px,1fr));">' +
            BUTTONS.map(function (b) { return '<button type="button" class="de-thumb" data-a="button:' + b[0] + '"><canvas data-btnthumb="' + b[0] + '" width="200" height="74" style="width:100px;height:37px;border-radius:0;"></canvas>' + esc(b[1]) + '</button>'; }).join('') +
            '</div><div class="de-hint">Tap one to put it on the page, then choose what it opens: paste a link (Telegram, WhatsApp, a website) or pick a page of the app. Its words, look, colour and icon can all be changed.</div>';
        } else if (sheet === 'shapes') {
          h = '<div class="de-head"><span class="n">SHAPES</span>' + doneBtn + '</div><div class="de-grid">' +
            [['rect', 'Box'], ['round', 'Round box'], ['circle', 'Circle'], ['star', 'Star'], ['burst', 'Burst'], ['triangle', 'Triangle'], ['heart', 'Heart'], ['ribbon', 'Ribbon'], ['line', 'Line']]
              .map(function (s) { return '<button type="button" class="de-thumb" data-a="shape:' + s[0] + '">' + SHAPE_ICONS[s[0]] + esc(s[1]) + '</button>'; }).join('') +
            '</div><div class="de-hint">Tip: put a text on a burst or a ribbon for a badge ("NEW", "HOT", "LIMITED TIME").</div>';
        } else if (sheet === 'templates') {
          h = '<div class="de-head"><span class="n">READY DESIGNS</span>' + doneBtn + '</div><div class="de-grid" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr));">' +
            TEMPLATES.map(function (t) { return '<button type="button" class="de-thumb" data-a="template:' + t[0] + '"><canvas data-tthumb="' + t[0] + '" width="96" height="170" style="width:86px;"></canvas>' + esc(t[1]) + '</button>'; }).join('') +
            '</div><div class="de-hint">Starts your page from a ready design (it replaces what is on the page now). Then change every word, picture and colour.</div>';
        } else if (sheet === 'background') {
          h = '<div class="de-head"><span class="n">BACKGROUND</span>' + doneBtn + '</div>' +
            '<div class="de-lbl">Ready backgrounds (one tap; then change anything below)</div>' + bgThumbs() +
            '<div class="de-sec">COLOURS</div>' +
            '<div class="de-lbl">Colour (the top, or the middle of a glow)</div>' + swatches('bg.color', bg.color) +
            '<div class="de-lbl">Fades into (the bottom, or the edges of a glow)</div>' + swatches('bg.color2', bg.color2, true) +
            (bg.color2 ? '<div class="de-lbl">A colour in between (optional)</div>' + swatches('bg.color3', bg.color3, true) +
              chips('bg.dir', [['down', 'Top to bottom'], ['diag', 'Diagonal'], ['glow', 'Glow'], ['flat', 'One colour']], bg.dir || 'down') +
              (bg.dir === 'glow' ? slider('bg.glowY', 'Glow at', num(bg.glowY, 0.3), 0, 1, 0.05) : '') : '') +
            '<div class="de-sec">EFFECTS</div>' +
            slider('bg.rays', 'Light rays', num(bg.rays, 0), 0, 1, 0.05) +
            slider('bg.sparkles', 'Sparkles', num(bg.sparkles, 0), 0, 1, 0.05) +
            slider('bg.bokeh', 'Glow lights', num(bg.bokeh, 0), 0, 1, 0.05) +
            slider('bg.vignette', 'Dark corners', num(bg.vignette, 0), 0, 1, 0.05) +
            '<div class="de-lbl">Pattern</div>' + chips('bg.pattern', [['none', 'None'], ['diamonds', 'Diamonds'], ['stripes', 'Stripes'], ['dots', 'Dots'], ['grid', 'Grid']], bg.pattern || 'none') +
            (bg.pattern && bg.pattern !== 'none' ? slider('bg.patternAlpha', 'Pattern', num(bg.patternAlpha, 0.15), 0.02, 0.6, 0.02) : '') +
            '<div class="de-lbl">Colour of the effects</div>' + swatches('bg.fxColor', bg.fxColor) +
            '<div class="de-row"><button class="de-btn" data-a="bgShuffle">&#127922; Move the sparkles and lights</button></div>' +
            '<div class="de-sec">YOUR OWN PICTURE</div>' +
            '<div class="de-row"><button class="de-btn" data-a="bgPicture">' + (bg.imageId ? 'Change picture' : '+ Picture from the phone') + '</button>' + (bg.imageId ? '<button class="de-btn bad" data-a="bgRemove">Remove</button>' : '') + '</div>' +
            (bg.imageId ? chips('bg.fit', [['cover', 'Fill the page'], ['width', 'Full width, at the top']], bg.fit || 'cover') +
              slider('bg.shade', 'Darken', num(bg.shade, 0), 0, 0.85, 0.05) + slider('bg.blur', 'Soften', num(bg.blur, 0), 0, 20, 1) : '<div class="de-hint" style="text-align:left;">Your picture goes behind everything; the effects above shine over it.</div>');
        } else if (sheet === 'height') {
          h = '<div class="de-head"><span class="n">PAGE HEIGHT</span>' + doneBtn + '</div>' +
            slider('h', 'Height', design.h, MIN_H, MAX_H, 10) +
            '<div class="de-row"><button class="de-btn" data-a="h:-640">&minus; 1 screen</button><button class="de-btn" data-a="h:640">+ 1 screen</button><button class="de-btn" data-a="h:fit">Fit to what is on it</button></div>' +
            '<div class="de-hint">One phone screen is about 640. You can also drag the bar under the page.</div>';
        } else if (sheet === 'layers') {
          h = '<div class="de-head"><span class="n">LAYERS (front first)</span>' + doneBtn + '</div>' +
            (design.els.length ? design.els.slice().reverse().map(function (x) {
              return '<div class="de-layer' + (x.id === sel ? ' on' : '') + '" data-layer="' + x.id + '"><span class="nm">' + (x.locked ? '&#128274; ' : '') + esc(nameOf(x)) + '</span>' +
                '<button class="de-btn" data-a="fwd" data-id="' + x.id + '">&uarr;</button><button class="de-btn" data-a="back" data-id="' + x.id + '">&darr;</button></div>';
            }).join('') : '<div class="de-hint">Nothing on the page yet.</div>');
        } else if (el) {
          h = '<div class="de-head"><span class="n">' + esc(nameOf(el).split(':')[0].toUpperCase()) + '</span>' +
            '<button class="de-btn" data-a="dup" title="Duplicate">&#10697;</button><button class="de-btn" data-a="fwd" data-id="' + el.id + '" title="Bring forward">&uarr;</button>' +
            '<button class="de-btn" data-a="back" data-id="' + el.id + '" title="Send back">&darr;</button>' +
            '<button class="de-btn' + (el.locked ? ' on' : '') + '" data-a="lock" title="Lock">' + (el.locked ? '&#128274;' : '&#128275;') + '</button>' +
            '<button class="de-btn bad" data-a="del" title="Delete">&#128465;</button>' +
            '<button class="de-btn go" data-a="deselect">&#10003;</button></div>' +
            (el.locked ? '<div class="de-hint" style="text-align:left;margin-bottom:6px;">Locked: it can\'t be moved or resized by a finger. Tap &#128274; to unlock.</div>' : '');
          if (el.kind === 'text') {
            h += '<textarea data-p="text" placeholder="Write here">' + esc(el.text) + '</textarea>' +
              '<div class="de-lbl">Font</div><div class="de-row"><select data-sel="font">' + FONTS.map(function (f) { return '<option value="' + esc(f[0]) + '"' + (f[0] === el.font ? ' selected' : '') + ' style="font-family:\'' + f[0] + '\'">' + esc(f[0]) + (f[2] ? ' (' + f[2] + ')' : '') + '</option>'; }).join('') + '</select></div>' +
              slider('size', 'Size', el.size, 8, 160, 1) +
              '<div class="de-lbl">Style</div>' + gradChips('grad', el.grad) +
              (!el.grad ? '<div class="de-lbl">Colour</div>' + swatches('color', el.color) : '') +
              chips('weight', [['400', 'Normal'], ['700', 'Bold'], ['900', 'Extra bold']], el.weight) +
              chips('align', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], el.align) +
              '<div class="de-row">' + chips('italic', [['true', 'Italic'], ['false', 'Upright']], String(!!el.italic)).replace(/^<div class="de-row">|<\/div>$/g, '') + chips('upper', [['true', 'ALL CAPS'], ['false', 'As written']], String(!!el.upper)).replace(/^<div class="de-row">|<\/div>$/g, '') + '</div>' +
              slider('spacing', 'Letter gap', num(el.spacing, 0), -2, 20, 0.5) +
              slider('lineHeight', 'Line gap', num(el.lineHeight, 1.2), 0.8, 2.5, 0.05) +
              '<div class="de-lbl">Outline</div>' + swatches('stroke', el.stroke, true) + (el.stroke ? slider('strokeWidth', 'Outline', num(el.strokeWidth, 0), 0, 10, 0.5) : '') +
              '<div class="de-lbl">Label behind the words</div>' + swatches('label', el.label, true) +
              (el.label ? slider('labelRadius', 'Corners', num(el.labelRadius, 8), 0, 60, 1) + slider('labelPad', 'Space round', num(el.labelPad, 6), 0, 40, 1) : '');
          } else if (el.kind === 'image') {
            h += '<div class="de-row">' + (el.sticker ? '' : '<button class="de-btn" data-a="replacePic">Change picture</button><button class="de-btn" data-a="cutout">&#9986; Remove background</button>') + '</div>' +
              (el.sticker ? '' : '<div class="de-hint" style="text-align:left;">Remove background: for a picture on a plain background (black, white or one colour).</div>') +
              chips('fit', [['cover', 'Fill the box'], ['contain', 'Show all of it']], el.fit || 'cover') +
              '<div class="de-row">' + chips('flipX', [['true', '\u2194 Flipped'], ['false', '\u2194 As is']], String(!!el.flipX)).replace(/^<div class="de-row">|<\/div>$/g, '') + chips('flipY', [['true', '\u2195 Upside down'], ['false', '\u2195 As is']], String(!!el.flipY)).replace(/^<div class="de-row">|<\/div>$/g, '') + '</div>' +
              slider('radius', 'Corners', num(el.radius, 0), 0, 200, 1) +
              '<div class="de-lbl">Border</div>' + swatches('border', el.border, true) + (el.border ? slider('borderWidth', 'Border', num(el.borderWidth, 0), 0, 20, 0.5) : '') +
              slider('bright', 'Brightness', num(el.bright, 1), 0.3, 2, 0.05) +
              slider('contrast', 'Contrast', num(el.contrast, 1), 0.3, 2, 0.05) +
              slider('sat', 'Colour', num(el.sat, 1), 0, 2.5, 0.05);
          } else if (el.kind === 'button') {
            var bstyle = el.style || 'glossy';
            h += linkHtml(el) +
              '<div class="de-lbl">Button words</div><input type="text" data-p="label" maxlength="30" value="' + esc(el.label) + '" placeholder="Button words (empty: only the icon)" />' +
              '<div class="de-lbl">Look</div>' + chips('style', [['glossy', 'Glossy'], ['flat', 'Flat'], ['outline', 'Outline'], ['neon', 'Neon'], ['metal', 'Metal']], bstyle) +
              (bstyle === 'glossy' ? '<div class="de-lbl">Colour</div>' + chips('tone', TONE_CHOICES, el.tone || 'red') :
                bstyle === 'metal' ? '<div class="de-lbl">Metal</div>' + gradChips('grad', el.grad || 'gold').replace(/<button[^>]*data-v=""[^>]*>[\s\S]*?<\/button>/, '') :
                  '<div class="de-lbl">Colour</div>' + swatches('fill', el.fill)) +
              (bstyle === 'flat' ? '<div class="de-lbl">Border</div>' + swatches('border', el.border, true) + (el.border ? slider('borderWidth', 'Border', num(el.borderWidth, 2), 0.5, 8, 0.5) : '') : '') +
              (bstyle === 'outline' || bstyle === 'neon' ? slider('borderWidth', 'Line', num(el.borderWidth, 0) || 2.5, 1, 8, 0.5) : '') +
              '<div class="de-lbl">Icon</div>' + chips('icon', ICON_CHOICES.map(function (ic) { return [ic[0], ic[1], ic[0] ? '<canvas data-iconthumb="' + ic[0] + '" width="32" height="32" style="width:16px;height:16px;vertical-align:-3px;margin-right:4px;"></canvas>' : '']; }), el.icon || '') +
              '<div class="de-lbl">Words\u2019 colour (none: automatic)</div>' + swatches('textColor', el.textColor, true) +
              '<div class="de-lbl">Font</div><div class="de-row"><select data-sel="font">' + FONTS.map(function (f) { return '<option value="' + esc(f[0]) + '"' + (f[0] === (el.font || 'Montserrat') ? ' selected' : '') + ' style="font-family:\'' + f[0] + '\'">' + esc(f[0]) + (f[2] ? ' (' + f[2] + ')' : '') + '</option>'; }).join('') + '</select></div>' +
              slider('radius', 'Corners', el.radius == null ? 999 : Math.min(el.radius, 60), 0, 60, 1);
          } else if (el.kind === 'shape') {
            h += '<div class="de-lbl">Shape</div>' + chips('shape', [['rect', 'Box'], ['circle', 'Circle'], ['star', 'Star'], ['burst', 'Burst'], ['triangle', 'Triangle'], ['heart', 'Heart'], ['ribbon', 'Ribbon']], el.shape || 'rect') +
              (el.shape === 'star' || el.shape === 'burst' ? slider('points', 'Points', Math.round(num(el.points, el.shape === 'star' ? 5 : 16)), 3, 32, 1) : '') +
              '<div class="de-lbl">Fill style</div>' + gradChips('grad', el.grad) +
              (!el.grad ? '<div class="de-lbl">Fill</div>' + swatches('fill', el.fill, true) : '') +
              '<div class="de-lbl">Border</div>' + swatches('border', el.border, true) + slider('borderWidth', 'Border', num(el.borderWidth, 0), 0, 20, 0.5) +
              (!el.shape || el.shape === 'rect' ? slider('radius', 'Corners', num(el.radius, 0), 0, 200, 1) : '');
          }
          h += '<div class="de-sec">FOR ALL</div>' +
            '<div class="de-lbl">Place on the page</div><div class="de-row"><button class="de-btn" data-a="align:left">&#8676; Left</button><button class="de-btn" data-a="align:center">&#8596; Centre</button><button class="de-btn" data-a="align:right">Right &#8677;</button></div>' +
            '<div class="de-lbl">Shadow</div>' + onOff('shadow', el.shadow, 'Shadow on', 'No shadow') +
            '<div class="de-lbl">Glow</div>' + swatches('glow', el.glow, true) + (el.glow ? slider('glowSize', 'Glow', num(el.glowSize, 14), 2, 60, 1) : '') +
            slider('opacity', 'See-through', Math.round((el.opacity == null ? 1 : el.opacity) * 100) / 100, 0.1, 1, 0.05) +
            (el.kind === 'button' ? '' : linkHtml(el)) +
            '<div class="de-lbl">Exact place and size</div><div class="de-num">' +
            [['x', 'Left'], ['y', 'Top'], ['w', 'Width'], ['h', 'Height'], ['rot', 'Turn°']].map(function (k) {
              return '<div>' + k[1] + '<input type="number" data-num="' + k[0] + '" value="' + Math.round(el[k[0]] || 0) + '"' + (el.kind === 'text' && k[0] === 'h' ? ' disabled' : '') + ' /></div>';
            }).join('') + '</div>';
        }
        sheetEl.innerHTML = h;
        if (sheet === 'background') paintBgThumbs();
        if (sheet === 'buttons') {
          sheetEl.querySelectorAll('[data-btnthumb]').forEach(function (c) {
            var b = BUTTONS.find(function (x) { return x[0] === c.getAttribute('data-btnthumb'); });
            var el = Object.assign({ kind: 'button', label: 'DEPOSIT NOW', tone: 'red', style: 'glossy', radius: 999, w: 250, h: 56 }, b[2]);
            var k = Math.min((c.width - 8) / el.w, (c.height - 8) / el.h);
            var g = c.getContext('2d');
            g.translate((c.width - el.w * k) / 2, (c.height - el.h * k) / 2);
            drawButton(g, el, k);
          });
        }
        sheetEl.querySelectorAll('[data-iconthumb]').forEach(function (c) { drawIcon(c.getContext('2d'), c.getAttribute('data-iconthumb'), c.width / 2, c.height / 2, c.width * 0.9, '#F4F6F5'); });
        if (sheet === 'templates') paintTemplateThumbs();
      }

      // ----- the sheet's controls
      var NUM_PROPS = ['size', 'radius', 'strokeWidth', 'lineHeight', 'opacity', 'borderWidth', 'spacing', 'glowSize', 'labelRadius', 'labelPad', 'bright', 'contrast', 'sat', 'points'];
      var NULL_STRINGS = ['icon'];
      var BOOL_PROPS = ['shadow', 'italic', 'upper', 'flipX', 'flipY'];
      var NULL_COLORS = ['stroke', 'textColor', 'border', 'glow', 'label'];
      function setProp(el, prop, v) {
        if (prop.indexOf('bg.') === 0) {
          var k = prop.slice(3);
          if (['shade', 'blur', 'glowY', 'rays', 'sparkles', 'bokeh', 'vignette', 'patternAlpha', 'seed'].indexOf(k) >= 0) design.bg[k] = Number(v);
          else if (k === 'color2' || k === 'color3') design.bg[k] = v || null;
          else design.bg[k] = v;
          if (k === 'color' && !v) design.bg.color = '#170709';
          if (k === 'color2' && !v) design.bg.color3 = null;
          if (k === 'color2' && v && (!design.bg.dir || design.bg.dir === 'flat')) design.bg.dir = 'down';
          design.bg.preset = null;
          canvas.style.background = design.bg.color || '#170709';
          drawBg();
          return;
        }
        if (prop === 'h') { design.h = clamp(Math.round(Number(v)), MIN_H, MAX_H); drawCanvas(); return; }
        if (!el) return;
        if (NUM_PROPS.indexOf(prop) >= 0) el[prop] = Number(v);
        else if (BOOL_PROPS.indexOf(prop) >= 0) el[prop] = v === 'true';
        else if (NULL_COLORS.indexOf(prop) >= 0) el[prop] = v || null;
        else if (prop === 'fill') el.fill = v || 'transparent';
        else if (prop === 'grad') el.grad = v || null;
        else if (NULL_STRINGS.indexOf(prop) >= 0) el[prop] = v || null;
        else el[prop] = v;
        // a button's new look starts from its colour
        if (prop === 'style' && (v === 'flat' || v === 'outline' || v === 'neon') && (!el.fill || el.fill === 'transparent')) el.fill = (TONES[el.tone] || TONES.red)[1];
        if (prop === 'style' && v === 'metal' && !GRADS[el.grad]) el.grad = 'gold';
        if (prop === 'stroke' && v && !el.strokeWidth) el.strokeWidth = 1.5;
        if (prop === 'glow' && v && !el.glowSize) el.glowSize = 14;
        if (prop === 'border' && v && !el.borderWidth) el.borderWidth = el.kind === 'image' ? 3 : 2;
        if (prop === 'shape' && (v === 'star' || v === 'burst')) el.points = v === 'star' ? 5 : 16;
        if (prop === 'font' && document.fonts && document.fonts.load) document.fonts.load(el.kind === 'button' ? buttonFontCss(el, 40) : fontCss(el, 1).replace(/[\d.]+px/, '40px')).then(function () { if (root.isConnected) redrawEl(el); }).catch(function () {});
        redrawEl(el);
      }
      sheetEl.addEventListener('click', function (ev) {
        var b = ev.target.closest('button');
        if (!b) {
          var layer = ev.target.closest('[data-layer]');
          if (layer) { sel = layer.getAttribute('data-layer'); sheet = 'element'; drawSel(); drawSheet(); }
          return;
        }
        var el = sel && find(sel);
        if (b.hasAttribute('data-set')) {
          setProp(el, b.getAttribute('data-set'), b.getAttribute('data-v'));
          commit();
          drawSheet();
          return;
        }
        var a = b.getAttribute('data-a');
        if (a) action(a, b);
      });
      sheetEl.addEventListener('input', function (ev) {
        var t = ev.target;
        var el = sel && find(sel);
        if (t.hasAttribute('data-p') && el) { el[t.getAttribute('data-p')] = t.value; redrawEl(el); commitSoon(); return; }
        if (t.hasAttribute('data-range')) {
          var p = t.getAttribute('data-range');
          setProp(el, p, t.value);
          var show = sheetEl.querySelector('[data-show="' + p + '"]');
          if (show) show.textContent = t.value;
          commitSoon();
          return;
        }
        if (t.hasAttribute('data-color')) { setProp(el, t.getAttribute('data-color'), t.value); commitSoon(); return; }
        if (t.hasAttribute('data-url') && el) { el.target = 'url:' + t.value.trim(); showLinkStatus(el); commitSoon(); return; }
        if (t.hasAttribute('data-num') && el) {
          var k = t.getAttribute('data-num');
          var n = Number(t.value);
          if (!isFinite(n)) return;
          if (k === 'w') el.w = clamp(n, 8, 2000); else if (k === 'h') el.h = clamp(n, 8, 8000); else el[k] = n;
          redrawEl(el);
          commitSoon();
        }
      });
      sheetEl.addEventListener('change', function (ev) {
        var t = ev.target;
        var el = sel && find(sel);
        if (t.hasAttribute('data-sel') && el) { setProp(el, t.getAttribute('data-sel'), t.value); commit(); return; }
        if (t.hasAttribute('data-target') && el) {
          el.target = t.value === PW_URL ? 'url:' : t.value;
          commit();
          drawSheet();
          if (t.value === PW_URL) { var u = sheetEl.querySelector('[data-url]'); if (u) u.focus(); }
        }
        if (t.hasAttribute('data-url') && el) {
          var n = normUrl(t.value);
          el.target = 'url:' + n;
          t.value = n;
          showLinkStatus(el);
          commit();
        }
        if (t.hasAttribute('data-range') || t.hasAttribute('data-color')) { commit(); drawSheet(); }
      });

      function pickPicture() {
        return Promise.resolve(opts.choosePicture()).then(function (file) {
          if (!file) return null;
          busy('Adding the picture…');
          return opts.uploadPicture(file);
        });
      }
      function action(a, b) {
        var el = sel && find(sel);
        if (a === 'close') return close(false);
        if (a === 'save') return save();
        if (a === 'undo' && hist.length > 1) { fut.push(hist.pop()); return restore(hist[hist.length - 1]); }
        if (a === 'redo' && fut.length) { var s = fut.pop(); hist.push(s); return restore(s); }
        if (a.indexOf('sheet:') === 0) { sheet = a.slice(6); if (sheet !== 'element') { sel = null; drawSel(); } sheetEl.scrollTop = 0; return drawSheet(); }
        if (a === 'addText') return addText();
        if (a.indexOf('button:') === 0) return addButton(a.slice(7));
        if (a.indexOf('shape:') === 0) return addShape(a.slice(6));
        if (a.indexOf('sticker:') === 0) return addSticker(a.slice(8));
        if (a.indexOf('template:') === 0) {
          var t = TEMPLATES.find(function (x) { return x[0] === a.slice(9); });
          if (!t) return;
          var apply = function () {
            var d = t[2]();
            d.els.forEach(function (e) { e.id = uid(); });
            design = d;
            sel = null;
            sheet = 'tools';
            drawCanvas();
            drawSheet();
            commit();
            stage.scrollTop = 0;
          };
          return design.els.length ? dialog('Start from the ready design "' + t[1] + '"? It replaces what is on the page now (Undo brings it back).', true).then(function (ok) { if (ok) apply(); }) : apply();
        }
        if (a.indexOf('bgPreset:') === 0) {
          var p = BG_PRESETS.find(function (x) { return x[0] === a.slice(9); });
          if (!p) return;
          design.bg = Object.assign({}, BG_BASE, p[2], { preset: p[0], seed: design.bg.seed || 7 });
          canvas.style.background = design.bg.color;
          drawBg();
          commit();
          return drawSheet();
        }
        if (a === 'bgShuffle') { design.bg.seed = 1 + Math.floor(Math.random() * 99999); drawBg(); commit(); return; }
        if (a === 'addPicture' || a === 'replacePic' || a === 'bgPicture' || a === 'addBanner') {
          var got = a === 'addBanner' ? (busy('Adding the banner picture…'), Promise.resolve(opts.bannerPicture())) : pickPicture();
          return got.then(function (pic) {
            busy(null);
            if (!pic) return;
            if (pic.localUrl) local[pic.id] = pic.localUrl;
            if (a === 'bgPicture') { design.bg.imageId = pic.id; design.bg.fit = design.bg.fit || 'cover'; design.bg.preset = null; drawBg(); commit(); return drawSheet(); }
            if (a === 'replacePic' && el) {
              el.imageId = pic.id;
              delete el.sticker;
              el.h = Math.round(el.w * pic.height / pic.width);
              redrawEl(el); commit(); return drawSheet();
            }
            addPicture(pic);
          }).catch(function (err) { busy(null); dialog(err && err.message ? err.message : 'Could not add the picture.', false); });
        }
        if (a === 'cutout' && el && el.kind === 'image' && !el.sticker) {
          busy('Removing the background…');
          var key = picKey(el);
          return (pics[key] ? Promise.resolve(pics[key]) : loadImage(srcOfKey(key)))
            .then(function (img) {
              if (!img) throw new Error('Could not read the picture.');
              var cut = cutOut(img);
              if (!cut) throw new Error('This picture has no plain background (black, white or one colour) to remove.');
              return new Promise(function (resolve) { cut.toBlob(resolve, 'image/png'); }).then(function (blob) {
                return opts.uploadPicture(new File([blob], 'cutout.png', { type: 'image/png' }));
              });
            })
            .then(function (pic) {
              busy(null);
              if (pic.localUrl) local[pic.id] = pic.localUrl;
              var cx = el.x + el.w / 2, cy = el.y + el.h / 2;
              el.imageId = pic.id;
              el.fit = 'contain';
              el.radius = 0;
              el.h = Math.round(el.w * pic.height / pic.width);
              el.y = Math.round(cy - el.h / 2);
              el.x = Math.round(cx - el.w / 2);
              redrawEl(el); commit(); drawSheet();
            })
            .catch(function (err) { busy(null); dialog(err && err.message ? err.message : 'Could not remove the background.', false); });
        }
        if (a === 'bgRemove') { design.bg.imageId = null; drawBg(); commit(); return drawSheet(); }
        if (a.indexOf('h:') === 0) {
          var v = a.slice(2);
          if (v === 'fit') {
            var bottom = design.els.reduce(function (m, e) { return Math.max(m, e.y + e.h); }, 0);
            design.h = clamp(Math.ceil(bottom + 24), MIN_H, MAX_H);
          } else design.h = clamp(design.h + Number(v), MIN_H, MAX_H);
          drawCanvas(); commit(); return drawSheet();
        }
        if (a.indexOf('align:') === 0 && el) {
          var how = a.slice(6);
          el.x = how === 'left' ? 0 : how === 'right' ? W - el.w : (W - el.w) / 2;
          moveEl(el); commit(); return drawSheet();
        }
        if (a === 'lock' && el) { el.locked = !el.locked; drawSel(); commit(); return drawSheet(); }
        if (a === 'deselect') { sel = null; sheet = 'tools'; drawSel(); return drawSheet(); }
        if (a === 'del' && el) { design.els = design.els.filter(function (x) { return x !== el; }); sel = null; sheet = 'tools'; drawCanvas(); commit(); return drawSheet(); }
        if (a === 'dup' && el) {
          var c = JSON.parse(JSON.stringify(el));
          c.id = uid(); c.x = clamp(el.x + 14, -c.w + 20, W - 20); c.y = el.y + 14; c.locked = false;
          design.els.splice(design.els.indexOf(el) + 1, 0, c);
          sel = c.id; drawCanvas(); commit(); return drawSheet();
        }
        if (a === 'fwd' || a === 'back') {
          var x = find(b.getAttribute('data-id'));
          var i = design.els.indexOf(x), j = a === 'fwd' ? i + 1 : i - 1;
          if (i < 0 || j < 0 || j >= design.els.length) return;
          design.els.splice(i, 1);
          design.els.splice(j, 0, x);
          drawCanvas(); commit(); return drawSheet();
        }
      }
      root.querySelector('.de-top').addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) action(b.getAttribute('data-a'), b); });

      // ----- dragging: move, resize, turn, the page height
      var drag = null;
      var SNAP = 6;
      function pt(ev) {
        var r = canvas.getBoundingClientRect();
        return { x: (ev.clientX - r.left) / scale, y: (ev.clientY - r.top) / scale };
      }
      function guides(list) {
        canvas.querySelectorAll('.de-guide').forEach(function (g) { g.remove(); });
        (list || []).forEach(function (g) {
          var d = document.createElement('div');
          d.className = 'de-guide';
          d.setAttribute('style', g.v ? 'left:' + g.v * scale + 'px;top:0;bottom:0;width:1px;' : 'top:' + g.h * scale + 'px;left:0;right:0;height:1px;');
          canvas.appendChild(d);
        });
      }
      var tap = null;
      function choose(id) {
        sel = id && find(id) ? id : null;
        if (sel) sheet = 'element';
        else if (sheet === 'element') sheet = 'tools';
        drawSel();
        drawSheet();
      }
      wrap.addEventListener('pointerdown', function (ev) {
        if (ev.target.closest('[data-grip]')) return;
        var handle = ev.target.closest('.de-h');
        var node = ev.target.closest('.de-el');
        if (handle && sel) {
          var el = find(sel);
          ev.preventDefault();
          wrap.setPointerCapture(ev.pointerId);
          drag = { kind: handle.getAttribute('data-h'), el: el, start: pt(ev), orig: JSON.parse(JSON.stringify(el)), id: ev.pointerId };
          return;
        }
        var id = node ? node.getAttribute('data-id') : null;
        var chosen = id && find(id);
        if (ev.pointerType !== 'mouse' && (sel !== id || (chosen && chosen.locked))) {
          // a finger on a part that isn't chosen (or is locked), or on the empty page: a tap chooses it (or lets go), a swipe scrolls
          tap = { id: id, x: ev.clientX, y: ev.clientY, pid: ev.pointerId };
          return;
        }
        if (node) {
          ev.preventDefault();
          if (sel !== id) { sel = id; sheet = 'element'; drawSel(); drawSheet(); }
          if (chosen.locked) return;
          wrap.setPointerCapture(ev.pointerId);
          drag = { kind: 'move', el: chosen, start: pt(ev), orig: JSON.parse(JSON.stringify(chosen)), id: ev.pointerId, moved: false };
          return;
        }
        // the empty page (mouse): let go of the selection
        if (sel) { sel = null; if (sheet === 'element') sheet = 'tools'; drawSel(); drawSheet(); }
      });
      wrap.addEventListener('pointermove', function (ev) {
        if (tap && ev.pointerId === tap.pid && Math.abs(ev.clientX - tap.x) + Math.abs(ev.clientY - tap.y) > 10) tap = null;
        if (!drag || ev.pointerId !== drag.id) return;
        var p = pt(ev);
        var el = drag.el, o = drag.orig;
        var dx = p.x - drag.start.x, dy = p.y - drag.start.y;
        if (drag.kind === 'move') {
          if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 1.5) return;
          drag.moved = true;
          var nx = o.x + dx, ny = o.y + dy, g = [];
          var cx = nx + o.w / 2, cy = ny + o.h / 2;
          if (Math.abs(cx - W / 2) < SNAP) { nx = W / 2 - o.w / 2; g.push({ v: W / 2 }); }
          if (Math.abs(nx) < SNAP) { nx = 0; g.push({ v: 0.5 }); }
          if (Math.abs(nx + o.w - W) < SNAP) { nx = W - o.w; g.push({ v: W - 0.5 }); }
          if (Math.abs(cy - design.h / 2) < SNAP) { ny = design.h / 2 - o.h / 2; g.push({ h: design.h / 2 }); }
          el.x = Math.round(nx * 10) / 10;
          el.y = Math.round(ny * 10) / 10;
          guides(g);
          moveEl(el);
          return;
        }
        if (drag.kind === 'rot') {
          var c = { x: o.x + o.w / 2, y: o.y + o.h / 2 };
          var ang = (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI + 90;
          var snapTo = Math.round(ang / 45) * 45;
          if (Math.abs(ang - snapTo) < 4) ang = snapTo;
          ang = ((ang % 360) + 540) % 360 - 180;
          el.rot = Math.round(ang);
          moveEl(el);
          return;
        }
        // resize: in the part's own (turned) axes, the opposite corner / side stays where it is
        var th = ((o.rot || 0) * Math.PI) / 180, cs = Math.cos(th), sn = Math.sin(th);
        var hx = { nw: -1, ne: 1, sw: -1, se: 1, e: 1, w: -1, n: 0, s: 0 }[drag.kind];
        var hy = { nw: -1, ne: -1, sw: 1, se: 1, e: 0, w: 0, n: -1, s: 1 }[drag.kind];
        var ocx = o.x + o.w / 2, ocy = o.y + o.h / 2;
        // the anchor: opposite handle, in canvas units
        var ax = ocx + (-hx * o.w / 2) * cs - (-hy * o.h / 2) * sn;
        var ay = ocy + (-hx * o.w / 2) * sn + (-hy * o.h / 2) * cs;
        // the pointer, in the part's axes, from the anchor
        var lx = (p.x - ax) * cs + (p.y - ay) * sn;
        var ly = -(p.x - ax) * sn + (p.y - ay) * cs;
        var nw = hx ? Math.max(12, lx * hx) : o.w;
        var nh = hy ? Math.max(12, ly * hy) : o.h;
        var corner = hx && hy;
        if (el.kind === 'text') {
          if (corner) { var k = Math.max(0.1, nw / o.w); el.size = clamp(Math.round(o.size * k * 2) / 2, 6, 300); nw = o.w * k; }
          el.w = Math.round(nw * 10) / 10;
          nh = layoutText(el).height;
        } else if (corner && (el.kind === 'image' || el.shape === 'circle' || el.shape === 'star' || el.shape === 'burst' || el.shape === 'heart')) {
          // pictures and round shapes keep their shape from the corners
          var k2 = Math.max(nw / o.w, nh / o.h);
          nw = o.w * k2;
          nh = o.h * k2;
        }
        el.w = Math.round(nw * 10) / 10;
        el.h = Math.round(nh * 10) / 10;
        // the new centre: from the anchor, half the new size along the part's turned axes
        var mx = hx * el.w / 2, my = hy * el.h / 2;
        var ncx = ax + mx * cs - my * sn;
        var ncy = ay + mx * sn + my * cs;
        el.x = Math.round((ncx - el.w / 2) * 10) / 10;
        el.y = Math.round((ncy - el.h / 2) * 10) / 10;
        redrawEl(el);
      });
      function endDrag(ev) {
        if (tap && ev && ev.pointerId === tap.pid) {
          var t = tap;
          tap = null;
          if (ev.type === 'pointerup') choose(t.id);
        }
        if (!drag || (ev && ev.pointerId !== drag.id)) return;
        var was = drag;
        drag = null;
        guides(null);
        if (was.kind !== 'move' || was.moved) { commit(); drawSheet(); }
      }
      wrap.addEventListener('pointerup', endDrag);
      wrap.addEventListener('pointercancel', endDrag);
      canvas.addEventListener('dblclick', function (ev) {
        var node = ev.target.closest('.de-el');
        if (!node) return;
        var el = find(node.getAttribute('data-id'));
        if (el && el.kind === 'text') { var t = sheetEl.querySelector('[data-p="text"]'); if (t) { t.focus(); t.select(); } }
      });
      // the bar under the page: drag to change the page's height
      var grip = root.querySelector('[data-grip]');
      var gripDrag = null;
      grip.addEventListener('pointerdown', function (ev) { ev.preventDefault(); grip.setPointerCapture(ev.pointerId); gripDrag = { y: ev.clientY, h: design.h, id: ev.pointerId }; });
      grip.addEventListener('pointermove', function (ev) {
        if (!gripDrag || ev.pointerId !== gripDrag.id) return;
        design.h = clamp(Math.round(gripDrag.h + (ev.clientY - gripDrag.y) / scale), MIN_H, MAX_H);
        canvas.style.height = design.h * scale + 'px';
        if (sheet === 'height') { var r = sheetEl.querySelector('[data-range="h"]'); if (r) r.value = design.h; var s = sheetEl.querySelector('[data-show="h"]'); if (s) s.textContent = design.h; }
      });
      function endGrip() { if (!gripDrag) return; gripDrag = null; drawCanvas(); commit(); }
      grip.addEventListener('pointerup', endGrip);
      grip.addEventListener('pointercancel', endGrip);

      // keys on a computer: Delete, arrows, undo / redo
      function onKey(ev) {
        var typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !typing) { ev.preventDefault(); return action(ev.shiftKey ? 'redo' : 'undo'); }
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y' && !typing) { ev.preventDefault(); return action('redo'); }
        var el = sel && find(sel);
        if (!el || typing) return;
        if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); return action('del'); }
        if (el.locked) return;
        var step = ev.shiftKey ? 10 : 1;
        var moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        if (moves[ev.key]) { ev.preventDefault(); el.x += moves[ev.key][0]; el.y += moves[ev.key][1]; moveEl(el); commitSoon(); }
      }
      document.addEventListener('keydown', onKey);
      function onResize() { fitScale(); drawCanvas(); }
      window.addEventListener('resize', onResize);
      // when a font arrives, the texts are laid out and drawn again with it
      function onFonts() {
        if (!root.isConnected) return;
        design.els.forEach(function (e) { if (e.kind === 'text' || e.kind === 'button') paintEl(e); });
        drawSel();
      }
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', onFonts);

      // The editor's own question / message box (the admin app's WebView shows no window.confirm or alert).
      function dialog(message, withCancel) {
        return new Promise(function (resolve) {
          var d = document.createElement('div');
          d.className = 'de-busy';
          d.innerHTML = '<div style="background:#101614;border:1px solid rgba(255,255,255,0.15);border-radius:14px;padding:18px;max-width:320px;margin:20px;text-align:left;">' +
            '<div style="font-size:14.5px;line-height:1.45;margin-bottom:14px;font-weight:600;">' + esc(message) + '</div><div style="display:flex;gap:8px;justify-content:flex-end;">' +
            (withCancel ? '<button class="de-btn" data-d="no">Cancel</button>' : '') + '<button class="de-btn go" data-d="yes">OK</button></div></div>';
          d.addEventListener('click', function (ev) {
            var b = ev.target.closest('[data-d]');
            if (!b) return;
            d.remove();
            resolve(b.getAttribute('data-d') === 'yes');
          });
          root.appendChild(d);
        });
      }

      var busyEl = null;
      function busy(text) {
        if (busyEl) { busyEl.remove(); busyEl = null; }
        if (text) { busyEl = document.createElement('div'); busyEl.className = 'de-busy'; busyEl.textContent = text; root.appendChild(busyEl); }
      }
      function finish(result) {
        document.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', onResize);
        if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener('loadingdone', onFonts);
        document.body.style.overflow = '';
        root.remove();
        delete window.NovaDesignEditor._peek;
        resolveOpen(result);
      }
      function close(force) {
        if (force || !dirty) return finish(null);
        dialog('Close without saving your design?', true).then(function (ok) { if (ok) finish(null); });
      }
      function selectPart(el) { sel = el.id; sheet = 'element'; drawSel(); drawSheet(); sheetEl.scrollTop = 0; }
      // Saving: every link a full address first (a button that opens nothing is asked about), then the picture.
      function save() {
        var badLink = null;
        design.els.forEach(function (e) {
          if (!e.target || e.target.indexOf('url:') !== 0) return;
          var n = normUrl(e.target.slice(4));
          if (validUrl(n)) e.target = 'url:' + n;
          else if (!badLink) badLink = e;
        });
        if (badLink) {
          selectPart(badLink);
          return dialog('"' + nameOf(badLink) + '" has no proper link yet. Paste the full link (like ' + linkHint(badLink) + ') or pick what it opens.', false);
        }
        var silent = design.els.filter(function (e) { return e.kind === 'button' && !e.target; });
        if (!silent.length) return saveNow();
        dialog((silent.length === 1 ? 'The button "' + (silent[0].label || silent[0].icon || '') + '" opens nothing when tapped.' : silent.length + ' buttons open nothing when tapped.') + ' Save anyway?', true).then(function (ok) {
          if (ok) saveNow(); else selectPart(silent[0]);
        });
      }
      // the fonts and pictures first, then the picture of the design (1080 px wide, in parts) and its tap areas
      function saveNow() {
        busy('Saving your design…');
        var fontsUsed = design.els.filter(function (e) { return e.kind === 'text' || e.kind === 'button'; }).map(function (e) { return e.kind === 'button' ? buttonFontCss(e, 40) : fontCss(e, 1).replace(/[\d.]+px/, '40px'); });
        fontsUsed.push('900 40px Montserrat');
        var fontsReady = document.fonts && document.fonts.load ? Promise.all(fontsUsed.map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
        var keys = {};
        design.els.forEach(function (e) { if (e.kind === 'image') keys[picKey(e)] = 1; });
        if (design.bg.imageId) keys['id:' + design.bg.imageId] = 1;
        var all = {};
        fontsReady
          .then(function () {
            return Promise.all(Object.keys(keys).map(function (k) {
              return (pics[k] ? Promise.resolve(pics[k]) : loadImage(srcOfKey(k))).then(function (img) { if (!img) throw new Error('A picture on the page could not be loaded. Check the connection and try again.'); all[k] = img; });
            }));
          })
          .then(function () {
            // texts may have changed height now that their fonts are in
            design.els.forEach(function (e) { if (e.kind === 'text') e.h = Math.max(8, r1(layoutText(e).height)); });
            var fullH = Math.round(design.h * EXPORT_SCALE);
            var parts = [];
            for (var top = 0; top < fullH; top += PART_PX) {
              var cv = renderDesign(design, EXPORT_SCALE, opts, all, { top: top, height: Math.min(PART_PX, fullH - top) });
              var out = null;
              [0.9, 0.82, 0.72, 0.6].some(function (q) {
                var url = cv.toDataURL('image/webp', q);
                if (url.indexOf('data:image/webp') !== 0) url = cv.toDataURL('image/jpeg', Math.min(0.92, q + 0.04));
                var b64 = url.slice(url.indexOf(',') + 1);
                if (b64.length * 0.75 > 2.7 * 1024 * 1024) return false;
                out = { base64: b64, mimeType: url.slice(5, url.indexOf(';')), width: cv.width, height: cv.height, dataUrl: url };
                return true;
              });
              if (!out) throw new Error('The design is too big to save. Use smaller pictures.');
              parts.push(out);
            }
            busy(null);
            finish({ design: design, exported: parts, links: linksOf(design) });
          })
          .catch(function (err) { busy(null); dialog(err && err.message ? err.message : 'Could not save the design.', false); });
      }

      // a read-only copy of the design being edited (for checks; nothing can change it through this)
      window.NovaDesignEditor._peek = function () { return JSON.parse(JSON.stringify(design)); };
      fitScale();
      drawCanvas();
      drawSheet();
      updateTop();
      // the fonts in use, so the texts are drawn with them as soon as they arrive
      if (document.fonts && document.fonts.load) {
        var wanted = {};
        design.els.forEach(function (e) {
          if (e.kind === 'text') wanted[fontCss(e, 1).replace(/[\d.]+px/, '40px')] = 1;
          if (e.kind === 'button' && e.font) wanted[buttonFontCss(e, 40)] = 1;
        });
        wanted['900 40px Montserrat'] = 1;
        Object.keys(wanted).forEach(function (f) { document.fonts.load(f).then(onFonts).catch(function () {}); });
      }
    });
  }

  // A first design for a page: its banner picture (when it has one) on top, a heading, a line of text and a button, on a ready
  // background.
  function starter(banner) {
    var els = [];
    var y = 16;
    if (banner) {
      var h = Math.round(328 * banner.height / banner.width);
      els.push({ id: uid(), kind: 'image', imageId: banner.id, fit: 'cover', radius: 14, x: 16, y: y, w: 328, h: h, rot: 0, opacity: 1, target: '', shadow: true });
      y += h + 22;
    }
    els.push({ id: uid(), kind: 'text', text: 'YOUR BIG\nHEADING', font: 'Montserrat', size: 34, weight: '900', color: '#FFD45E', grad: 'gold', align: 'center', lineHeight: 1.12, shadow: true, stroke: null, strokeWidth: 0, x: 16, y: y, w: 328, h: 76, rot: 0, opacity: 1, target: '' });
    y += 76 + 16;
    els.push({ id: uid(), kind: 'text', text: 'Write your offer here. Tap anything to choose it, then drag it to move it.', font: 'Poppins', size: 16, weight: '600', color: '#FFFFFF', align: 'center', lineHeight: 1.4, shadow: false, stroke: null, strokeWidth: 0, x: 24, y: y, w: 312, h: 45, rot: 0, opacity: 1, target: '' });
    y += 45 + 40;
    els.push({ id: uid(), kind: 'button', label: 'DEPOSIT NOW', tone: 'red', textColor: '', radius: 999, x: 55, y: y, w: 250, h: 54, rot: 0, opacity: 1, target: 'Deposit', shadow: true });
    var bg = Object.assign({}, BG_BASE, (BG_PRESETS.find(function (p) { return p[0] === 'stage'; }) || [0, 0, {}])[2], { preset: 'stage' });
    return { w: W, h: Math.max(640, y + 54 + 40), bg: bg, els: els };
  }

  window.NovaDesignEditor = { open: open, starter: starter, renderDesign: renderDesign, linksOf: linksOf, layoutText: layoutText, cutOut: cutOut, WIDTH: W, STICKERS: STICKERS, FONTS: FONTS };
})();
