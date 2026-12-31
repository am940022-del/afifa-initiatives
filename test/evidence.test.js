const test = require('node:test'), assert = require('node:assert');
const A = require('../src/analysis.js'), I = require('../src/import.js');
const lv = (b, a) => a.map((x, i) => ({ before: b ? b[i] : '', after: x }));
test('تقديرات المادة', () => {
  const r = A.run({ type: 'grades', mast: { before: 12, after: 17 }, rows: lv([5, 5, 5, 5, 5], [10, 5, 5, 0, 0]) });
  assert.equal(r.verdict, 'pos'); assert.equal(r.after.p[0], 50); assert.equal(r.after.mastery, 85); assert.equal(r.before.mastery, 48);
  assert.equal(A.run({ type: 'grades', mast: { after: 4 }, rows: lv(null, [3, 2, 1, 0, 0]) }).after.mastery, null); // أقل من أ + ب
  assert.equal(A.run({ type: 'grades', rows: lv(null, [3, 1, 0, 0, 0]) }).verdict, 'info');
  assert.equal(A.run({ type: 'grades', mast: { before: 10, after: 6 }, rows: lv([2, 8, 0, 0, 0], [3, 2, 5, 0, 0]) }).verdict, 'none'); // اتجاهان متعاكسان
  assert.equal(A.run({ type: 'grades', rows: lv(null, ['', '', '', '', '']) }).ok, false);
});
test('نسبة الإتقان', () => {
  const r = A.run({ type: 'mastery', rows: [{ text: 'أ', before: '50%', after: '٧٠٪' }, { text: 'ب', before: '', after: 90 }, { text: 'ج', before: 10, after: 140 }] });
  assert.equal(r.before, 50); assert.equal(r.after, 70); assert.equal(r.excluded.invalid, 1); assert.equal(r.verdict, 'pos');
});
test('ملف درجات إلى تقديرات، مع عنوان وصف مجموع', () => {
  const rows = [['كشف الدرجات', '', '', ''], ['م', 'الاسم', 'الفصل الأول', 'الفصل الثاني'], ['1', 'س', '30', '38'], ['2', 'ص', '33', '36'], ['3', 'ع', '18', 'غائب'], ['', 'المجموع', '81', '74']];
  const g = I.guess(rows, 'grades'); assert.deepEqual([g.start, g.before, g.after], [2, 2, 3]);
  const r = I.tabulate(rows, { ...g, max: '40' }); assert.deepEqual(r.rows.map(x => x.after), ['2', '0', '0', '0', '0']); assert.deepEqual(r.rows.map(x => x.before), ['0', '1', '1', '0', '1']); assert.equal(r.skipped, 1); assert.deepEqual(r.mast, { before: '2', after: '2' });
});
test('تقديرات بالحروف', () => { const rows = [['الاسم', 'التقدير'], ['س', 'أ'], ['ص', 'هـ'], ['ع', 'ا'], ['ل', 'ب']]; const g = I.guess(rows, 'grades'); assert.equal(g.after, 1); assert.deepEqual(I.tabulate(rows, g).rows.map(x => x.after), ['2', '1', '0', '0', '1']); });
test('نسب Excel الكسرية ودرجات مجمعة حسب الصف', () => {
  const p = [['الصف', 'نسبة الإتقان'], ['7/1', '0.55'], ['7/2', '1']], g = I.guess(p, 'mastery'); assert.equal(g.kind, 'pct'); assert.deepEqual(I.tabulate(p, g).rows.map(x => x.after), ['55', '100']);
  const s = [['الاسم', 'الصف', 'الدرجة'], ['س', '7/1', '90'], ['ص', '7/1', '60'], ['ع', '7/2', '75'], ['ل', '7/2', '74.9']], h = I.guess(s, 'mastery'); assert.equal(h.kind, 'scores'); assert.equal(h.text, 1);
  assert.deepEqual(I.tabulate(s, h).rows.map(x => [x.text, x.after]), [['7/1', '50'], ['7/2', '50']]);
});
test('ملف تحليل الورقة الامتحانية', () => {
  const sheets = [{ rows: [['طريقة الاستخدام']] }, { rows: [['عمود1', 'المستوى', 'المجموع', 'س1', 'س2', 'س3'], ['الدرجة العليا ', 'ممتاز', '10', '4', '6', ''], ['ط1', '', '10', '4', '6', ''], ['ط2', '', '2', '2', '0', ''], ['ط3', '', '5', '4', '1', ''], ['الطالب4', 'راسب', '0', '', '', '']] },
    { rows: [['', 'المستويات', 'المستوى'], ['', '0', 'راسب'], ['', '5', 'مقبول'], ['', '8.75', 'ممتاز']] }];
  const p = I.paper(sheets); assert.equal(p.rows.length, 3); assert.equal(p.items.length, 2);
  const r = A.run({ type: 'exam', after: p, before: null }); assert.equal(r.verdict, 'info'); assert.equal(r.after.n, 3); assert.equal(r.after.total, 10);
  assert.deepEqual(r.after.levels.map(l => [l.name, l.n]), [['ممتاز', 1], ['مقبول', 1], ['راسب', 1]]); assert.equal(r.after.items[1].d, 7 / 18); assert.equal(r.after.top.n, 1);
  assert.equal(A.run({ type: 'exam', after: p, before: p }).verdict, 'none');
  assert.equal(I.paper([{ rows: [['الاسم', 'الدرجة'], ['س', '9']] }]), null);
});
