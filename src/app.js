const { f, num } = Analysis, $ = (s, r = document) => r.querySelector(s), main = $('#main');
const SPECS = ['التربية الإسلامية', 'اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات', 'العلوم', 'الدراسات الاجتماعية', 'تقنية المعلومات', 'الفنون التشكيلية', 'الرياضة المدرسية', 'المهارات الموسيقية', 'المهارات الحياتية', 'التوجيه المهني', 'الإرشاد الاجتماعي والنفسي', 'مصادر التعلم', 'صعوبات التعلم', 'الإدارة المدرسية'];
const TYPES = {
  exam: ['تحليل الورقة الامتحانية', 'ارفع ملف Excel ويظهر التحليل'],
  grades: ['نتائج الاختبار النهائي', 'عدد تقدير أ ونسبة الإتقان من مجموع الدرجات'],
  mastery: ['نسبة الإتقان للصفوف', 'مقارنة نسب الصفوف أو المهارات'],
  test: ['الاختبارات', 'درجات قبلية وبعدية، مع مجموعة ضابطة أو بدونها'],
  observation: ['الملاحظة', 'بطاقة معايير تُقدَّر قبل المبادرة وبعدها'],
  interview: ['المقابلة', 'آراء مصنفة في محاور: إيجابي ومحايد وسلبي'],
  survey: ['الاستبانة', 'عبارات بمقياس من خمسة خيارات'],
};
const DESIGNS = { control: ['قبلي وبعدي مع مجموعة ضابطة', 'الأقوى في إثبات الأثر'], prepost: ['قبلي وبعدي لمجموعة واحدة', 'عند تعذر وجود مجموعة ضابطة'], postonly: ['بعدي فقط مع مجموعة ضابطة', 'إذا لم يُطبَّق اختبار قبلي'] };
const FIELDS = ['id', 'title', 'specialty', 'owner', 'period', 'target', 'count', 'summary', 'goals', 'steps', 'impact', 'next', 'link'];

/* ---------- البيانات ---------- */
const str = (v, n = 5000) => String(v ?? '').slice(0, n);
const blankRow = t => t === 'survey' ? { text: '', c: ['', '', '', '', ''] } : t === 'interview' ? { text: '', pos: '', neu: '', neg: '' } : t === 'observation' || t === 'mastery' || t === 'grades' ? { text: '', before: '', after: '' } : { name: '', pre: '', post: '' };
const blanks = (t, n) => Array.from({ length: n }, () => blankRow(t));
const levelRows = a => Analysis.BANDS.map((b, i) => ({ text: b[0], before: a?.[i]?.before ?? '', after: a?.[i]?.after ?? '' }));
const newMeasure = type => type === 'exam' ? { type, title: '', before: null, after: null, rows: [] } : type === 'grades' ? { type, title: '', mast: { before: '', after: '' }, rows: levelRows() } : ({ type, title: '', ...(type === 'test' ? { design: 'prepost', max: '20', rows: blanks('test', 10), ctrl: blanks('test', 10) } : { n: '', scale: '5', quotes: '', rows: blanks(type, 4) }) });
function paperSet(p) {
  if (!p || !Array.isArray(p.items) || !Array.isArray(p.rows)) return null;
  return { file: str(p.file, 200), items: p.items.slice(0, 200).map(q => ({ q: str(q?.q, 60), max: str(q?.max, 20) })), levels: (Array.isArray(p.levels) ? p.levels : []).slice(0, 12).map(l => ({ name: str(l?.name, 40), min: str(l?.min, 20) })), rows: p.rows.slice(0, 2000).map(r => ({ name: str(r?.name, 200), s: (Array.isArray(r?.s) ? r.s : []).slice(0, 200).map(v => str(v, 20)) })) };
}
function normalize(o) {
  if (!o || typeof o !== 'object') return null;
  const r = Object.fromEntries(FIELDS.map(k => [k, str(o[k])]));
  r.id ||= newId(); r.demo = !!o.demo; r.rev = Number(o.rev) || 0; r.updatedAt = Number(o.updatedAt) || 0;
  const row = (t, q) => { const b = blankRow(t); for (const k in b) b[k] = k === 'c' ? [0, 1, 2, 3, 4].map(i => str(q?.c?.[i], 20)) : str(q?.[k], 500); return b; };
  r.measures = (Array.isArray(o.measures) ? o.measures : []).filter(m => m && Object.hasOwn(TYPES, m.type)).map(m => {
    if (m.type === 'exam') return { type: 'exam', title: str(m.title, 300), rows: [], before: paperSet(m.before), after: paperSet(m.after) };
    const list = a => (Array.isArray(a) ? a : []).slice(0, 2000).map(q => row(m.type, q));
    return { type: m.type, title: str(m.title, 300), rows: m.type === 'grades' ? levelRows(list(m.rows)) : list(m.rows), ...(m.type === 'grades' ? { mast: { before: str(m.mast?.before, 20), after: str(m.mast?.after, 20) } } : m.type === 'test' ? { design: Object.hasOwn(DESIGNS, m.design) ? m.design : 'prepost', max: str(m.max, 20), ctrl: list(m.ctrl) } : { n: str(m.n, 20), scale: ['3', '4', '5'].includes(String(m.scale)) ? String(m.scale) : '5', quotes: str(m.quotes) }) };
  });
  return r;
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
class Conflict extends Error {}
// نسخة للإرسال أو النشر: بلا أسماء طلبة
const nameless = i => ({ ...i, measures: i.measures.map(m => m.type === 'test' ? { ...m, rows: m.rows.map(r => ({ ...r, name: '' })), ctrl: m.ctrl.map(r => ({ ...r, name: '' })) } : m.type === 'exam' ? { ...m, ...Object.fromEntries(['before', 'after'].map(k => [k, m[k] && { ...m[k], file: '', rows: m[k].rows.map(r => ({ ...r, name: '' })) }])) } : m) });
const UPLOAD = 'https://github.com/am940022-del/afifa-initiatives/upload/main/docs';
const GONE = 'afifa-impact-deleted', readLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const KEY = 'afifa-impact-v1', CODE = 'afifa-impact-code';
const Store = {
  mode: 'local', items: [], published: [],
  isPublic(i) { return this.published.some(p => p.id === i.id && p.updatedAt >= i.updatedAt); },
  async sheet(path, opt) { // Google يقبل طلبًا بسيطًا من نوع نص فقط
    const id = path.split('/')[1], action = { PUT: 'save', DELETE: 'delete' }[opt.method] || 'list';
    const send = async code => (await fetch(BACKEND_URL, { method: 'POST', body: JSON.stringify({ code, action, id: id && decodeURIComponent(id), item: opt.body && JSON.parse(opt.body) }) })).json();
    let code = sessionStorage.getItem(CODE) || '', bad = '';
    for (;;) {
      if (action !== 'list' && !code) { code = await askCode(bad); if (!code) throw Object.assign(new Error('cancel'), { status: 'cancel' }); }
      const r = await send(code);
      if (r.status === 401) { sessionStorage.removeItem(CODE); code = ''; bad = 'الرمز غير صحيح.'; continue; }
      if (r.status === 409) throw new Conflict();
      if (r.status !== 200) throw Object.assign(new Error('http'), { status: r.status });
      if (code) sessionStorage.setItem(CODE, code);
      return r.data;
    }
  },
  async api(path, opt = {}) {
    if (this.mode === 'sheet') return this.sheet(path, opt);
    const res = await fetch('api/' + path, { ...opt, headers: { 'content-type': 'application/json', 'x-school-code': encodeURIComponent(sessionStorage.getItem(CODE) || '') } });
    if (res.status === 409) throw new Conflict();
    if (!res.ok) throw Object.assign(new Error('http'), { status: res.status });
    return res.json();
  },
  async init() {
    if (BACKEND_URL) this.mode = 'sheet';
    else if (location.protocol.startsWith('http')) {
      try { const r = await fetch('api/health'); if (r.ok && (await r.json()).app === 'impact') this.mode = 'server'; } catch { }
    }
    if (this.mode === 'local' && location.protocol.startsWith('http')) {
      try { const r = await fetch('data.json', { cache: 'no-cache' }), a = r.ok ? await r.json() : []; if (Array.isArray(a)) this.published = a.map(normalize).filter(Boolean); } catch { }
    }
    await this.load();
  },
  async load() {
    let raw = [];
    if (this.mode !== 'local') raw = await this.api('initiatives');
    else raw = readLS(KEY, []);
    if (!Array.isArray(raw)) raw = [];
    this.items = raw.map(normalize).filter(Boolean);
    if (this.mode === 'local') { // الأحدث يغلب، والنسخة المحلية عند التساوي
      const gone = readLS(GONE, {});
      for (const p of this.published) {
        const k = this.items.findIndex(i => i.id === p.id);
        if (k < 0) { if (!(gone[p.id] >= p.updatedAt)) this.items.push(p); } else if (p.updatedAt > this.items[k].updatedAt) this.items[k] = p;
      }
    }
  },
  persist(next) { localStorage.setItem(KEY, JSON.stringify(next.filter(i => !this.published.includes(i)))); this.items = next; },
  async save(i, keepTime) {
    i = { ...i, updatedAt: keepTime && i.updatedAt || Date.now() };
    if (this.mode === 'sheet') i = nameless(i); // الجدول معروض للجميع، فلا تُرسل أسماء الطلبة
    if (this.mode !== 'local') i = normalize(await this.api('initiatives/' + encodeURIComponent(i.id), { method: 'PUT', body: JSON.stringify(i) }));
    else await this.load(); // قد تكون نافذة أخرى حفظت بيانات جديدة
    const rest = this.items.filter(x => x.id !== i.id);
    this.mode !== 'local' ? this.items = [i, ...rest] : this.persist([i, ...rest]);
    return i;
  },
  async remove(id) {
    if (this.mode !== 'local') await this.api('initiatives/' + encodeURIComponent(id), { method: 'DELETE' });
    else { await this.load(); localStorage.setItem(GONE, JSON.stringify({ ...readLS(GONE, {}), [id]: Date.now() })); }
    const rest = this.items.filter(x => x.id !== id);
    this.mode !== 'local' ? this.items = rest : this.persist(rest);
  },
};
function askCode(bad) {
  return new Promise(done => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog" class="stack"><h2>رمز المدرسة</h2><p>يلزم الرمز للإضافة أو التعديل أو الحذف.</p><input type="password" aria-label="رمز المدرسة" autocomplete="current-password">${bad ? `<p role="alert" style="color:var(--bad)">${bad}</p>` : ''}<div class="row"><button class="btn pri" value="ok">متابعة</button><button class="btn quiet" value="no" type="button">إلغاء</button></div></form>`;
    document.body.append(d); d.showModal(); $('input', d).focus();
    $('[value=no]', d).onclick = () => d.close('no');
    d.onclose = () => { const v = d.returnValue === 'ok' ? $('input', d).value.trim() : ''; d.remove(); done(v); };
  });
}
async function guard(fn) {
  try { return await fn(); } catch (e) {
    if (e.status === 401) { login(); return; }
    if (e.status === 'cancel') return toast('لم يُحفظ التغيير، لأن الرمز لم يُدخل.');
    if (e.status === 429) return toast('محاولات كثيرة برمز خاطئ. انتظر دقيقة ثم حاول.', 6000);
    if (e.status === 503) return toast('لم يُضبط رمز المدرسة في جدول Google بعد.', 6000);
    toast(e instanceof Conflict ? 'عُدّلت هذه المبادرة من جهاز آخر بعد فتحك لها. انسخ تعديلاتك ثم أعد تحميل الصفحة.' : e.name === 'QuotaExceededError' ? 'مساحة التخزين في المتصفح ممتلئة. صدّر نسخة ثم احذف مبادرات قديمة.' : 'لم يتم الحفظ. تحقق من الاتصال ثم حاول مرة أخرى.', 7000);
  }
}

