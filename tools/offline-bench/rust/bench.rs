// Rust entry. Usage: bench <fixture> <output> <warmup_ticks> <ticks>
// Unchecked indexing, after main() has validated the sizes and route IDs once.
use std::time::Instant;

#[inline(never)]
unsafe fn step(route: &[u32], phase: &mut [u32], speed: &[u32], table: &[i32], positions: &mut [f32]) {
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

fn main() {
    let args: Vec<String> = std::env::args().collect();
    assert!(args.len() == 5, "usage: bench <fixture> <output> <warmup_ticks> <ticks>");
    let warmup: u64 = args[3].parse().unwrap();
    let ticks: u64 = args[4].parse().unwrap();

    let bytes = std::fs::read(&args[1]).unwrap();
    let words: Vec<u32> = bytes
        .chunks_exact(4)
        .map(|c| u32::from_le_bytes([c[0], c[1], c[2], c[3]]))
        .collect();
    let (count, table_len) = (words[0] as usize, words[1] as usize);
    let route = words[2..2 + count].to_vec();
    let initial = words[2 + count..2 + 2 * count].to_vec();
    let speed = words[2 + 2 * count..2 + 3 * count].to_vec();
    let table: Vec<i32> = words[2 + 3 * count..2 + 3 * count + table_len]
        .iter()
        .map(|&w| w as i32)
        .collect();
    assert!(route.iter().all(|&r| (r as usize + 1) * 512 <= table_len));

    let mut phase = initial.clone();
    let mut positions = vec![0f32; 2 * count];
    for _ in 0..warmup {
        unsafe { step(&route, &mut phase, &speed, &table, &mut positions) };
    }
    phase.copy_from_slice(&initial);
    positions.fill(0.0);

    let start = Instant::now();
    for _ in 0..ticks {
        unsafe { step(&route, &mut phase, &speed, &table, &mut positions) };
    }
    let elapsed = start.elapsed().as_nanos();

    let mut out = Vec::with_capacity(12 * count);
    out.extend(phase.iter().flat_map(|v| v.to_le_bytes()));
    out.extend(positions.iter().flat_map(|v| v.to_le_bytes()));
    std::fs::write(&args[2], out).unwrap();
    println!("{elapsed}");
}
