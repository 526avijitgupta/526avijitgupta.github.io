---
title: "Building a Home Assistant smart home on a €90 mini PC"
date: 2026-12-26
type: post
featured: true
description: "How I built my Home Assistant setup from scratch, with the help of AI"
image: "/images/ha/home.webp"
tags: ["home-assistant", "self-hosted", "ai", "developer-workflow"]
---

I bought a second-hand Dell Wyse 5070 on eBay for about €90 because I wanted to self-host a bookmarking app.

Six weeks later, I'm using it to figure out whether to open a window and which book to borrow from the public library next.

The mini PC came with [Home Assistant](https://www.home-assistant.io/) already installed. I'd been meaning to try home automation anyway, so I bought a couple of smart plugs and some SwitchBot temperature and humidity meters. AI helped me write most of the YAML and JavaScript for the setup.

## The setup

Home Assistant runs in a VM on Proxmox. I spent a while trying to work out why it couldn't see my SwitchBot meters. I'd simply forgotten to pass the Bluetooth dongle through to the VM.

![The mini PC runs Home Assistant, connects to the devices and serves the dashboards. I pull changes from a private GitHub repo and sync local edits back every night.](/images/ha/setup.svg)

There's room on the box for Mealie and Paperless too. If I share a recipe link with Home Assistant from my phone, it sends it to Mealie. I use Tailscale to access everything when I'm away from home.

## My dashboards

I mostly use Home Assistant from my phone, so I wanted to have the things I check regularly in one place. I have a Home dashboard for everyday controls, and separate dashboards for things like indoor climate, reading and monitoring the mini PC.

I also spent an unreasonable amount of time getting the translucent cards to look good against different backgrounds. I ended up building a theme picker that lets me switch between wallpapers and colour schemes. That's why the screenshots below have a few different looks.

The screenshots use sample data. I've also changed some device names, app shortcuts and routines in the examples for privacy.

### Home

{{< screenshot src="/images/ha/home.webp" alt="Home with the Alpine Mist wallpaper, a Berlin forecast, a German word of the day and controls grouped by room" >}}

Most days I just want to glance at this and see if either room is too cold or too humid, or quickly turn a light on or off. Somewhere along the way I added a German word of the day because I'm learning the language.

### Climate

I wasn't always sure whether opening the window would actually help with the humidity indoors, especially in winter. The humidity reading outside can be quite high, even though the relative humidity of that same air drops as it warms up indoors.

{{< screenshot src="/images/ha/climate.webp" alt="Airing would dry both rooms. The study is at 65% humidity and the outside air would be at about 32% once warmed up." >}}

Home Assistant does the calculation for me now. My favourite part of this dashboard is the little sentence above each graph telling me whether airing the room would help. I rarely need to look at the graph itself.

### Entertainment

I used to fiddle with the brightness slider every time we sat down to watch a movie. Now I have a button for that.

{{< figure src="/images/ha/entertainment.webp" link="/images/ha/entertainment.webp" width="460" alt="Study controls on the Home tab with the desk lamp at 5%, the TV on and Plex highlighted" >}}

In this example, Evening dims the lamp, Cinema makes it even dimmer, and Bedtime switches off both the TV and the lamp. I can also launch apps on the Fire TV Stick from the same screen and see which one is open.

### Reading

I like StoryGraph's reading stats, but I keep track of my books on [Hardcover](https://hardcover.app), so I built my own version in Home Assistant.

{{< screenshot src="/images/ha/reading.webp" alt="Reading stats for 24 sample books, with The Moonstone at 75% and charts for mood, pace, length, format and language" >}}

The more useful bit is what happens when I'm getting towards the end of a book. Home Assistant checks my want-to-read list against the English editions available through Berlin's public libraries on Libby.

{{< figure src="/images/ha/shortlist.webp" link="/images/ha/shortlist.webp" width="490" alt="Example shortlist with Piranesi and Persuasion available now and a three-day wait for Dracula" caption="Mock notification with a Libby link for each book." >}}

I get a small shortlist on my phone, starting with books I can borrow straight away. It includes books with shorter waiting lists if not enough are available. And if I forget to update my reading progress, marking the book as read triggers the same check.

### Server

{{< screenshot src="/images/ha/server.webp" alt="Server dashboard with GitHub pull and restart buttons, a wallpaper picker, connectivity checks, backups and Proxmox temperature and memory readings" >}}

This is where I check that the mini PC isn't running too hot, that the internet is up and that my backups are working.

It's also how I deploy changes from my phone. I ask AI to open a pull request in my private GitHub repo, review the changes and merge it. Back in Home Assistant, I tap Pull from GitHub and then Check & restart. If the configuration check fails, Home Assistant stays up.

I used to have to go to a different screen just to check the configuration before restarting. That annoyed me enough to warrant another button.

## Two more automations

I've found smart plugs quite useful for appliances that can be left switched on. I could have the air purifier in the example run in the evenings and skip it altogether if nobody's home.

Another small thing that has been useful is having a Mistral model translate German weather warnings into English for me. If the translation fails, I still get the original warning.

## Working with AI

At one point I received a real weather warning on my phone labelled as a test. AI had left a placeholder entity ID in the automation and I'd missed it when reviewing the changes.

I've also learnt to be a bit more specific about what I don't want. The first time I asked for temperature and humidity graphs, I ended up with alerts and a bunch of extra metrics that I'd never asked for. I just wanted the graphs.

## What I got rid of

One of the first things I built was a morning notification with football, news, weather and deals. It was a pain to maintain. Most mornings before work, all I really want to know is whether I need an umbrella. The weekly gaming recap and the bedtime reading reminder went too.

There are some things I haven't bothered automating at all. I'm not touching the wiring for the roller shutters, and neither of us wants speakers suddenly announcing things around the flat.

I did eventually get around to setting up [Karakeep](https://karakeep.app/), the bookmarking app I bought the mini PC for in the first place.

For now, I'm quite happy with the setup. There are plenty of other things I could automate, but I'd rather spend my time making sure the bits I use every day keep working.
