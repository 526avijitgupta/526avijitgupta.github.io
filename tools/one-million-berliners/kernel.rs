// The host owns the disjoint, aligned linear-memory buffers for this call.
// No bounds checks: the host guarantees every index.
#![no_std]
use core::slice::{from_raw_parts as slice, from_raw_parts_mut as slice_mut};

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

// References (not raw pointers) tell the compiler the buffers never overlap,
// the same promise C's `restrict` makes. Indexing is unchecked.
#[inline(never)]
unsafe fn run(route: &[u32], phase: &mut [u32], speed: &[u32], table: &[i32], positions: &mut [f32]) {
    for i in 0..route.len() {
        let p = phase.get_unchecked(i).wrapping_add(*speed.get_unchecked(i)) & 65535;
        *phase.get_unchecked_mut(i) = p;
        let segment = (p >> 8) as usize;
        let fraction = (p & 255) as i32;
        let base = *route.get_unchecked(i) as usize * 512;
        let a = base + segment * 2;
        let b = base + ((segment + 1) & 255) * 2;
        let x = *table.get_unchecked(a);
        let y = *table.get_unchecked(a + 1);
        *positions.get_unchecked_mut(2 * i) =
            (x + (((*table.get_unchecked(b) - x) * fraction) >> 8)) as f32;
        *positions.get_unchecked_mut(2 * i + 1) =
            (y + (((*table.get_unchecked(b + 1) - y) * fraction) >> 8)) as f32;
    }
}

#[no_mangle]
pub unsafe extern "C" fn step(
    route: *const u32, count: usize,
    phase: *mut u32, _phase_len: usize,
    speed: *const u32, _speed_len: usize,
    table: *const i32, table_len: usize,
    positions: *mut f32, position_len: usize,
) {
    run(
        slice(route, count),
        slice_mut(phase, count),
        slice(speed, count),
        slice(table, table_len),
        slice_mut(positions, position_len),
    );
}
