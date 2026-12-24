#!/usr/bin/env bash
# Lance les tests de la vitrine dans un vrai navigateur (Chromium, via Playwright).
#   tests/lancer.sh           tous les tests (quelques minutes)
#   tests/lancer.sh 05 13     seulement les tests dont le nom commence par 05 et 13
# Il faut Node.js et Playwright (npm install -g playwright && npx playwright install chromium).
# Détail de chaque test et captures d'écran : tests/.sortie/
cd "$(dirname "$0")" || exit 1
mkdir -p .sortie .site
cp ../vitrine.html ../sw.js .site/ && cp fichiers/ancienne-version.html .site/ || exit 1
python3 ../scripts/construire.py --verifier || exit 1
python3 -m http.server 8765 --directory .site >/dev/null 2>&1 &
serveur=$!
trap 'kill $serveur 2>/dev/null' EXIT
sleep 1
kill -0 $serveur 2>/dev/null || { echo "Le port 8765 est déjà utilisé."; exit 1; }
un_test() {
  # « 13-xxx.js:B » : seulement la partie B de ce test
  f=${1%%:*}; partie=; [[ $1 == *:* ]] && partie=${1##*:}
  s=".sortie/${f%.js}${partie:+-$partie}.txt"; t=$SECONDS
  ONLY=$partie timeout 600 node "$f" > "$s" 2>&1; code=$?
  # réussi : le test va au bout, et la page n'a produit aucune erreur
  if [ $code -eq 0 ] && ! grep -E 'ERRORS:|ERREURS :|erreurs = |[|] erreurs :' "$s" | grep -qvE '[:=] *(none|aucune|0)\b'; then echo "✓ $1 ($((SECONDS - t)) s)"
  else echo "✗ $1 (code $code, voir tests/$s)"; return 1; fi
}
export -f un_test
choix=()
# les plus longs d'abord ; les gros tests sont découpés en parties indépendantes
t13=$(echo 13-*.js); t10=$(echo 10-*.js); t16=$(echo 16-*.js); t17=$(echo 17-*.js); t18=$(echo 18-*.js); t19=$(echo 19-*.js); t20=$(echo 20-*.js); t21=$(echo 21-*.js)
for f in $t13:{B,C,A,D} $t10:{B,A,C} 0*.js $t16:{A,B,C} $t17:{A,B} $t18:{A,B,C} $t19:{A,B,C} $t20:{A,B,C} $t21:{A,B,C,D,E} 1[1245]*.js; do
  if [ $# -eq 0 ]; then choix+=("$f"); else for p in "$@"; do [[ $f == "$p"* ]] && choix+=("$f"); done; fi
done
# plusieurs tests à la fois, sans saturer l'ordinateur (ils mesurent des durées)
printf '%s\n' "${choix[@]}" | xargs -P "${PARALLELE:-$(nproc)}" -I{} bash -c 'un_test "$1"' _ {} \
  && echo "Tout est bon." || { echo "Il y a des tests en échec."; exit 1; }
