/* AI Teacher: the teacher says a line, listens, checks, asks again (3 tries), records, and brings hard items back.
   Parts: 1 content · 2 record · 3 voice · 4 listening · 5 checking · 6 lesson · 7 screens */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const MAX_TRIES = 3, LESSON_SIZE = 8, BUILD = 'v15';
  const diagLog = [];
  function diag(m) { diagLog.push(m); if (diagLog.length > 9) diagLog.shift(); const el = $('diag'); if (el) el.textContent = BUILD + ' · ' + diagLog.join(' › '); }

  /* ---------- 1. content ---------- */
  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const PLURAL = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'sevens', 'eights', 'nines', 'tens'];
  const numWord = n => n < 20 ? NUM[n] : n === 100 ? 'one hundred' : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + NUM[n % 10] : '');
  const TE_NUM = ['సున్నా', 'ఒకటి', 'రెండు', 'మూడు', 'నాలుగు', 'ఐదు', 'ఆరు', 'ఏడు', 'ఎనిమిది', 'తొమ్మిది', 'పది', 'పదకొండు', 'పన్నెండు', 'పదమూడు', 'పద్నాలుగు', 'పదిహేను', 'పదహారు', 'పదిహేడు', 'పద్దెనిమిది', 'పంతొమ్మిది'];
  const TE_TENS = ['', '', 'ఇరవై', 'ముప్పై', 'నలభై', 'యాభై', 'అరవై', 'డెబ్బై', 'ఎనభై', 'తొంభై'];
  const TE_PLURAL = ['', 'ఒకట్లు', 'రెళ్ళు', 'మూళ్ళు', 'నాలుగులు', 'ఐదులు', 'ఆర్లు', 'ఏడులు', 'ఎనిమిదులు', 'తొమ్మిదులు', 'పదులు'];
  const teNum = n => n < 20 ? TE_NUM[n] : n === 100 ? 'వంద' : TE_TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + TE_NUM[n % 10] : '');

  function mathsSubject() {
    const topics = [];
    for (let a = 1; a <= 10; a++) {
      const items = [];
      for (let b = 1; b <= 10; b++) {
        items.push({ kind: 'num', show: a + ' × ' + b + ' = ' + a * b, target: a + ' ' + PLURAL[b] + ' are ' + a * b,
          speak: numWord(a) + ' ' + PLURAL[b] + ' are ' + numWord(a * b), te: teNum(a) + ' ' + TE_PLURAL[b] + ' ' + teNum(a * b),
          need: a * b, grid: [a, b] });
      }
      topics.push({ id: 'table' + a, title: 'Table of ' + a, emoji: '✖️', items });
    }
    const count = (id, title, list) => topics.unshift({ id, title, emoji: '🔢', items: list.map(n => ({ kind: 'num', show: String(n), target: numWord(n), speak: numWord(n), te: teNum(n), need: n, grid: n <= 20 ? [1, n] : null })) });
    count('tens', 'Tens: 10 to 100', [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    count('n11', 'Numbers 11 to 20', [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    count('n1', 'Numbers 1 to 10', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const adds = [[1, 1], [2, 1], [2, 2], [3, 1], [3, 2], [4, 1], [4, 2], [3, 3], [5, 2], [4, 4], [5, 3], [6, 3], [5, 5], [7, 2], [6, 4]];
    topics.push({ id: 'add', title: 'Adding', emoji: '➕', items: adds.map(([a, b]) => ({ kind: 'num', show: a + ' + ' + b + ' = ' + (a + b), target: a + ' plus ' + b + ' is ' + (a + b),
      speak: numWord(a) + ' plus ' + numWord(b) + ' is ' + numWord(a + b), te: teNum(a) + ' ప్లస్ ' + teNum(b) + ' ' + teNum(a + b), need: a + b, add: [a, b] })) });
    const subs = [[2, 1], [3, 1], [4, 2], [5, 1], [5, 3], [6, 2], [7, 3], [8, 4], [9, 5], [10, 5], [10, 3], [9, 2]];
    topics.push({ id: 'sub', title: 'Take away', emoji: '➖', items: subs.map(([a, b]) => ({ kind: 'num', show: a + ' − ' + b + ' = ' + (a - b), target: a + ' minus ' + b + ' is ' + (a - b),
      speak: numWord(a) + ' minus ' + numWord(b) + ' is ' + numWord(a - b), te: teNum(a) + ' మైనస్ ' + teNum(b) + ' ' + teNum(a - b), need: a - b })) });
    return { id: 'maths', name: 'Maths', emoji: '🔢', topics };
  }

  const clean = s => String(s || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const sameText = (a, b) => normTokens(a).join(' ') === normTokens(b).join(' ');
  function buildSubject(S) {
    return { id: S.id, name: S.name, emoji: S.emoji, topics: S.topics.map(t => ({ id: t.id, title: t.title, emoji: t.emoji,
      items: t.items.filter(i => i && i.w).map(i => {
        if (S.talk) return { kind: 'talk', pic: i.e, other: clean(i.w), target: clean(i.s), speak: clean(i.s), te: i.te || '' };
        let target = clean(i.w).replace(/[.!]+$/, '');
        if (target.length <= 2 && i.s) target = clean(i.s).replace(/[.!]+$/, '');
        const explain = i.s && !sameText(i.s, target) && !S.talk ? clean(i.s) : '';
        return { kind: 'word', pic: i.e, target, speak: target, explain, te: i.te || '' };
      }) })) };
  }
  /* Telugu words (teacher-telugu.js, the same lists as the My Learning Telugu section).
     The teacher says the Telugu word in a Telugu voice and the child says it back in Telugu. */
  const TE_V = { 'అ': 'a', 'ఆ': 'aa', 'ఇ': 'i', 'ఈ': 'ee', 'ఉ': 'u', 'ఊ': 'oo', 'ఋ': 'ru', 'ఎ': 'e', 'ఏ': 'e', 'ఐ': 'ai', 'ఒ': 'o', 'ఓ': 'o', 'ఔ': 'au' };
  const TE_M = { 'ా': 'aa', 'ి': 'i', 'ీ': 'ee', 'ు': 'u', 'ూ': 'oo', 'ృ': 'ru', 'ె': 'e', 'ే': 'e', 'ై': 'ai', 'ొ': 'o', 'ో': 'o', 'ౌ': 'au' };
  const TE_C = { 'క': 'k', 'ఖ': 'kh', 'గ': 'g', 'ఘ': 'gh', 'ఙ': 'n', 'చ': 'ch', 'ఛ': 'chh', 'జ': 'j', 'ఝ': 'jh', 'ఞ': 'n', 'ట': 't', 'ఠ': 'th', 'డ': 'd', 'ఢ': 'dh', 'ణ': 'n',
    'త': 't', 'థ': 'th', 'ద': 'd', 'ధ': 'dh', 'న': 'n', 'ప': 'p', 'ఫ': 'f', 'బ': 'b', 'భ': 'bh', 'మ': 'm', 'య': 'y', 'ర': 'r', 'ఱ': 'r', 'ల': 'l', 'ళ': 'l', 'వ': 'v', 'శ': 'sh', 'ష': 'sh', 'స': 's', 'హ': 'h' };
  // Telugu spelling → how to say it in English letters (నాన్న → naanna)
  function teLatin(s) {
    s = String(s || '').replace(/\u200C|\u200D/g, '').replace(/జ్ఞ/g, 'గ్న');
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i], nx = s[i + 1];
      if (TE_C[ch]) { out += TE_C[ch]; if (nx === '్') i++; else if (TE_M[nx]) { out += TE_M[nx]; i++; } else out += 'a'; }
      else if (TE_V[ch]) out += TE_V[ch];
      else if (ch === 'ం') out += (!nx || !TE_C[nx] || /[పఫబభమహసశషవయరల]/.test(nx)) ? 'm' : 'n';
      else if (ch === 'ః') out += 'h';
      else if (TE_M[ch]) out += TE_M[ch];
      else out += ch;
    }
    return out;
  }
  // Telugu spelling → the same sounds in Hindi letters, for devices with a Hindi voice but no Telugu voice
  function teDeva(s) {
    const FIX = { 0x0C0E: 0x090F, 0x0C12: 0x0913, 0x0C46: 0x0947, 0x0C4A: 0x094B, 0x0C31: 0x0930 };
    return String(s || '').replace(/\u200C|\u200D/g, '').replace(/[\u0C00-\u0C7F]+/g, w => {
      let d = ''; for (const ch of w) { const c = ch.codePointAt(0); d += String.fromCodePoint(FIX[c] || (c - 0x0C00 + 0x0900)); }
      const last = w.codePointAt(w.length - 1); if (last >= 0x0C15 && last <= 0x0C39) d += '\u093E';
      return d;
    });
  }
  function teluguSubject() {
    const src = typeof TELUGU !== 'undefined' && TELUGU && TELUGU.topics ? TELUGU : null; if (!src) return null;
    const topics = src.topics.filter(t => !t.letters).map(t => ({ id: t.id, title: t.title, emoji: t.emoji,
      items: t.items.filter(a => a && a[1]).map(a => { const lat = teLatin(a[1]).replace(/[?!.]/g, '').trim(), en = clean(a[2]);
        return { kind: 'tel', pic: a[0] || '', target: a[1], speak: a[1].replace(/[?!.]/g, ''), lat, en, te: '', hint: lat, label: a[1] + ' (' + lat + ') · ' + en }; }) }));
    return { id: 'telugu', name: 'Telugu', emoji: '🪔', topics };
  }
  const SUBJECTS = [mathsSubject()].concat((window.SUBJECTS || []).map(buildSubject));
  { const tel = teluguSubject(); if (tel) { const at = SUBJECTS.findIndex(s => s.id === 'english'); SUBJECTS.splice(at < 0 ? SUBJECTS.length : at + 1, 0, tel); } }
  SUBJECTS.forEach(s => s.topics.forEach(t => t.items.forEach(it => { it.key = s.id + '/' + t.id + '/' + it.target.toLowerCase(); it.subj = s; it.topic = t; })));
  const ALL = new Map(); SUBJECTS.forEach(s => s.topics.forEach(t => t.items.forEach(it => ALL.set(it.key, it))));

  /* ---------- 2. record (kept in this browser) ---------- */
  const STORE = 'ai-teacher-v1';
  let DB = { items: {}, sessions: [], lang: 'en', rate: 0.8, helper: false };
  try { const raw = localStorage.getItem(STORE); if (raw) DB = Object.assign(DB, JSON.parse(raw)); } catch (e) {}
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(DB)); } catch (e) {} };
  const rec = key => DB.items[key] || (DB.items[key] = { box: 0, right: 0, tries: 0, gave: 0, hard: false, last: 0, heard: '' });
  const statusOf = key => { const r = DB.items[key]; return !r || !r.last ? 'new' : r.hard ? 'hard' : r.box >= 3 ? 'known' : 'learning'; };
  const hardItems = () => Object.keys(DB.items).filter(k => DB.items[k].hard && ALL.has(k)).sort((a, b) => DB.items[a].last - DB.items[b].last).map(k => ALL.get(k));
  // triesUsed: 1..3 when said right, 0 when the teacher moved on
  function record(it, triesUsed, heard) {
    const r = rec(it.key); r.last = Date.now(); r.tries += triesUsed || MAX_TRIES;
    if (triesUsed === 1) { r.right++; r.box = Math.min(4, r.box + 1); if (r.box >= 2) r.hard = false; }
    else if (triesUsed > 1) { r.right++; r.box = Math.max(1, Math.min(r.box, 2)); if (triesUsed === MAX_TRIES) r.hard = true; }
    else { r.gave++; r.box = 0; r.hard = true; }
    if (heard) r.heard = heard.slice(0, 80);
    save();
  }
  function pick(topic) {
    const order = { hard: 0, new: 1, learning: 2, known: 3 };
    return topic.items.map((it, i) => ({ it, i })).sort((a, b) => {
      const d = order[statusOf(a.it.key)] - order[statusOf(b.it.key)]; if (d) return d;
      const la = (DB.items[a.it.key] || {}).last || 0, lb = (DB.items[b.it.key] || {}).last || 0;
      return la - lb || a.i - b.i;
    }).slice(0, LESSON_SIZE).sort((a, b) => a.i - b.i).map(x => x.it);
  }

  /* ---------- 3. voice ---------- */
  const synth = window.speechSynthesis || null;
  let voices = [], ttsCap = null, speakToken = 0, micOffAt = 0;
  const loadVoices = () => { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } };
  if (synth) { loadVoices(); try { synth.addEventListener('voiceschanged', loadVoices); } catch (e) {} }
  function voiceFor(lang) {
    if (!voices.length) loadVoices();
    const L = v => (v.lang || '').toLowerCase().replace('_', '-');
    if (lang === 'te' || lang === 'hi') { // the best Telugu (or Hindi) voice on this device
      const sc = v => { const l = L(v), n = (v.name || '').toLowerCase(); if (!l.startsWith(lang)) return -1;
        return (l === lang + '-in' ? 100 : 60) + (/natural|neural|online|premium|enhanced|wavenet|google|network/.test(n) ? 25 : 0) - (/compact|espeak|eloquence/.test(n) ? 30 : 0) + (v.localService ? 3 : 0); };
      return voices.filter(v => sc(v) >= 0).sort((a, b) => sc(b) - sc(a))[0] || null;
    }
    const score = v => { const l = L(v), n = (v.name || '').toLowerCase(); if (!l.startsWith('en')) return -1;
      return (l === 'en-in' ? 40 : l === 'en-gb' ? 20 : l === 'en-us' ? 15 : 5) + (/natural|neural|google|siri|premium|enhanced/.test(n) ? 8 : 0) + (/female|heera|veena|neerja|swara|samantha/.test(n) ? 4 : 0); };
    return voices.filter(v => score(v) >= 0).sort((a, b) => score(b) - score(a))[0] || null;
  }
  function speakOne(text, lang, slow) {
    return new Promise(resolve => {
      const rate = Math.max(0.45, DB.rate - (slow === 2 ? 0.25 : slow ? 0.12 : 0));
      let v = voiceFor(lang), say = text, how = '', raw = false;
      // Telugu: a Telugu voice if the device has one; if not, a Hindi voice reads the same sounds; last, the English voice reads it in English letters
      if (lang === 'te' && synth && !ttsCap) {
        if (v) how = ' te';
        else if (!voices.length) { raw = true; how = ' te?'; }
        else if ((v = voiceFor('hi'))) { say = teDeva(text); how = ' hi'; }
        else { v = voiceFor('en'); say = teLatin(text); how = ' en'; }
      }
      if (synth && (v || raw || lang !== 'te')) {
        let finished = false; const done = () => { if (!finished) { finished = true; clearTimeout(timer); resolve(); } };
        const u = new SpeechSynthesisUtterance(say); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = raw ? 'te-IN' : 'en-IN';
        let began = false, timer = 0;
        u.rate = rate; u.onstart = () => { began = true; diag('voice' + how); }; u.onend = done; u.onerror = e => { if (!finished) diag('voice error ' + (e && e.error || '')); done(); };
        timer = setTimeout(() => { diag(began ? 'voice slow' : 'voice silent'); done(); }, 2500 + text.length * 190);
        // a voice that has not started after 2 seconds is blocked (phones block speech that does not follow a tap): move on
        setTimeout(() => { if (!began && !finished) { diag('voice blocked'); dict && dict.voiceLost && dict.voiceLost(); try { synth.cancel(); } catch (e) {} done(); } }, 4000);
        try { synth.resume && synth.resume(); synth.speak(u); } catch (e) { done(); }
      } else if (ttsCap) {
        ttsCap.speak(text, { language: lang === 'te' ? 'te' : 'en', rate: Math.max(0.7, rate + 0.1) }).then(resolve, resolve);
      } else setTimeout(resolve, lang === 'te' ? 1200 : 300); // no voice for this language: the words stay on screen
    });
  }
  // parts: [{t, l:'en'|'te', slow}] ; resolves false if another speech took over
  async function speak(parts) {
    const my = ++speakToken; try { synth && synth.cancel(); ttsCap && ttsCap.stop && ttsCap.stop(); } catch (e) {}
    // after the phone's mic closes it needs a moment to switch back to the speaker, or the voice is lost
    const rest = micOffAt + 800 - Date.now(); if (rest > 0) { await new Promise(r => setTimeout(r, rest)); if (my !== speakToken) return false; }
    for (const p of parts) { if (!p || !p.t) continue; await speakOne(p.t, p.l || 'en', p.slow); lastVoiceEnd = Date.now(); if (my !== speakToken) return false; }
    return my === speakToken;
  }
  // phones only allow speech that starts inside a tap: say an empty line during the tap so later lines are allowed
  function primeVoice() { try { if (synth) { synth.cancel(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } } catch (e) {} }
  const hush = () => { speakToken++; try { synth && synth.cancel(); ttsCap && ttsCap.stop && ttsCap.stop(); } catch (e) {} };

  /* ---------- 4. listening ---------- */
  let dict = null, dictState = 'idle', sampleFn = null, sampleOK = false, micDenied = false, teSR = true;
  let onWords = null, finals = '', partial = '';
  const micReady = () => !!dict && !micDenied && !DB.helper && !(isServer && helperAway());
  let isNative = false, isServer = false, lastMicError = '', lastVoiceEnd = 0, held = null, holding = false;
  // iPhone and iPad need the one-open-session way of listening; Android and computers work best with a fresh session per turn
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  // iPhones go deaf when the page keeps switching between "speaker only" and "microphone" modes.
  // Holding one quiet microphone stream open for the lesson keeps the phone in one mode.
  function holdMic() {
    if (!isNative || !isIOS || held || holding || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    holding = true;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(st => { holding = false; if (!L.active) { st.getTracks().forEach(t => t.stop()); return; } held = st; diag('hold'); },
      e => { holding = false; diag('hold ' + (e && e.name || 'failed')); });
  }
  function releaseMic() { if (dict && dict.release) dict.release(); if (held) { try { held.getTracks().forEach(t => t.stop()); } catch (e) {} held = null; diag('release'); } }
  function useMic(d) {
    if (!d || dict) return; dict = d;
    d.onPartial(({ text }) => { partial = text || ''; onWords && onWords(false); });
    d.onFinal(({ text }) => { finals = (finals + ' ' + (text || '')).trim(); partial = ''; onWords && onWords(true); });
    // the phone's recogniser hands over everything heard so far each time
    d.onWhole && d.onWhole(({ text, final }) => { finals = final ? text : ''; partial = final ? '' : text; onWords && onWords(final); });
    d.onState(({ state }) => { dictState = state; onDictState && onDictState(state); });
    refreshMicNote(); L.active && L.syncHelper();
  }
  // The phone's own speech recognition (Safari on iPhone, Chrome on Android). Only works when this page is opened
  // directly on its own web address, not inside another page's frame.
  function nativeMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let framed = true;
    try { framed = window.top !== window.self; } catch (e) {}
    if (!SR || framed) return null;
    const cb = {}; let r = null, on = false, everAudio = false, lastOff = 0, base = 0, words = [], srLang = 'en-IN';
    isNative = true;
    const state = (st, reason) => { on = st === 'listening'; cb.s && cb.s({ state: st, reason }); };
    return {
      // everything heard up to now belongs to the teacher or an earlier turn
      mark() { base = words.length; },
      // Telugu words are listened for in Telugu, everything else in Indian English
      setLang(l) { srLang = l; },
      onPartial(f) { cb.p = f; }, onFinal(f) { cb.f = f; }, onWhole(f) { cb.w = f; }, onState(f) { cb.s = f; },
      start() {
        return new Promise((resolve, reject) => {
          if (on) return resolve();
          if (r) { const old = r; old.onresult = old.onerror = old.onstart = old.onend = null; try { old.abort(); } catch (e) {} }
          let settled = false; const mine = r = new SR(); base = 0; words = [];
          r.lang = srLang; r.interimResults = true; r.continuous = isIOS; r.maxAlternatives = 1;
          let audio = false;
          const heardSound = () => { if (!audio) { audio = true; everAudio = true; diag('audio'); } };
          r.onaudiostart = heardSound; r.onsoundstart = heardSound; r.onspeechstart = () => { heardSound(); diag('speech'); };
          r.onnomatch = () => diag('no match');
          r.onstart = () => { settled = true; diag('mic on'); state('listening'); resolve();
            // the phone sometimes says the mic is on while no sound reaches it: switch it off so it is started afresh
            if (everAudio) setTimeout(() => { if (mine === r && on && !audio) { diag('mic deaf'); r = null; mine.onresult = mine.onerror = mine.onend = null; try { mine.abort(); } catch (e) {} lastOff = Date.now(); state('idle', 'deaf'); } }, 2500); };
          r.onresult = ev => { if (mine !== r) return; audio = true; let all = '', lastFinal = false;
            for (let i = 0; i < ev.results.length; i++) { const res = ev.results[i]; if (res && res[0]) { all += ' ' + res[0].transcript; lastFinal = !!res.isFinal; } }
            words = all.trim().split(/\s+/).filter(Boolean); if (words.length < base) base = 0;
            const fresh = words.slice(base).join(' '); diag('got "' + fresh.slice(-18) + '"' + (lastFinal ? '.' : ''));
            if (fresh) cb.w && cb.w({ text: fresh, final: lastFinal }); };
          r.onerror = ev => { diag('mic ' + ev.error); lastMicError = ev.error; if (ev.error === 'language-not-supported' && srLang !== 'en-IN') teSR = false; const denied = ev.error === 'not-allowed' || ev.error === 'service-not-allowed';
            if (!settled) { settled = true; reject({ code: denied ? (navigator.userActivation && !navigator.userActivation.isActive ? 'dismissed' : 'not_granted') : ev.error }); } };
          r.onend = () => { if (mine !== r) return; lastOff = Date.now(); diag('mic off'); if (!settled) { settled = true; reject({ code: 'ended' }); } state('idle', 'stopped'); };
          const go = () => { if (mine !== r) return; try { mine.start(); } catch (e) { if (!settled) { settled = true; diag('mic failed'); reject({ code: 'failed' }); } } };
          // give the phone a moment after the last mic session or the teacher's voice before opening the mic again
          const wait = Math.max(0, 200 - (Date.now() - Math.max(lastOff, lastVoiceEnd))); wait ? setTimeout(go, wait) : go();
          setTimeout(() => { if (!settled) { settled = true; lastOff = Date.now(); diag('mic no start'); if (mine === r) { r = null; try { mine.abort(); } catch (e) {} } reject({ code: 'timeout' }); } }, 4000);
        });
      },
      stop() { return new Promise(res => { if (!r) return res(); const old = r; r = null; old.onresult = old.onerror = old.onstart = null; old.onend = () => res(); try { old.stop(); } catch (e) { try { old.abort(); } catch (e2) {} } lastOff = Date.now(); diag('mic off'); state('idle', 'stopped'); setTimeout(res, 900); }); }
    };
  }

  /* ---------- 4b. our own listening helper (iPhone and iPad) ----------
     Safari's built-in speech recognition goes deaf after the first answer. When this device has been given
     the helper's address and key (by opening the set-up link once), the page records the child's answer itself,
     sends the short clip to the helper, and gets the words back. The helper rests during market hours. */
  const SPEECH_STORE = 'ai-teacher-speech';
  let SP = null, justLinked = false, onBusy = null;
  const spState = { open: true, opens: '', down: false, badKey: false, fails: 0 };
  try { SP = JSON.parse(localStorage.getItem(SPEECH_STORE) || 'null'); } catch (e) {}
  function readLink(text) {
    const u = /[#&]speech=([^&\s]+)/.exec(text), k = /[#&]key=([^&\s]+)/.exec(text);
    if (!u || !k) return false;
    try { const url = decodeURIComponent(u[1]).replace(/\/+$/, ''); if (/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url)) { SP = { url, key: decodeURIComponent(k[1]) }; localStorage.setItem(SPEECH_STORE, JSON.stringify(SP)); return true; } } catch (e) {}
    return false;
  }
  (function readSetUpLink() {
    if (!/[#&]speech=/.test(location.hash)) return;
    if (readLink(location.hash)) justLinked = true;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} // take the key out of the address bar
  })();
  const helperAway = () => !spState.open || spState.down || spState.badKey;
  const restingText = () => 'The teacher is resting. Come back after ' + (spState.opens || '4 pm') + '.';
  function checkHelper() {
    if (!SP || !isServer) return Promise.resolve();
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 7000);
    return fetch(SP.url + '/status', { cache: 'no-store', signal: ctl.signal }).then(r => r.json()).then(j => { spState.open = !!j.open; spState.opens = j.opens || ''; spState.down = false; spState.fails = 0; diag(j.open ? 'helper awake' : 'helper resting'); },
      () => { spState.down = true; diag('helper unreachable'); }).then(() => { clearTimeout(timer); refreshMicNote(); L.active && L.syncHelper(); });
  }
  function showChecking() { const mic = $('mic'); mic.className = 'micbtn'; mic.textContent = '💭'; $('state').textContent = tr('check'); }
  // 16 kHz, one channel, 16-bit WAV: small to send and simple for the helper to read
  function toWav(chunks, rate) {
    let n = 0; chunks.forEach(c => n += c.length);
    const all = new Float32Array(n); let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; });
    const step = rate / 16000, len = Math.floor(n / step), buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf);
    const str = (at, t) => { for (let i = 0; i < t.length; i++) v.setUint8(at + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) { const a = Math.floor(i * step), b = Math.min(n, Math.max(a + 1, Math.floor((i + 1) * step))); let sum = 0; for (let j = a; j < b; j++) sum += all[j];
      const x = Math.max(-1, Math.min(1, sum / (b - a))); v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true); }
    return buf;
  }
  function serverMic() {
    const AC = window.AudioContext || window.webkitAudioContext; let framed = true;
    try { framed = window.top !== window.self; } catch (e) {}
    if (!SP || !AC || framed || !window.fetch || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
    isServer = true;
    const cb = {}; let ctx = null, stream = null, nodes = [], session = 0, on = false, perTurn = false;
    const state = (st, reason) => { on = st === 'listening'; cb.s && cb.s({ state: st, reason }); };
    // The microphone is opened once and kept for the whole lesson, so the tablet does not show its
    // "Microphone access allowed" banner before every answer. Between answers only the recording is switched off.
    function release() { if (stream) { try { stream.getTracks().forEach(t => t.stop()); } catch (e) {} stream = null; micOffAt = Date.now(); diag('release'); } }
    const live = () => !!stream && stream.getAudioTracks().some(t => t.readyState === 'live' && !t.muted);
    function closeInput() {
      nodes.forEach(n => { try { n.onaudioprocess = null; n.disconnect(); } catch (e) {} }); nodes = [];
      if (perTurn) release();
    }
    // listen until the child has spoken and then gone quiet, keeping only that part
    function capture(my) {
      const rate = ctx.sampleRate, pre = [], kept = [];
      let speaking = false, loud = 0, quietMs = 0, spokenMs = 0, noise = 0.004, frames = 0, done = false;
      const src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(2048, 1, 1), mute = ctx.createGain(); mute.gain.value = 0;
      nodes = [src, proc, mute];
      proc.onaudioprocess = ev => {
        if (done || my !== session) return;
        const d = ev.inputBuffer.getChannelData(0), ms = d.length / rate * 1000; let sum = 0;
        for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
        const rms = Math.sqrt(sum / d.length), limit = Math.max(0.015, noise * 3.5); frames++;
        if (frames === 2) diag('audio');
        if (!speaking) {
          if (frames > 4 && rms < limit) noise = noise * 0.9 + rms * 0.1;
          pre.push(new Float32Array(d)); if (pre.length > 8) pre.shift();
          loud = rms > limit && frames > 4 ? loud + 1 : 0;
          if (loud >= 2) { speaking = true; pre.forEach(c => kept.push(c)); diag('speech'); onBusy && onBusy(); }
        } else {
          kept.push(new Float32Array(d)); spokenMs += ms; quietMs = rms > limit * 0.7 ? 0 : quietMs + ms;
          if ((quietMs >= 1100 && spokenMs >= 500) || spokenMs >= 7000) { done = true; send(my, kept, rate); }
        }
      };
      src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
    }
    async function send(my, kept, rate) {
      closeInput(); showChecking(); diag('send'); let text = '';
      const it = L.queue[L.i], ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 9000);
      try {
        const res = await fetch(SP.url + '/transcribe?hint=' + encodeURIComponent(it ? it.hint || it.speak : ''), { method: 'POST', cache: 'no-store', signal: ctl.signal,
          headers: { 'content-type': 'audio/wav', 'x-teacher-key': SP.key }, body: toWav(kept, rate) });
        const j = await res.json(); spState.fails = 0;
        if (j.resting) { spState.open = false; spState.opens = j.opens || ''; diag('helper resting'); }
        else if (res.status === 401) { spState.badKey = true; diag('key refused'); }
        else if (j.error) diag('helper ' + j.error);
        else { text = String(j.text || '').trim(); diag('got "' + text.slice(-18) + '"' + (j.ms ? ' ' + j.ms + 'ms' : '')); }
      } catch (e) { diag('helper no answer'); if (++spState.fails >= 2) spState.down = true; }
      clearTimeout(timer);
      if (helperAway()) refreshMicNote();
      if (my !== session) return;
      if (text) cb.w && cb.w({ text, final: true });
      state('idle', 'stopped');
    }
    return {
      mark() {}, onPartial(f) { cb.p = f; }, onFinal(f) { cb.f = f; }, onWhole(f) { cb.w = f; }, onState(f) { cb.s = f; },
      start() {
        if (on) return Promise.resolve();
        const my = ++session; closeInput();
        // the sound engine must be switched on inside a tap the first time
        try { ctx = ctx || new AC(); if (ctx.state !== 'running') ctx.resume(); } catch (e) { diag('mic failed'); return Promise.reject({ code: 'failed' }); }
        if (live()) { capture(my); diag('helper mic on'); state('listening'); return Promise.resolve(); }
        release();
        return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(st => {
          if (my !== session) { st.getTracks().forEach(t => t.stop()); throw { code: 'ended' }; }
          stream = st; capture(my); diag('helper mic on'); state('listening');
        }, e => { const name = e && e.name || 'failed'; diag('mic ' + name); lastMicError = name; throw { code: name === 'NotAllowedError' || name === 'SecurityError' ? 'not_granted' : 'failed' }; });
      },
      release() { session++; closeInput(); release(); if (on) state('idle', 'stopped'); },
      // the teacher's voice did not come out while the microphone was kept: go back to opening it for each answer
      voiceLost() { if (stream && !perTurn) { perTurn = true; diag('per turn'); if (!on) release(); } },
      stop() { session++; const was = on; closeInput(); if (was) { diag('mic off'); state('idle', 'stopped'); } return new Promise(r => setTimeout(r, was ? 100 : 0)); }
    };
  }
  // iPhone and iPad use the helper when this device has been set up for it; everything else keeps the browser's own free recognition
  const pickMic = () => (SP && (isIOS || !(window.SpeechRecognition || window.webkitSpeechRecognition)) && serverMic()) || nativeMic();
  if (!(window.claude && window.claude.use)) setTimeout(() => { useMic(pickMic()); checkHelper(); }, 0);
  if (window.claude && window.claude.use) {
    window.claude.use('dictation').then(d => useMic(d || nativeMic())).catch(() => useMic(nativeMic()));
    window.claude.use('tts').then(t => { ttsCap = t || null; }).catch(() => {});
    window.claude.use('sample').then(s => { sampleFn = s || null; if (s) $('adviceCard').hidden = false; }).catch(() => {});
  }
  let onDictState = null;
  setTimeout(refreshMicNote, 4000);
  $('linkGo').addEventListener('click', () => { if (readLink($('linkIn').value)) location.reload(); else $('linkMsg').textContent = 'That is not the set-up link. Copy the whole link and paste it again.'; });
  function refreshMicNote() {
    const n = $('micNote');
    $('linkBox').hidden = !(isIOS && !SP && !DB.helper && !(window.claude && window.claude.use));
    if (isServer && !micDenied && !DB.helper && helperAway()) { n.hidden = false;
      n.textContent = !spState.open ? restingText() + ' Until then a grown-up can listen and tap the buttons in the lesson.'
        : spState.badKey ? 'The listening helper did not accept this device. Open the set-up link again. Until then a grown-up can listen and tap the buttons.'
        : 'The listening helper cannot be reached right now. A grown-up can listen and tap the buttons in the lesson.'; return; }
    if (isIOS && isNative && !SP && !DB.helper) { n.hidden = false; n.textContent = 'The listening helper is not set up on this device yet. Paste the set-up link in the box below and tap Connect (the app on the home screen needs this once, even if Safari already has it). Until then a grown-up can listen and tap the buttons.'; return; }
    if (isServer && justLinked) { n.hidden = false; n.textContent = 'The listening helper is connected on this device.'; return; }
    if (dict && !micDenied) { n.hidden = true; return; }
    n.hidden = false;
    n.textContent = micDenied ? (lastMicError === 'service-not-allowed' ? 'This phone has speech recognition switched off. On iPhone turn on Settings > General > Keyboard > Enable Dictation, then reload. Until then a grown-up can listen and tap the buttons.' : 'The microphone could not start on this page (' + (lastMicError || 'blocked') + '). Allow the microphone for this site and reload. Until then a grown-up can listen and tap the buttons.')
      : 'No microphone on this screen. A grown-up can listen and tap the buttons in the lesson.';
  }
  const heardText = () => (finals + ' ' + partial).trim();
  // must be called from a tap the first time; later calls are tried without one
  let continuous = false; // set when the browser will not restart the microphone without a tap: then it stays on for the whole lesson
  let tapFails = 0;
  function startMic(fromTap, again) {
    finals = ''; partial = '';
    if (!micReady()) return Promise.resolve(false);
    const cur = L.active && L.queue[L.i]; dict.setLang && dict.setLang(cur && cur.kind === 'tel' && teSR ? 'te-IN' : 'en-IN');
    if (dictState === 'listening') return new Promise(r => setTimeout(() => { dict.mark && dict.mark(); finals = ''; partial = ''; r(true); }, continuous ? 700 : 0));
    let p; try { p = dict.start(); } catch (e) { return Promise.resolve(false); }
    return Promise.resolve(p).then(() => { tapFails = 0; return true; }, err => { if (err && err.code === 'language-not-supported' && !again) return startMic(fromTap, true); if ((err && err.code === 'not_granted') || (fromTap && ++tapFails >= 2)) { micDenied = true; refreshMicNote(); } return false; });
  }
  async function stopMic(force) { onDictState = null; if (continuous && !force) return; if ((isNative || isServer) && dictState === 'listening') micOffAt = Date.now() + 1; if (dict && (force || isNative || isServer || dictState === 'listening')) { try { await Promise.race([dict.stop(), new Promise(r => setTimeout(r, 1500))]); } catch (e) {} } }

  /* ---------- 5. checking ---------- */
  const STOP = new Set(['a', 'an', 'the', 'is', 'are', 'am', 'for', 'i', 'my', 'with', 'and', 'to', 'of', 'in', 'on', 'it', 'has', 'say', 'you', 'oh', 'okay', 'ok']);
  const WORDNUM = {}; NUM.forEach((w, i) => WORDNUM[w] = i); TENS.forEach((w, i) => { if (w) WORDNUM[w] = i * 10; }); PLURAL.forEach((w, i) => { if (w) WORDNUM[w] = i; });
  Object.assign(WORDNUM, { hundred: 100, once: 1, fourty: 40 });
  const SOUNDS_LIKE = { won: 1, to: 2, too: 2, tu: 2, tree: 3, free: 3, for: 4, fore: 4, fife: 5, hive: 5, sex: 6, sick: 6, sics: 6, ate: 8, nein: 9, tin: 10, den: 10 };
  function normTokens(s) {
    return String(s || '').toLowerCase().replace(/[’']/g, '').replace(/(\d)\s*s\b/g, '$1').replace(/[^a-z0-9\u0C00-\u0C7F]+/g, ' ').trim().split(' ').filter(Boolean);
  }
  function numbersIn(tokens, loose) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i]; let n = null;
      if (/^\d+$/.test(t)) n = parseInt(t, 10);
      else if (t in WORDNUM) n = WORDNUM[t];
      else if (loose && t in SOUNDS_LIKE) n = SOUNDS_LIKE[t];
      if (n === null) continue;
      const prev = out[out.length - 1];
      if (n === 100 && prev && prev.v === 1 && prev.i === i - 1) { prev.v = 100; prev.i = i; continue; }
      if (prev && prev.i === i - 1 && prev.tens && n > 0 && n < 10 && !/^\d+$/.test(t)) { prev.v += n; prev.tens = false; prev.i = i; continue; }
      out.push({ v: n, i, tens: n >= 20 && n < 100 && n % 10 === 0 && !/^\d+$/.test(t) });
    }
    return out.map(x => x.v);
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const stem = w => w.length > 3 ? w.replace(/(es|s)$/, '') : w;
  function wordHit(want, got) {
    if (got.includes(want)) return true;
    const ws = stem(want);
    return got.some(g => stem(g) === ws || (want.length >= 5 && lev(want, g) <= 1) || (want.length >= 8 && lev(want, g) <= 2));
  }
  // Telugu answers are compared by sound, not spelling: the listener may write Telugu letters, or English letters for the same sounds
  function soundKey(s) {
    return teLatin(String(s || '').toLowerCase()).replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/c(?!h)/g, 'k').replace(/([kgjtdpbsc])h+/g, '$1').replace(/q/g, 'k').replace(/w/g, 'v').replace(/z/g, 'j').replace(/x/g, 'ks')
      .replace(/aa+|ah$/g, 'a').replace(/ee+|ii+|ea|y$/g, 'i').replace(/oo+|uu+/g, 'u').replace(/au|ou|ow/g, 'o').replace(/(.)\1+/g, '$1');
  }
  function dist(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function teRight(it, heard) {
    const strip = s => String(s || '').replace(/[^\u0C00-\u0C7F]/g, '');
    if (strip(it.target) && strip(heard).includes(strip(it.target))) return true;
    const want = soundKey(it.target); if (!want) return false;
    const bones = s => s.replace(/[aeiou]/g, ''), allow = want.length <= 3 ? 0 : want.length <= 5 ? 1 : Math.floor(want.length * 0.3);
    const toks = String(heard || '').toLowerCase().split(/[^a-z\u0C00-\u0C7F]+/).map(soundKey).filter(Boolean).slice(-12);
    for (let a = 0; a < toks.length; a++) { let run = '';
      for (let b = a; b < toks.length; b++) { run += toks[b]; if (run.length > want.length + allow + 2) break;
        if (dist(run, want) <= allow || (bones(want).length >= 3 && bones(run) === bones(want) && Math.abs(run.length - want.length) <= 2)) return true; } }
    return false;
  }
  function isRight(it, heard) {
    if (it.kind === 'tel') return teRight(it, heard);
    const got = normTokens(heard); if (!got.length) return false;
    if (it.kind === 'num') {
      const nums = numbersIn(got, true);
      if (it.grid && it.grid[0] > 1 || it.add || /minus/.test(it.target)) return nums.includes(it.need) && got.length >= 2;
      return nums.includes(it.need) || numbersIn(got, false).includes(it.need);
    }
    const want = normTokens(it.target);
    if (got.join('').includes(want.join(''))) return true;
    let content = want.filter(w => !STOP.has(w) && w.length > 1); if (!content.length) content = want;
    // numbers written as digits by the recogniser ("I am 14 today")
    const gotN = numbersIn(got, false).map(String), all = got.concat(gotN, gotN.map(n => numWord(Math.min(100, +n)).split(' ')).flat());
    const hits = content.filter(w => wordHit(w, all)).length;
    return hits / content.length >= (content.length <= 2 ? 1 : 0.6);
  }
  // second opinion from Claude for things the microphone may have misheard
  async function secondOpinion(it, heard) {
    if (!sampleFn || !sampleOK) return false;
    const ask = 'A child who is learning to speak was asked to say: "' + it.speak + '". A speech recogniser heard: "' + heard.slice(0, 120) + '". ' +
      'Recognisers often mishear children. Is it likely the child said the right words (similar sounds count, extra words are fine, but the key words must be there)? Reply with only YES or NO.';
    try {
      const res = await Promise.race([sampleFn(ask, { modelTier: 'quick' }), new Promise(r => setTimeout(() => r(null), 4500))]);
      return !!res && /^\s*yes/i.test(res.text || '');
    } catch (e) { if (e && (e.code === 'not_granted' || e.code === 'rate_limited')) sampleOK = false; return false; }
  }
  function warmSample() { if (sampleFn && !sampleOK) sampleFn('Reply with the single word OK.', { modelTier: 'quick' }).then(() => { sampleOK = true; }, () => {}); }

  /* ---------- 6. lesson ---------- */
  const T = {
    en: { listen: 'Your turn. I am listening', talking: 'Teacher is talking', tap: 'Tap the microphone and say it', check: 'Checking', praise: ['Good!', 'Yes!', 'Well done!', 'Very good!', 'Nice!'], again: 'Listen again.', later: 'Good try. We will do this one later.', isay: 'I say.', yousay: 'You say.', say: 'Say.', nudge: 'You say.', helper: 'Your turn. Say it', done: 'Lesson finished. Well done!' },
    te: { listen: 'నీ వంతు. వింటున్నాను', talking: 'టీచర్ చెప్తోంది', tap: 'మైక్ నొక్కి చెప్పు', check: 'చూస్తున్నాను', praise: ['బాగుంది!', 'శభాష్!', 'చాలా బాగుంది!', 'అవును!'], again: 'మళ్ళీ విను.', later: 'పర్వాలేదు. ఇది తర్వాత మళ్ళీ చేద్దాం.', isay: 'నేను అంటాను.', yousay: 'నువ్వు చెప్పు.', say: 'ఇంగ్లీష్‌లో చెప్పు.', nudge: 'ఇంగ్లీష్‌లో చెప్పు.', helper: 'నీ వంతు. చెప్పు', done: 'పాఠం అయిపోయింది. శభాష్!' }
  };
  const tr = k => T[DB.lang][k];
  const L = { active: false, queue: [], i: 0, tries: 0, results: [], run: 0, title: '', topic: null, redo: new Set(), nudges: 0, phase: '' };

  function setState(phase) {
    L.phase = phase; const mic = $('mic');
    mic.className = 'micbtn' + (phase === 'listen' ? ' listen' : phase === 'tap' ? ' tap' : phase === 'talk' ? ' talk' : '');
    mic.textContent = phase === 'listen' || phase === 'tap' ? '🎤' : phase === 'check' ? '💭' : '👩‍🏫';
    const s = $('state'); s.className = 'state' + (DB.lang === 'te' ? ' te' : '');
    s.textContent = phase === 'listen' ? tr('listen') : phase === 'tap' ? tr('tap') : phase === 'check' ? tr('check') : phase === 'helper' ? tr('helper') : phase === 'talk' ? tr('talking') : '';
  }
  function drawItem() {
    const it = L.queue[L.i]; $('stage').classList.remove('ok');
    const pic = $('pic'); pic.textContent = it.kind === 'num' ? it.show : (it.pic || '');
    pic.className = 'pic' + (it.kind === 'num' || /[A-Za-z0-9₹]/.test(it.pic || '') ? ' txt' : '');
    const rows = $('dotrows'); rows.textContent = ''; rows.hidden = true;
    const addRow = (n, cls, n2) => { const r = document.createElement('div'); r.className = 'dotrow'; for (let k = 0; k < n + (n2 || 0); k++) { const d = document.createElement('i'); if (k >= n) d.className = 'b'; else if (cls) d.className = cls; r.appendChild(d); } rows.appendChild(r); };
    if (it.grid) { rows.hidden = false; const [a, b] = it.grid; if (a === 1) { for (let k = 0; k < b; k += 10) addRow(Math.min(10, b - k)); } else for (let k = 0; k < a; k++) addRow(b); }
    else if (it.add) { rows.hidden = false; addRow(it.add[0], '', it.add[1]); }
    const other = $('other'); other.hidden = !it.other; other.textContent = it.other ? '🗣 ' + it.other : '';
    const say = $('say'); say.textContent = it.target; say.classList.toggle('te', it.kind === 'tel');
    drawSub(); L.syncHelper();
    $('heard').textContent = '';
    drawTries(); drawDots();
  }
  // under the word: for a Telugu word, how to say it and what it means; for the rest, the Telugu meaning when the teacher explains in Telugu
  function drawSub() {
    const it = L.queue[L.i], sub = $('sub'); if (!it) return;
    if (it.kind === 'tel') { sub.hidden = false; sub.textContent = it.lat + ' · ' + it.en; return; }
    sub.hidden = !(DB.lang === 'te' && it.te); sub.textContent = it.te || '';
  }
  function drawTries() { [...$('tries').children].forEach((el, k) => el.className = k < L.tries ? 'used' : ''); }
  function drawDots() {
    const box = $('dots'); box.textContent = '';
    L.queue.forEach((it, k) => { const d = document.createElement('i'); const r = L.results[k]; d.className = k === L.i ? 'now' : r === 'ok' ? 'ok' : r === 'hard' ? 'hard' : ''; box.appendChild(d); });
  }
  function teachParts(it, attempt) {
    const te = DB.lang === 'te', slow = attempt > 0;
    // a Telugu word: English mode says what it means first, Telugu mode says only the word; said slowly, slower still when asked again
    if (it.kind === 'tel') return attempt > 0 ? [{ t: tr('again'), l: DB.lang }, { t: it.speak, l: 'te', slow: 2 }]
      : [te ? null : { t: it.en }, { t: it.speak, l: 'te', slow: true }];
    if (attempt > 0) return [{ t: tr('again'), l: DB.lang }, it.kind === 'talk' ? { t: tr('yousay'), l: DB.lang } : null, { t: it.speak, slow }];
    if (it.kind === 'talk') return te ? [{ t: T.te.isay, l: 'te' }, { t: it.other }, { t: T.te.yousay, l: 'te' }, { t: it.te, l: 'te' }, { t: T.te.say, l: 'te' }, { t: it.speak }]
      : [{ t: T.en.isay }, { t: it.other }, { t: T.en.yousay }, { t: it.speak }];
    if (te) return [it.te ? { t: it.te, l: 'te' } : null, { t: T.te.say, l: 'te' }, { t: it.speak }];
    if (it.explain) return [{ t: it.speak }, { t: it.explain }, { t: T.en.say }, { t: it.speak }];
    return [{ t: it.speak }];
  }

  // teach the current item, then listen
  async function teach(attempt) {
    const run = ++L.run, it = L.queue[L.i], att = attempt === undefined ? L.tries : attempt;
    onWords = null; clearTimers();
    const wasOn = dictState === 'listening';
    await stopMic(); if (run !== L.run) return;
    setState('talk');
    const ok = await speak(teachParts(it, att)); if (!ok || run !== L.run) return;
    listen(run);
  }
  let silenceTimer = 0, settleTimer = 0;
  const clearTimers = () => { clearTimeout(silenceTimer); clearTimeout(settleTimer); };
  async function listen(run) {
    if (!micReady()) { setState('helper'); L.syncHelper(); return; }
    const started = await startMic(); if (run !== L.run) return;
    if (!started) { if (micDenied || !micReady()) { setState('helper'); L.syncHelper(); } else { L.wantContinuous = !isServer; setState('tap'); } return; }
    hearing(run);
  }
  function hearing(run) {
    const it = L.queue[L.i]; setState('listen'); $('heard').textContent = ''; L.restarts = 0;
    const armSilence = () => { clearTimeout(silenceTimer); silenceTimer = setTimeout(() => { if (run === L.run) nudge(run); }, 11000); };
    armSilence();
    onBusy = () => { if (run === L.run && L.phase === 'listen') { clearTimeout(silenceTimer); silenceTimer = setTimeout(() => { if (run === L.run) nudge(run); }, 22000); } };
    onWords = isFinal => {
      if (run !== L.run) return;
      const h = heardText(); $('heard').textContent = h ? '“' + h + '”' : '';
      if (!h) return;
      armSilence();
      if (langCommand(h)) return;
      if (isRight(it, h)) { onWords = null; clearTimers(); return right(run, h); }
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => { if (run === L.run) { onWords = null; clearTimers(); wrong(run, heardText()); } }, isFinal ? 1300 : 4500);
    };
    onDictState = state => { if (state === 'idle' && run === L.run && L.phase === 'listen') { const h = heardText(); if (h) { onWords = null; clearTimers(); isRight(it, h) ? right(run, h) : wrong(run, h); } else if (++L.restarts > 3) { clearTimers(); setState('tap'); } else startMic().then(ok => { if (run !== L.run || L.phase !== 'listen') return; if (!ok) { clearTimers(); setState(micDenied || !micReady() ? 'helper' : 'tap'); L.syncHelper(); } else if (isServer) setState('listen'); }); } };
  }
  // the child said nothing: say the prompt once more, then wait quietly for a tap
  async function nudge(run) {
    onWords = null; clearTimers(); L.nudges++;
    await stopMic(); if (run !== L.run) return;
    if (L.nudges > 2) { setState('tap'); return; }
    setState('talk');
    const cur = L.queue[L.i], ok = await speak(cur.kind === 'tel' ? [{ t: tr('yousay'), l: DB.lang }, { t: cur.speak, l: 'te', slow: 2 }] : [{ t: tr('nudge'), l: DB.lang }, { t: cur.speak, slow: true }]); if (!ok || run !== L.run) return;
    listen(run);
  }
  // "Telugu" or "English" said by the child switches the teacher's language
  function langCommand(h) {
    if (L.queue[L.i].kind === 'tel') return false; // here the child is meant to speak Telugu
    const it = L.queue[L.i], wantsTe = /\btelugu\b|తెలుగు/i.test(h) || (/[\u0C00-\u0C7F]{2,}/.test(h) && DB.lang !== 'te'), wantsEn = /^\s*(in |speak |say in )?english\s*(please)?\s*$/i.test(h);
    if (wantsTe && DB.lang !== 'te' && !/telugu/i.test(it.target)) { setLang('te', true); return true; }
    if (wantsEn && DB.lang !== 'en') { setLang('en', true); return true; }
    return false;
  }
  async function right(run, heard) {
    const it = L.queue[L.i]; L.run++; const my = L.run;
    await stopMic();
    record(it, L.tries + 1, ''); L.results[L.i] = L.tries + 1 >= MAX_TRIES ? 'hard' : 'ok';
    if (L.tries + 1 >= MAX_TRIES && !L.redo.has(it.key)) L.redo.add(it.key);
    $('stage').classList.add('ok'); setState('talk'); drawDots();
    const p = tr('praise'); await speak([{ t: p[Math.floor(Math.random() * p.length)], l: DB.lang }]);
    if (my === L.run) next();
  }
  async function wrong(run, heard) {
    const it = L.queue[L.i]; L.run++; const my = L.run;
    await stopMic(); if (my !== L.run) return;
    if (heard) { setState('check'); if (await secondOpinion(it, heard)) { if (my === L.run) right(my, heard); return; } if (my !== L.run) return; }
    L.tries++; L.nudges = 0; drawTries(); rec(it.key).heard = (heard || '').slice(0, 80);
    if (L.tries >= MAX_TRIES) return giveUp(my, heard);
    teach();
  }
  async function giveUp(my, heard) {
    const it = L.queue[L.i]; record(it, 0, heard); L.results[L.i] = 'hard'; drawDots(); setState('talk');
    // come back to it once at the end of this lesson
    if (!L.redo.has(it.key)) { L.redo.add(it.key); L.queue.push(it); }
    await speak([{ t: tr('later'), l: DB.lang }]);
    if (my === L.run) next();
  }
  function next() {
    L.i++; L.tries = 0; L.nudges = 0;
    if (L.i >= L.queue.length) return finish();
    drawItem(); teach();
  }
  function skip() { if (!L.active) return; L.run++; hush(); clearTimers(); onWords = null; stopMic(); L.results[L.i] = L.results[L.i] || 'skip'; next(); }
  function startLesson(items, title, topic, viaTap) {
    if (!items.length) return;
    Object.assign(L, { active: true, queue: items.slice(), i: 0, tries: 0, results: [], title, topic, redo: new Set(), nudges: 0, wantContinuous: false });
    $('lessonTitle').textContent = title; show('lesson'); L.syncHelper(); drawItem(); warmSample(); justLinked = false; checkHelper();
    // the first microphone start must come straight from the tap, before any speaking
    primeVoice(); if (micReady()) holdMic(); if (isNative && isIOS) continuous = true;
    if (micReady() && !isNative && dictState !== 'listening') { try { dict.start().then(() => stopMic(true).then(() => teach()), err => { if (err && err.code === 'not_granted') { micDenied = true; refreshMicNote(); } teach(); }); } catch (e) { teach(); } }
    else teach();
  }
  function finish() {
    L.active = false; L.run++; onWords = null; clearTimers(); stopMic(true); continuous = false; releaseMic();
    const seen = new Map(); L.queue.forEach((it, k) => { if (L.results[k] && L.results[k] !== 'skip' && seen.get(it.key) !== 'hard') seen.set(it.key, L.results[k]); });
    const okN = [...seen.values()].filter(v => v === 'ok').length, hard = [...seen.keys()].filter(k => seen.get(k) === 'hard').map(k => ALL.get(k));
    if (seen.size) { DB.sessions.unshift({ d: Date.now(), title: L.title, ok: okN, n: seen.size }); DB.sessions = DB.sessions.slice(0, 40); save(); }
    const stars = seen.size ? Math.max(1, Math.round(3 * okN / seen.size)) : 0;
    $('stars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    $('doneLine').textContent = okN + ' of ' + seen.size + ' said right';
    $('doneHardCard').hidden = !hard.length; fillList($('doneHard'), hard, false);
    $('moreBtn').hidden = !L.topic;
    show('done'); speak([{ t: tr('done'), l: DB.lang }]);
  }
  function endLesson() { L.run++; hush(); clearTimers(); onWords = null; stopMic(true); continuous = false; releaseMic(); if (L.results.some(Boolean)) finish(); else { L.active = false; show('home'); } }
  L.syncHelper = () => { const h = $('helper'), cur = L.active && L.queue[L.i], tel = !!cur && cur.kind === 'tel'; h.hidden = micReady() && !isIOS && !tel; $('helperNote').textContent = DB.helper ? 'Grown-up mode. Listen and tap.' : isServer && !micDenied && !spState.open ? restingText() + ' A grown-up can listen and tap.' : micReady() ? 'If the microphone misses it, a grown-up can tap.' : 'No microphone here. A grown-up listens and taps.'; };

  $('mic').addEventListener('click', () => {
    if (!L.active) return;
    if (L.phase === 'tap' || L.phase === 'listen') { const run = L.run; onWords = null; clearTimers(); primeVoice(); holdMic(); (isNative || isServer ? stopMic(true) : Promise.resolve()).then(() => startMic(true)).then(ok => { if (run !== L.run) return; if (ok) { if (!isServer && (L.wantContinuous || (isNative && isIOS))) continuous = true; L.nudges = 0; hearing(run); } else if (micDenied || !micReady()) { setState('helper'); L.syncHelper(); } else setState('tap'); }); }
    else if (L.phase === 'helper') { hush(); teach(); }
  });
  $('sayAgain').addEventListener('click', () => { if (L.active) { L.run++; hush(); primeVoice(); teach(); } });
  $('skip').addEventListener('click', skip);
  $('endLesson').addEventListener('click', endLesson);
  $('hRight').addEventListener('click', () => { if (L.active) { hush(); right(L.run, ''); } });
  $('hWrong').addEventListener('click', () => { if (L.active) { hush(); wrong(L.run, ''); } });

  /* ---------- 7. screens ---------- */
  const VIEWS = ['home', 'topics', 'lesson', 'done', 'report'];
  function show(v) { VIEWS.forEach(id => $(id).hidden = id !== v); if (v === 'home') drawHome(); if (v === 'report') drawReport(); window.scrollTo(0, 0); }
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { hush(); show(b.dataset.go); }));
  function setLang(l, reteach) {
    DB.lang = l; save();
    [['langEn', 'en'], ['langTe', 'te'], ['lLangEn', 'en'], ['lLangTe', 'te']].forEach(([id, v]) => $(id).setAttribute('aria-pressed', String(v === l)));
    if (L.active) { drawSub(); if (reteach) { L.run++; hush(); clearTimers(); onWords = null; teach(0); } }
  }
  [['langEn', 'en'], ['langTe', 'te'], ['lLangEn', 'en'], ['lLangTe', 'te']].forEach(([id, v]) => $(id).addEventListener('click', () => setLang(v, id[0] === 'l')));

  function meter(items) {
    const m = document.createElement('div'); m.className = 'meter';
    const known = items.filter(it => ['known', 'learning'].includes(statusOf(it.key))).length, hard = items.filter(it => statusOf(it.key) === 'hard').length;
    const g = document.createElement('i'); g.className = 'g'; g.style.width = (100 * known / items.length) + '%';
    const h = document.createElement('i'); h.className = 'h'; h.style.width = (100 * hard / items.length) + '%';
    m.append(g, h); return m;
  }
  function tile(emoji, title, small, items, onClick) {
    const b = document.createElement('button'); b.className = 'tile';
    const e = document.createElement('span'); e.className = 'em'; e.textContent = emoji || '📘';
    const t = document.createElement('b'); t.textContent = title;
    const s = document.createElement('small'); s.textContent = small;
    b.append(e, t, s, meter(items)); b.addEventListener('click', onClick); return b;
  }
  function drawHome() {
    const hard = hardItems(), a = $('againBtn'); a.hidden = !hard.length;
    $('againSub').textContent = hard.length + (hard.length === 1 ? ' item to try again' : ' items to try again');
    const box = $('subjects'); box.textContent = '';
    SUBJECTS.forEach(s => { const items = s.topics.flatMap(t => t.items); box.appendChild(tile(s.emoji, s.name, s.topics.length + ' topics', items, () => openSubject(s))); });
  }
  $('againBtn').addEventListener('click', () => startLesson(hardItems().slice(0, LESSON_SIZE), 'Practise again', null, true));
  function openSubject(s) {
    $('topicsTitle').textContent = s.name; const box = $('topicGrid'); box.textContent = '';
    s.topics.forEach(t => { const done = t.items.filter(it => statusOf(it.key) !== 'new').length; box.appendChild(tile(t.emoji, t.title, done + ' of ' + t.items.length + ' tried', t.items, () => startLesson(pick(t), t.title, t, true))); });
    show('topics');
  }
  $('moreBtn').addEventListener('click', () => { if (L.topic) startLesson(pick(L.topic), L.topic.title, L.topic, true); });

  function fillList(ul, items, withHeard) {
    ul.textContent = '';
    if (!items.length) { const li = document.createElement('li'); li.className = 'm'; li.textContent = 'Nothing here yet.'; ul.appendChild(li); return; }
    items.forEach(it => {
      const li = document.createElement('li'), w = document.createElement('span'), m = document.createElement('span'); w.className = 'w'; m.className = 'm';
      w.textContent = it.label || it.target; if (it.kind === 'tel') w.classList.add('te'); const r = DB.items[it.key] || {};
      m.textContent = it.subj.name + ' · ' + it.topic.title + (withHeard && r.heard ? ' · heard “' + r.heard + '”' : '');
      li.append(w, m); ul.appendChild(li);
    });
  }
  function drawReport() {
    const keys = Object.keys(DB.items).filter(k => ALL.has(k) && DB.items[k].last);
    const n = s => keys.filter(k => statusOf(k) === s).length;
    const stat = $('stat'); stat.textContent = '';
    [[keys.length, 'items tried'], [n('known'), 'known well'], [n('learning'), 'still learning'], [n('hard'), 'need more practice']].forEach(([v, l]) => { const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = v; s.textContent = l; d.append(b, s); stat.appendChild(d); });
    const by = $('bySubject'); by.textContent = '';
    SUBJECTS.forEach(s => { const items = s.topics.flatMap(t => t.items), row = document.createElement('div'), name = document.createElement('span'); row.className = 'subjrow';
      const tried = items.filter(it => statusOf(it.key) !== 'new').length; name.textContent = s.emoji + ' ' + s.name + ' · ' + tried + ' of ' + items.length; row.append(name, meter(items)); by.appendChild(row); });
    fillList($('hardList'), hardItems().reverse(), true);
    const sl = $('sessList'); sl.textContent = '';
    if (!DB.sessions.length) { const li = document.createElement('li'); li.className = 'm'; li.textContent = 'No lessons yet.'; sl.appendChild(li); }
    DB.sessions.slice(0, 12).forEach(s => { const li = document.createElement('li'), w = document.createElement('span'), m = document.createElement('span'), p = document.createElement('span'); w.className = 'w'; m.className = 'm';
      w.textContent = s.title; m.textContent = new Date(s.d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + new Date(s.d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      p.className = 'pill' + (s.ok === s.n ? ' g' : ''); p.textContent = s.ok + ' of ' + s.n; li.append(w, m, p); sl.appendChild(li); });
    document.querySelectorAll('[data-rate]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.rate === DB.rate)));
    $('helperToggle').textContent = DB.helper ? 'Grown-up listens: on' : 'Grown-up listens: off';
    $('resetAsk').hidden = true;
    const hl = $('helperLine'); if (hl) { hl.hidden = !SP; if (SP) { $('helperText').textContent = 'Listening helper: ' + SP.url.replace(/^https:\/\//, '') + (!isServer ? ' (not used on this device)' : spState.badKey ? ' · key refused' : spState.down ? ' · cannot be reached' : spState.open ? ' · awake' : ' · resting until ' + (spState.opens || '4 pm')); } }
  }
  $('openReport').addEventListener('click', () => show('report'));
  document.querySelectorAll('[data-rate]').forEach(b => b.addEventListener('click', () => { DB.rate = +b.dataset.rate; save(); drawReport(); speak([{ t: 'Three ones are three.' }]); }));
  $('helperToggle').addEventListener('click', () => { DB.helper = !DB.helper; save(); drawReport(); });
  $('resetBtn').addEventListener('click', () => { $('resetAsk').hidden = false; });
  $('helperOff').addEventListener('click', () => { try { localStorage.removeItem(SPEECH_STORE); } catch (e) {} location.reload(); });
  $('resetNo').addEventListener('click', () => { $('resetAsk').hidden = true; });
  $('resetYes').addEventListener('click', () => { DB.items = {}; DB.sessions = []; save(); drawReport(); });
  $('adviceBtn').addEventListener('click', async () => {
    if (!sampleFn) return; const out = $('advice'), btn = $('adviceBtn'); btn.disabled = true; out.textContent = 'Thinking…';
    const hard = hardItems().slice(-25).map(it => '- ' + it.target + ' (' + it.subj.name + ', ' + it.topic.title + '; tries ' + DB.items[it.key].tries + (DB.items[it.key].heard ? '; microphone heard "' + DB.items[it.key].heard + '"' : '') + ')').join('\n');
    const subj = SUBJECTS.map(s => { const items = s.topics.flatMap(t => t.items); return s.name + ': ' + items.filter(it => statusOf(it.key) === 'known').length + ' known, ' + items.filter(it => statusOf(it.key) === 'learning').length + ' learning, ' + items.filter(it => statusOf(it.key) === 'hard').length + ' hard, of ' + items.length; }).join('\n');
    const prompt = 'You are a kind special-education teacher writing to the parent of an autistic child who practises by repeating short spoken lines after a talking teacher app. Using the record below, write a short plain-text note (no markdown, under 130 words): what is going well, the two or three things to practise next, and one simple tip for the hard items. If the record is empty, say so and suggest where to start.\n\nSubjects:\n' + subj + '\n\nHard items:\n' + (hard || 'none yet') + '\n\nRecent lessons:\n' + (DB.sessions.slice(0, 8).map(s => s.title + ': ' + s.ok + ' of ' + s.n).join('\n') || 'none yet');
    try { const res = await sampleFn(prompt, { model: 'claude-fable-5-2', modelTier: 'default', cache: false, onText: ({ text }) => { if (text) out.textContent = text; } }); out.textContent = res.text || 'No answer came back. Try again in a minute.'; sampleOK = true; }
    catch (e) { out.textContent = e && e.code === 'rate_limited' ? 'The teacher is busy. Try again in a minute.' : 'The teacher could not answer here.'; }
    btn.disabled = false;
  });

  // leaving the page (another app or tab) switches the microphone and voice off; a tap on the mic carries on
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkHelper(); if (document.hidden && L.active) { L.run++; hush(); clearTimers(); onWords = null; stopMic(true); continuous = false; releaseMic(); setState('tap'); } });
  window.addEventListener('pagehide', () => { hush(); stopMic(true); releaseMic(); });
  $('ver').textContent = BUILD;
  setLang(DB.lang); show('home');
  window.__teacher = { isRight, teLatin, soundKey, normTokens, numbersIn, SUBJECTS, ALL, L, DB: () => DB };
})();
