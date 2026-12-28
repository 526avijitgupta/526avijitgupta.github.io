---
title: "Building a Home Assistant smart home on a €90 mini PC"
date: 2026-12-26
type: post
featured: true
# Shorter text for the homepage card.
cardDescription: "What's still running after six weeks"
description: "How I built my Home Assistant setup from scratch, with the help of AI"
image: "/images/ha/home.png"
tags: ["home-assistant", "self-hosted", "ai", "developer-workflow"]
---

This started with something small. I wanted a place to self-host a bookmarking app, and had a vague idea of making my home "smart" some day. So I bought a used Dell Wyse 5070 on eBay for about €90, with the Home Assistant (HA) [operating system](https://github.com/home-assistant/operating-system) already installed. If you haven't come across it, HA is a free, open-source platform for connecting smart devices and automating them. Six weeks later, mine runs my lights, keeps an eye on the temperature and humidity in two rooms, and even suggests what I could read next.

I had a lot of help along the way from AI tools. This isn't a step-by-step installation guide. Think of it as a tour of what I built, what worked well and what I ended up removing, and I hope it gives you a few ideas for your own home.

## The setup

You don't need much to get going. My setup is the mini PC, a few smart lights, two Tapo smart plugs, two small SwitchBot temperature and humidity meters, and a USB Bluetooth dongle. HA runs as a virtual machine on the box. If you try this and your dongle doesn't show up, check that the USB device is passed through to the virtual machine. That was the missing step for me.

The same box has room for a few other things too: Karakeep (the bookmarking app that started all this), Mealie for recipes, Paperless for documents and Tailscale for remote access. When I share a recipe link from my phone, HA sends it to Mealie to be imported. It also lets me know if the disk or memory is filling up, or if a backup has been missed.

![Devices feed Home Assistant, which drives dashboards and phones. Its configuration syncs with a private Git repo for version control and backup.](/images/ha/setup.svg)

## Keeping the config in Git

If there's one thing I'd suggest copying, it's treating the configuration as code. Mine lives in a private GitHub repository, where the AI tool I'm working with can read it, make changes and push them. I then press **Pull from GitHub** on a dashboard and restart. The repository's `.gitignore` ignores everything by default and only lets my own code back in. API keys and other secrets stay in [`secrets.yaml`](https://www.home-assistant.io/docs/configuration/secrets/), which is never committed. The sync scripts also stop if a change looks like it contains a key, though that's a simple pattern match and not a guarantee.

HA also edits some of these files itself, so there are two writers. At first there was only a nightly backup that pushed without pulling, so I added a pull script. It brings in the changes from GitHub without overwriting the ones on the box. In short, it:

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

What I like most is that I can see every change as a diff, and undo it if something goes wrong.

## Working with AI

The tools were quick, and often tested changes on a throwaway copy of HA before I saw them. They didn't get everything right, though, so it's worth checking their work. For example:

- I asked to see temperature and humidity, and the first version also came with alerts and derived metrics. All I wanted was the graphs.
- A weather automation had a placeholder entity ID that never got replaced. During a real warning, my phone told me it was a test.
- One suggestion was a fail-safe for the humidifier, which I decided I didn't want.

My part was mostly deciding what was worth having, which trade-offs I could live with and what to remove.

## The dashboards

Here's a quick tour. Everything is one YAML file, plus a few custom cards in plain JavaScript and ApexCharts for the graphs. Entity IDs and comfort limits sit at the top, so if you replace a sensor or change your mind about what counts as "too dry", it's a one-line edit.

### Home

{{< screenshot src="/images/ha/home.png" alt="Home dashboard with weather, two rooms, lights, a humidifier and a German word of the day" >}}

This is where the things I use every day live. Each room says in words whether it's comfortable, so there are no numbers to interpret. There's also a German word of the day, because I'm learning the language.

### Climate

{{< screenshot src="/images/ha/climate.png" alt="Climate dashboard with temperature and humidity graphs for two rooms" >}}

Dotted lines show the comfort range. My favourite detail is one sentence on each room card: whether opening the window *right now* would dry the room or make it more humid. Outside relative humidity alone is misleading in winter: when cold outside air warms up indoors without gaining moisture, its relative humidity drops.

### Reading

{{< screenshot src="/images/ha/reading.png" alt="Reading dashboard with yearly totals, a reading goal and charts" >}}

If you like StoryGraph's stats, this is my own version of them, built from my [Hardcover](https://hardcover.app) library.

## Three automations I use

### A humidifier with a flaky sensor

If you have a sensor that drops out now and then, this one might help. My bedroom meter has a weak Bluetooth signal, so readings go missing. The humidifier is a simple knob-controlled one on a smart plug, and the logic lives in HA. It only runs from 19:00 to 23:00, while someone is at home:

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

The gap between the two thresholds stops the plug from switching on and off around one number. If a reading is missing or invalid, the last branch leaves the plug as it is, which means it can run blind for a while. The time window limits this as long as HA is running and can reach the plug, but it isn't a hardware fail-safe. I'm fine with that trade-off, but do check that it suits your home before copying it. The automation also checks again every five minutes, after a restart and when the plug comes back online.

### Picking my next book

When I'm 75% through a book, or mark it as finished, HA checks my want-to-read list against what my public library has available on Libby. It sends me three picks with a button for each, and if fewer than three are free it fills the gap with the shortest waitlists. There's also a monthly run as a fallback. No smart devices are involved, only the Hardcover and Libby APIs.

### Weather notifications

I'm still learning German, so weather service warnings arrive on my phone in English, translated by a small Mistral model. If the translation fails, I get the German original, so the warning isn't lost. I still treat the original warning as authoritative.

A separate notification on working-day mornings covers the temperature range, whether to take an umbrella, and anything severe.

## What I removed

Not everything stayed:

- **The morning brief.** Football, news, weather and deals in one notification. It was the first big thing I built. It wasn't worth maintaining, and I wanted HA to focus on home automation.
- **The weekly gaming recap.** Removed in the same clean-up.
- **The bedtime reading nudge.** I wasn't using it.

The line isn't very clean, as I still have tabs for reading, football, games, tech news and my Garmin data, which only I can see. But removing things was easy once everything was in Git, since I can bring any of them back.

## What I didn't automate

I also decided to leave a few things alone:

- **The washing machine.** A "laundry done" alert isn't worth a smart plug cutting power mid-cycle.
- **The roller shutters.** I'm not touching the wiring.
- **Talking speakers.** Announcements out of nowhere would startle us.
- **Local AI models.** The hardware to run them well cost more than the problem was worth.

## Thinking of trying it?

If you're thinking of setting up something similar, I'd start with less hardware than you think you need, and put the config in a private Git repo on day one, without credentials or other sensitive files. Keep HA's own backups too, since Git only covers the files you commit. Let AI write the first draft, but read what it adds.

For your first automation, look for something small that annoys you. That's where most of the things I kept began. Have fun with it!
