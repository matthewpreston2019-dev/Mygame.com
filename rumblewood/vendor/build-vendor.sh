#!/bin/sh
# Rebuilds vendor/three.min.js (needs: npm i three esbuild). Only required when upgrading Three.js.
set -e
cd "$(dirname "$0")"
NODE_PATH="${NODE_MODULES:-../node_modules}" "${NODE_MODULES:-../node_modules}/.bin/esbuild" three-entry.js --bundle --minify --format=iife --global-name=THREE --legal-comments=inline --outfile=three.min.js
