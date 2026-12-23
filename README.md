# askakhil.github.io

My portfolio as a street you can walk down: twelve apps, one lot each, and every stop on a lot shows the next step of using that app.

**Open it: https://askakhil.github.io**

Built with three.js and TypeScript. There is a plain page version too, which also opens when a browser cannot run 3D.

## What is here

| Path | What it holds |
|---|---|
| `index.html`, `assets/`, `preview.png` | The built site that GitHub Pages serves |
| `source/` | The code it is built from |
| `.well-known/appspecific/com.tesla.3p.public-key.pem` | Public key for a personal Tesla Fleet API app. Keep it here: Tesla fetches it from the root of this domain |
| `.nojekyll` | Makes GitHub Pages serve the `.well-known` folder |

## Run it

```bash
cd source
npm install
npm run dev      # http://localhost:5190
npm run build    # type-check, then write the site to source/dist
```

All text, links and stops are in `source/src/content.ts`. Each app's 3D model is in `source/src/exhibits/`. To add one, see `source/tools/EXHIBITS.md`.

Keys: arrows or WASD to walk, N and B for next and back, M for the map. Link straight to a stop with `#<lot>/<stop>`, for example `#whereabouts/3`.
