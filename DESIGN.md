# Rules for Lab experiments

Read this before building or changing anything in `static/lab/`. If a rule
blocks you, ask Avi. Do not work around it quietly.

Experiments live in `static/lab/<name>/` and are served at `/lab/<name>/`.

## Quality

- **Nothing half-baked gets released.** When time is short, cut scope, not
  finish.
- Fast: usable within 1 second on a mid-range phone, under 200 KB on first load.
- Every tap or key press gets instant feedback. Animations are smooth and
  nothing jumps.
- A first-time visitor understands it within 10 seconds, without instructions.
- Start, play, result and replay are all designed. No console errors, broken
  links, placeholder text or "coming soon".
- Design for a 360 px phone first. Works with a keyboard alone, with a visible
  focus ring, and with reduced motion.
- Text meets WCAG AA, results are announced to screen readers, and no state is
  shown by colour alone.
- Link back to the site. Set a title, description and social preview image.

## Look and voice

- **Never tacky or childish.** The bar is [neal.fun](https://neal.fun) and
  [Krillion](https://krillion.io).
- Take colour from the subject. No rainbow fills, gradient text or confetti.
- **No generated art, stock art or emoji.** Build visuals from type, geometry
  and data.
- Lato only, self-hosted at `/fonts/`.
- Follow the site's light or dark choice, as existing experiments do.
- Keep text short and plain. Sound is off by default.

## Facts and data

- **Every number shown links to a source** next to it. Open the source first;
  never cite from memory. Label estimates.
- If a number appears in more than one place, change them all together.
- **Public or synthetic data only.** Never employer data or internal systems.

## Technical

- GitHub Pages: plain HTML, CSS and JavaScript. No backend, build step, keys or
  secrets. Ask before adding a dependency.
- `localStorage` is optional. The page still works if it fails.
- **No trackers, CDNs or other third-party requests.**
  - Exception approved by Avi: the site's first-party `/js/page-count.js` may
    send one minimal page count per page load to GoatCounter. No external JS,
    referrer, query parameters, device measurements, game inputs or events;
    no individual pageviews or sessions. Honour the local analytics opt-out,
    Global Privacy Control and Do Not Track. Include a small Privacy link on
    each experiment; analytics failure must not affect gameplay.
  - Exception, A Window onto Right Now only (approved by Avi, 26 December 2026):
    weather from [Open-Meteo](https://open-meteo.com/en/terms) (credit it on
    screen; its free tier is for non-commercial use) and a live radio stream
    over HTTPS from a hand-checked list. Nothing connects to a station until
    sound is on. No key, account, cookies or third-party scripts. The page still
    works if either fails, names and links both services, and says they see the
    visitor's IP address.

## Release

Merging to `main` deploys the site, so work on a branch and open a pull request.
Say what you tested and what you did not.
