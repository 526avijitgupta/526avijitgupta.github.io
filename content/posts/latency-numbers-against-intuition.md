---
title: "Four latency numbers that go against intuition"
description: "A hard disk beating an SSD, a lock cheaper than a cache read, and two more."
date: 2026-12-26
type: post
image: "/lab/latency-race/share.png"
tags: ["performance", "backend"]
---

"Memory is fast, disks are slow, the network is slower" is a good rule of thumb. Here are four pairs where the details matter more than the rule. Unless linked otherwise, the figures come from [napkin-math](https://github.com/sirupsen/napkin-math/blob/44e8f8ab477d91138d15edbac4bfe4614019cc2c/README.md#numbers).

## A hard disk can beat an SSD

Reading the next 8 KiB of a file from a hard disk takes about 100 µs. A random 8 KiB read from an SSD takes about 200 µs.

The catch is "next". The disk is already streaming the file, so it doesn't have to move its head. Ask it for 256 KiB from a random place and it takes about 25 ms.

## A free lock is cheaper than an L3 cache read

Locking and unlocking a mutex that nobody else wants takes about 10 ns, when it's already in the core's cache. Reading 64 bytes from the L3 cache takes about 50 ns.

Contention changes the picture: with other threads after the same lock, it's about 200 ns.

## Scanning 1 GiB of RAM can beat one blob read

At 30 GiB/s, one core gets through 1 GiB in about 33 ms. A slow read of 128 KiB from blob storage in the same region takes about 100 ms.

## Kafka's linger can outlast a network round trip

Since Kafka 4.0, the producer's [`linger.ms` defaults to 5 ms](https://kafka.apache.org/44/configuration/producer-configs/). A round trip between availability zones with 64 KiB takes about 1 ms. A batch that isn't full can wait several times longer than the trip it's about to make.

## How far to trust these

The disk, network and blob figures are p99, so the slowest 1%. The CPU and memory figures are averages. The source also advises trusting the order of magnitude more than the exact digit, so measure your own system before deciding anything.

There are more pairs like these in [Latency race](/lab/latency-race/), a short quiz built on the same numbers.
