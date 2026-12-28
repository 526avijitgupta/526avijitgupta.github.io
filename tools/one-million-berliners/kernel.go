package main

import "unsafe"

// Keep the allocation rooted for the entire reactor lifetime. It is allocated
// once, before timing; the inner loop does not allocate or call the host.
var storage []byte

//go:wasmexport reserve
func reserve(bytes uint32) uint32 {
    storage = make([]byte, int(bytes)+16)
    p := uintptr(unsafe.Pointer(&storage[0]))
    return uint32((p + 15) &^ 15)
}

//go:wasmexport step
func step(routePtr, count, phasePtr, phaseLen, speedPtr, speedLen, tablePtr, tableLen, positionsPtr, positionsLen uint32) {
    route := unsafe.Slice((*uint32)(unsafe.Pointer(uintptr(routePtr))), int(count))
    phase := unsafe.Slice((*uint32)(unsafe.Pointer(uintptr(phasePtr))), int(phaseLen))
    speed := unsafe.Slice((*uint32)(unsafe.Pointer(uintptr(speedPtr))), int(speedLen))
    table := unsafe.Slice((*int32)(unsafe.Pointer(uintptr(tablePtr))), int(tableLen))
    positions := unsafe.Slice((*float32)(unsafe.Pointer(uintptr(positionsPtr))), int(positionsLen))
    for i, rid := range route {
        p := (phase[i] + speed[i]) & 65535
        phase[i] = p
        segment := p >> 8
        fraction := int32(p & 255)
        base := rid * 512
        a := base + segment*2
        b := base + ((segment+1)&255)*2
        x, y := table[a], table[a+1]
        positions[2*i] = float32(x + (((table[b]-x)*fraction)>>8))
        positions[2*i+1] = float32(y + (((table[b+1]-y)*fraction)>>8))
    }
}
func main() {}
