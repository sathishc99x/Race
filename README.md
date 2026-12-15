# Midnight Lanes (React)

A small top-down car game. Switch lanes, dodge slower traffic, and survive as the road speeds up.

## Run it

```bash
npm install
npm run dev
```

Open the local address Vite prints (usually http://localhost:5173).

Build for production with `npm run build`; the static site ends up in `dist/`.

## Controls

- Arrow keys or A / D: change lane
- Enter or Space: start or restart
- Touch: tap the left or right half of the road, or use the buttons below it

## Layout

- `src/game.js`: game engine (movement, spawning, collisions, canvas drawing), no React
- `src/App.jsx`: React component that runs the loop and renders the HUD and overlays
- `src/App.css`: styles
