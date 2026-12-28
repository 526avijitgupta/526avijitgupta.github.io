---
title: "Building a Smart Home with HA, AI and a €90 mini PC"
date: 2026-12-26
type: post
featured: true
# Shorter text for the homepage card.
cardDescription: "What I kept, deleted and refused to automate"
description: "Six weeks with Claude: what I kept, what I deleted, and what I refused to automate"
image: "/images/ha/home.png"
tags: ["home-assistant", "self-hosted", "ai", "developer-workflow"]
---

I wanted a place to self-host a bookmarking app, with the vague idea of making the flat "smart" some day. So I bought a used Dell Wyse 5070 thin client for about €90, with Home Assistant already on it. Six weeks later it runs my lights, watches the air in two rooms and has opinions about my reading list.

I built most of it with Claude as a pair programmer. This isn't an installation guide. It's about how that way of building worked, what's still running and what I threw away.

## The setup

The hardware is deliberately boring: the thin client, a few smart lights, two smart plugs, two small temperature and humidity meters, and a USB Bluetooth dongle to hear them. Home Assistant runs as a virtual machine on the box, which I only discovered when it couldn't see the dongle until I passed the USB device through.

![Devices feed Home Assistant, which drives dashboards and phones. Its configuration syncs with a private Git repo that Claude and I edit.](/images/ha/setup.svg)

## Git is the interface between me and the AI

The most useful decision was to treat the configuration as code. It lives in a private repository. Claude reads it, makes a change and pushes. I press **Pull from GitHub** on a dashboard, then restart. I keep [`secrets.yaml`](https://www.home-assistant.io/docs/configuration/secrets/) outside the repository. A private repo isn't a secrets vault, so the tracked files still need checking for tokens and other sensitive values.

At first there was only a nightly backup that pushed without pulling, so a second writer would have collided with it. The pull script helps reconcile changes from both writers. In short, it:

1. commits tracked configuration changes on the box, unless the diff looks like it contains a secret
2. rebases that on top of what's on GitHub
3. if Git can't reconcile both sides, aborts the rebase rather than applying a partial change

```bash
git fetch -q origin main || exit 1
if ! git rebase -q origin/main; then
  git rebase --abort
  echo "Rebase failed; remote changes not applied." >&2
  exit 1
fi
```

It's a small thing, but it changed how I work. A change is a diff I can read and revert, not something I half remember clicking.

## What working with an AI was like

It was fast, and it often tested things against a throwaway Home Assistant before I saw them. It also needed an editor.

- I asked to see temperature and humidity. The first version came with alerts and derived metrics. I asked for graphs only.
- A weather automation had a placeholder entity ID that never got replaced. During a real warning, my phone told me it was a test.
- It suggested a fail-safe for the humidifier that I decided I didn't want.

My job turned out to be less typing and more deciding: what's worth having, which trade-off I accept, and when to delete.

## The dashboards

Everything is one YAML file plus a few custom cards in plain JavaScript and ApexCharts for the graphs. Entity IDs and comfort limits sit at the top, so replacing a sensor or changing my mind about "too dry" is a one-line edit.

### Home

{{< screenshot src="/images/ha/home.png" alt="Home dashboard with weather, two rooms, lights, a humidifier and a German word of the day" >}}

The things I touch daily. Each room says in words whether it's comfortable, so I don't have to interpret numbers. There's also a German word of the day, because I'm learning the language.

### Climate

{{< screenshot src="/images/ha/climate.png" alt="Climate dashboard with temperature and humidity graphs for two rooms" >}}

Dotted lines show the comfort range. My favourite detail is one sentence on each room card: whether opening the window *right now* would dry the room or make it more humid. Outside relative humidity alone is misleading in winter: when cold outside air warms up indoors without gaining moisture, its relative humidity drops.

### Reading

{{< screenshot src="/images/ha/reading.png" alt="Reading dashboard with yearly totals, a reading goal and charts" >}}

A local take on StoryGraph-style stats, built from my [Hardcover](https://hardcover.app) library.

## Three automations that earn their place

### A humidifier with a flaky sensor

The meter's Bluetooth signal is weak, so readings go missing. The humidifier is a simple knob-controlled one on a smart plug, and the logic lives in Home Assistant:

```jinja
{%- set ok = is_number(humidity) -%}
{%- if not (in_window and someone_home) -%}
  off
{%- elif ok and humidity|float < 50 -%}
  on
{%- elif ok and humidity|float >= 58 -%}
  off
{%- else -%}
  {{ plug_state }}
{%- endif -%}
```

The gap between the two thresholds stops the plug flapping around one number. The last branch handles a missing or invalid reading: keep doing whatever you were doing. That means it can run blind for a while. The time window limits operation as long as Home Assistant is running and can reach the plug; it isn't a hardware fail-safe. That's a trade-off I chose for my setup, not a recommendation to copy it unchanged.

### The next book, before I need it

When I'm 75% through a book, Home Assistant checks my want-to-read list against what my public library has available on Libby, and sends me three picks with a button for each. It has nothing to do with smart hardware. A home server is good for more than switching things on.

### Weather notifications

German weather service warnings arrive on my phone in English, translated by a small Mistral model. If the translation fails, I get the German original, because a warning in the wrong language beats no warning. I still treat the original warning as authoritative.

A separate household notification covers the temperature range, whether to take an umbrella, and anything severe.

## The graveyard

- **The morning brief.** Football, news, weather and deals in one notification. It was the first big thing I built. It wasn't worth maintaining, and I wanted Home Assistant to focus on home automation.
- **The weekly gaming recap.** Removed in the same clean-up.
- **The bedtime reading nudge.** I wasn't using it.

The line isn't perfectly clean, as the reading tab shows. But deleting got easy once everything was in Git: nothing is really lost, it's only no longer my problem.

## What I refused to automate

- **The washing machine.** A "laundry done" alert isn't worth a smart plug cutting power mid-cycle.
- **The roller shutters.** I'm not touching the wiring.
- **Talking speakers.** A house that announces things out of nowhere would only startle us.
- **Local AI models.** The hardware to run them well cost more than the problem was worth.

## If you're starting

Buy less than you think, put the config in a private Git repo on day one (excluding credentials and other sensitive files), and let the AI write the first draft while you keep the veto. Version control complements, rather than replaces, proper Home Assistant backups. The best parts of my setup came from a specific annoyance. Most of what I deleted came from "it would be cool if".
