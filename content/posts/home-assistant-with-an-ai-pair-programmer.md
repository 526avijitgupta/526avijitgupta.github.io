---
title: "What I built with Home Assistant and a €90 mini PC"
date: 2026-12-26
type: post
featured: true
cardDescription: "From self-hosting bookmarks to picking my next library book"
description: "Six weeks of home automation, self-hosting and letting AI write YAML."
image: "/images/ha/home.webp"
tags: ["home-assistant", "self-hosted", "ai", "developer-workflow"]
---

I bought a second-hand Dell Wyse 5070 on eBay for about €90 because I wanted to self-host a bookmarking app.

Six weeks later, I'm using it to figure out whether to open my bedroom window and which book to borrow from the public library next.

The mini PC came with [Home Assistant](https://www.home-assistant.io/) already installed. I'd been meaning to try home automation for a while, so I bought a couple of smart plugs and two temperature and humidity meters. I had AI help me write most of the YAML and JavaScript.

## The setup

Home Assistant runs in a VM on Proxmox. I spent a while wondering why Home Assistant couldn't see my SwitchBot meters. I'd forgotten to pass the Bluetooth dongle through to the VM.

![The mini PC runs Home Assistant, connects to the devices and serves the dashboards. I pull changes from a private GitHub repo and sync local edits back every night.](/images/ha/setup.svg)

There's room on the box for Mealie and Paperless too. If I share a recipe link with Home Assistant from my phone, it sends it to Mealie. I use Tailscale to get to everything when I'm away.

## My dashboards

*I've used mock data for all the screenshots.*

### Home

{{< screenshot src="/images/ha/home.webp" alt="Home with the Alpine Mist wallpaper, a Berlin forecast, a German word of the day and controls grouped by room" >}}

I wanted to be able to glance at this and see if either room was too cold or too humid. Somewhere along the way I added a German word of the day because I'm learning the language.

I also spent an unreasonable amount of time getting the translucent cards to look right against different backgrounds. There's a wallpaper picker now.

### Climate

Would you open the window if the humidity was 65% inside and 85% outside?

{{< screenshot src="/images/ha/climate.webp" alt="Airing would dry both rooms. The bedroom is at 65% humidity and the outside air would be at about 32% once warmed up." >}}

At 4°C outside, I would. Once that air warms up to bedroom temperature, its relative humidity drops to roughly 32%.

My favourite bit of this dashboard is the sentence just above each graph telling me what opening the window would do. I can happily ignore the rest of the numbers.

### Entertainment

The difference between dinner and watching a movie in our bedroom is nine percentage points of brightness.

{{< figure src="/images/ha/entertainment.webp" link="/images/ha/entertainment.webp" width="460" alt="Bedroom controls on the Home tab with the light at 1%, the TV on and Netflix highlighted" >}}

**Dinner** sets the light to 10%. **Entertainment** drops it to 1%. I can launch an app on the Fire TV Stick from the same screen and see which one's open.

**Good Night** turns off the TV and the light. That one's first for a reason.

### Reading

I like StoryGraph's reading stats, but I keep my books on [Hardcover](https://hardcover.app). So I built my own version.

{{< screenshot src="/images/ha/reading.webp" alt="Reading stats for 24 sample books, with The Moonstone at 75% and charts for mood, pace, length, format and language" >}}

The more useful bit happens when I'm about three quarters of the way through a book. Home Assistant checks my want-to-read list against the English editions available through Berlin's public libraries on Libby.

{{< figure src="/images/ha/shortlist.webp" link="/images/ha/shortlist.webp" width="490" alt="Example shortlist with Piranesi and Persuasion available now and a three-day wait for Dracula" caption="Mock notification with a Libby link for each book." >}}

I get three suggestions on my phone. Available books come first. If there aren't enough, the shortest waiting lists fill the remaining spots.

If I forget to update my progress and go straight to marking a book as read, that works too.

### Server

{{< screenshot src="/images/ha/server.webp" alt="Server dashboard with GitHub pull and restart buttons, a wallpaper picker, connectivity checks, backups and Proxmox temperature and memory readings" >}}

This is where I check whether the mini PC is running hot, whether the internet is down and when the last backup ran.

It's also how I deploy changes from my phone. I ask AI to open a pull request in my private GitHub repo, review the diff and merge it. Then I tap **Pull from GitHub**, choose **Check & restart** and confirm. If the configuration check fails, Home Assistant stays up.

I used to switch between two screens to do this. That annoyed me enough to warrant another button.

## Two more automations

My humidifier has a knob. I leave it turned on and let a Tapo smart plug handle the rest. Between 7 and 11 pm, when someone's home, it switches on below 50% humidity in the living room and off at 58%.

I'm still learning German, so a small Mistral model translates weather warnings into English for me. If the translation fails, I get the German original.

## Working with AI

One real weather warning arrived on my phone labelled as a test. AI had left a placeholder entity ID in the automation and I'd missed it in review.

I also learnt to be very specific about how little I wanted. The first time I asked for temperature and humidity graphs, I got alerts and a bunch of extra metrics thrown in. I just wanted the graphs.

## What I got rid of

One of the first things I built was a morning notification with football, news, weather and deals. It was a pain to maintain. These days, on work mornings, I mostly want to know if I need an umbrella.

The weekly gaming recap and the bedtime reading reminder went too. I've left the roller shutters alone because I'm not touching the wiring. And neither of us wants a speaker suddenly announcing things around the flat.

I did eventually get around to setting up [Karakeep](https://karakeep.app/), the bookmarking app.
