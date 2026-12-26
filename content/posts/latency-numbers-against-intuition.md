---
title: "Can a hard disk beat an SSD? Four surprising latency numbers"
description: "Which finishes first? Test your intuition with a daily latency quiz, then explore four surprising comparisons from real-world benchmarks."
date: 2026-12-26
type: post
slug: latency-numbers-against-intuition
image: "/images/latency-race/share.png"
showTableOfContents: false
related: ["home-assistant-with-an-ai-pair-programmer"]
tags: ["performance", "backend"]
---

Imagine you're reading a file from a hard disk and ask for the next 8 KiB. At the same time, another thread reads 8 KiB from a random spot on an SSD.

Which one finishes first?

"SSD" feels like the obvious answer. But the answer depends on what the disk was doing just before you asked it to read.

I built [Latency race](/lab/latency-race/) to explore questions like this. Each day, you get five pairs of operations to compare. Pick the faster (or shorter) one and watch the two race. After each answer, you get the numbers, an explanation and links to the sources.

**[Play today's Latency race →](/lab/latency-race/)** Five questions, no sign-up. Try it before reading the comparisons below.

[![Latency race in action: the game asks whether sunlight reaching Earth or Kafka's maximum poll interval is shorter.](/images/latency-race/play.jpg)](/lab/latency-race/)

Here are four comparisons worth keeping in mind the next time you're estimating how long something should take. Most of the numbers come from [napkin-math's benchmark table](https://github.com/sirupsen/napkin-math/blob/44e8f8ab477d91138d15edbac4bfe4614019cc2c/README.md#numbers), not measurements on my own machine.

## A hard disk can beat an SSD

| Operation | Approximate latency |
| --- | ---: |
| Hard disk, next 8 KiB | **100 µs** |
| SSD, random 8 KiB | 200 µs |

The word that matters here is *next*.

The hard disk is already streaming the file, so it avoids a seek. In the same benchmark table, a random read of 256 KiB from a hard disk takes about 25 ms.

This doesn't mean hard disks are generally faster than SSDs. It means the access pattern can matter as much as the kind of storage you're using. Reading a file sequentially and jumping around it are very different workloads.

## A lock can be cheaper than an L3 cache read

| Operation | Approximate latency |
| --- | ---: |
| Uncontended mutex, lock and unlock | **10 ns** |
| L3 cache read, 64 bytes | 50 ns |

The mutex looks almost suspiciously cheap. In this example, the lock is already in the core's cache and no other thread is trying to acquire it.

Let other threads compete for the same lock, though, and the reported cost jumps to about 200 ns.

When thinking about concurrency, it's worth asking how often threads actually fight over a lock, rather than assuming that the mere presence of a mutex is the problem.

## Scanning 1 GiB of RAM can beat one blob read

| Operation | Approximate time |
| --- | ---: |
| Sequential RAM scan, 1 GiB, one thread | **33 ms** (estimate) |
| Regional blob storage read, 128 KiB | 100 ms |

The RAM estimate is just a little back-of-the-envelope math: 1 GiB divided by 30 GiB/s.

Think about what that means. A thread scanning an entire gigabyte of memory could finish before a slow request to blob storage returns just 128 KiB.

Of course, a RAM scan and a remote object read do very different things. That's the point: when a service calls another system, the cost of the trip can dwarf the amount of work being done.

## Kafka can spend longer waiting to send than crossing a zone

| Operation or setting | Approximate time |
| --- | ---: |
| Cross-zone network round trip, 64 KiB | **1 ms** |
| Kafka producer's default `linger.ms` | 5 ms |

Since Kafka 4.0, the producer's [`linger.ms` default is 5 ms](https://kafka.apache.org/44/configuration/producer-configs/). When a batch isn't full, Kafka can deliberately wait for more records before sending it.

That configured wait can be several times the measured cross-zone round trip. A full batch can go out sooner, and broker backpressure can make the effective delay longer.

It's a useful reminder when looking at end-to-end latency: a few milliseconds may be spent waiting in your own application or client library, rather than travelling across the network. The batching trade-off can still improve throughput and overall latency.

## The numbers aren't universal

These are rounded figures from specific cloud benchmarks. The disk, network and blob-storage latencies are p99 (the 99th percentile); the CPU figures are averages, and the RAM scan is a throughput-based estimate. Kafka's linger is a configuration default, not a measured latency.

That's why I wouldn't use these comparisons to choose hardware or tune a production system without measuring it. I find them more useful for building intuition: knowing whether to expect nanoseconds, microseconds or milliseconds, and knowing which questions to ask when something is slow.

---

If you've read this far, try the [daily quiz](/lab/latency-race/). The questions rotate, so there's a new set every day. At the end you can share your score without spoiling the answers, or play another round.

[![Sample Latency race result: four out of five correct, with buttons to share the result, play more or retry the missed question.](/images/latency-race/result.jpg)](/lab/latency-race/)

**[Play Latency race and challenge an engineering friend →](/lab/latency-race/)**
