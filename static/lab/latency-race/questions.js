// Every value shown in the game lives here, next to the page it came from.
// Open the source and check it before changing a number.
(function () {
  const napkin = ["napkin-math", "https://github.com/sirupsen/napkin-math/blob/44e8f8ab477d91138d15edbac4bfe4614019cc2c/README.md#numbers"];
  const kafkaProducer = ["Kafka docs", "https://kafka.apache.org/44/configuration/producer-configs/"];
  const kafkaConsumer = ["Kafka docs", "https://kafka.apache.org/44/configuration/consumer-configs/"];
  const pgLocks = ["Postgres docs", "https://www.postgresql.org/docs/18/runtime-config-locks.html"];
  const pgWal = ["Postgres docs", "https://www.postgresql.org/docs/18/runtime-config-wal.html"];
  const pgVacuum = ["Postgres docs", "https://www.postgresql.org/docs/18/runtime-config-vacuum.html"];
  const hikari = ["HikariCP docs", "https://github.com/brettwooldridge/HikariCP/blob/a4d93f4f85517f90e632b795486d7102e933d7ff/README.md#gear-configuration-knobs-baby"];
  const moon = ["NASA", "https://science.nasa.gov/?p=877809"];
  const sun = ["NASA", "https://spaceplace.nasa.gov/all-about-the-sun/en/"];
  const kubernetes = ["Kubernetes docs", "https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/"];
  const blink = ["BioNumbers", "https://bionumbers.hms.harvard.edu/bionumber.aspx?id=100706"];
  const hpbn = ["HPBN", "https://hpbn.co/primer-on-latency-and-bandwidth/"];
  const zgc = ["OpenJDK", "https://openjdk.org/jeps/439"];
  const rfc6298 = ["RFC 6298", "https://www.rfc-editor.org/rfc/rfc6298"];

  // name is the headline, detail the small print. ns drives the race, time is
  // what the player reads, icon picks the runner drawn in game.js.
  const op = (icon, name, detail, time, ns, source) =>
    ({ icon, name, detail, time, ns, source, label: `${name} (${detail})` });
  // A setting is a timeout, delay or limit. It doesn't finish "faster", so a
  // question with one asks for the shorter side.
  const setting = (...args) => ({ ...op(...args), setting: true });
  // level: how surprising. tags: two questions sharing a tag never share a round.
  const q = (id, level, tags, note, a, b, qualifier = "about") =>
    ({ id, level, tags, note, a, b, qualifier });

  // Operations used by more than one question.
  const ssdRead = op("ssd", "SSD read", "8 KiB, random", "200 µs", 2e5, napkin);
  const hddRead = op("disk", "Hard disk read", "256 KiB, random", "25 ms", 2.5e7, napkin);
  const blobRead = op("blob", "Blob storage read", "128 KiB, same region", "100 ms", 1e8, napkin);
  const zonalBlobRead = op("blob", "Zonal blob read", "128 KiB, S3 Express class", "50 ms", 5e7, napkin);
  const freeMutex = op("lock", "Free mutex", "lock and unlock", "10 ns", 10, napkin);
  const l3Read = op("cpu", "L3 cache read", "64 bytes", "50 ns", 50, napkin);
  const ramRandom = op("ram", "RAM read", "64 bytes, random", "150 ns", 150, napkin);
  const syscall = op("cpu", "System call", "one, average cost", "100 ns", 100, napkin);
  const contextSwitch = op("cpu", "Context switch", "one thread to another", "1 µs", 1e3, napkin);
  const compress = op("zip", "Compress 4 KiB", "lz4 or zstd -1", "10 µs", 1e4, napkin);
  const thread = op("cpu", "New thread", "spawn one", "30 µs", 3e4, napkin);
  const primaryKey = op("db", "Database lookup", "one row by primary key", "40 µs", 4e4, napkin);
  const linger = setting("queue", "Kafka linger.ms", "producer default", "5 ms", 5e6, kafkaProducer);
  const moonLight = op("light", "Moonlight", "Moon to Earth", "1.3 s", 1.3e9, moon);
  const sunLight = op("light", "Sunlight", "Sun to Earth", "8 min 20 s", 5e11, sun);
  const contendedMutex = op("lock", "Contended mutex", "others want it too", "200 ns", 200, napkin);
  const sha256 = op("lock", "SHA-256 hash", "64 bytes", "100 ns", 100, napkin);
  const aes = op("lock", "AES encryption", "64 bytes, AES-256-GCM", "50 ns", 50, napkin);
  const tls = op("lock", "TLS handshake", "1.3, CPU work only", "300 µs", 3e5, napkin);
  const ssdWrite = op("ssd", "SSD write", "8 KiB, random", "40 µs", 4e4, napkin);
  const redisGet = op("db", "Redis GET", "one key, in memory", "25 µs", 2.5e4, napkin);
  const process = op("cpu", "New process", "spawn one", "300 µs", 3e5, napkin);
  const blobWrite = op("blob", "Blob storage write", "128 KiB, same region", "200 ms", 2e8, napkin);
  const continent = op("net", "Across a continent", "send 1 MiB between regions", "50 ms", 5e7, napkin);
  const sameZone = op("net", "Same-zone trip", "server and back", "250 µs", 2.5e5, napkin);
  const hddSave = op("disk", "Hard disk save", "8 KiB, flushed to disk", "30 ms", 3e7, napkin);
  const ssdSequential = op("ssd", "SSD read", "next 8 KiB of a file", "150 µs", 1.5e5, napkin);
  const hddSequentialWrite = op("disk", "Hard disk write", "next 8 KiB of a file", "100 µs", 1e5, napkin);

  window.LATENCY_QUESTIONS = [
    q(1, "hard", ["ssd-read", "hdd"], "Cloud VM, slowest 1%. The disk is already streaming the file.",
      ssdRead, op("disk", "Hard disk read", "next 8 KiB of a file", "100 µs", 1e5, napkin)),
    q(2, "hard", ["ssd-read"], "Cloud SSD, slowest 1%. The write is not forced to flush.",
      ssdWrite, ssdRead),
    q(3, "hard", ["mutex", "cache"], "The lock is already in this core's cache.", l3Read, freeMutex),
    q(4, "hard", ["blob"], "The scan runs at 30 GiB/s. The blob read is the slowest 1%.",
      op("ram", "RAM scan", "1 GiB, one core", "33 ms", 3.3e7, napkin), blobRead),
    q(5, "hard", ["blob", "hdd"], "Cloud measurements, slowest 1%.", blobRead, hddRead),
    q(6, "hard", ["linger"], "A full batch is sent sooner. The round trip is 64 KiB, slowest 1%.",
      linger, op("net", "Zone to zone", "network round trip", "1 ms", 1e6, napkin)),
    q(7, "hard", ["network", "disk"], "Cloud VM, slowest 1%. The round trip is 32 KiB.",
      sameZone,
      op("disk", "Network disk read", "8 KiB, random", "1 ms", 1e6, napkin)),
    q(8, "hard", ["tls", "db"], "Network round trips are left out of both.",
      tls, primaryKey),
    q(9, "hard", ["light", "postgres"], "deadlock_timeout, PostgreSQL 18 default.",
      setting("db", "Postgres waits", "before a deadlock check", "1 s", 1e9, pgLocks), moonLight),
    q(10, "hard", ["light"], "max.poll.interval.ms, Kafka 4.4 default.",
      sunLight, setting("queue", "Kafka poll limit", "max gap between polls", "5 min", 3e11, kafkaConsumer)),
    q(11, "hard", ["timeouts"], "Defaults. Kafka's is for the classic group protocol.",
      setting("clock", "Kubernetes grace", "to shut down a pod", "30 s", 3e10, kubernetes),
      setting("queue", "Kafka session", "consumer timeout", "45 s", 4.5e10, kafkaConsumer)),
    q(12, "medium", ["blink", "fibre"], "Ideal fibre against the fastest blink. Real routes are slower.",
      op("eye", "A blink", "human eye", "0.1 to 0.4 s", 1e8, blink),
      op("net", "New York to London", "and back, in fibre", "56 ms", 5.6e7, hpbn), "at least"),
    q(13, "medium", ["mutex"], "Server CPU, average cost.",
      syscall, contendedMutex),
    q(14, "medium", ["linger"], "A ZGC pause against the Kafka 4.4 default.",
      linger, op("cpu", "Java GC pause", "ZGC, one pause", "under 1 ms", 1e6, zgc), "at least"),
    q(15, "easy", ["blink"], "fetch.max.wait.ms against the slowest blink.",
      setting("queue", "Kafka fetch wait", "when data is too small", "500 ms", 5e8, kafkaConsumer),
      op("eye", "A blink", "human eye", "0.1 to 0.4 s", 4e8, blink), "at least"),
    q(16, "easy", ["compression"], "Server CPU, one thread.",
      op("zip", "Decompress 4 KiB", "lz4 or zstd -1", "3 µs", 3e3, napkin), compress),
    q(17, "medium", ["switch"], "Server CPU, one thread.",
      contextSwitch, op("zip", "Deserialize", "256 bytes of JSON", "500 ns", 500, napkin)),
    q(18, "easy", ["spawn"], "Server CPU, average cost.",
      thread, process),
    q(19, "easy", ["fibre"], "RFC 6298's recommended starting value against ideal fibre.",
      setting("clock", "TCP's first retry", "timeout before resending", "1 s", 1e9, rfc6298),
      op("net", "New York to Sydney", "and back, in fibre", "160 ms", 1.6e8, hpbn)),
    q(20, "easy", ["ssd-read"], "No network round trip for the GET. The SSD read is slowest 1%.",
      redisGet, ssdRead),
    q(21, "hard", ["cache", "ram"], "Reading in order, the prefetcher fetches ahead of you.",
      op("ram", "RAM read", "next 64 bytes in a row", "5 ns", 5, napkin), l3Read),
    q(22, "medium", ["mutex"], "Contention means other cores want the same value.",
      op("cpu", "Contended atomic", "one increment", "30 ns", 30, napkin), freeMutex),
    q(23, "hard", ["ram", "crypto"], "Server CPU, one thread.",
      sha256, ramRandom),
    q(24, "medium", ["crypto", "syscall"], "Server CPU, one thread.",
      aes, syscall),
    q(25, "medium", ["switch"], "Server CPU, average cost.",
      op("cpu", "Wake another core", "cross-core wake-up", "2 µs", 2e3, napkin), contextSwitch),
    q(26, "medium", ["compression"], "Server CPU, one thread.",
      op("zip", "Sort 4 KiB", "64-bit integers", "3 µs", 3e3, napkin), compress),
    q(27, "hard", ["hdd", "disk"], "Cloud VM, slowest 1%. The network disk is an SSD.",
      hddSequentialWrite,
      op("disk", "Network disk write", "8 KiB, random", "1 ms", 1e6, napkin)),
    q(28, "hard", ["hdd"], "Slowest 1%. A durable write must flush the disk's cache.",
      hddSave, hddRead),
    q(29, "medium", ["hdd", "blob"], "Slowest 1%.", hddRead, zonalBlobRead),
    q(30, "medium", ["blob", "network"], "Slowest 1%.",
      blobWrite,
      op("net", "Across the Atlantic", "send 1 MiB", "100 ms", 1e8, napkin)),
    q(31, "hard", ["blob", "network"], "Slowest 1%.",
      continent, blobRead),
    q(32, "hard", ["ssd-read", "network"], "Cloud VM, slowest 1%. The round trip is 32 KiB.",
      ssdRead, sameZone),
    q(33, "medium", ["ssd-read", "db"], "The lookup leaves out the network. Both are slowest 1%.",
      primaryKey, ssdRead),
    q(34, "easy", ["tls", "spawn"], "Server CPU. The handshake leaves out the network.",
      tls, thread),
    q(35, "medium", ["fibre", "blob"], "Ideal fibre; real routes are slower. Blob read is slowest 1%.",
      op("net", "New York to San Francisco", "and back, in fibre", "42 ms", 4.2e7, hpbn), blobRead),
    q(36, "medium", ["hikari", "postgres"], "Both are defaults.",
      setting("db", "Hikari gives up", "waiting for a connection", "30 s", 3e10, hikari),
      setting("db", "Autovacuum nap", "minimum gap between runs", "1 min", 6e10, pgVacuum)),
    q(37, "easy", ["light", "hikari"], "maxLifetime, HikariCP default.",
      setting("db", "Hikari connection", "maximum lifetime", "30 min", 1.8e12, hikari), sunLight),
    q(38, "easy", ["light", "heartbeat"], "heartbeat.interval.ms, Kafka 4.4 classic protocol default.",
      setting("queue", "Kafka heartbeat", "gap between beats", "3 s", 3e9, kafkaConsumer), moonLight),
    q(39, "medium", ["postgres", "retry"], "retry.backoff.ms and wal_writer_delay, both defaults.",
      setting("queue", "Kafka retry wait", "first backoff", "100 ms", 1e8, kafkaProducer),
      setting("db", "Postgres WAL writer", "gap between flushes", "200 ms", 2e8, pgWal)),
    q(40, "medium", ["postgres", "hikari"], "checkpoint_timeout and idleTimeout, both defaults.",
      setting("db", "Postgres checkpoint", "longest gap", "5 min", 3e11, pgWal),
      setting("db", "Hikari idle limit", "before closing a connection", "10 min", 6e11, hikari)),
    q(41, "easy", ["cache", "ram"], "Server CPU, one thread.",
      op("cpu", "L1 cache read", "64 bytes", "2 ns", 2, napkin), ramRandom),
    q(42, "hard", ["mutex", "cache"], "The lock is free and nothing else wants it.",
      op("cpu", "L2 cache read", "64 bytes", "5 ns", 5, napkin), freeMutex),
    q(43, "hard", ["ram", "mutex"], "Server CPU, average cost. The memory belongs to the other socket.",
      contendedMutex, op("ram", "Far RAM read", "64 bytes, other socket", "250 ns", 250, napkin)),
    q(44, "hard", ["hash", "cache"], "xxh3 is fast, but not safe for cryptography.",
      op("lock", "xxh3 hash", "64 bytes", "5 ns", 5, napkin), l3Read),
    q(45, "hard", ["crypto", "mutex"], "Server CPU, one thread.", sha256, contendedMutex),
    q(46, "hard", ["crypto", "ram"], "Server CPU, one thread.", aes, ramRandom),
    q(47, "hard", ["decode", "cache"], "Bit-packed integers, decoded on one thread.",
      op("zip", "Unpack integers", "512 bytes, bit-packed", "10 ns", 10, napkin), l3Read),
    q(48, "hard", ["ssd-read", "tls"], "The SSD read is slowest 1%. The handshake is CPU work only.",
      ssdSequential, tls),
    q(49, "hard", ["ssd-write", "spawn"], "A local cloud SSD has no write cache to flush. Slowest 1%.",
      thread, op("ssd", "SSD durable write", "8 KiB, flushed", "40 µs", 4e4, napkin)),
    q(50, "hard", ["hdd", "ssd-read"], "Cloud VM, slowest 1%. The disk writes in order, without flushing.",
      hddSequentialWrite, ssdSequential),
    q(51, "hard", ["hdd", "disk"], "Sequential network disk writes, not flushed. Slowest 1%.",
      op("disk", "Network HDD write", "next 8 KiB", "600 µs", 6e5, napkin),
      op("disk", "Network SSD write", "next 8 KiB", "1 ms", 1e6, napkin)),
    q(52, "hard", ["hdd", "blob"], "Both slowest 1%. The network disk is a spinning one.",
      zonalBlobRead, op("disk", "Network HDD read", "256 KiB, random", "100 ms", 1e8, napkin)),
    q(53, "hard", ["blob", "network"], "Both slowest 1%.",
      op("blob", "Blob storage list", "1,000 keys, same region", "150 ms", 1.5e8, napkin),
      op("net", "US to Singapore", "send 1 MiB", "200 ms", 2e8, napkin)),
    q(54, "hard", ["network", "hdd"], "Both slowest 1%.", hddRead, continent),
    q(55, "hard", ["hdd"], "Slowest 1%. Only the small write is flushed to the platter.",
      op("disk", "Hard disk write", "256 KiB, random", "15 ms", 1.5e7, napkin), hddSave),
    q(56, "hard", ["parquet", "ssd-write"], "Parquet with dictionary and zstd. The SSD write is slowest 1%.",
      ssdWrite, op("zip", "Encode Parquet", "one 4 KiB page", "50 µs", 5e4, napkin)),
    q(57, "hard", ["parquet", "redis"], "Slowest 1%. The Redis GET leaves out the network.",
      op("zip", "Decode Parquet", "one 4 KiB page", "10 µs", 1e4, napkin), redisGet),
    q(58, "hard", ["proxy", "db"], "Network round trips are left out of both. Slowest 1%.",
      op("net", "Proxy request", "through HAProxy or Nginx", "30 µs", 3e4, napkin), primaryKey),
    q(59, "hard", ["spawn", "ssd-read"], "The SSD read is slowest 1%. The spawn is an average.",
      ssdRead, process),
    q(60, "hard", ["blob"], "A conditional write is a compare-and-swap on one object. Slowest 1%.",
      op("blob", "Conditional write", "128 KiB blob", "100 ms", 1e8, napkin), blobWrite),
    q(61, "easy", ["mutex", "syscall"], "Server CPU, average cost.", freeMutex, syscall),
    q(62, "easy", ["switch", "spawn"], "Server CPU, average cost.", contextSwitch, thread),
    q(63, "easy", ["network"], "Cloud measurements, slowest 1%.",
      sameZone, op("net", "Across the Atlantic", "send 1 MiB", "100 ms", 1e8, napkin)),
  ];
})();
