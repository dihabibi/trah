#!/bin/bash
# Tes fitur online: aturan database di Postgres (PGlite), sinkron, undangan, dan catatan perubahan. Tidak butuh akun Supabase.
cd "$(dirname "$0")/.." && node --test test/{inti,undangan,catatan,email,describe,sync,core}.test.mjs
