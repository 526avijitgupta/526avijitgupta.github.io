# Design language for Lab experiments

Read this before designing, building or changing an experiment. These are
requirements, not suggestions. If one of them blocks you, ask Avi. Do not
work around it quietly.

Experiments live in `static/lab/<name>/` and are served at `/lab/<name>/`.

## 1. Quality bar

**Nothing half-baked gets released.** An experiment must feel fast, polished
and high quality. When time is short, cut scope, never finish. One mechanic
done properly beats five rough ones.

- **Fast:** usable within 1 second on a mid-range phone. Under 200 KB
  transferred on first load, fonts included.
- **Responsive:** every tap or key press shows feedback within 100 ms.
- **Smooth:** animations hold 60 fps. Animate `transform` and `opacity`, or
  draw on a canvas. Nothing jumps as content loads or numbers change.
- **Complete:** start, play, result and replay are all designed, including
  hover, focus, pressed and disabled states.
- **Clear:** a first-time visitor understands the premise within 10 seconds
  and needs no instructions page.
- **Clean:** no console errors, broken links, placeholder text, TODOs or
  "coming soon".

## 2. Colour

Experiments may be colourful. **They must never look tacky or childish.** This
is a release blocker: colour that fails it comes out, even if everything else
is finished.

The bar is [neal.fun](https://neal.fun) and [Krillion](https://krillion.io):
each experiment feels like one deliberate world, not a box of crayons. In The
Deep Sea and in Krillion, the background darkens because you are going deeper.
Borrow that discipline, not their art or styling.

### The palette

- Take it from the subject. Before building, write one line for each hue saying
  what it means: a state, a category or a quantity. No meaning, no hue.
- At most four hues besides neutrals. Ask Avi for a fifth.
- A hue keeps its meaning on every screen of that experiment, share image
  included.
- Keep large areas muted or deep. Save full-strength colour for the small
  things that change or that the player acts on.
- Define every colour as a token, with a light and a dark value, in the
  experiment's `style.css`.
- The site colours below are the starting point. Text and the link back to the
  site use them unless the experiment's background needs another value.

| Token       | Light     | Dark      | Use                        |
| ----------- | --------- | --------- | -------------------------- |
| `--bg`      | `#ffffff` | `#22272e` | Page background            |
| `--text`    | `#000000` | `#ffffff` | Text                       |
| `--surface` | `#dddddd` | `#2d333b` | Panels, tracks, dividers   |
| `--muted`   | `#696969` | `#a9a9a9` | Secondary text             |
| `--accent`  | `#ff4d4d` | `#ff4d4d` | The one thing to look at   |
| `--good`    | `#1a7f37` | `#3fb950` | Right or healthy only      |

### Gradients and glows

- A gradient must show a change that is in the subject, such as depth, heat or
  time, and run between neighbouring hues.
  - **Exception, A Window onto Right Now only** (approved by Avi, 26 December
    2026): its sky may run between hues that are not neighbours, such as orange
    to blue, when the colours follow the sun's real height for that place and
    moment. The four-hue limit and the ban on rainbow fills still apply.
- A glow marks something live or active, on one kind of element at a time.

### Never

- Rainbow fills or gradient text.
- Confetti, mascots, faces or cartoon characters.
- Bouncing, wobbling or elastic motion to add excitement.
- Glossy "candy" buttons or sticker-style outlines and shadows.
- A second saturated hue on one element just to liven it up.

### Readability

- Red means wrong or failed and green means right or healthy. Use neither for
  buttons or decoration.
- Never signal a state by colour alone. Add words or shape.
- Check that hues which appear together stay distinct for colour-blind
  visitors.
- Text meets WCAG AA. Shapes that carry meaning have at least 3:1 contrast
  against what is behind them.
- With the site colours: on the light background, `--accent` is too faint for
  body-size text, so use it for shapes, borders and large bold text. Text on an
  accent fill is black. Muted text goes on `--bg`, not on `--surface`.

## 3. Typography

One typeface: **Lato**, weights 400 and 700, self-hosted by the site at
`/fonts/Lato-Regular.woff2` and `/fonts/Lato-Bold.woff2`. No second display or
monospace font. Fallback: `sans-serif`. Give changing numbers a fixed width.

## 4. Theme and layout

Files in `static/` do not get the theme's CSS or scripts, so each experiment
sets up its own. Follow the visitor's choice on the main site, before first
paint:

```html
<script>
  let theme;
  try { theme = localStorage.getItem("theme-preference"); } catch (e) {}
  if (theme !== "light" && theme !== "dark") {
    theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.dataset.theme = theme;
</script>
```

- One column, at most `44rem` wide, as on the home page.
- Design for a 360 px wide phone first. No horizontal scrolling.
- Touch targets at least 44 by 44 px.
- Link back to the site. Set a title, description and social preview image.

## 5. Look and voice

- **No generated art.** No AI-made images or illustrations, and no stock art.
  Build visuals from type, simple geometry and data.
- **No emoji**, anywhere: interface, copy or share text.
- No decoration that carries no information.
- Sound, if any, is off by default.
- Keep interface text short and plain. No hype and no filler.

## 6. Numbers and sources

- **Every number shown to a visitor links to a source**, next to where the
  number appears.
- Keep values and source URLs together in one data file.
- Open the source and confirm it says what you claim. Never cite from memory.
- State assumptions, and label estimates and simplified values as such.
- No source, no number.

## 7. Accessibility

- Fully playable with a keyboard, with a visible focus ring.
- Respect `prefers-reduced-motion`: show the result without the animation.
- Announce results to screen readers.
- Text contrast meets WCAG AA.

## 8. Technical limits

- GitHub Pages only: no backend, accounts, API keys or secrets.
- Plain HTML, CSS and JavaScript with no build step. Ask before adding a
  dependency.
- No third-party requests: no CDNs, external fonts or trackers.
  - **Exception, A Window onto Right Now only** (approved by Avi, 26 December
    2026): it may request two things from outside.
    - Weather for the place shown, from
      [Open-Meteo](https://open-meteo.com/en/terms). Credit it on screen. Its
      free tier is for non-commercial use, so this goes if the site earns money.
    - A live radio stream over HTTPS, from a hand-checked station list shipped
      with the page. Nothing connects to a station until the visitor turns sound
      on.
  - Conditions: no API key, account, cookies or third-party scripts. The page
    still works when either request fails. It names and links both services and
    says they see the visitor's IP address.
- `localStorage` is optional convenience. The page must work if it fails.
- Public or synthetic data only. Never employer data or internal systems.

## 9. Before release

Merging to `main` deploys the site, so work on a branch and open a pull
request. Report each item below as checked or not checked. Do not tick what
you have not tried.

- [ ] Works at 360 px and on desktop
- [ ] Works in light and dark themes
- [ ] Every hue has a written meaning, and hues stay distinct for colour-blind
      visitors
- [ ] Not tacky or childish: Avi has compared 360 px screenshots, light and
      dark, with neal.fun and Krillion
- [ ] Works with keyboard only, and with reduced motion
- [ ] Meets the speed and size limits in section 1
- [ ] No console errors
- [ ] Every number has a working source link
- [ ] No placeholder text or TODOs
- [ ] Avi has played it on his phone and approved it
