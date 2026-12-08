#!/usr/bin/env bash
# Pull the latest code, build, and reload the site. Run on the server from anywhere.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env.production.local ]; then
  echo 'Missing .env.production.local (copy .env.example and fill it in).' >&2
  exit 1
fi

git pull --ff-only
npm ci
npm run build

# The standalone server does not include static assets; copy them next to server.js.
mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static .next/standalone/public
cp -r .next/static .next/standalone/.next/static
if [ -d public ]; then cp -r public .next/standalone/public; fi

pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save
echo 'Deployed.'
