# ARTIFEX AR camera experience

This branch adds the first mobile AR experience to the Artifax repository.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the local site in a mobile browser to try the camera preview. Camera access
requires HTTPS outside localhost and must be granted by the visitor.

## Target tracking

MindAR image tracking is wired to `/tracking/celebration-square.mind`. The
compiled target asset is intentionally not included yet because the project
does not have an approved reference artwork image. Without it, the experience
opens a clearly labelled live camera preview and an interactive Three.js
interpretation; it does not pretend that target detection succeeded. See
[`public/tracking/README.md`](public/tracking/README.md) for target setup.

The sample artwork and artist are fictional demo content. This does not claim
that ARTIFEX has an approved or deployed installation at Celebration Square.