/* ---------- أدوات العرض ---------- */
let toastT; const toast = (m, ms = 3500) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); };
const chip = rs => { const v = new Set(rs.map(x => x.r.verdict)), k = v.size > 1 ? 'mix' : [...v][0]; return `<span class="chip ${k === 'mix' ? 'none' : k}">${{ pos: '▲ نتيجة إيجابية', neg: '▼ نتيجة سلبية', none: '● نتيجة غير حاسمة', info: '● نتائج موثقة', mix: '● نتائج متباينة' }[k]}</span>`; };
const demoChip = i => i.demo ? '<span class="chip demo">مثال ببيانات مصطنعة</span>' : '';
const results = i => i.measures.map(m => ({ m, r: Analysis.run(m) }));
const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

/* ---------- الصفحات ---------- */
function home() {
  const all = Store.items, n = all.length, people = Stats.sum(all.map(i => num(i.count) || 0));
  if (!n) return `<div class="stack-l"><section class="stack"><h1>كل مبادرة لها أثر. هنا نقيسه.</h1><p>يسجل كل تخصص مبادرته ونبذة عنها وطريقة قياس أثرها. تحلل المنصة البيانات وترسمها وتكتب صياغة الأثر.</p><div class="row"><a class="btn pri" href="#/new">أضف أول مبادرة</a>${Store.mode === 'local' ? '<button class="btn" data-act="examples">استعرض بأمثلة</button>' : ''}<a class="btn quiet" href="#/guide">كيف نقيس الأثر؟</a></div>${Store.mode === 'local' ? '<p class="small muted">الأمثلة ببيانات مصطنعة، ويمكن حذفها في أي وقت.</p>' : ''}</section></div>`;
  const rs = all.map(i => ({ i, rs: results(i).filter(x => x.r.ok) })), measured = rs.filter(x => x.rs.length).length;
  const tests = rs.flatMap(({ i, rs }) => rs.filter(x => x.r.type === 'test').map(({ m, r }) => ({ id: i.id, title: i.title, sub: i.specialty + (m.title ? `، ${m.title}` : '') + (i.demo ? ' (مثال)' : ''), r }))).sort((a, b) => b.r.main.d - a.r.main.d);
  const rates = rs.flatMap(({ i, rs }) => rs.flatMap(({ m, r }) => { const t = i.title + (i.demo ? ' (مثال)' : ''); return r.type === 'grades' ? [{ t: `${t}: الحاصلون على تقدير أ`, b: r.before?.p[0], a: r.after.p[0] }, ...(r.after.mn == null ? [] : [{ t: `${t}: نسبة الإتقان`, b: r.before?.mastery ?? null, a: r.after.mastery }])] : r.type === 'exam' ? [{ t: `${t}: الحاصلون على تقدير أ`, b: r.before?.top.p, a: r.after.top.p }, { t: `${t}: نسبة الإتقان`, b: r.before?.mastery.p, a: r.after.mastery.p }] : r.type === 'mastery' ? [{ t: `${t}: نسبة الإتقان`, b: r.before, a: r.after }] : []; }));
  return `<div class="stack-l"><section><h1>أثر مبادرات المدرسة</h1><div class="facts"><div><b>${n}</b><span>المبادرات المسجلة</span></div><div><b>${new Set(all.map(i => i.specialty)).size}</b><span>التخصصات المشاركة</span></div><div><b>${measured}</b><span>المبادرات المقيسة</span></div>${people ? `<div><b>${f(people)}</b><span>مجموع المستفيدين</span></div>` : ''}</div>
  ${all.some(i => i.demo) ? '<div class="row noprint" style="margin-top:16px"><span class="chip demo">تشمل الأرقام أمثلة مصطنعة</span><button class="btn quiet" data-act="clear-demo">احذف الأمثلة</button></div>' : ''}</section>
  ${rates.length ? `<section class="card"><h2>تقدير أ ونسبة الإتقان</h2>${Charts.rates(rates)}</section>` : ''}
  ${tests.length ? `<section class="card"><details><summary>مقارنة حجم الأثر في الاختبارات القبلية والبعدية</summary>${Charts.forest(tests)}</details></section>` : ''}
  <section class="card"><div class="row sp"><h2>أحدث المبادرات</h2><a href="#/all">عرض الكل</a></div>${list([...all].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5))}</section></div>`;
}
const list = a => `<ul class="list">${a.map(i => { const rs = results(i).filter(x => x.r.ok); return `<li class="ini"><div><a href="#/i/${encodeURIComponent(i.id)}">${esc(i.title)}</a><div class="small muted">${[i.specialty, i.target, i.period].filter(Boolean).map(esc).join('، ')}</div>${rs.length ? `<div class="small">${rs.map(x => `${TYPES[x.m.type][0]}: ${esc(x.r.headline)}`).join('<br>')}</div>` : ''}</div><div class="side">${demoChip(i)}${rs.length ? chip(rs) : '<span class="chip none">لم يُقَس بعد</span>'}</div></li>`; }).join('')}</ul>`;
const filt = { q: '', s: '' };
const filtered = () => { const q = filt.q.trim(), a = Store.items.filter(i => (!filt.s || i.specialty === filt.s) && (!q || [i.title, i.summary, i.owner, i.specialty].some(x => x.includes(q)))); return a.length ? list(a) : '<p class="muted">لا توجد مبادرات مطابقة. غيّر كلمة البحث أو التخصص.</p>'; };
function all() {
  const tools = '<div class="row"><button class="btn" data-act="export">نسخة احتياطية</button><label class="btn" tabindex="0">استيراد ملف مبادرة<input type="file" accept=".json,application/json" data-file="backup" multiple hidden></label></div>';
  return `<div class="stack"><h1>المبادرات</h1>
  ${Store.items.length ? `<div class="form"><label class="fld"><span>بحث</span><input data-filter="q" value="${esc(filt.q)}" type="search"></label><label class="fld"><span>التخصص</span><select data-filter="s"><option value="">كل التخصصات</option>${[...new Set(Store.items.map(i => i.specialty))].map(s => `<option ${s === filt.s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label></div><div class="card" id="list">${filtered()}</div>` : '<div class="card stack"><p>لم تُسجل مبادرات بعد.</p><a class="btn pri" href="#/new">أضف أول مبادرة</a></div>'}
  <section class="card"><details><summary>للمشرف: جمع المبادرات ونشرها</summary>${Store.mode === 'local' ? `<ol class="notes"><li>استورد ملفات المبادرات التي وصلتك من التخصصات.</li><li>جهّز ملف النشر.</li><li>ارفعه إلى GitHub من دون تغيير اسمه.</li></ol><div class="row" style="margin-block:16px"><label class="btn" tabindex="0">1. استيراد الملفات<input type="file" accept=".json,application/json" data-file="backup" multiple hidden></label><button class="btn" data-act="publish">2. تجهيز ملف النشر</button><a class="btn" href="${UPLOAD}" target="_blank" rel="noopener">3. الرفع إلى GitHub</a></div><p class="small muted">المنشور يراه الجميع. لا يشمل أسماء الطلبة ولا الأمثلة، فراجع النصوص قبل الرفع.</p><button class="btn quiet" data-act="export">حفظ نسخة احتياطية (تشمل الأسماء)</button>` : tools}</details></section></div>`;
}

function excludedNote(r) {
  const e = r.excluded || {}, a = [];
  if (e.missing) a.push(`استُبعد ${e.missing} من الطلبة لنقص إحدى الدرجات.`);
  if (e.invalid) a.push(`استُبعد ${e.invalid} من الصفوف لأن القيمة غير صالحة أو خارج المدى المسموح.`);
  return a;
}
function analysisView(m, r, full) {
  if (!r.ok) return `<p class="muted">${esc(r.msg)}</p>${excludedNote(r).map(x => `<p class="small">${x}</p>`).join('')}`;
  const notes = [...excludedNote(r), ...r.notes], q = r.main;
  let body = '';
  if (r.type === 'test') {
    const fr = (n, a, b) => `<tr><th>${n}</th><td>${a.n}</td><td>${f(a.mean)}</td><td>${f(a.sd)}</td><td>${f(a.min)}</td><td>${f(a.max)}</td></tr>`, E = r.exp, C = r.ctrl;
    const key = [[(q.diff > 0 ? '\u200e+' : '') + f(q.diff), C ? (q.kind === 'ancova' ? 'فرق المجموعتين بعد ضبط القبلي' : 'فرق المجموعتين') : 'فرق المتوسطين'], [f(q.d), `حجم الأثر (d)، ${r.level}`], [Analysis.pText(q.p), 'الدلالة (المطلوب أقل من 0.05)'], ...(E.blake != null ? [[f(E.blake), `نسبة بلاك (المقبول 1.2 فأكثر)`]] : [])];
    const wr = (n, w) => w ? `<tr><th>${n}</th><td>${f(w.diff)}</td><td>${f(w.lo)} إلى ${f(w.hi)}</td><td>${f(w.t)}</td><td>${f(w.df, 1)}</td><td>${Analysis.pText(w.p)}</td><td>${f(w.d)}</td><td>${f(w.eta2)}</td></tr>` : '';
    body = `<div class="key">${key.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div><div class="two"><div>${Charts.means(r)}</div><div>${Charts.levels(r)}</div></div>${Charts.pairs(r)}
    <details><summary>جدول التفاصيل الإحصائية</summary><div class="stack"><div class="scroll"><table><thead><tr><th>القياس</th><th>العدد</th><th>المتوسط</th><th>الانحراف المعياري</th><th>الأدنى</th><th>الأعلى</th></tr></thead><tbody>${E.pre ? fr('التجريبية: قبلي', E.pre) : ''}${fr('التجريبية: بعدي', E.post)}${C ? (C.pre ? fr('الضابطة: قبلي', C.pre) : '') + fr('الضابطة: بعدي', C.post) : ''}</tbody></table></div>
    <div class="scroll"><table><thead><tr><th>الاختبار الإحصائي</th><th>الفرق</th><th>فترة الثقة 95%</th><th>ت</th><th>درجات الحرية</th><th>الدلالة</th><th>d</th><th>مربع إيتا</th></tr></thead><tbody>${wr({ ancova: 'التباين المصاحب (ANCOVA)', welch: 'ت لعينتين مستقلتين (Welch)', paired: 'ت لعينتين مرتبطتين' }[q.kind], q)}${C ? wr('تغيّر التجريبية (ت مرتبطة)', E.within) + wr('تغيّر الضابطة (ت مرتبطة)', C.within) + wr('تكافؤ القبلي بين المجموعتين', r.baseline) : ''}</tbody></table></div>${q.kind === 'ancova' ? `<p class="small muted">المتوسطان البعديان المعدلان: التجريبية ${f(q.adj1)}، الضابطة ${f(q.adj2)}. قيمة ف = ${f(q.F)}.</p>` : ''}</div></details>`;
  } else if (r.type === 'exam') {
    const A = r.after, B = r.before, k = (v, t, was) => `<div><b>${v}</b><span>${t}${B ? `، وكان ${was}` : ''}</span></div>`;
    const share = x => `${f(x?.p, 1)}%`;
    body = `<div class="key">${k(share(A.mastery), `نسبة الإتقان: ${A.mastery.n} من ${A.n}`, share(B?.mastery))}${k(share(A.top), `تقدير أ: ${A.top.n} من ${A.n}`, share(B?.top))}${k(share(A.pass), `نسبة النجاح: ${A.pass.n} من ${A.n}`, share(B?.pass))}${k(`${f(A.meanP, 1)}%`, `متوسط الدرجات: ${f(A.mean)} من ${f(A.total)}`, f(B?.meanP, 1) + '%')}</div><p class="small muted">الإتقان: ${Analysis.MASTERY}% فأكثر من درجة الاختبار. تقدير أ: 90% فأكثر. النجاح: 50% فأكثر.</p>${Charts.examLevels(r)}
    ${r.hard.length ? `<div><h3>أسئلة تحتاج إلى معالجة</h3><ul class="notes cols3">${r.hard.map(q => `<li>${esc(q.q)}: نجح فيه ${q.pass} من ${q.n}</li>`).join('')}</ul></div>` : ''}
    <details><summary>تحليل كل سؤال</summary>${Charts.examItems(r)}<div class="scroll"><table><thead><tr><th>السؤال</th><th>الدرجة</th><th>المتوسط</th><th>الوسيط</th><th>الناجحون</th><th>نسبة النجاح</th><th>الدرجة النهائية</th><th>صفر</th><th>معامل الصعوبة</th></tr></thead><tbody>${A.items.map(q => `<tr><th>${esc(q.q)}</th><td>${f(q.max)}</td><td>${f(q.mean)}</td><td>${f(q.median)}</td><td>${q.pass}</td><td>${f(q.passP, 1)}%</td><td>${q.full}</td><td>${q.zero}</td><td>${f(q.d)}</td></tr>`).join('')}</tbody></table></div><p class="small muted">للورقة كاملة: الوسيط ${f(A.median)}، الانحراف المعياري ${f(A.sd)}، أعلى درجة ${f(A.hi)}، أقل درجة ${f(A.lo)}.</p></details>
    ${full ? '' : `<details><summary>نتائج الطلبة (تظهر في صفحة التعديل فقط)</summary><div class="scroll"><table><thead><tr><th>الاسم</th><th>المجموع</th><th>النسبة</th><th>المستوى</th><th>متقن</th></tr></thead><tbody>${[...A.students].sort((x, y) => x.sum - y.sum).map(s => `<tr><th>${esc(s.name || 'بلا اسم')}</th><td>${f(s.sum)}</td><td>${f(s.p, 1)}%</td><td>${esc(s.level)}</td><td>${s.p >= Analysis.MASTERY - 1e-9 ? 'نعم' : 'لا'}</td></tr>`).join('')}</tbody></table></div><p class="small muted">مرتبون من الأقل درجة، لتحديد من يحتاج إلى دعم.</p></details>`}`;
  } else if (r.type === 'grades') {
    const B = r.before, A = r.after, was = x => B ? `، وكان ${x}` : '';
    body = `<div class="key">${A.mn == null ? '' : `<div><b>${f(A.mastery, 1)}%</b><span>نسبة الإتقان: ${A.mn} من ${A.n}${B?.mn == null ? '' : was(f(B.mastery, 1) + '%')}</span></div>`}<div><b>${f(A.p[0], 1)}%</b><span>تقدير أ: ${A.c[0]} من ${A.n}${was(f(B?.p[0], 1) + '%')}</span></div></div><p class="small muted">الإتقان: ${Analysis.MASTERY}% فأكثر من درجة الاختبار. تقدير أ: 90% فأكثر.</p>${Charts.grades(r)}
    <div class="scroll"><table><thead><tr><th>التقدير</th>${B ? '<th>العدد قبل</th>' : ''}<th>العدد ${B ? 'بعد' : ''}</th>${B ? '<th>النسبة قبل</th>' : ''}<th>النسبة ${B ? 'بعد' : ''}</th></tr></thead><tbody>${Analysis.BANDS.map((b, i) => `<tr><th>${b[0]} <span class="muted small">(${b[2]})</span></th>${B ? `<td>${B.c[i]}</td>` : ''}<td>${A.c[i]}</td>${B ? `<td>${f(B.p[i], 1)}%</td>` : ''}<td>${f(A.p[i], 1)}%</td></tr>`).join('')}</tbody></table></div>`;
  } else body = { mastery: Charts.mastery, observation: Charts.obs, interview: Charts.inter, survey: Charts.surv }[r.type](r) + (r.type === 'interview' && m.quotes ? `<div><h3>من أقوال المشاركين</h3><p class="pre">${esc(m.quotes)}</p></div>` : '');
  return `<div class="stack"><div class="verdict ${r.verdict}">${esc(r.headline)}</div>${body}${notes.length ? `<ul class="notes small">${notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
}
function report(i) {
  const sec = (t, k) => i[k] ? `<div><h3>${t}</h3><p class="pre">${esc(i[k])}</p></div>` : '', text = i.impact || Analysis.impactText(i);
  return `<article class="stack-l"><header><div class="row">${demoChip(i)}</div><h1>${esc(i.title)}</h1><p class="muted">${[i.specialty, i.owner, i.target, i.count && `عدد المستفيدين: ${i.count}`, i.period].filter(Boolean).map(esc).join('، ')}</p>
  <div class="row noprint" style="margin-top:16px"><button class="btn pri" data-act="print">طباعة أو حفظ PDF</button><a class="btn" href="#/edit/${encodeURIComponent(i.id)}">تعديل</a><button class="btn del" data-act="delete" data-id="${esc(i.id)}">حذف</button></div>
  ${Store.mode === 'local' && !i.demo && !Store.isPublic(i) ? `<div class="live noprint stack" style="margin-top:16px;background:#fbf2dc"><p>حُفظت في جهازك. لتظهر للجميع، نزّل الملف وأرسله إلى المشرف على المنصة.</p><button class="btn" data-act="send" data-id="${esc(i.id)}">تنزيل ملف المبادرة</button></div>` : ''}</header>
  ${['summary', 'goals', 'steps', 'link'].some(k => i[k]) ? `<section class="card stack">${sec('نبذة عن المبادرة', 'summary')}${sec('الأهداف', 'goals')}${sec('خطوات التنفيذ', 'steps')}${/^https?:\/\//i.test(i.link) ? `<p><a href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">الشواهد والصور</a></p>` : ''}</section>` : ''}
  ${text ? `<section class="card stack"><h2>الأثر</h2><p class="pre">${esc(text)}</p></section>` : ''}
  ${results(i).map(({ m, r }) => `<section class="card stack"><div><h2>${esc(m.title || TYPES[m.type][0])}</h2><p class="small muted">${m.title ? TYPES[m.type][0] : ''}${m.type === 'test' ? (m.title ? '، ' : '') + DESIGNS[m.design][0] : ''}</p></div>${analysisView(m, r, true)}</section>`).join('') || '<section class="card stack"><p>لم تُضف شواهد لهذه المبادرة بعد.</p></section>'}
  ${i.next ? `<section class="card">${sec('التوصيات والخطوات القادمة', 'next')}</section>` : ''}</article>`;
}

/* ---------- محرر المبادرة ---------- */
let draft = null, dirty = false, tab = {}, picks = {}, step = 1, cmp = {};
const inp = (path, v, x = '') => `<input data-p="${path}" value="${esc(v)}" ${x}>`;
function gridView(m, k) {
  if (m.type === 'test') {
    const key = m.design !== 'prepost' && tab[k] === 'ctrl' ? 'ctrl' : 'rows', po = m.design === 'postonly', max = num(m.max);
    const c = (r, i, p, l) => { const n = num(r[p]), bad = String(r[p]).trim() && (n == null || n < 0 || n > max); return `<td>${inp(`${k}.${key}.${i}.${p}`, r[p], `inputmode="decimal" aria-label="${l} ${i + 1}" ${bad ? 'class="bad"' : ''}`)}</td>`; };
    return `${m.design !== 'prepost' ? `<div class="row" role="group" aria-label="المجموعة">${[['rows', 'المجموعة التجريبية'], ['ctrl', 'المجموعة الضابطة']].map(([v, t]) => `<button type="button" class="btn ${v === key ? 'pri' : ''}" aria-pressed="${v === key}" data-act="tab" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>` : ''}
    <p class="small muted">انسخ الأعمدة من Excel والصقها في أول خانة، أو ارفع ملف xlsx أو csv فيه أعمدة: الاسم، القبلي، البعدي، المجموعة (تجريبية أو ضابطة).</p>
    <div class="row"><label class="btn" tabindex="0">رفع ملف درجات<input type="file" accept=".xlsx,.csv" data-file="grades" data-k="${k}" hidden></label><button type="button" class="btn quiet" data-act="template">تنزيل قالب</button><button type="button" class="btn quiet" data-act="clear-rows" data-k="${k}">مسح الدرجات</button></div>
    <div class="grid"><table><thead><tr><th></th><th>الاسم (اختياري)</th>${po ? '' : '<th>القبلي</th>'}<th>البعدي</th></tr></thead><tbody>${m[key].map((r, i) => `<tr><td class="n">${i + 1}</td><td>${inp(`${k}.${key}.${i}.name`, r.name, `aria-label="اسم الطالب ${i + 1}"`)}</td>${po ? '' : c(r, i, 'pre', 'الدرجة القبلية')}${c(r, i, 'post', 'الدرجة البعدية')}</tr>`).join('')}</tbody></table></div><button type="button" class="btn quiet" data-act="add-rows" data-k="${k}" data-key="${key}" data-n="10">أضف 10 صفوف</button>`;
  }
  if (m.type === 'exam') {
    const one = (w, t, req) => { const p = m[w]; return `<div class="live stack"><h3>${t}</h3><p class="small">${p ? `${p.rows.length} من الطلبة، ${p.items.length} من الأسئلة${p.file ? ` (<bdi>${esc(p.file)}</bdi>)` : ''}` : req}</p><div class="row"><label class="btn ${w === 'after' && !p ? 'pri' : ''}" tabindex="0">${p ? 'استبدال الملف' : 'رفع ملف Excel'}<input type="file" accept=".xlsx,.xls" data-file="paper" data-w="${w}" data-k="${k}" hidden></label>${p ? `<button type="button" class="btn del" data-act="paper-del" data-w="${w}" data-k="${k}">إزالة</button>` : ''}</div></div>`; };
    return `<p class="small muted">ارفع ملف «تحليل الورقة الامتحانية» كما هو. يقرأ الموقع ورقة درجات الطلاب وجدول المستويات، ويتجاهل الصفوف التي لم تُدخل درجاتها.</p>${one('after', 'ملف الاختبار', 'لم يُرفع ملف بعد.')}<details ${m.before ? 'open' : ''}><summary>المقارنة باختبار سابق (اختياري)</summary>${one('before', 'ملف الاختبار السابق', 'لم يُرفع ملف بعد.')}</details>`;
  }
  const ex = m.type === 'grades' || m.type === 'mastery';
  const old = ex && (cmp[k] || m.rows.some(r => String(r.before).trim()) || String(m.mast?.before ?? '').trim());
  const cols = { grades: [...(old ? [['before', 'العدد السابق']] : []), ['after', old ? 'العدد الحالي' : 'عدد الطلبة']], mastery: [...(old ? [['before', 'النسبة السابقة']] : []), ['after', old ? 'النسبة الحالية' : 'نسبة الإتقان']], observation: [['before', 'قبل'], ['after', 'بعد']], interview: [['pos', 'إيجابي'], ['neu', 'محايد'], ['neg', 'سلبي']], survey: Analysis.OPT.map((t, i) => ['c.' + i, t]) }[m.type], first = { grades: 'التقدير', mastery: 'الصف أو المهارة', observation: 'المعيار', interview: 'المحور', survey: 'العبارة' }[m.type];
  return `${ex ? `<div class="row"><label class="btn" tabindex="0">رفع ملف Excel<input type="file" accept=".xlsx,.xls,.csv" data-file="table" data-k="${k}" hidden></label><button type="button" class="btn quiet" data-act="template" data-v="${m.type}">تنزيل قالب</button></div>` : ''}${ex && picks[k] ? pickView(k) : `<p class="small muted">${{ grades: 'ارفع ملف درجات الطلبة لتُحسب الأعداد والنسب تلقائيًا، أو اكتب الأعداد بنفسك.', mastery: 'اكتب النسبة من 0 إلى 100، أو ارفع ملفًا فيه النسب جاهزة أو درجات الطلبة.', observation: `اكتب متوسط تقدير الطلبة في كل معيار من 1 إلى ${m.scale}.`, interview: 'صنّف إجابات كل محور، ثم اكتب عدد الآراء في كل اتجاه.', survey: 'اكتب عدد من اختاروا كل إجابة.' }[m.type]}</p><div class="grid q"><table><thead><tr><th></th><th>${first}</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>${m.rows.map((r, i) => `<tr><td class="n">${i + 1}</td><td>${m.type === 'grades' ? `<b>${esc(r.text)}</b> <span class="muted small">${Analysis.BANDS[i][2]}</span>` : inp(`${k}.rows.${i}.text`, r.text, `aria-label="${first} ${i + 1}"`)}</td>${cols.map(([p, t]) => `<td>${inp(`${k}.rows.${i}.${p}`, p[1] === '.' ? r.c[p[2]] : r[p], `inputmode="decimal" aria-label="${t}، ${first} ${i + 1}"`)}</td>`).join('')}${m.type === 'grades' ? '' : `<td><button type="button" class="x" data-act="del-row" data-k="${k}" data-i="${i}" aria-label="حذف الصف ${i + 1}">×</button></td>`}</tr>`).join('')}${m.type === 'grades' ? `<tr><td></td><td><b>المتقنون</b> <span class="muted small">75% فأكثر</span></td>${cols.map(([w]) => `<td>${inp(`${k}.mast.${w}`, m.mast[w], `inputmode="numeric" aria-label="عدد المتقنين ${w === 'after' ? 'بعد' : 'قبل'}"`)}</td>`).join('')}</tr>` : ''}</tbody></table></div>${m.type === 'grades' ? '' : `<button type="button" class="btn quiet" data-act="add-rows" data-k="${k}" data-key="rows" data-n="1">أضف صفًا</button>`}${ex && !old ? `<button type="button" class="btn quiet" data-act="cmp" data-k="${k}">المقارنة بنتائج سابقة (اختياري)</button>` : ''}`}`;
}
const gridCols = (m, k) => cmp[k] || m.rows.some(r => String(r.before).trim()) || String(m.mast?.before ?? '').trim() ? ['before', 'after'] : ['after'];
function pickView(k) {
  const p = picks[k], o = p.o, rows = p.sheets[p.s].rows, r = Importer.tabulate(rows, o), sel = (key, t, opts) => `<label class="fld"><span>${t}</span><select data-pick="${key}" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(p[key] ?? o[key]) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const cols = o.cols.map(c => [c.k, c.label]), none = [[-1, 'لا يوجد']], g = o.kind === 'grades', shown = [...new Set([o.text, o.before, o.after])].filter(c => c >= 0), name = c => o.cols.find(x => x.k === c)?.label || '';
  return `<div class="live stack" role="group" aria-label="أعمدة الملف"><h3>تأكد من أعمدة الملف</h3><div class="form">${p.sheets.length > 1 ? sel('s', 'ورقة العمل', p.sheets.map((s, i) => [i, s.name])) : ''}${g ? '' : sel('kind', 'محتوى الملف', [['pct', 'نسب إتقان جاهزة'], ['scores', 'درجات الطلبة']]) + sel('text', 'عمود الصف أو المهارة', [...none, ...cols])}${sel('after', o.kind === 'pct' ? 'عمود نسبة الإتقان' : 'عمود الدرجة', [...none, ...cols])}${sel('before', 'عمود نتائج سابقة (اختياري)', [...none, ...cols])}${o.kind === 'pct' ? '' : `<label class="fld"><span>الدرجة العظمى</span><input data-pick="max" data-k="${k}" value="${esc(o.max)}" inputmode="decimal"><small>تأكد منها، فهي مقدّرة من أعلى درجة في الملف.</small></label>`}${o.kind === 'scores' ? `<p class="small muted">يُعد الطالب متقنًا إذا حصل على ${Analysis.MASTERY}% فأكثر.</p>` : ''}</div>
  ${shown.length ? `<div class="scroll"><table><thead><tr>${shown.map(c => `<th>${esc(name(c))}</th>`).join('')}</tr></thead><tbody>${rows.slice(o.start, o.start + 4).map(q => `<tr>${shown.map(c => `<td>${esc(q[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
  <p>${r.used ? `ستُحسب ${r.used} من الصفوف${g ? `، منها ${r.rows[0].after || 0} بتقدير أ${r.mast.after ? ` و${r.mast.after} متقنًا (${Analysis.MASTERY}% فأكثر)` : ''}` : ''}.` : 'لا توجد بيانات صالحة في الأعمدة المختارة.'}${r.skipped ? ` <b>${r.skipped} من القيم غير صالحة وستُستبعد.</b>` : ''}</p>
  <div class="row"><button type="button" class="btn pri" data-act="pick-ok" data-k="${k}" ${r.used && o.after >= 0 ? '' : 'disabled'}>اعتماد البيانات</button><button type="button" class="btn quiet" data-act="pick-no" data-k="${k}">إلغاء الملف</button></div></div>`;
}
const measureView = (m, k) => `<section class="card stack" data-m="${k}"><div class="row sp"><h2>${TYPES[m.type][0]}</h2><button type="button" class="btn del" data-act="del-measure" data-k="${k}">حذف الشاهد</button></div>
  <div class="form"><label class="fld"><span>عنوان الشاهد</span>${inp(`${k}.title`, m.title, `placeholder="${{ exam: 'مثال: اختبار نهاية الفصل، الصف 7/1', grades: 'مثال: الاختبار النهائي في الرياضيات، الصف 7/1', mastery: 'مثال: نسبة الإتقان في الفصل الأول', test: 'مثال: اختبار وحدة الكسور', observation: 'مثال: بطاقة ملاحظة التعاون', interview: 'مثال: مقابلة أولياء الأمور', survey: 'مثال: استبانة الرضا' }[m.type]}"`)}</label>
  ${m.type === 'test' ? `<label class="fld"><span>الدرجة العظمى</span>${inp(`${k}.max`, m.max, 'inputmode="decimal"')}</label>` : ['exam', 'grades', 'mastery'].includes(m.type) ? '' : `<label class="fld"><span>عدد المشاركين</span>${inp(`${k}.n`, m.n, 'inputmode="numeric"')}</label>`}
  ${m.type === 'observation' ? `<label class="fld"><span>مقياس التقدير</span><select data-p="${k}.scale" data-re="1">${['3', '4', '5'].map(s => `<option value="${s}" ${m.scale === s ? 'selected' : ''}>من 1 إلى ${s}</option>`).join('')}</select></label>` : ''}</div>
  ${m.type === 'test' ? `<fieldset><legend>تصميم القياس</legend><div class="pick">${Object.entries(DESIGNS).map(([v, t]) => `<label><input type="radio" name="d${k}" value="${v}" data-p="${k}.design" data-re="1" ${m.design === v ? 'checked' : ''}><b>${t[0]}</b><span>${t[1]}</span></label>`).join('')}</div></fieldset>` : ''}
  ${gridView(m, k)}
  ${m.type === 'interview' ? `<label class="fld"><span>أقوال مختارة</span><textarea rows="3" data-p="${k}.quotes">${esc(m.quotes)}</textarea><small>اكتبها من دون أسماء.</small></label>` : ''}
  <div class="live" id="live${k}">${analysisView(m, Analysis.run(m))}</div></section>`;
function editor() {
  const d = draft, fld = (k, t, x = '', full) => `<label class="fld ${full ? 'full' : ''}"><span>${t}</span>${inp(k, d[k], x)}</label>`, area = (k, t, rows, hint) => `<label class="fld full"><span>${t}</span><textarea rows="${rows}" data-p="${k}">${esc(d[k])}</textarea>${hint ? `<small>${hint}</small>` : ''}</label>`;
  const pick = ks => `<div class="pick">${ks.map(k => `<button type="button" data-act="add-measure" data-v="${k}"><b>${TYPES[k][0]}</b><span>${TYPES[k][1]}</span></button>`).join('')}</div>`, has = d.measures.length, on = n => step === n ? '' : 'hidden';
  return `<form class="stack" id="ed" novalidate><h1>${Store.items.some(i => i.id === d.id) ? 'تعديل المبادرة' : 'مبادرة جديدة'}</h1>
  <ol class="steps">${['المبادرة', 'الشواهد', 'النتيجة'].map((t, i) => `<li><button type="button" data-act="step" data-v="${i + 1}" ${step === i + 1 ? 'aria-current="step"' : ''}><i>${i + 1}</i>${t}</button></li>`).join('')}</ol>
  <div class="stack" ${on(1)}><section class="card stack"><div class="form">${fld('title', 'اسم المبادرة', 'required')}${fld('specialty', 'التخصص', 'required list="specs"')}<datalist id="specs">${SPECS.map(s => `<option value="${s}">`).join('')}</datalist>${fld('target', 'الفئة المستهدفة', 'placeholder="مثال: الصف السابع"')}${fld('count', 'عدد المستفيدين', 'inputmode="numeric"')}${area('summary', 'نبذة عن المبادرة', 3)}</div>
  <details><summary>تفاصيل إضافية (اختياري)</summary><div class="form">${fld('owner', 'المنفذون')}${fld('period', 'فترة التنفيذ', 'placeholder="مثال: الفصل الأول"')}${area('goals', 'الأهداف', 2)}${area('steps', 'خطوات التنفيذ', 2)}${fld('link', 'رابط الصور والوثائق', 'type="url" dir="ltr" placeholder="https://"', true)}</div></details></section></div>
  <div class="stack" ${on(2)}>${d.measures.map(measureView).join('')}
  <section class="card stack"><h2>${has ? 'إضافة شاهد آخر (اختياري)' : 'اختر الشاهد'}</h2>${pick(['exam', 'grades', 'mastery'])}<details><summary>شواهد أخرى</summary>${pick(['test', 'observation', 'interview', 'survey'])}</details></section></div>
  <div class="stack" ${on(3)}><section class="card stack"><h2>صياغة الأثر</h2><div class="live"><p class="pre" id="auto">${esc(autoText())}</p></div><p class="small muted">تُكتب تلقائيًا من بياناتك، ويمكنك حفظها كما هي.</p>
  <details ${d.impact ? 'open' : ''}><summary>تعديل الصياغة</summary><div class="stack"><button type="button" class="btn" data-act="use-auto">نسخ النص التلقائي هنا</button><div class="form">${area('impact', 'الصياغة المعتمدة', 6)}</div></div></details>
  <div class="form">${area('next', 'التوصيات (اختياري)', 3)}</div></section></div>
  <div class="bar row noprint">${step < 3 ? '<button class="btn pri">التالي</button>' : '<button class="btn pri">حفظ المبادرة</button>'}${step > 1 ? `<button type="button" class="btn" data-act="step" data-v="${step - 1}">السابق</button>` : ''}<button type="button" class="btn quiet" data-act="cancel">إلغاء</button></div></form>`;
}
function goStep(n) {
  const miss = n > 1 && ['title', 'specialty'].find(k => !draft[k].trim());
  if (miss) { step = 1; main.innerHTML = editor(); toast(miss === 'title' ? 'اكتب اسم المبادرة' : 'اختر التخصص'); $(`[data-p="${miss}"]`).focus(); return false; }
  step = n; main.innerHTML = editor(); scrollTo(0, 0); return true;
}
const autoText = () => Analysis.impactText(draft) || 'ستظهر هنا صياغة الأثر تلقائيًا بعد إدخال بيانات القياس.';
function setPath(p, v) {
  const a = p.split('.'); if (a.length === 1) { draft[a[0]] = v; return; }
  let o = draft.measures[a[0]]; for (const k of a.slice(1, -1)) o = o[k]; o[a.at(-1)] = v;
}
const live = k => { const m = draft.measures[k]; $('#live' + k).innerHTML = analysisView(m, Analysis.run(m)); $('#auto').textContent = autoText(); };
const redraw = (k, focus) => { const s = $(`[data-m="${k}"]`), g = $('.grid', s)?.scrollTop; s.outerHTML = measureView(draft.measures[k], k); $('#auto').textContent = autoText(); const n = $(`[data-m="${k}"]`); if (g) $('.grid', n).scrollTop = g; if (focus) $(focus, n)?.focus(); };

function guide() {
  const row = (...c) => `<tr>${c.map((x, i) => i ? `<td>${x}</td>` : `<th>${x}</th>`).join('')}</tr>`, tb = (h, r) => `<div class="scroll"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.join('')}</tbody></table></div>`;
  return `<div class="stack-l"><section class="stack"><h1>كيف نقيس الأثر؟</h1><p>نوثق الأثر بشواهد من نتائج الطلبة وآرائهم. يكفي شاهد واحد، مثل نتيجة الاختبار النهائي. ولا يشترط اختبار قبلي وبعدي ولا مجموعة ضابطة.</p></section>
  <section class="card stack"><h2>خطوات القياس</h2><ol class="notes"><li><b>حدد الهدف</b> بعبارة واحدة، مثل: رفع نسبة الإتقان في الرياضيات.</li><li><b>نفّذ المبادرة.</b></li><li><b>اجمع شاهدًا واحدًا على الأقل،</b> مثل ملف درجات الاختبار النهائي.</li><li><b>أدخله في المنصة،</b> فتُحسب الأعداد والنسب وتُكتب النتيجة.</li></ol><p class="small muted">إن توفرت نتائج سابقة فأضفها، فتعرض المنصة مقدار التغير أيضًا.</p></section>
  <section class="card stack"><h2>أي شاهد يناسب مبادرتك؟</h2>${tb(['ما تريد قياسه', 'الشاهد', 'ما تحتاج إليه'], [row('إتقان المهارات في الاختبار سؤالًا سؤالًا', 'تحليل الورقة الامتحانية', 'ملف Excel فيه درجات الطلبة في كل سؤال'), row('عدد تقدير أ ونسبة الإتقان (75% فأكثر)', 'نتائج الاختبار النهائي', 'ملف Excel فيه مجموع درجات الطلبة'), row('إتقان الصفوف أو المهارات', 'نسبة الإتقان للصفوف', 'ملف Excel فيه النسب أو درجات الطلبة'), row('أثر وحدة أو مهارة محددة', 'اختبار قبلي وبعدي', 'درجات الاختبارين، والمجموعة الضابطة اختيارية'), row('السلوك والمهارات العملية', 'الملاحظة', 'بطاقة من 4 إلى 8 معايير واضحة'), row('الأسباب والتجارب الشخصية', 'المقابلة', '6 إلى 12 مشاركًا وأسئلة مفتوحة'), row('الرضا والاتجاهات', 'الاستبانة', 'عبارات قصيرة وعدد كافٍ من المجيبين')])}</section>
  <section class="card"><details><summary>للمهتمين بالإحصاء: قراءة نتائج الاختبار القبلي والبعدي</summary><div class="stack">${tb(['المؤشر', 'السؤال الذي يجيب عنه', 'طريقة القراءة'], [row('الدلالة (p)', 'هل يمكن تفسير الفرق بالصدفة؟', 'أقل من 0.05: الفرق دال إحصائيًا'), row('حجم الأثر (d)', 'ما مقدار الفرق؟', 'نحو 0.2 صغير، 0.5 متوسط، 0.8 فأكثر كبير'), row('فترة الثقة 95%', 'ما مدى دقة التقدير؟', 'كلما ضاقت زادت الدقة'), row('نسبة الكسب المعدل لبلاك', 'هل المبادرة فعالة مقارنة بأقصى كسب ممكن؟', '1.2 فأكثر مقبولة، والمدى من 0 إلى 2')])}<h3>الاختبار الإحصائي المستخدم</h3>${tb(['التصميم', 'الاختبار'], [row('قبلي وبعدي لمجموعة واحدة', 'اختبار ت لعينتين مرتبطتين'), row('قبلي وبعدي مع مجموعة ضابطة', 'تحليل التباين المصاحب (ANCOVA) لضبط الفروق القبلية'), row('بعدي فقط مع مجموعة ضابطة', 'اختبار ت لعينتين مستقلتين (Welch)')])}</div></details></section></div>`;
}

/* ---------- التنقل ---------- */
function login(bad) {
  $('#nav').innerHTML = '<span style="min-height:44px"></span>';
  main.innerHTML = `<form class="card stack login" id="login"><h1>دخول المنصة</h1><label class="fld"><span>رمز المدرسة</span><input type="password" name="code" required autocomplete="current-password"></label>${bad ? `<p role="alert" style="color:var(--bad)">${bad}</p>` : ''}<button class="btn pri">دخول</button></form>`;
  $('input', main).focus();
}
let current = '';
function route() {
  const h = location.hash || '#/';
  if (h === current) return;
  if (dirty && !confirm('لم تحفظ التعديلات. هل تريد الخروج من دون حفظ؟')) { history.replaceState(null, '', current); return; }
  dirty = false; current = h; render(); scrollTo(0, 0);
}
function render() {
  const [, p, raw] = (location.hash || '#/').split('/'); let id = ''; try { id = decodeURIComponent(raw || ''); } catch { }
  const it = Store.items.find(i => i.id === id);
  $('#nav').innerHTML = [['', 'لوحة الأثر'], ['all', 'المبادرات'], ['guide', 'دليل القياس']].map(([k, t]) => `<a href="#/${k}" ${(p || '') === k ? 'aria-current="page"' : ''}>${t}</a>`).join('') + '<a class="btn" href="#/new">إضافة مبادرة</a>';
  if (p === 'new' || (p === 'edit' && it)) { draft = p === 'new' ? normalize({}) : structuredClone(it); tab = {}; picks = {}; step = 1; cmp = {}; draft.measures.forEach(m => { if (m.type === 'test') for (const k of ['rows', 'ctrl']) while (m[k].length < 5) m[k].push(blankRow('test')); }); }
  main.innerHTML = p === 'all' ? all() : p === 'guide' ? guide() : p === 'new' || (p === 'edit' && it) ? editor() : p === 'i' && it ? report(it) : p === 'i' || p === 'edit' ? '<div class="card stack"><h1>لم نجد هذه المبادرة</h1><p>ربما حُذفت أو سُجلت في جهاز آخر.</p><a class="btn" href="#/all">كل المبادرات</a></div>' : home();
}
addEventListener('hashchange', route);
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });
$('#skip').onclick = e => { e.preventDefault(); main.focus(); };

const actions = {
  print: () => print(),
  examples: () => guard(async () => { for (const e of [...EXAMPLES].reverse()) await Store.save(normalize(e)); render(); }),
  'clear-demo': () => guard(async () => { for (const i of Store.items.filter(i => i.demo)) await Store.remove(i.id); render(); toast('حُذفت الأمثلة'); }),
  delete: b => { const i = Store.items.find(x => x.id === b.dataset.id); if (i && confirm(`هل تريد حذف مبادرة «${i.title}»؟`)) guard(async () => { await Store.remove(i.id); location.hash = '#/all'; toast('حُذفت المبادرة'); }); },
  export: () => download(`مبادرات-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(Store.items, null, 1), 'application/json'),
  send: b => { const i = Store.items.find(x => x.id === b.dataset.id); download(`مبادرة-${i.title.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60)}.json`, JSON.stringify([nameless(i)], null, 1), 'application/json'); },
  publish: () => { const a = Store.items.filter(i => !i.demo).map(nameless); if (!a.length && !confirm('لا توجد مبادرات غير الأمثلة. هل تريد ملفًا فارغًا؟')) return; download('data.json', JSON.stringify(a, null, 1), 'application/json'); toast(`جُهز الملف وفيه ${a.length} من المبادرات`, 5000); },
  step: b => goStep(+b.dataset.v),
  cmp: b => { cmp[b.dataset.k] = true; redraw(+b.dataset.k); },
  'paper-del': b => { if (!confirm('هل تريد إزالة بيانات هذه الورقة؟')) return; draft.measures[b.dataset.k][b.dataset.w] = null; dirty = true; redraw(+b.dataset.k); },
  'pick-no': b => { delete picks[b.dataset.k]; redraw(+b.dataset.k); },
  'pick-ok': b => {
    const k = +b.dataset.k, m = draft.measures[k], p = picks[k], r = Importer.tabulate(p.sheets[p.s].rows, p.o);
    if (m.rows.some(x => String(x.before).trim() || String(x.after).trim()) && !confirm('ستُستبدل الأرقام الحالية ببيانات الملف. هل تريد المتابعة؟')) return;
    m.rows = r.rows; if (r.mast) m.mast = r.mast; delete picks[k]; dirty = true; redraw(k); toast(`اعتُمدت ${r.used} من الصفوف${r.skipped ? `، واستُبعدت ${r.skipped} من القيم` : ''}`, 5000);
  },
  template: b => b.dataset.v === 'grades' ? download('قالب-التقديرات.csv', '\ufeffالاسم,الدرجة\r\nطالب 1,91\r\nطالب 2,78\r\n', 'text/csv') : b.dataset.v === 'mastery' ? download('قالب-نسبة-الإتقان.csv', '\ufeffالصف,نسبة الإتقان\r\n7/1,68%\r\n7/2,70%\r\n', 'text/csv') : download('قالب-الدرجات.csv', '\ufeffالاسم,القبلي,البعدي,المجموعة\r\nطالب 1,10,15,تجريبية\r\nطالب 2,11,12,ضابطة\r\n', 'text/csv'),
  tab: b => { tab[b.dataset.k] = b.dataset.v; redraw(+b.dataset.k, `[data-v="${b.dataset.v}"]`); },
  'add-rows': b => { const m = draft.measures[b.dataset.k], k = b.dataset.key, n = m[k].length; m[k].push(...blanks(m.type, +b.dataset.n)); dirty = true; redraw(+b.dataset.k, `[data-p^="${b.dataset.k}.${k}.${n}."]`); },
  'del-row': b => { const m = draft.measures[b.dataset.k]; m.rows.splice(+b.dataset.i, 1); if (!m.rows.length) m.rows.push(blankRow(m.type)); dirty = true; redraw(+b.dataset.k); },
  'clear-rows': b => { if (!confirm('هل تريد مسح درجات المجموعتين في هذه الأداة؟')) return; const m = draft.measures[b.dataset.k]; m.rows = blanks('test', 10); m.ctrl = blanks('test', 10); dirty = true; redraw(+b.dataset.k); },
  'add-measure': b => { draft.measures.push(newMeasure(b.dataset.v)); dirty = true; tab = {}; const k = draft.measures.length - 1; main.innerHTML = editor(); const s = $(`[data-m="${k}"]`); s.scrollIntoView(); $('input', s).focus({ preventScroll: true }); },
  'del-measure': b => { if (!confirm('هل تريد حذف هذا الشاهد وبياناته؟')) return; draft.measures.splice(+b.dataset.k, 1); tab = {}; picks = {}; cmp = {}; dirty = true; main.innerHTML = editor(); },
  'use-auto': () => { const t = Analysis.impactText(draft); if (!t) return toast('أدخل بيانات القياس أولًا'); if (draft.impact && draft.impact !== t && !confirm('سيُستبدل النص الموجود في الخانة. هل تريد المتابعة؟')) return; draft.impact = t; $('[data-p="impact"]').value = t; dirty = true; },
  cancel: () => { location.hash = Store.items.some(i => i.id === draft.id) ? '#/i/' + encodeURIComponent(draft.id) : '#/all'; },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) actions[b.dataset.act](b); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('label.btn')) { e.preventDefault(); $('input', e.target).click(); } });
main.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.pick) {
    const p = picks[t.dataset.k], key = t.dataset.pick;
    if (key === 'max' && e.type === 'input') { p.o.max = t.value; return; }
    if (key === 's') { p.s = +t.value; p.o = Importer.guess(p.sheets[p.s].rows, draft.measures[t.dataset.k].type); } else p.o[key] = ['text', 'before', 'after'].includes(key) ? +t.value : t.value;
    return redraw(+t.dataset.k, `[data-pick="${key}"]`);
  }
  if (t.dataset.filter) { filt[t.dataset.filter] = t.value; $('#list').innerHTML = filtered(); return; }
  if (!t.dataset.p) return;
  dirty = true; setPath(t.dataset.p, t.value);
  const k = t.dataset.p.split('.')[0], m = draft.measures[k];
  if (!t.dataset.p.includes('.')) return;
  if (t.dataset.re) return redraw(+k, t.type === 'radio' ? `[value="${t.value}"]` : 'select');
  if (m.type === 'test' && /\.(pre|post)$/.test(t.dataset.p)) { const n = num(t.value); t.classList.toggle('bad', !!t.value.trim() && (n == null || n < 0 || n > num(m.max))); }
  live(k);
});
main.addEventListener('change', async e => {
  const t = e.target, file = t.files?.[0]; if (t.dataset.pick === 'max') return redraw(+t.dataset.k); if (!file) return;
  try {
    if (t.dataset.file === 'backup') {
      const a = []; for (const x of t.files) { const j = JSON.parse(await x.text()); if (!Array.isArray(j)) throw 0; a.push(...j); }
      let added = 0, updated = 0, kept = 0;
      await guard(async () => { for (const i of a.map(normalize).filter(x => x && x.title)) { const old = Store.items.find(x => x.id === i.id); if (old && old.updatedAt >= i.updatedAt) { kept++; continue; } await Store.save({ ...i, rev: old ? old.rev : 0 }, true); old ? updated++ : added++; } render(); toast([added && `أُضيفت ${added}`, updated && `حُدّثت ${updated}`, kept && `${kept} موجودة من قبل`].filter(Boolean).join('، ') || 'لا توجد مبادرات في الملف'); });
    } else if (t.dataset.file === 'paper') {
      if (/\.xls$/i.test(file.name)) return toast('صيغة xls قديمة. افتح الملف في Excel واحفظه بصيغة xlsx ثم ارفعه.', 7000);
      const k = +t.dataset.k, p = Importer.paper(await Importer.readSheets(file));
      if (!p || p.empty) return toast(p ? 'الملف صحيح، لكن لا توجد فيه درجات للأسئلة.' : 'لم نجد صف الأسئلة (س1، س2…) وتحته صف الدرجة العليا. تأكد أنه ملف تحليل الورقة الامتحانية.', 8000);
      draft.measures[k][t.dataset.w] = { ...p, file: file.name }; dirty = true; redraw(k); toast(`قُرئت درجات ${p.rows.length} من الطلبة في ${p.items.length} من الأسئلة`, 5000);
    } else if (t.dataset.file === 'table') {
      if (/\.xls$/i.test(file.name)) return toast('صيغة xls قديمة. افتح الملف في Excel واحفظه بصيغة xlsx ثم ارفعه.', 7000);
      const k = +t.dataset.k, sheets = await Importer.readSheets(file); if (!sheets.length || !sheets[0].rows.length) return toast('الملف فارغ.');
      const p = Importer.paper(sheets);
      if (p && !p.empty) { // رُفع ملف الورقة الامتحانية في خانة أخرى
        const m = { ...newMeasure('exam'), title: draft.measures[k].title, after: { ...p, file: file.name } }, used = draft.measures[k].rows.some(x => String(x.before).trim() || String(x.after).trim());
        used ? draft.measures.push(m) : draft.measures[k] = m; dirty = true; picks = {}; main.innerHTML = editor(); $(`[data-m="${used ? draft.measures.length - 1 : k}"]`).scrollIntoView();
        return toast('هذا ملف تحليل ورقة امتحانية، فأُضيف كشاهد من هذا النوع.', 6000);
      }
      picks[k] = { sheets, s: 0, o: Importer.guess(sheets[0].rows, draft.measures[k].type) }; redraw(k);
    } else {
      const k = +t.dataset.k, m = draft.measures[k], r = Importer.map(await Importer.read(file), m.design === 'postonly');
      if (!r.found || !(r.main.length + r.ctrl.length)) return toast('لم نجد أعمدة الدرجات. سمِّ الأعمدة: الاسم، القبلي، البعدي.', 6000);
      if (r.grouped && m.design === 'prepost' && r.ctrl.length) m.design = 'control';
      const key = m.design !== 'prepost' && tab[k] === 'ctrl' && !r.grouped ? 'ctrl' : 'rows';
      if ((m[key].some(x => x.pre || x.post) || (r.grouped && m.ctrl.some(x => x.pre || x.post))) && !confirm('ستُستبدل الدرجات الحالية بدرجات الملف. هل تريد المتابعة؟')) return;
      m[key] = r.main.length ? r.main : blanks('test', 5); if (r.grouped) m.ctrl = r.ctrl.length ? r.ctrl : blanks('test', 5);
      dirty = true; redraw(k); toast(r.grouped ? `التجريبية ${r.main.length}، الضابطة ${r.ctrl.length}` : `أُدخلت درجات ${r.main.length} من الطلبة`);
    }
  } catch { toast('تعذرت قراءة الملف. تأكد من نوعه ثم حاول مرة أخرى.', 6000); } finally { t.value = ''; }
});
main.addEventListener('paste', e => {
  const p = e.target.dataset?.p, text = e.clipboardData.getData('text/plain');
  if (!p || !e.target.closest('.grid') || !/[\t\n]/.test(text.trim())) return;
  e.preventDefault();
  if (/\.mast\./.test(p)) return;
  const [k, key, i, ...rest] = p.split('.'), m = draft.measures[k], cols = { grades: gridCols(m, k), mastery: ['text', ...gridCols(m, k)], test: m.design === 'postonly' ? ['name', 'post'] : ['name', 'pre', 'post'], observation: ['text', 'before', 'after'], interview: ['text', 'pos', 'neu', 'neg'], survey: ['text', 'c.0', 'c.1', 'c.2', 'c.3', 'c.4'] }[m.type], c0 = cols.indexOf(rest.join('.'));
  text.replace(/\r/g, '').replace(/\n+$/, '').split('\n').forEach((line, y) => { const r = +i + y; if (m.type === 'grades' && r > 4) return; while (m[key].length <= r) m[key].push(blankRow(m.type)); line.split('\t').forEach((v, x) => { const c = cols[c0 + x]; if (c) setPath(`${k}.${key}.${r}.${c}`, v.trim()); }); });
  dirty = true; redraw(+k);
});
main.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'login') { sessionStorage.setItem(CODE, e.target.code.value.trim()); const b = $('button', e.target); b.disabled = true; b.textContent = 'جارٍ الدخول…'; return Store.load().then(render, x => login(x.status === 401 ? 'الرمز غير صحيح.' : x.status === 429 ? 'محاولات كثيرة. انتظر دقيقة ثم حاول.' : 'تعذر الاتصال بالخادم.')); }
  if (step < 3) return goStep(step + 1);
  if (!goStep(3)) return;
  const btn = $('.bar .pri'); btn.disabled = true;
  guard(async () => {
    const o = structuredClone(draft); o.title = o.title.trim(); o.specialty = o.specialty.trim();
    o.measures.forEach(m => { const full = r => Object.values(r).flat().some(v => String(v).trim()); if (m.type === 'grades' || m.type === 'exam') return; m.rows = m.rows.filter(full); if (m.ctrl) m.ctrl = m.ctrl.filter(full); if (m.type !== 'test' && !m.rows.length) m.rows = blanks(m.type, 1); });
    const s = await Store.save(o); dirty = false; location.hash = '#/i/' + encodeURIComponent(s.id); toast('حُفظت المبادرة');
  }).finally(() => { btn.disabled = false; });
});
const tip = $('#tip');
document.addEventListener('pointerover', e => { const t = e.target.closest?.('[data-tip]'); if (!t) { tip.hidden = true; return; } tip.textContent = t.dataset.tip; tip.hidden = false; const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = (r.top - h - 8 < 0 ? r.bottom + 8 : r.top - h - 8) + 'px'; });
addEventListener('scroll', () => { tip.hidden = true; }, true);

main.innerHTML = '<p class="muted">جارٍ تحميل المبادرات…</p>';
Store.init().then(() => { current = location.hash || '#/'; render(); }, e => e.status === 401 || e.status === 429 ? login() : (main.innerHTML = '<div class="card"><h1>تعذر الاتصال بالخادم</h1><p>أعد تحميل الصفحة بعد قليل.</p></div>'));
