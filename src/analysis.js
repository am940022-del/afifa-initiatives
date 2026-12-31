// تحويل بيانات كل أداة قياس إلى نتائج ونص عربي للأثر
const Analysis = (() => {
  const S = typeof Stats !== 'undefined' ? Stats : require('./stats.js');
  const num = v => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const s = String(v ?? '').trim().replace(/\s*[%٪]$/, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,،]/g, '.').replace(/[−–]/g, '-');
    return s !== '' && /^-?\d*\.?\d+$|^-?\d+\.$/.test(s) ? Number(s) : null;
  };
  const f = (x, k = 2) => { if (x == null || !Number.isFinite(x)) return '—'; const s = String(+Math.abs(x).toFixed(k)); return (x < 0 && +s !== 0 ? '\u200e-' : '') + s; };
  const pText = p => p < 0.001 ? 'أقل من 0.001' : f(p, 3);
  const BANDS = [['أ', 90, '90–100%'], ['ب', 80, '80–89%'], ['ج', 65, '65–79%'], ['د', 50, '50–64%'], ['هـ', 0, 'أقل من 50%']];
  const bands = (a, max) => {
    const c = BANDS.map(() => 0);
    a.forEach(x => c[BANDS.findIndex(b => x / max * 100 >= b[1] - 1e-9)]++);
    return c.map(k => k / a.length * 100);
  };
  const thin = msg => ({ ok: false, msg });

  function clean(rows, need, max) {
    const out = []; let missing = 0, invalid = 0;
    for (const r of rows || []) {
      const raw = need.map(k => String(r[k] ?? '').trim());
      if (raw.every(x => x === '') && !String(r.name ?? '').trim()) continue;
      const v = need.map(k => num(r[k]));
      if (v.some((x, i) => raw[i] !== '' && (x == null || x < 0 || x > max))) invalid++;
      else if (v.some(x => x == null)) missing++;
      else out.push(Object.fromEntries(need.map((k, i) => [k, v[i]])));
    }
    return { rows: out, missing, invalid };
  }

  function test(m) {
    const max = num(m.max);
    if (!(max > 0)) return thin('حدد الدرجة العظمى للاختبار أولًا.');
    const need = m.design === 'postonly' ? ['post'] : ['pre', 'post'];
    const E = clean(m.rows, need, max), C = m.design === 'prepost' ? null : clean(m.ctrl, need, max);
    const excluded = { missing: E.missing + (C ? C.missing : 0), invalid: E.invalid + (C ? C.invalid : 0) };
    if (E.rows.length < 3 || (C && C.rows.length < 3))
      return { ...thin(C ? 'أدخل درجات 3 طلبة على الأقل في كل مجموعة ليظهر التحليل.' : 'أدخل الدرجتين القبلية والبعدية لثلاثة طلبة على الأقل ليظهر التحليل.'), excluded };
    const col = (g, k) => g.rows.map(r => r[k]);
    const post = col(E, 'post'), r = { ok: true, type: 'test', design: m.design, max, excluded, notes: [] };
    r.exp = { post: S.describe(post), bandsPost: bands(post, max) };
    if (need[0] === 'pre') {
      const pre = col(E, 'pre');
      Object.assign(r.exp, { pre: S.describe(pre), bandsPre: bands(pre, max), within: S.paired(pre, post), pairs: E.rows });
      r.exp.improved = E.rows.filter(x => x.post > x.pre).length;
      r.exp.blake = S.blake(r.exp.pre.mean, r.exp.post.mean, max);
    }
    if (C) {
      const cp = col(C, 'post');
      r.ctrl = { post: S.describe(cp), bandsPost: bands(cp, max) };
      if (need[0] === 'pre') {
        const c0 = col(C, 'pre'), e0 = col(E, 'pre');
        Object.assign(r.ctrl, { pre: S.describe(c0), bandsPre: bands(c0, max), within: S.paired(c0, cp) });
        r.ctrl.blake = S.blake(r.ctrl.pre.mean, r.ctrl.post.mean, max);
        r.baseline = S.welch(e0, c0);
        r.main = S.ancova(e0, post, c0, cp);
      } else r.main = S.welch(post, cp);
    } else r.main = r.exp.within;
    if (!r.main) return { ...thin('الدرجات متطابقة ولا يوجد بينها تباين، فلا يمكن إجراء الاختبار الإحصائي. راجع البيانات المدخلة.'), excluded };

    const q = r.main, sig = q.p < 0.05, up = q.diff > 0;
    r.level = S.level(q.d);
    r.verdict = !sig ? 'none' : up ? 'pos' : 'neg';
    r.headline = !sig ? 'لم يثبت فرق دال إحصائيًا' : up ? `تحسّن دال إحصائيًا، وحجم الأثر ${r.level}` : `تراجع دال إحصائيًا، وحجم الأثر ${r.level}`;
    const n = r.exp.post.n, a = r.exp, c = r.ctrl;
    const effect = `وحجم الأثر ${r.level} (d\u00a0=\u00a0${f(q.d)})`;
    if (m.design === 'prepost') {
      r.text = `طُبّق الاختبار قبل المبادرة وبعدها على ${n} من الطلبة، فتغيّر متوسط الدرجات من ${f(a.pre.mean)} إلى ${f(a.post.mean)} من أصل ${f(max)}، أي بفرق ${f(q.diff)} درجة. ` +
        `${sig ? 'وهذا الفرق دال إحصائيًا' : 'وهذا الفرق غير دال إحصائيًا'} عند مستوى 0.05 (قيمة ت = ${f(q.t)}، درجات الحرية = ${f(q.df)}، الدلالة = ${pText(q.p)})، ${effect}. وارتفعت درجات ${a.improved} من أصل ${n}.`;
      r.limit = 'لا توجد مجموعة ضابطة، لذلك قد يعود جزء من التغير إلى التدريس المعتاد أو إلى ألفة الاختبار، وليس إلى المبادرة وحدها.';
    } else if (m.design === 'control') {
      r.text = `قورنت المجموعة التجريبية (${n}) بالمجموعة الضابطة (${c.post.n}). تغيّر متوسط التجريبية من ${f(a.pre.mean)} إلى ${f(a.post.mean)}، ومتوسط الضابطة من ${f(c.pre.mean)} إلى ${f(c.post.mean)}، من أصل ${f(max)}. ` +
        `وبعد ضبط الفروق في الاختبار القبلي بتحليل التباين المصاحب بلغ الفرق بين المجموعتين ${f(q.diff)} درجة ${q.diff >= 0 ? 'لصالح التجريبية' : 'لصالح الضابطة'}، وهو ${sig ? 'دال إحصائيًا' : 'غير دال إحصائيًا'} عند مستوى 0.05 (قيمة ف = ${f(q.F)}، الدلالة = ${pText(q.p)})، ${effect}.`;
      r.limit = 'وجود مجموعة ضابطة يقوّي نسبة الأثر إلى المبادرة. وإذا لم يُوزَّع الطلبة عشوائيًا فتبقى فروق أخرى بين المجموعتين محتملة.';
      if (r.baseline && r.baseline.p < 0.05) r.notes.push(`المجموعتان غير متكافئتين في الاختبار القبلي (الدلالة = ${pText(r.baseline.p)}). ضُبط الفرق إحصائيًا، لكن تُفسَّر النتيجة بحذر.`);
      if (q.slopesP < 0.05) r.notes.push('يختلف الأثر باختلاف مستوى الطالب القبلي (ميول الانحدار غير متجانسة)، فالفرق المعروض متوسط عام لا ينطبق على جميع المستويات.');
    } else {
      r.text = `قورنت درجات الاختبار البعدي للمجموعة التجريبية (${n}) بالمجموعة الضابطة (${c.post.n})، فبلغ المتوسطان ${f(a.post.mean)} و${f(c.post.mean)} من أصل ${f(max)}، بفرق ${f(q.diff)} درجة. ` +
        `وهذا الفرق ${sig ? 'دال إحصائيًا' : 'غير دال إحصائيًا'} عند مستوى 0.05 (قيمة ت = ${f(q.t)}، درجات الحرية = ${f(q.df, 1)}، الدلالة = ${pText(q.p)})، ${effect}.`;
      r.limit = 'لا يوجد اختبار قبلي، لذلك لا يمكن التأكد من أن المجموعتين كانتا متكافئتين قبل المبادرة.';
    }
    if (!sig) r.notes.push('عدم الدلالة لا يعني انعدام الأثر؛ قد يكون عدد الطلبة قليلًا أو مدة التطبيق قصيرة.');
    if (sig && up && a.blake != null && a.blake < 1.2) r.notes.push(`نسبة الكسب المعدل لبلاك (${f(a.blake)}) أقل من الحد المقبول 1.2: التحسن مثبت إحصائيًا، لكن ما زال هناك مجال كبير للوصول إلى الدرجة العظمى.`);
    if (n < 15 || (c && c.post.n < 15)) r.notes.push('حجم العينة صغير (أقل من 15 في مجموعة واحدة على الأقل)، فالنتيجة أولية.');
    return r;
  }

  function observation(m) {
    const scale = num(m.scale) || 5, bad = v => v != null && (v < 1 || v > scale);
    let invalid = 0;
    const rows = (m.rows || []).filter(r => String(r.text || '').trim()).map(r => ({ text: r.text, before: num(r.before), after: num(r.after) }))
      .filter(r => { if (bad(r.before) || bad(r.after)) { invalid++; return false; } return r.before != null && r.after != null; });
    const excluded = { missing: 0, invalid };
    if (!rows.length) return { ...thin(`أدخل معيارًا واحدًا على الأقل مع متوسط التقدير قبل المبادرة وبعدها (من 1 إلى ${scale}).`), excluded };
    const b = S.mean(rows.map(r => r.before)), a = S.mean(rows.map(r => r.after)), up = rows.filter(r => r.after > r.before).length;
    const best = [...rows].sort((x, y) => (y.after - y.before) - (x.after - x.before))[0];
    const flat = Math.abs(a - b) < 0.005;
    return { ok: true, type: 'observation', rows, scale, before: b, after: a, up, excluded, notes: [], verdict: flat ? 'none' : a > b ? 'pos' : 'neg',
      headline: flat ? 'لم يتغير متوسط الملاحظة' : `${a > b ? 'ارتفع' : 'انخفض'} متوسط الملاحظة من ${f(b)} إلى ${f(a)} من ${scale}`,
      text: `${num(m.n) ? `شملت الملاحظة ${f(num(m.n))} من الطلبة. ` : ''}تغيّر المتوسط العام لبطاقة الملاحظة من ${f(b)} إلى ${f(a)} من أصل ${scale}، وتحسّن ${up} من أصل ${rows.length} من المعايير.${best.after > best.before ? ` وكان أكبر تحسن في معيار «${best.text}» بفرق ${f(best.after - best.before)}.` : ''}`,
      limit: 'هذه مقارنة وصفية بلا اختبار دلالة. ويزيد الثقة بها أن يلاحظ شخصان بالبطاقة نفسها.' };
  }

  function interview(m) {
    const rows = (m.rows || []).filter(r => String(r.text || '').trim()).map(r => { const c = ['pos', 'neu', 'neg'].map(k => Math.max(0, num(r[k]) || 0)); return { text: r.text, c, total: S.sum(c) }; }).filter(r => r.total);
    if (!rows.length) return thin('أدخل محورًا واحدًا على الأقل مع عدد الآراء الإيجابية والمحايدة والسلبية.');
    const t = [0, 1, 2].map(i => S.sum(rows.map(r => r.c[i]))), all = S.sum(t), pct = t.map(x => x / all * 100);
    const top = [...rows].sort((x, y) => y.c[0] / y.total - x.c[0] / x.total)[0], low = [...rows].sort((x, y) => y.c[2] / y.total - x.c[2] / x.total)[0];
    return { ok: true, type: 'interview', rows, pct, all, notes: [], verdict: pct[0] >= 60 ? 'pos' : pct[2] > pct[0] ? 'neg' : 'none', headline: `${f(pct[0], 0)}% من الآراء إيجابية`,
      text: `${num(m.n) ? `أُجريت المقابلات مع ${f(num(m.n))} من المشاركين. ` : ''}توزعت ${f(all)} من الآراء المصنفة بين ${f(pct[0], 0)}% إيجابية و${f(pct[1], 0)}% محايدة و${f(pct[2], 0)}% سلبية. وكان المحور الأعلى إيجابية «${top.text}»${low.c[2] ? `، والأكثر حاجة إلى المتابعة «${low.text}»` : ''}.`,
      limit: 'نتائج المقابلات تفسر كيف حدث الأثر ولماذا، ولا تقيس مقداره. يُستحسن دعمها باختبار أو ملاحظة.' };
  }

  const pct = x => f(x, 1) + '%', turn = d => Math.abs(d) < 0.05 ? 0 : Math.sign(d);
  const MASTERY = 75; // الحد المعتمد في المدرسة: 75% من درجة الاختبار
  const count = (x, n, p) => `${x} من ${n} (${pct(p)})`;
  function grades(m) {
    let invalid = 0, clash = false;
    const col = k => BANDS.map((_, i) => { const raw = String(m.rows?.[i]?.[k] ?? '').trim(), v = num(raw); if (raw && (v == null || v < 0 || !Number.isInteger(v))) { invalid++; return 0; } return v || 0; });
    const side = k => { const c = col(k), n = S.sum(c); if (!n) return null; const raw = String(m.mast?.[k] ?? '').trim(); let v = num(raw);
      if (raw && !(Number.isInteger(v) && v >= c[0] + c[1] && v <= c[0] + c[1] + c[2])) { clash = true; v = null; } // 75% تقع داخل تقدير ج
      return { c, n, p: c.map(x => x / n * 100), mn: v, mastery: v == null ? null : v / n * 100 }; };
    const b = side('before'), a = side('after'), excluded = { missing: 0, invalid };
    if (!a) return { ...thin('أدخل عدد الطلبة في كل تقدير، أو ارفع ملف Excel.'), excluded };
    const r = { ok: true, type: 'grades', before: b, after: a, excluded, notes: clash ? ['عدد المتقنين لا يتوافق مع أعداد التقديرات، فلم تُحسب نسبة الإتقان. يجب ألا يقل عن مجموع أ و ب، وألا يزيد على مجموع أ و ب و ج.'] : [] };
    if (!b) return { ...r, verdict: 'info', headline: `تقدير أ: ${count(a.c[0], a.n, a.p[0])}${a.mn == null ? '' : `، ونسبة الإتقان ${pct(a.mastery)}`}`,
      text: `حصل ${a.c[0]} من أصل ${a.n} من الطلبة على تقدير أ في المادة، أي ${pct(a.p[0])}.${a.mn == null ? '' : ` وبلغ عدد المتقنين (${MASTERY}% فأكثر) ${count(a.mn, a.n, a.mastery)}.`}`, limit: 'تصف هذه النتائج مستوى الطلبة بعد تنفيذ المبادرة.' };
    const dA = turn(a.p[0] - b.p[0]), dM = a.mn == null || b.mn == null ? 0 : turn(a.mastery - b.mastery), dir = dA * dM < 0 ? 0 : dA || dM;
    if (dA * dM < 0) r.notes.push('تغيرت نسبة تقدير أ ونسبة الإتقان في اتجاهين مختلفين، فراجع توزيع التقديرات كاملًا.');
    return { ...r, verdict: dir > 0 ? 'pos' : dir < 0 ? 'neg' : 'none',
      headline: dA ? `${dA > 0 ? 'ارتفعت' : 'انخفضت'} نسبة الحاصلين على تقدير أ من ${pct(b.p[0])} إلى ${pct(a.p[0])}` : dM ? `${dM > 0 ? 'ارتفعت' : 'انخفضت'} نسبة الإتقان من ${pct(b.mastery)} إلى ${pct(a.mastery)}` : `بقيت نسبة الحاصلين على تقدير أ عند ${pct(a.p[0])}`,
      text: `كان عدد الحاصلين على تقدير أ ${b.c[0]} من أصل ${b.n} (${pct(b.p[0])}) قبل المبادرة، وأصبح ${a.c[0]} من أصل ${a.n} (${pct(a.p[0])}) بعدها.${a.mn == null ? '' : ` ${b.mn == null ? 'وبلغ' : `وكان عدد المتقنين (${MASTERY}% فأكثر) ${count(b.mn, b.n, b.mastery)}، وأصبح`}${b.mn == null ? ` عدد المتقنين (${MASTERY}% فأكثر)` : ''} ${count(a.mn, a.n, a.mastery)}.`}`,
      limit: 'المقارنة وصفية، وقد تتأثر باختلاف صعوبة التقويم أو اختلاف الطلبة بين الفترتين.' };
  }
  function mastery(m) {
    let invalid = 0, missing = 0; const rows = [];
    for (const r of m.rows || []) {
      const raw = [r.before, r.after].map(x => String(x ?? '').trim()), v = raw.map(num);
      if (!raw[0] && !raw[1]) continue;
      if (v.some((x, i) => raw[i] && (x == null || x < 0 || x > 100))) { invalid++; continue; }
      if (v[1] == null) { missing++; continue; }
      rows.push({ text: String(r.text || '').trim() || 'بلا اسم', before: v[0], after: v[1] });
    }
    const excluded = { missing: 0, invalid }, notes = missing ? [`استُبعد ${missing} من الصفوف لعدم وجود النسبة.`] : [];
    if (!rows.length) return { ...thin('ارفع ملف Excel لنسبة الإتقان، أو أدخل النسبة لكل صف أو مهارة (من 0 إلى 100).'), excluded };
    const both = rows.filter(r => r.before != null), r = { ok: true, type: 'mastery', rows, excluded, notes }, best = [...rows].sort((x, y) => y.after - x.after)[0], low = [...rows].sort((x, y) => x.after - y.after)[0];
    const ends = rows.length > 1 ? ` وأعلى نسبة في «${best.text}» (${pct(best.after)})، وأدناها في «${low.text}» (${pct(low.after)}).` : '';
    if (rows.length > 1) notes.push('المتوسط العام متوسط بسيط للنسب، ولا يراعي اختلاف أعداد الطلبة بين الصفوف.');
    if (!both.length) { const a = S.mean(rows.map(x => x.after)); return { ...r, before: null, after: a, verdict: 'info', headline: `بلغ متوسط نسبة الإتقان ${pct(a)}`, text: `بلغ متوسط نسبة الإتقان ${pct(a)}.${ends}`, limit: 'تصف هذه النتائج مستوى الطلبة بعد تنفيذ المبادرة.' }; }
    if (both.length < rows.length) notes.push(`حُسب متوسط المقارنة من ${both.length} من أصل ${rows.length} من الصفوف، لأن الباقي بلا نسبة سابقة.`);
    const b = S.mean(both.map(x => x.before)), a = S.mean(both.map(x => x.after)), d = turn(a - b), up = both.filter(x => x.after > x.before).length;
    return { ...r, before: b, after: a, verdict: d > 0 ? 'pos' : d < 0 ? 'neg' : 'none', headline: d ? `${d > 0 ? 'ارتفع' : 'انخفض'} متوسط نسبة الإتقان من ${pct(b)} إلى ${pct(a)}` : `بقي متوسط نسبة الإتقان عند ${pct(a)}`,
      text: `تغير متوسط نسبة الإتقان من ${pct(b)} قبل المبادرة إلى ${pct(a)} بعدها، وارتفعت النسبة في ${up} من أصل ${both.length}.${ends}`, limit: 'المقارنة وصفية، وقد تتأثر باختلاف صعوبة التقويم أو اختلاف الطلبة بين الفترتين.' };
  }

  /* تحليل الورقة الامتحانية: درجات الطلبة في كل سؤال */
  const HARD = d => d < 0.5 ? ['صعب جدًا', 'neg'] : d < 0.65 ? ['صعب', 'demo'] : d > 0.9 ? ['سهل جدًا', 'pos'] : ['متوسط', 'none'];
  function paper(set) {
    if (!set || !set.items?.length) return null;
    const items = set.items.map(q => ({ q: q.q, max: num(q.max) })), total = S.sum(items.map(q => q.max)); let invalid = 0;
    const students = (set.rows || []).map(r => {
      const s = items.map((q, i) => { const raw = String(r.s?.[i] ?? '').trim(), v = num(raw); if (raw && (v == null || v < 0 || v > q.max)) { invalid++; return null; } return v; });
      return { name: r.name, s, sum: S.sum(s.map(v => v || 0)) };
    }).filter(r => r.s.some(v => v != null)).map(r => ({ ...r, p: r.sum / total * 100 }));
    const n = students.length; if (!n || !(total > 0)) return null;
    const med = a => { const b = [...a].sort((x, y) => x - y), k = b.length >> 1; return b.length % 2 ? b[k] : (b[k - 1] + b[k]) / 2; };
    const sums = students.map(r => r.sum), m = S.mean(sums), share = t => { const c = students.filter(r => r.p >= t - 1e-9).length; return { n: c, p: c / n * 100 }; };
    const lv = (set.levels?.length ? set.levels.map(l => ({ name: l.name, min: num(l.min) })) : BANDS.map(b => ({ name: b[0], min: b[1] / 100 * total }))).filter(l => l.min != null).sort((a, b) => b.min - a.min).map(l => ({ ...l, n: 0 }));
    students.forEach(r => { const l = lv.find(x => r.sum >= x.min - 1e-9) || lv.at(-1); l.n++; r.level = l.name; });
    return { n, total, invalid, students, mean: m, meanP: m / total * 100, median: med(sums), sd: Math.sqrt(S.mean(sums.map(x => (x - m) ** 2))), hi: Math.max(...sums), lo: Math.min(...sums), top: share(90), mastery: share(MASTERY), pass: share(50), levels: lv.map(l => ({ ...l, p: l.n / n * 100 })),
      items: items.map((q, i) => { const v = students.map(r => r.s[i]).filter(x => x != null), k = v.length || 1, avg = v.length ? S.mean(v) : 0, pass = v.filter(x => x >= q.max / 2).length; return { ...q, n: v.length, mean: avg, median: v.length ? med(v) : 0, pass, passP: pass / k * 100, full: v.filter(x => x === q.max).length, zero: v.filter(x => x === 0).length, d: avg / q.max }; }).filter(q => q.n) };
  }
  function exam(m) {
    const a = paper(m.after), b = paper(m.before), excluded = { missing: 0, invalid: 0 };
    if (!a) return { ...thin('ارفع ملف تحليل الورقة الامتحانية ليظهر التحليل.'), excluded };
    const bad = a.invalid + (b ? b.invalid : 0), r = { ok: true, type: 'exam', before: b, after: a, excluded, notes: bad ? [`استُبعدت ${bad} من درجات الأسئلة لأنها غير صالحة أو أعلى من درجة السؤال، فراجعها في الملف.`] : [] };
    const byD = [...a.items].sort((x, y) => x.d - y.d), hard = byD.filter(q => q.d < 0.5), easy = byD.filter(q => q.d > 0.9), nm = l => l.map(q => q.q).join('، ');
    const weak = hard.length ? ` والأسئلة الصعبة جدًا (معامل أقل من 0.5): ${nm(hard)}، وتحتاج مهاراتها إلى إعادة تدريس.` : ' ولا توجد أسئلة صعبة جدًا (معامل أقل من 0.5).';
    if (a.n < 15) r.notes.push('عدد الطلبة قليل (أقل من 15)، فتتأثر النسب كثيرًا بنتيجة طالب واحد.');
    r.hard = hard; r.easy = easy;
    const now = `عدد المتقنين (${MASTERY}% فأكثر) ${count(a.mastery.n, a.n, a.mastery.p)}، والحاصلون على تقدير أ (90% فأكثر) ${count(a.top.n, a.n, a.top.p)}، والناجحون ${count(a.pass.n, a.n, a.pass.p)}، ومتوسط الدرجات ${f(a.mean)} من ${f(a.total)}`;
    if (!b) return { ...r, verdict: 'info', headline: `نسبة الإتقان ${pct(a.mastery.p)}، وتقدير أ ${pct(a.top.p)}`, text: `حُللت نتائج ${a.n} من الطلبة في ${a.items.length} من الأسئلة. ${now}.${weak}`,
      limit: 'تصف هذه النتائج مستوى الطلبة بعد تنفيذ المبادرة.' };
    const dm = turn(a.meanP - b.meanP), dk = turn(a.mastery.p - b.mastery.p), dir = dm * dk < 0 ? 0 : dm || dk;
    if (dm * dk < 0) r.notes.push('تغير المتوسط ونسبة الإتقان في اتجاهين مختلفين، فراجع توزيع المستويات.');
    return { ...r, verdict: dir > 0 ? 'pos' : dir < 0 ? 'neg' : 'none', headline: dk ? `${dk > 0 ? 'ارتفعت' : 'انخفضت'} نسبة الإتقان من ${pct(b.mastery.p)} إلى ${pct(a.mastery.p)}` : dm ? `${dm > 0 ? 'ارتفع' : 'انخفض'} متوسط الدرجات من ${pct(b.meanP)} إلى ${pct(a.meanP)}` : 'لم يتغير المتوسط ولا نسبة الإتقان',
      text: `قورنت ورقة ما قبل المبادرة (${b.n} من الطلبة) بورقة ما بعدها (${a.n}). قبل المبادرة: عدد المتقنين ${count(b.mastery.n, b.n, b.mastery.p)}، والحاصلون على تقدير أ ${count(b.top.n, b.n, b.top.p)}، ومتوسط الدرجات ${pct(b.meanP)}. وبعد المبادرة: ${now}.${weak}`,
      limit: 'مقارنة الورقتين وصفية، وتكون أدق إذا تساوتا في الصعوبة وأداهما الطلبة أنفسهم.' };
  }

  const OPT = ['أوافق بشدة', 'أوافق', 'محايد', 'لا أوافق', 'لا أوافق بشدة'];
  function survey(m) {
    const rows = (m.rows || []).filter(r => String(r.text || '').trim()).map(r => {
      const c = [0, 1, 2, 3, 4].map(i => Math.max(0, num((r.c || [])[i]) || 0)), total = S.sum(c);
      return { text: r.text, c, total, mean: total ? S.sum(c.map((k, i) => k * (5 - i))) / total : 0 };
    }).filter(r => r.total);
    if (!rows.length) return thin('أدخل عبارة واحدة على الأقل مع عدد المجيبين عن كل خيار.');
    const avg = S.mean(rows.map(r => r.mean)), agree = S.sum(rows.map(r => r.c[0] + r.c[1])) / S.sum(rows.map(r => r.total)) * 100;
    const lv = avg >= 4.2 ? 'مرتفع جدًا' : avg >= 3.4 ? 'مرتفع' : avg >= 2.6 ? 'متوسط' : avg >= 1.8 ? 'منخفض' : 'منخفض جدًا';
    const s = [...rows].sort((x, y) => y.mean - x.mean);
    return { ok: true, type: 'survey', rows, avg, agree, notes: [], verdict: avg >= 3.4 ? 'pos' : avg < 2.6 ? 'neg' : 'none', headline: `مستوى الموافقة ${lv}: ${f(avg)} من 5`,
      text: `بلغ المتوسط العام للاستبانة ${f(avg)} من 5 بمستوى ${lv}، وبلغت نسبة الموافقة ${f(agree, 0)}%. وأعلى العبارات «${s[0].text}» بمتوسط ${f(s[0].mean)}${s.length > 1 ? `، وأدناها «${s[s.length - 1].text}» بمتوسط ${f(s[s.length - 1].mean)}` : ''}.`,
      limit: 'تقيس الاستبانة آراء المشاركين ورضاهم، ولا تقيس تعلّمهم مباشرة.' };
  }

  const run = m => ({ exam, grades, mastery, test, observation, interview, survey })[m.type](m);
  function impactText(ini) {
    const rs = (ini.measures || []).map(run).filter(r => r.ok);
    if (!rs.length) return '';
    const cmp = rs.filter(r => r.verdict !== 'info'), pos = cmp.filter(r => r.verdict === 'pos').length;
    const out = rs.map(r => r.text);
    if (cmp.length > 1) out.push(pos === cmp.length ? `واتفقت الشواهد القابلة للمقارنة كلها (${pos}) على اتجاه إيجابي، وهذا يعزز الثقة بالنتيجة.` : `وأشار ${pos} من أصل ${cmp.length} من الشواهد إلى نتيجة إيجابية، ويحتاج الباقي إلى تفسير.`);
    const info = rs.filter(r => r.verdict === 'info'), lim = [...new Set(rs.filter(r => r.verdict !== 'info').map(r => r.limit))];
    if (info.length) out.push(info[0].limit);
    if (lim.length) out.push('ملاحظة على المقارنة: ' + lim.join(' '));
    return out.join('\n\n');
  }
  return { num, f, pText, run, impactText, BANDS, MASTERY, HARD, OPT };
})();
if (typeof module !== 'undefined') module.exports = Analysis;
