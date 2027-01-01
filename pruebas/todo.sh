#!/bin/bash
# Todas las pruebas en el navegador (unos 2 minutos). Uso: bash pruebas/todo.sh
# Fotos de las cuatro pestañas: bash pruebas/todo.sh fotos
# Rápido, para cambios visuales: bash pruebas/todo.sh rapido
export TZ=America/Santiago   # el mismo día que ve la app: con otra zona, de noche el peso de ejemplo queda en mañana
cd "$(dirname "$0")"; W=$(cd ../www && pwd); U=http://localhost:8765/index.html; F='FALLA\|FAIL\|Error\|Todo OK\|fallas\|line [0-9]'
mkdir -p /tmp/wt-fotos /tmp/cam /tmp/viejo
[ -d node_modules ] || npm i --silent --no-audit --no-fund
python3 -c "import playwright, PIL" 2>/dev/null || pip install -q --break-system-packages playwright pillow
curl -s -o /dev/null $U || { nohup python3 -m http.server 8765 -d "$W" >/dev/null 2>&1 & S=$!; trap "kill $S" EXIT; sleep 1; }
if [ "$1" = fotos ]; then python3 fotos.py && python3 hoja.py /tmp/wt-fotos/hoja.png 1300 /tmp/wt-fotos/[1-4].png && echo "Fotos en /tmp/wt-fotos (hoja.png las junta)"; exit; fi
# Van varias a la vez (casi todo es espera) y al final se muestran en orden
R=$(mktemp -d); n=0; A=${A:-4}
corre() { local t=$1; shift; n=$((n+1)); local o=$(printf %s/%02d "$R" $n)
  while [ "$(jobs -rp | wc -l)" -ge "$TOPE" ]; do sleep 0.2; done
  { echo "$t: $(timeout 240 "$@" 2>&1 | grep "$F" | grep -v 'todos caídos\|los dos caídos' | cut -c1-220 | tr '\n' ' ')" > "$o"; } & }
TOPE=$(( $(jobs -rp | wc -l) + A ))
corre smoke node smoke.js "$W"
corre bienvenida python3 bienvenida.py $U /tmp/wt-fotos
if [ "$1" != rapido ]; then
  # La v2.1.0, para probar que actualizar no pierde datos, y un código de barras como video de cámara
  [ -d /tmp/viejo/www ] || git -C .. archive 4d5c267 www | tar -x -C /tmp/viejo
  [ -f /tmp/cam/codigo.mjpeg ] || python3 -c "import base64; j=base64.b64decode(open('emulador/codigo.b64').read()); open('/tmp/cam/codigo.mjpeg','wb').write(j*10)"
  corre iphone python3 iphone.py
  corre "bienvenida 360" python3 bienvenida.py $U /tmp/wt-fotos 360 640
  for t in pruebas22 pruebas24 pruebas241 pruebas242 tendones celebrar cardio agua movimiento ambiente salud ia escaner comida1 comida2 fibra; do corre $t python3 $t.py $U /tmp/wt-fotos; done
fi
for d in "384 832" $([ "$1" = rapido ] || echo 360,740 412,915); do corre "pruebas25 $d" python3 pruebas25.py ${d/,/ }; done
for j in $(jobs -rp); do [ "$j" = "$S" ] || wait "$j"; done
cat "$R"/*; rm -r "$R"
