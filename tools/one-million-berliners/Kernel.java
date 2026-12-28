import org.teavm.interop.Address;
import org.teavm.jso.JSExport;
import org.teavm.runtime.heap.Heap;

// Compiled by TeaVM to WebAssembly GC. The shared buffers live in linear
// memory and are read through TeaVM's Address intrinsics: no bounds checks
// and no copying between JavaScript and Java.
public final class Kernel {
    public static void main(String[] args) {}

    @JSExport
    public static int reserve(int bytes) {
        return Heap.alloc(bytes + 16).toInt() + 15 & ~15;
    }

    @JSExport
    public static void step(int routes, int count, int phases, int speeds, int table, int positions) {
        Address route = Address.fromInt(routes);
        Address end = Address.fromInt(routes + count * 4);
        Address phase = Address.fromInt(phases);
        Address speed = Address.fromInt(speeds);
        Address out = Address.fromInt(positions);
        while (route.isLessThan(end)) {
            int p = (phase.getInt() + speed.getInt()) & 65535;
            phase.putInt(p);
            int segment = p >>> 8;
            int fraction = p & 255;
            int row = table + (route.getInt() << 11);
            Address a = Address.fromInt(row + (segment << 3));
            Address b = Address.fromInt(row + (((segment + 1) & 255) << 3));
            int x = a.getInt();
            int y = a.add(4).getInt();
            out.putFloat(x + (((b.getInt() - x) * fraction) >> 8));
            out.add(4).putFloat(y + (((b.add(4).getInt() - y) * fraction) >> 8));
            route = route.add(4);
            phase = phase.add(4);
            speed = speed.add(4);
            out = out.add(8);
        }
    }
}
