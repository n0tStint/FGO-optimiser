# FGO Optimiser

A tool for NTU students to optimise their **Flexible Grading Option (FGO)** declarations and maximise their CGPA. Built around the **AY2025–26 Expanded FGO policy** that allows retroactive FGO on past modules.

## Features

- 📊 Live CGPA calculation with FGO selections applied
- ✦ Greedy auto-optimiser that maximises CGPA within your quota
- 🎯 Target CGPA tracker with progress bar
- 📋 Add / edit / delete any module
- 💾 Auto-saves to your browser
- 📤 Export / Import / Share-by-link
- 📈 Conservative / Planned / Stretch scenarios

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173

## Deploy to Vercel (free, ~3 minutes)

1. Push this folder to a GitHub repo (any name)
2. Go to https://vercel.com — sign in with GitHub
3. Click **Add New → Project**, pick your repo
4. Vercel auto-detects Vite and deploys. Done.

You'll get a URL like `fgo-optimiser-xxx.vercel.app`. Free forever, every git push redeploys.

## Deploy to Netlify (alternative)

1. Push to GitHub
2. Go to https://netlify.com → **Add new site → Import from Git**
3. Build command: `npm run build` · Publish directory: `dist`

## Deploy to GitHub Pages (no signup needed if you already have GitHub)

```bash
npm install --save-dev gh-pages
```

Add to `package.json`:
```json
"scripts": {
  "deploy": "vite build && gh-pages -d dist"
}
```

Then `npm run deploy`. Site goes to `username.github.io/repo-name`.

## How sharing works

The **Share link** button encodes your entire plan into a URL. Send it to anyone — opening the link loads that plan in their browser. Their own data is preserved separately (the shared plan can be overwritten by hitting Reset).

The **Export** button saves a JSON file you can back up or send via email.

## NTU FGO policy notes (AY2025–26)

- 4-year, full-time, admitted to Year 1: **24 AU total quota**, max **12 AU** on Core / ICC / MPE
- 4-year, direct Year 2 entry / part-time: 21 AU total
- Excluded: Final Year Projects, Professional Internships, sanctioned courses
- Declarations are irrevocable; quota is deducted per course attempt
- You can declare FGO on past modules in any future declaration window

The defaults reflect a 4-year programme admitted to Year 1. Adjust under **Settings** if your programme is different. Always verify with your School and the latest Academic Handbook.

## License

Use freely. This is an unofficial tool — not affiliated with NTU.
