# Fasting Clock

A calm, zero-ad, offline-first intermittent fasting timer for iPhone, iPad, Android phones and tablets, and desktop browsers.

Live site (pending GH Publisher deployment): `https://peterkuo.github.io/fasting-clock/`

## Key Features

- **One-tap fasting protocols**: Switch seamlessly between **16:8** (16h), **18:6** (18h), **20:4** (20h), and **OMAD** (23h) without losing an active timer.
- **Live metabolic stages (all unlocked, no paywall)**: Track progress across 5 general physiological stages — Blood sugar rise (0–4h), Blood sugar drop (4–12h), Fat burning (12–16h), Ketosis (16–24h), and Autophagy (24h+) — with tap-to-read summaries.
- **Monthly calendar & streak stats**: View completed fasts (goal reached vs shorter), streak days, monthly count, and average duration. Tap any date to inspect, edit, backfill, or delete logs (with 5-second Undo).
- **Try immediately with sample data**: Opens with clearly labeled local sample data so you can explore the dial, stages, and calendar right away. Clear it anytime with one tap (and Undo).
- **Private local JSON backup**: Everything stays on your device. Export a JSON backup anytime and restore via merge or full replace.
- **18 languages & RTL support**: Defaults to your browser's primary language (or English if unsupported), with full translations including Traditional Chinese (`zh-TW`) and Arabic (`ar` RTL).

## Medical Notice

Metabolic stage windows (4h, 12h, 16h, 24h) are general physiological estimates and vary between individuals. Fasting Clock is not medical advice. Consult a healthcare professional before fasting if pregnant, nursing, under 18, diabetic, or with a history of eating disorders.

## Privacy & Page Views

No accounts, no backend, no ads, and zero runtime CDN requests. All fasting logs and settings remain in your browser's local storage.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/fasting-clock/` with a fixed title and random cache buster. URL parameters, fragments, fasting logs, notes, and actions are never sent. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates, Offline HTML & Home Screen (PWA)

- **Browser tabs** automatically check for updates when opened or reloaded.
- **Installed home-screen apps** keep a separate copy and only update when you tap **? → Check for updates and install**.
- **Standalone offline HTML**: Press `Ctrl+S` / `⌘S` or open **? → Download offline HTML** to save a self-contained single file that never auto-updates.
- **iPhone / iPad**: Open in Safari → Share → **Add to Home Screen** → Add.
- **Android**: Open in Chrome → ⋮ menu → **Install** or **Add to Home screen**.

## Version History

Open **? → Version history** while online to open or download archived fixed releases with isolated local storage.

## Development

Use Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Preview opens at [http://127.0.0.1:4173/](http://127.0.0.1:4173/). All 18 localized public directory labels are populated in `tools/directory-names.json`.

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
