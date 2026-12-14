#!/bin/sh
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
# Opcional: ALLOWED_ORIGINS=https://tu-proyecto.vercel.app
exec node server.js
