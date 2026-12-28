---
title: "Building a Smart Home with HA, AI and a €90 mini PC"
date: 2026-12-26
type: post
featured: true
# Shorter text for the homepage card.
cardDescription: "What's still running after six weeks"
description: "What I built with Claude in six weeks, and what's still running"
image: "/images/ha/home.png"
tags: ["home-assistant", "self-hosted", "ai", "developer-workflow"]
---

I wanted a place to self-host a bookmarking app, with the vague idea of making my home "smart" some day. So I bought a used Dell Wyse 5070 on eBay for about €90, with [Home Assistant OS](https://github.com/home-assistant/operating-system) pre-installed. Six weeks later it runs my lights, monitors the temperature and humidity in two rooms, and suggests what I should read next.

I built most of it with Claude as a pair programmer. This isn't another installation guide for Home Assistant. I want to share what worked, what's still running and what I threw away.

## The setup

There isn't much hardware: the mini PC, a few smart lights, two Tapo smart plugs, two small SwitchBot temperature and humidity meters, and a USB Bluetooth dongle. Home Assistant runs as a virtual machine on the box. That meant the dongle didn't show up in Home Assistant until I passed the USB device through to the VM.

On the software side, the box also runs Karakeep (the bookmarking app that started all this), Mealie for recipes, Paperless for documents and Tailscale for remote access. When I share a recipe link from my phone, Home Assistant sends it to Mealie to be imported. It also tells me if the disk or memory is filling up, or if a backup has been missed.

![Devices feed Home Assistant, which drives dashboards and phones. Its configuration syncs with a private Git repo for version control and backup.](/images/ha/setup.svg)

## Keeping the config in Git

The most useful decision was to treat the configuration as code. It lives in a private GitHub repository, where Claude reads it, makes changes and pushes them. I then press **Pull from GitHub** on a dashboard and restart. The repository's `.gitignore` ignores everything by default and only lets my own code back in. API keys and other secrets stay in [`secrets.yaml`](https://www.home-assistant.io/docs/configuration/secrets/), which is never committed. The sync scripts also stop if a change looks like it contains a key, though that's a simple pattern match and not a guarantee.

Home Assistant also edits some of these files itself, so there are two writers. At first there was only a nightly backup that pushed without pulling. I added a pull script to bring in Claude's changes without overwriting the ones on the box. In short, it:

1. commits tracked configuration changes on the box (unless the diff looks like it contains a secret)
2. rebases that on top of what's on GitHub
3. if Git can't reconcile both sides, aborts the rebase rather than applying a partial change
4. pushes the box's own changes back to GitHub

```bash
git fetch -q origin main || exit 1
if ! git rebase -q origin/main; then
  git rebase --abort
  echo "Rebase failed; remote changes not applied." >&2
  exit 1
fi
```

The part I like is that every change is a diff I can read and, if needed, revert.

## What working with an AI was like

Claude was fast, and it often tested changes against a throwaway Home Assistant before I saw them. It still needed correcting. A few examples:

- I asked to see temperature and humidity. The first version came with alerts and derived metrics. I asked for graphs only.
- A weather automation had a placeholder entity ID that never got replaced. During a real warning, my phone told me it was a test.
- It suggested a fail-safe for the humidifier that I decided I didn't want.

So most of my time went into deciding what was worth having, which trade-offs I could live with and what to remove.

## The dashboards

Everything is one YAML file plus a few custom cards in plain JavaScript and ApexCharts for the graphs. Entity IDs and comfort limits sit at the top, so replacing a sensor or changing my mind about "too dry" is a one-line edit.

### Home

{{< screenshot src="/images/ha/home.png" alt="Home dashboard with weather, two rooms, lights, a humidifier and a German word of the day" >}}

This has the things I use daily. Each room says in words whether it's comfortable, so I don't have to interpret numbers. There's also a German word of the day, because I'm learning the language.

### Climate

{{< screenshot src="/images/ha/climate.png" alt="Climate dashboard with temperature and humidity graphs for two rooms" >}}

Dotted lines show the comfort range. My favourite detail is one sentence on each room card: whether opening the window *right now* would dry the room or make it more humid. Outside relative humidity alone is misleading in winter: when cold outside air warms up indoors without gaining moisture, its relative humidity drops.

### Reading

{{< screenshot src="/images/ha/reading.png" alt="Reading dashboard with yearly totals, a reading goal and charts" >}}

Reading stats similar to StoryGraph's, built from my [Hardcover](https://hardcover.app) library.

## Three automations I use

### A humidifier with a flaky sensor

The bedroom meter's Bluetooth signal is weak, so readings go missing. The humidifier is a simple knob-controlled one on a smart plug, and the logic lives in Home Assistant. It only runs from 19:00 to 23:00, while someone is at home:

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

The gap between the two thresholds stops the plug from switching on and off around one number. If a reading is missing or invalid, the last branch leaves the plug as it is. That means it can run blind for a while. The time window limits this as long as Home Assistant is running and can reach the plug, but it isn't a hardware fail-safe. I'm fine with that trade-off here; think about it before copying it. The automation also checks again every five minutes, after a restart and when the plug comes back online.

### Picking my next book

When I'm 75% through a book, or mark it as finished, Home Assistant checks my want-to-read list against what my public library has available on Libby. It sends me three picks with a button for each, and if fewer than three are free it fills the gap with the shortest waitlists. There's also a monthly run as a fallback. No smart devices are involved, only the Hardcover and Libby APIs.

### Weather notifications

German weather service warnings arrive on my phone in English, translated by a small Mistral model. If the translation fails, I get the German original, so the warning isn't lost. I still treat the original warning as authoritative.

A separate notification on working-day mornings covers the temperature range, whether to take an umbrella, and anything severe.

## What I removed

- **The morning brief.** Football, news, weather and deals in one notification. It was the first big thing I built. It wasn't worth maintaining, and I wanted Home Assistant to focus on home automation.
- **The weekly gaming recap.** Removed in the same clean-up.
- **The bedtime reading nudge.** I wasn't using it.

The line isn't very clean: I still have tabs for reading, football, games, tech news and my Garmin data, which only I can see. But deleting was easy once everything was in Git, since I can bring any of it back.

## What I didn't automate

- **The washing machine.** A "laundry done" alert isn't worth a smart plug cutting power mid-cycle.
- **The roller shutters.** I'm not touching the wiring.
- **Talking speakers.** Announcements out of nowhere would startle us.
- **Local AI models.** The hardware to run them well cost more than the problem was worth.

## If you're starting

I'd start with less hardware than you think you need, and put the config in a private Git repo on day one, without credentials or other sensitive files. Keep Home Assistant's own backups too, since Git only covers the files you commit. Let the AI write the first draft, but read what it adds. Most of what I kept started with something that annoyed me, while a lot of what I deleted started with "it would be cool if".
