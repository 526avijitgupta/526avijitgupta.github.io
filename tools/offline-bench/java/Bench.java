// Java entry. Usage: java Bench <fixture> <output> <warmup_ticks> <ticks>
// Primitive arrays on a regular JVM; the warm-up lets the JIT compile step().
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.IntBuffer;
import java.nio.file.Files;
import java.nio.file.Path;

public final class Bench {
    static void step(int[] route, int[] phase, int[] speed, int[] table, float[] positions) {
        for (int i = 0; i < route.length; i++) {
            int p = (phase[i] + speed[i]) & 65535;
            phase[i] = p;
            int segment = p >>> 8;
            int fraction = p & 255;
            int base = route[i] << 9;
            int a = base + (segment << 1);
            int b = base + (((segment + 1) & 255) << 1);
            int x = table[a];
            int y = table[a + 1];
            positions[i << 1] = x + (((table[b] - x) * fraction) >> 8);
            positions[(i << 1) + 1] = y + (((table[b + 1] - y) * fraction) >> 8);
        }
    }

    private static int[] take(IntBuffer words, int length) {
        int[] out = new int[length];
        words.get(out);
        return out;
    }

    public static void main(String[] args) throws IOException {
        if (args.length != 4 && args.length != 5) {
            throw new IllegalArgumentException("usage: <fixture> <output> <warmup_ticks> <ticks> [jit_warmup_ms]");
        }
        long warmup = Long.parseLong(args[2]);
        long ticks = Long.parseLong(args[3]);
        long warmupNanos = args.length == 5 ? Math.multiplyExact(Long.parseLong(args[4]), 1_000_000L) : 0L;

        IntBuffer words = ByteBuffer.wrap(Files.readAllBytes(Path.of(args[0])))
                .order(ByteOrder.LITTLE_ENDIAN).asIntBuffer();
        int count = words.get();
        int tableLength = words.get();
        int[] route = take(words, count);
        int[] initial = take(words, count);
        int[] speed = take(words, count);
        int[] table = take(words, tableLength);

        int[] phase = initial.clone();
        float[] positions = new float[2 * count];
        long warmupStart = System.nanoTime();
        for (long t = 0; t < warmup || System.nanoTime() - warmupStart < warmupNanos; t++) {
            step(route, phase, speed, table, positions);
        }
        System.arraycopy(initial, 0, phase, 0, count);
        java.util.Arrays.fill(positions, 0f);

        long start = System.nanoTime();
        for (long t = 0; t < ticks; t++) {
            step(route, phase, speed, table, positions);
        }
        long elapsed = System.nanoTime() - start;

        ByteBuffer out = ByteBuffer.allocate(12 * count).order(ByteOrder.LITTLE_ENDIAN);
        for (int v : phase) out.putInt(v);
        for (float v : positions) out.putFloat(v);
        Files.write(Path.of(args[1]), out.array());
        System.out.println(elapsed);
    }
}
