// The host owns the disjoint, aligned linear-memory buffers for this call.
#![no_std]
use core::slice;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

#[no_mangle]
pub unsafe extern "C" fn step(
    route_ptr: *const u32, route_len: usize,
    phase_ptr: *mut u32, phase_len: usize,
    speed_ptr: *const u32, speed_len: usize,
    table_ptr: *const i32, table_len: usize,
    positions_ptr: *mut f32, positions_len: usize,
) {
    // SAFETY: JS allocates one aligned block, splits it into disjoint views,
    // checks the lengths and never mutates borrowed buffers during a call.
    let route = slice::from_raw_parts(route_ptr, route_len);
    let phase = slice::from_raw_parts_mut(phase_ptr, phase_len);
    let speed = slice::from_raw_parts(speed_ptr, speed_len);
    let table = slice::from_raw_parts(table_ptr, table_len);
    let positions = slice::from_raw_parts_mut(positions_ptr, positions_len);
    for i in 0..route.len() {
        let p = (phase[i] + speed[i]) & 65535;
        phase[i] = p;
        let segment = (p >> 8) as usize;
        let fraction = (p & 255) as i32;
        let base = route[i] as usize * 512;
        let a = base + segment * 2;
        let b = base + ((segment + 1) & 255) * 2;
        let x = table[a];
        let y = table[a + 1];
        positions[2*i] = (x + (((table[b] - x) * fraction) >> 8)) as f32;
        positions[2*i+1] = (y + (((table[b+1] - y) * fraction) >> 8)) as f32;
    }
}
