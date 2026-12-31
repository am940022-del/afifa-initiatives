# منصة قياس أثر المبادرات
مدرسة عفيفة اليعربية للتعليم الأساسي (6-9). إعداد: أ. موزة عبدالله الوشاحية.

رابط الموقع: https://am940022-del.github.io/afifa-initiatives/

## طريقتان للتشغيل
1. **ملف واحد:** افتح `docs/index.html` في المتصفح. تُحفظ البيانات في ذلك المتصفح فقط، وتُجمع نسخ التخصصات بزرَّي «تصدير نسخة» و«استيراد نسخة».
2. **موقع مشترك:** `SCHOOL_CODE="رمز من 8 أحرف أو أكثر" npm start`. يشاهد الجميع بلا رمز، ويُطلب رمز المدرسة عند الإضافة والتعديل والحذف. تُحفظ البيانات في `data/initiatives.json`.
   - يحتاج إلى استضافة تدعم Node 20 فأحدث، مع قرص دائم و HTTPS. حدد مكان الملف بالمتغير `DATA_FILE`، وخذ منه نسخة احتياطية دورية.
   - كل من يملك الرمز يستطيع التعديل والحذف، وأسماء الطلبة لا تُرسل.

3. **GitHub Pages وحده (المستخدم حاليًا):** يعرض الموقع للجميع المبادرات الموجودة في `docs/data.json`. يرسل كل تخصص ملف مبادرته إلى المشرف، فيستوردها ثم يضغط «تجهيز ملف النشر» ويرفع الملف إلى مجلد `docs`. الملف عام ولا يشمل أسماء الطلبة.
4. **GitHub Pages مع جدول Google (رابط واحد للجميع):**
   - أنشئ جدول Google، ثم **ملحقات > Apps Script**، والصق `google-sheet/Code.gs` وغيّر `SCHOOL_CODE`. لا ترفع الرمز إلى GitHub.
   - **نشر > نشر جديد > تطبيق ويب**، التنفيذ باسمك، والوصول «أي شخص». ضع الرابط المنتهي بـ `/exec` في `src/config.js` ثم `npm run build`.
   - في GitHub: **Settings > Pages > Deploy from a branch**، واختر الفرع والمجلد `/docs`.

## التطوير
`npm run build` يجمع `src/` في `docs/index.html`، و`npm test` يقارن الحسابات بنتائج SciPy و statsmodels ويختبر الخادم. لا توجد اعتمادات خارجية.
الخطوط IBM Plex Sans Arabic و Alexandria برخصة SIL OFL 1.1.

## التثبيت أو التحديث على خادم Ubuntu

```bash
curl -fsSL https://raw.githubusercontent.com/am940022-del/afifa-initiatives/main/install.sh | sudo bash
```

خدمة مستقلة اسمها `mubadarat`. يطبع الأمر رابط المنصة ورمز المعلمين. البيانات في `/var/lib/mubadarat`.

لإضافة رابط https عبر Caddy الموجود على الخادم، بعد توجيه سجل A إليه: `bash /opt/mubadarat/https.sh afifa.example.com`
