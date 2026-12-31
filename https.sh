#!/usr/bin/env bash
# يضيف رابط https للمنصة عبر Caddy الموجود على الخادم: bash https.sh afifa.example.com
# لا يعدّل إلا ملف الإضافات المحلي، ويفحص الإعداد قبل تطبيقه، ويتراجع عند أي خطأ.
main() {
C=${CADDY_CONTAINER:-athar-caddy-1}; IN=/etc/caddy/cv-local.Caddyfile; CONF=/etc/caddy/Caddyfile
UNIT=${UNIT:-/etc/systemd/system/mubadarat.service}
stop() { echo; echo "توقف / STOP: $1"; echo "لم يتغير شيء في مواقعك الأخرى."; exit 1; }
D=$(printf %s "$1" | tr 'A-Z' 'a-z')
printf %s "$D" | grep -qE '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' || stop "اكتب اسم الموقع بعد الأمر، مثل afifa.example.com"
PORT=$(sed -n 's/^Environment=PORT=//p' "$UNIT" 2>/dev/null); [ -n "$PORT" ] || stop "المنصة غير مثبتة (install.sh أولًا)"
IP=${SERVER_IP:-$(curl -fsS -4 -m 10 https://api.ipify.org)}; [ -n "$IP" ] || stop "تعذرت معرفة عنوان الخادم"
getent ahostsv4 "$D" | awk '{print $1}' | grep -qxF "$IP" || stop "الاسم $D لا يشير إلى الخادم بعد. أضف سجل A بقيمة $IP ثم انتظر دقائق وأعد المحاولة."
FILE=$(docker inspect "$C" --format '{{range .Mounts}}{{if eq .Destination "'$IN'"}}{{.Source}}{{end}}{{end}}') || stop "حاوية Caddy غير موجودة"
[ -f "$FILE" ] || stop "ملف الإضافات غير موجود"
UP=""; for G in $(docker inspect "$C" --format '{{range .NetworkSettings.Networks}}{{println .Gateway}}{{end}}'); do
  docker exec "$C" wget -qO- -T 5 "http://$G:$PORT/api/health" 2>/dev/null | grep -q impact && UP="$UP $G:$PORT"; done
[ -n "$UP" ] || stop "Caddy لا يصل إلى المنصة"

docker exec "$C" caddy validate --config $CONF >/dev/null 2>&1 || stop "الإعداد الحالي فيه خطأ سابق، فلن أضيف إليه"
BAK="$FILE.bak-$(date +%Y%m%d-%H%M%S)"; cp -p "$FILE" "$BAK" || stop "تعذر حفظ نسخة احتياطية"
undo() { cat "$BAK" > "$FILE"; echo "$2"; stop "$1"; }
# الكتابة في الملف نفسه (بلا استبداله) لأن الحاوية مرتبطة به
NEW=$(sed '/^# mubadarat-start$/,/^# mubadarat-end$/d' "$BAK"; printf '# mubadarat-start\n%s {\n\tencode gzip\n\treverse_proxy%s {\n\t\tlb_policy first\n\t\tlb_try_duration 3s\n\t\tfail_duration 10s\n\t}\n}\n# mubadarat-end\n' "$D" "$UP")
printf '%s\n' "$NEW" > "$FILE" || undo "تعذرت الكتابة"
docker exec "$C" grep -qF "$D {" $IN || undo "الحاوية لا ترى التعديل"
OUT=$(docker exec "$C" caddy validate --config $CONF 2>&1) || undo "رفض Caddy الإعداد الجديد" "$(echo "$OUT" | tail -3)"
OUT=$(docker exec "$C" caddy reload --config $CONF 2>&1) || undo "تعذر تطبيق الإعداد" "$(echo "$OUT" | tail -3)"
echo "تمت الإضافة. جارٍ إصدار شهادة الأمان..."
for i in $(seq ${TRIES:-20}); do curl -fsS -m 5 "https://$D/api/health" 2>/dev/null | grep -q impact && { echo; echo "=============================="; echo " READY: https://$D"; echo "=============================="; exit 0; }; sleep 3; done
echo; echo "الإعداد طُبق، لكن https://$D لم يفتح بعد. انتظر 5 دقائق ثم افتحه. إن لم يعمل فأرسل:"
docker logs --since 3m "$C" 2>&1 | grep -F "$D" | grep -iE 'error' | tail -3 | cut -c1-400
exit 1
}
main "$@"
