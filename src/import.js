// قراءة ملفات xlsx و csv محليًا في المتصفح دون مكتبات
const Analysis_ = () => typeof Analysis !== 'undefined' ? Analysis : require('./analysis.js');
const Importer = (() => {
  function delimited(text) {
    text = text.replace(/^\ufeff/, '');
    const first = text.split('\n')[0], sep = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
    const rows = [[]]; let cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && cell === '') q = true;
      else if (c === sep) { rows.at(-1).push(cell); cell = ''; }
      else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    rows.at(-1).push(cell);
    while (rows.length && rows.at(-1).every(x => !x.trim())) rows.pop();
    return rows;
  }
  async function unzip(buf) {
    const d = new DataView(buf), files = {}; let e = buf.byteLength - 22;
    while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip');
    let p = d.getUint32(e + 16, true);
    for (let n = d.getUint16(e + 10, true); n--;) {
      const nl = d.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
      files[name] = { m: d.getUint16(p + 10, true), size: d.getUint32(p + 20, true), at: d.getUint32(p + 42, true) };
      p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    }
    return async name => {
      const z = files[name]; if (!z) return null;
      const s = z.at + 30 + d.getUint16(z.at + 26, true) + d.getUint16(z.at + 28, true), raw = new Uint8Array(buf, s, z.size);
      const txt = z.m === 0 ? new TextDecoder().decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return new DOMParser().parseFromString(txt, 'text/xml');
    };
  }
  const text = n => [...n.getElementsByTagNameNS('*', 't')].filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  async function xlsx(buf, every) {
    const get = await unzip(buf), all = (n, t) => n ? [...n.getElementsByTagNameNS('*', t)] : [];
    const wb = await get('xl/workbook.xml'), rel = await get('xl/_rels/workbook.xml.rels'), shared = all(await get('xl/sharedStrings.xml'), 'si').map(n => text(n)), sheets = all(wb, 'sheet').filter(s => !/hidden/i.test(s.getAttribute('state') || ''));
    const one = async sh => {
    const rid = sh && [...sh.attributes].find(a => a.localName === 'id' && a.prefix)?.value;
    const target = all(rel, 'Relationship').find(x => x.getAttribute('Id') === rid)?.getAttribute('Target') || 'worksheets/sheet1.xml';
    const doc = await get(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
    return all(doc, 'row').map(row => {
      const out = [];
      all(row, 'c').forEach((c, i) => {
        const ref = (c.getAttribute('r') || '').match(/^[A-Z]+/), k = ref ? [...ref[0]].reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1 : i;
        const v = all(c, 'v')[0]?.textContent ?? '', t = c.getAttribute('t');
        out[k] = t === 's' ? shared[+v] ?? '' : t === 'inlineStr' ? text(c) : v;
      });
      return Array.from(out, x => x ?? '');
    }).filter(r => r.some(x => String(x).trim()));
    };
    if (!every) return one(sheets[0]);
    const out = []; for (const s of sheets) out.push({ name: s.getAttribute('name') || '', rows: await one(s) }); return out.filter(s => s.rows.length);
  }
  // يتعرف على أعمدة: الاسم، القبلي، البعدي، المجموعة
  function map(rows, postOnly) {
    const find = (r, re) => r.findIndex(c => re.test(String(c)));
    const h = rows.slice(0, 15).findIndex(r => r.some(c => /قبل|بعد|\bpre|\bpost/i.test(c)) && r.every(c => num(c) == null));
    let body = rows, name, pre, post, group = -1;
    if (h >= 0) { const r = rows[h]; body = rows.slice(h + 1); name = find(r, /اسم|طالب|name|student/i); pre = find(r, /قبل|\bpre/i); post = find(r, /بعد|\bpost/i); group = find(r, /مجموع|group/i); }
    else {
      const w = Math.max(0, ...rows.map(r => r.length)), nums = [];
      name = -1;
      for (let k = 0; k < w; k++) {
        const v = rows.map(r => String(r[k] ?? '').trim()).filter(Boolean), n = v.map(num);
        if (!v.length) continue;
        if (n.filter(x => x != null).length < v.length / 2) { if (name < 0) name = k; }
        else nums.push({ k, serial: v.length > 2 && n.every((x, i) => x === n[0] + i) && n[0] === 1 });
      }
      const want = postOnly ? 1 : 2, use = nums.length > want ? nums.filter((x, i) => !(i === 0 && x.serial)) : nums;
      pre = postOnly ? -1 : use[0]?.k ?? -1; post = postOnly ? use[0]?.k ?? -1 : use[1]?.k ?? -1;
    }
    const at = (r, k) => k >= 0 ? String(r[k] ?? '').trim() : '', main = [], ctrl = [];
    for (const r of body) {
      const o = { name: at(r, name), pre: at(r, pre), post: at(r, post) };
      if (!o.name && !o.pre && !o.post) continue;
      (group >= 0 && /ضابط|control/i.test(at(r, group)) ? ctrl : main).push(o);
    }
    return { main, ctrl, grouped: group >= 0, found: post >= 0 && (postOnly || pre >= 0) };
  }
  // Excel العربي قد يحفظ csv بترميز windows-1256
  const decode = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1256').decode(b); } };
  const read = async file => /\.xlsx$/i.test(file.name) ? xlsx(await file.arrayBuffer()) : delimited(decode(await file.arrayBuffer()));
  const readSheets = async file => /\.xlsx$/i.test(file.name) ? xlsx(await file.arrayBuffer(), true) : [{ name: file.name, rows: delimited(decode(await file.arrayBuffer())) }];

  /* ملف «تحليل الورقة الامتحانية»: صف للأسئلة (س1، س2…)، ثم صف الدرجة العليا، ثم الطلبة */
  function paper(sheets) {
    const isQ = c => /^\s*(س|السؤال|سؤال|Q)\s*[\d٠-٩]+/i.test(String(c));
    for (const { rows } of sheets) {
      const h = rows.slice(0, 15).findIndex(r => r.filter(isQ).length >= 2);
      if (h < 0) continue;
      const m = rows.slice(h + 1, h + 4).findIndex(r => /(درجة|الدرجات).*(عليا|عظمى|كاملة|نهائية|سؤال)|^\s*max/i.test(r.slice(0, 3).join(' ')));
      if (m < 0) continue;
      const top = rows[h + 1 + m], q = rows[h].map((c, k) => ({ k, q: String(c).trim(), max: num(top[k]) })).filter(x => isQ(x.q) && x.max > 0);
      if (!q.length) continue;
      const nk = Math.max(0, rows[h].findIndex(c => /اسم|طالب|name/i.test(String(c))));
      const st = rows.slice(h + 2 + m).map(r => ({ name: String(r[nk] ?? '').trim(), s: q.map(x => String(r[x.k] ?? '').trim()) })).filter(r => r.s.some(Boolean));
      if (!st.length) return { empty: true };
      let levels = [];
      for (const s of sheets) { // جدول المستويات: عمود الحد الأدنى يليه اسم المستوى
        const l = s.rows.findIndex(r => r.some((c, k) => /^المستويات$/.test(String(c).trim()) && /^المستوى$/.test(String(r[k + 1] ?? '').trim())));
        if (l < 0) continue;
        const k = s.rows[l].findIndex(c => /^المستويات$/.test(String(c).trim()));
        for (const r of s.rows.slice(l + 1)) { const min = num(r[k]), name = String(r[k + 1] ?? '').trim(); if (min == null || !name) break; levels.push({ name, min: String(min) }); }
        break;
      }
      return { items: q.map(x => ({ q: x.q, max: String(x.max) })), levels, rows: st };
    }
    return null;
  }

  /* ملفات التقديرات ونسب الإتقان: تخمين الأعمدة ثم الحساب بعد اعتماد المستخدم */
  const { num, BANDS, MASTERY } = Analysis_();
  const cell = (r, k) => k >= 0 ? String(r[k] ?? '').trim() : '';
  const letter = s => { const c = s.replace(/[\s+\-ـ.]/g, ''); return { 'أ': 0, 'ا': 0, A: 0, 'ب': 1, B: 1, 'ج': 2, C: 2, 'د': 3, D: 3, 'ه': 4, E: 4, F: 4 }[c.toUpperCase()] ?? -1; };
  const isVal = s => num(s) != null || letter(s) >= 0;
  function guess(rows, type) {
    const w = Math.max(0, ...rows.map(r => r.length)), start = Math.max(0, rows.findIndex(r => r.filter(c => String(c).trim()).length > 1 && r.some(c => isVal(String(c).trim()))));
    const body = rows.slice(start), head = start ? rows[start - 1] : [], cols = Array.from({ length: w }, (_, k) => {
      const v = body.map(r => cell(r, k)).filter(Boolean), n = v.map(num), label = cell(head, k);
      return { k, label: label || `العمود ${k + 1}`, val: v.length > 0 && v.filter(isVal).length >= v.length * 0.6, serial: v.length > 1 && n.every((x, i) => x === n[0] + i) && (n[0] === 1 && /^(م|#|ت|رقم.*|)$/.test(label)), empty: !v.length };
    });
    const vals = cols.filter(c => c.val && !c.serial), at = re => vals.find(c => re.test(c.label))?.k ?? -1;
    let before = at(/قبل|سابق|الأول|الاول|before|\bpre/i), after = at(/بعد|حالي|الثاني|نهائي|after|\bpost/i);
    if (after < 0) after = [...vals].reverse().find(c => c.k !== before && /نسب|[إا]تقان|تقدير|مجموع|درج/.test(c.label))?.k ?? [...vals].reverse().find(c => c.k !== before)?.k ?? -1;
    if (after < 0) { after = before; before = -1; }
    const texts = cols.filter(c => !c.val && !c.empty), text = (texts.find(c => /صف|شعب|مهار|وحد|ماد|كفا|معيار/.test(c.label)) || (type === 'mastery' && texts[0]) || {}).k ?? -1;
    const used = [before, after].filter(k => k >= 0), sample = body.flatMap(r => used.map(k => cell(r, k))).filter(Boolean), nums = sample.map(num).filter(x => x != null), top = Math.max(0, ...nums);
    const pctLike = sample.some(s => /[%٪]$/.test(s)) || (nums.length > 0 && top <= 1) || used.some(k => /نسب|[إا]تقان|%|٪/.test(cols[k].label));
    return { start, cols: cols.filter(c => !c.empty), text, before, after, kind: type === 'grades' ? 'grades' : pctLike ? 'pct' : 'scores', max: String([10, 15, 20, 25, 30, 40, 50, 60, 100].find(x => x >= top) || Math.ceil(top)) };
  }
  function tabulate(rows, o) {
    const total = /^\s*(ال)?(مجموع|[إا]جمالي|متوسط|معدل|نسبة العامة)/, body = rows.slice(o.start).filter(r => !r.some(c => total.test(String(c)) && !isVal(String(c).trim()))), max = num(o.max), out = { skipped: 0, used: 0, rows: [] };
    const cut = MASTERY; const get = (r, k) => { const s = cell(r, k); if (!s) return null; const l = letter(s), n = num(s); if (l >= 0) { if (o.kind === 'scores') { out.skipped++; return null; } out.letters = true; return { l }; } if (n == null || !(max > 0) || n < 0 || n > max) { out.skipped++; return null; } return { l: BANDS.findIndex(b => n / max * 100 >= b[1] - 1e-9), p: n / max * 100 }; };
    if (o.kind === 'grades') {
      const c = { before: [0, 0, 0, 0, 0], after: [0, 0, 0, 0, 0] }, mast = { before: 0, after: 0 };
      for (const r of body) { let any = false; for (const k of ['before', 'after']) { const g = get(r, o[k]); if (g) { c[k][g.l]++; if (g.p >= cut - 1e-9) mast[k]++; any = true; } } if (any) out.used++; }
      out.mast = Object.fromEntries(['before', 'after'].map(k => [k, o[k] >= 0 && !out.letters ? String(mast[k]) : ''])); // الحروف لا تكفي لحساب 75%
      out.rows = BANDS.map((b, i) => ({ text: b[0], before: o.before >= 0 ? String(c.before[i]) : '', after: o.after >= 0 ? String(c.after[i]) : '' }));
    } else if (o.kind === 'pct') {
      const raw = body.flatMap(r => [cell(r, o.before), cell(r, o.after)]).filter(Boolean), frac = raw.length > 0 && raw.every(s => !/[%٪]$/.test(s) && !(num(s) > 1)) && raw.some(s => num(s) > 0);
      const one = s => { if (!s) return ''; const n = num(s); if (n == null || n < 0 || n > 100) { out.skipped++; return ''; } return String(+(frac ? n * 100 : n).toFixed(2)); };
      for (const r of body) { const q = { text: cell(r, o.text), before: one(cell(r, o.before)), after: one(cell(r, o.after)) }; if (q.before || q.after) { out.rows.push(q); out.used++; } }
    } else {
      const g = new Map();
      for (const r of body) {
        const name = cell(r, o.text) || 'جميع الطلبة'; let any = false;
        for (const k of ['before', 'after']) { const v = get(r, o[k]); if (!v) continue; if (!g.has(name)) g.set(name, { before: [0, 0], after: [0, 0] }); const t = g.get(name)[k]; t[1]++; any = true; if (v.p >= cut - 1e-9) t[0]++; }
        if (any) out.used++;
      }
      const p = t => t[1] ? String(+(t[0] / t[1] * 100).toFixed(2)) : '';
      out.rows = [...g].map(([text, t]) => ({ text, before: p(t.before), after: p(t.after) }));
    }
    return out;
  }
  return { delimited, read, readSheets, paper, map, guess, tabulate };
})();
if (typeof module !== 'undefined') module.exports = Importer;
