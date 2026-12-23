#!/bin/bash
# Menjalankan tes data tanpa mengubah kode aslinya. Pakai nama karangan saja di sini, repo ini publik.
cd "$(dirname "$0")/.." && T=$(mktemp -d) && mkdir -p $T/src/data $T/test
for f in src/data/*.js; do sed -E "s#from '\./([a-z]+)'#from './\1.mjs'#" $f > $T/${f%.js}.mjs; done
for f in test/{kin,nick,gender}.test.mjs; do sed -E "s#(src/data/[a-z]+)\.js#\1.mjs#" $f > $T/$f; echo "== $f"; node $T/$f || exit 1; done
