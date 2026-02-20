#!/bin/bash
cd "/c/Users/Owner/OneDrive/Desktop/Embassy solar deal"

echo "=== Setting git config ==="
git config user.name "ontrackmarketing-AI"
git config user.email "ontrackmarketing-AI@users.noreply.github.com"

echo "=== Verifying config ==="
git config user.name
git config user.email

echo "=== Cleaning up temp files ==="
rm -f _git_ops.sh _git_ops2.sh

echo "=== Re-staging ==="
git add -A

echo "=== Committing ==="
git commit -m "Add 3D viewer, textures, scripts, and research docs

Includes:
- Three.js 3D building viewer with panel placement
- Embassy photo references and aerial overlays
- Procedural texture generation scripts
- Three.js research documentation library
- Saudi embassy geometry data
- Updated server and package dependencies

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"

echo "=== Commit result ==="
git log --oneline -3

echo "=== DONE ==="
