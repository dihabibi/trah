#!/bin/bash
# Menjalankan tes data dan tata letak tanpa mengubah kode aslinya. Pakai nama karangan saja di sini, repo ini publik.
cd "$(dirname "$0")/.." && T=$(mktemp -d) && mkdir -p $T/src/{data,tree,ui} $T/test
for f in src/data/*.js src/tree/{layout,gabung}.js src/ui/cfg.js; do sed -E "s#from '(\.[^']+)'#from '\1.mjs'#" $f > $T/${f%.js}.mjs; done
for f in test/{kin,nick,gender,gabung}.test.mjs; do sed -E "s#(src/[a-z/]+)\.js#\1.mjs#" $f > $T/$f; echo "== $f"; node $T/$f || exit 1; done
