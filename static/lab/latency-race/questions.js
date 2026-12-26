// Every value shown in the game lives here, next to the page it came from.
// Open the source and check it before changing a number.
(function () {
  const napkin = ["napkin-math", "https://github.com/sirupsen/napkin-math/blob/44e8f8ab477d91138d15edbac4bfe4614019cc2c/README.md#numbers"];
  const kafkaProducer = ["Kafka docs", "https://kafka.apache.org/44/configuration/producer-configs/"];
  const kafkaConsumer = ["Kafka docs", "https://kafka.apache.org/44/configuration/consumer-configs/"];
  const postgres = ["PostgreSQL docs", "https://www.postgresql.org/docs/18/runtime-config-locks.html"];
  const moon = ["NASA", "https://science.nasa.gov/?p=877809"];
  const sun = ["NASA", "https://spaceplace.nasa.gov/all-about-the-sun/en/"];
  const kubernetes = ["Kubernetes docs", "https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/"];
  const blink = ["BioNumbers", "https://bionumbers.hms.harvard.edu/bionumber.aspx?id=100706"];
  const hpbn = ["High Performance Browser Networking", "https://hpbn.co/primer-on-latency-and-bandwidth/"];
  const zgc = ["OpenJDK JEP 439", "https://openjdk.org/jeps/439"];
  const rfc6298 = ["RFC 6298", "https://www.rfc-editor.org/rfc/rfc6298"];

  // ns drives the race. time is what the player reads.
  const op = (label, time, ns, source) => ({ label, time, ns, source });
  // level: how surprising. tags: two questions sharing a tag never share a day.
  const q = (id, level, tags, note, a, b, qualifier = "about") =>
    ({ id, level, tags, note, a, b, qualifier });

  window.LATENCY_QUESTIONS = [
    q(1, "hard", ["ssd-read"], "Cloud VM disks, slowest 1% of requests. The hard disk is already streaming the file.",
      op("SSD: read 8 KiB from a random spot", "200 µs", 2e5, napkin),
      op("Hard disk: read the next 8 KiB of a file it is already reading", "100 µs", 1e5, napkin)),
    q(2, "hard", ["ssd-read"], "Cloud VM SSD, slowest 1% of requests. The write is not forced to flush.",
      op("SSD: write 8 KiB to a random spot", "40 µs", 4e4, napkin),
      op("SSD: read 8 KiB from a random spot", "200 µs", 2e5, napkin)),
    q(3, "hard", ["mutex"], "Server CPU, one thread. The lock is already in this core's cache.",
      op("CPU: read 64 bytes from L3 cache", "50 ns", 50, napkin),
      op("CPU: lock and unlock a free mutex", "10 ns", 10, napkin)),
    q(4, "hard", ["blob"], "Cloud server. The scan is 1 GiB at 30 GiB/s. The blob read is the slowest 1%.",
      op("RAM: scan 1 GiB on one CPU core", "about 33 ms", 3.3e7, napkin),
      op("Blob storage: read one 128 KiB object, same region", "100 ms", 1e8, napkin)),
    q(5, "hard", ["blob", "hdd"], "Cloud measurements, slowest 1% of requests.",
      op("Blob storage: read one 128 KiB object, same region", "100 ms", 1e8, napkin),
      op("Hard disk: read 256 KiB from a random spot", "25 ms", 2.5e7, napkin)),
    q(6, "hard", ["linger"], "Kafka 4.4 default; a full batch is sent sooner. The 64 KiB round trip is the slowest 1%.",
      op("Kafka: default producer linger.ms", "5 ms", 5e6, kafkaProducer),
      op("Network: round trip to another zone", "1 ms", 1e6, napkin)),
    q(7, "hard", ["network"], "Cloud VM, slowest 1%. A 32 KiB round trip and a zonal network disk.",
      op("Network: round trip to a server in the same zone", "250 µs", 2.5e5, napkin),
      op("Network disk: read 8 KiB from a random spot", "1 ms", 1e6, napkin)),
    q(8, "hard", ["tls"], "The network round trip is left out of both.",
      op("TLS 1.3: CPU work for one handshake", "300 µs", 3e5, napkin),
      op("Postgres or MySQL: find one row by primary key", "40 µs", 4e4, napkin)),
    q(9, "hard", ["light"], "PostgreSQL 18 default deadlock_timeout.",
      op("PostgreSQL: default wait before it checks for a deadlock", "1 s", 1e9, postgres),
      op("Light: Moon to Earth", "about 1.3 s", 1.3e9, moon)),
    q(10, "hard", ["light"], "Kafka 4.4 default max.poll.interval.ms.",
      op("Light: Sun to Earth", "8 min 20 s", 5e11, sun),
      op("Kafka: default time allowed between two consumer polls", "5 min", 3e11, kafkaConsumer)),
    q(11, "hard", ["timeouts"], "Defaults. The Kafka value is for the classic group protocol.",
      op("Kubernetes: default grace period to shut down a pod", "30 s", 3e10, kubernetes),
      op("Kafka: default consumer session timeout", "45 s", 4.5e10, kafkaConsumer)),
    q(12, "medium", ["blink", "fibre"], "An ideal fibre path; real routes are slower. Raced against the fastest blink.",
      op("A human blink", "0.1 to 0.4 s", 1e8, blink),
      op("Data: New York to London and back in fibre", "56 ms", 5.6e7, hpbn), "at least"),
    q(13, "medium", ["mutex"], "Server CPU, average cost.",
      op("CPU: one system call", "100 ns", 100, napkin),
      op("CPU: lock and unlock a mutex other threads want", "200 ns", 200, napkin)),
    q(14, "medium", ["linger"], "Typical ZGC pause against the Kafka 4.4 default.",
      op("Kafka: default producer linger.ms", "5 ms", 5e6, kafkaProducer),
      op("Java: one ZGC garbage collection pause", "under 1 ms", 1e6, zgc), "at least"),
    q(15, "easy", ["blink"], "Default fetch.max.wait.ms. Raced against the slowest blink.",
      op("Kafka: default longest wait for a fetch with too little data", "500 ms", 5e8, kafkaConsumer),
      op("A human blink", "0.1 to 0.4 s", 4e8, blink), "at least"),
    q(16, "easy", ["compression"], "Server CPU, one thread.",
      op("CPU: decompress 4 KiB (lz4 or zstd -1)", "3 µs", 3e3, napkin),
      op("CPU: compress 4 KiB (lz4 or zstd -1)", "10 µs", 1e4, napkin)),
    q(17, "medium", ["switch"], "Server CPU, one thread.",
      op("CPU: one context switch", "1 µs", 1e3, napkin),
      op("CPU: deserialize 256 bytes of JSON or Protobuf", "500 ns", 500, napkin)),
    q(18, "easy", ["spawn"], "Server CPU, average cost.",
      op("Start a new thread", "30 µs", 3e4, napkin),
      op("Start a new process", "300 µs", 3e5, napkin)),
    q(19, "easy", ["fibre"], "The initial value RFC 6298 recommends, against an ideal fibre path.",
      op("TCP: recommended first retransmission timeout", "1 s", 1e9, rfc6298),
      op("Data: New York to Sydney and back in fibre", "160 ms", 1.6e8, hpbn)),
    q(20, "easy", ["ssd-read"], "The GET leaves out the network round trip. The SSD read is the slowest 1%.",
      op("Redis or Memcached: serve one GET", "25 µs", 2.5e4, napkin),
      op("SSD: read 8 KiB from a random spot", "200 µs", 2e5, napkin)),
  ];
})();
