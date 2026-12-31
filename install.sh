#!/usr/bin/env bash
# تثبيت منصة قياس أثر المبادرات أو تحديثها على Ubuntu. خدمة مستقلة لا تمس أي موقع آخر على الخادم.
set -e
main() {
DIR=/opt/mubadarat; DATA=/var/lib/mubadarat; UNIT=/etc/systemd/system/mubadarat.service
[ "$(id -u)" = 0 ] || { echo "Run as root (sudo)."; exit 1; }
if ! command -v node >/dev/null 2>&1 || ! command -v git >/dev/null 2>&1; then apt-get update -y; fi
command -v node >/dev/null 2>&1 || apt-get install -y nodejs
command -v git >/dev/null 2>&1 || apt-get install -y git
NODE=$(command -v node)
"$NODE" -e 'var v=process.versions.node.split(".");process.exit(+v[0]>12||(+v[0]===12&&+v[1]>=20)?0:1)' || { echo "Node.js $("$NODE" -v) قديم. يلزم 12.20 أو أحدث."; exit 1; }

if [ -d "$DIR/.git" ]; then git -C "$DIR" pull --ff-only
else git clone --depth 1 https://github.com/am940022-del/afifa-initiatives.git "$DIR"; fi

PORT=$(sed -n 's/^Environment=PORT=//p' "$UNIT" 2>/dev/null || true)
if [ -z "$PORT" ]; then # أول منفذ غير مستخدم
  PORT=8090; while ss -Hltn "sport = :$PORT" | grep -q .; do PORT=$((PORT + 1)); done
fi
# حساب معزول لا يصل إلى بيانات المواقع الأخرى
USERLINE="DynamicUser=yes"; case "$(readlink -f "$NODE")" in /root/*|/home/*) USERLINE="";; esac
cat > "$UNIT" <<EOF
[Unit]
Description=Afifa initiatives impact platform
After=network.target

[Service]
ExecStart=$NODE $DIR/server.mjs
Environment=PORT=$PORT
Environment=DATA_FILE=$DATA/initiatives.json
StateDirectory=mubadarat
StateDirectoryMode=0700
$USERLINE
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable mubadarat >/dev/null 2>&1
systemctl restart mubadarat
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q active; then ufw allow "$PORT"/tcp >/dev/null; fi

OK=0; for i in 1 2 3 4 5 6 7 8 9 10; do sleep 1; curl -fsS "http://127.0.0.1:$PORT/api/health" 2>/dev/null | grep -q impact && { OK=1; break; }; done
[ "$OK" = 1 ] || { echo "لم تعمل المنصة. أرسل هذه الرسائل:"; journalctl -u mubadarat -n 15 --no-pager; exit 1; }
IP=$(curl -fsS -4 -m 10 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')
echo
echo "=============================================="
echo " Initiatives platform is running"
echo " Link:         http://$IP:$PORT"
echo " Teacher code: $(cat $DATA/code.txt)"
echo "=============================================="
}
main "$@"
exit
