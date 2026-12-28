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

// Raw pointers, no slice bounds checks: the host guarantees every index.
func load(address uintptr) uint32     { return *(*uint32)(unsafe.Pointer(address)) }
func loadInt(address uintptr) int32   { return *(*int32)(unsafe.Pointer(address)) }
func store(address uintptr, v uint32) { *(*uint32)(unsafe.Pointer(address)) = v }
func storeFloat(address uintptr, v float32) {
	*(*float32)(unsafe.Pointer(address)) = v
}

//go:wasmexport step
func step(routePtr, count, phasePtr, phaseLen, speedPtr, speedLen, tablePtr, tableLen, positionsPtr, positionsLen uint32) {
	route, phase, speed := uintptr(routePtr), uintptr(phasePtr), uintptr(speedPtr)
	table, out := uintptr(tablePtr), uintptr(positionsPtr)
	for end := route + uintptr(count)*4; route < end; route, phase, speed, out = route+4, phase+4, speed+4, out+8 {
		p := (load(phase) + load(speed)) & 65535
		store(phase, p)
		segment := uintptr(p >> 8)
		fraction := int32(p & 255)
		row := table + uintptr(load(route))<<11
		a := row + segment<<3
		b := row + ((segment+1)&255)<<3
		x, y := loadInt(a), loadInt(a+4)
		storeFloat(out, float32(x+(((loadInt(b)-x)*fraction)>>8)))
		storeFloat(out+4, float32(y+(((loadInt(b+4)-y)*fraction)>>8)))
	}
}
func main() {}
