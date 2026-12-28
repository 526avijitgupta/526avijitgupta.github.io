// Go entry. Usage: bench <fixture> <output> <warmup_ticks> <ticks>
// Built with -gcflags=-B (no bounds checks), after main() has validated the input.
package main

import (
	"encoding/binary"
	"fmt"
	"math"
	"os"
	"strconv"
	"time"
)

//go:noinline
func step(route, phase, speed []uint32, table []int32, positions []float32) {
	for i := range route {
		p := (phase[i] + speed[i]) & 65535
		phase[i] = p
		segment := int(p >> 8)
		fraction := int32(p & 255)
		base := int(route[i]) * 512
		a := base + segment*2
		b := base + ((segment+1)&255)*2
		x, y := table[a], table[a+1]
		positions[2*i] = float32(x + (((table[b] - x) * fraction) >> 8))
		positions[2*i+1] = float32(y + (((table[b+1] - y) * fraction) >> 8))
	}
}

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	if len(os.Args) != 5 {
		panic("usage: bench <fixture> <output> <warmup_ticks> <ticks>")
	}
	warmup, err := strconv.Atoi(os.Args[3])
	check(err)
	ticks, err := strconv.Atoi(os.Args[4])
	check(err)

	data, err := os.ReadFile(os.Args[1])
	check(err)
	words := make([]uint32, len(data)/4)
	for i := range words {
		words[i] = binary.LittleEndian.Uint32(data[4*i:])
	}
	count, tableLen := int(words[0]), int(words[1])
	if len(words) != 2+3*count+tableLen {
		panic("bad fixture")
	}
	route := words[2 : 2+count]
	initial := words[2+count : 2+2*count]
	speed := words[2+2*count : 2+3*count]
	table := make([]int32, tableLen)
	for i := range table {
		table[i] = int32(words[2+3*count+i])
	}
	for _, r := range route {
		if (int(r)+1)*512 > tableLen {
			panic("bad route")
		}
	}

	phase := append([]uint32(nil), initial...)
	positions := make([]float32, 2*count)
	for t := 0; t < warmup; t++ {
		step(route, phase, speed, table, positions)
	}
	copy(phase, initial)
	clear(positions)

	start := time.Now()
	for t := 0; t < ticks; t++ {
		step(route, phase, speed, table, positions)
	}
	elapsed := time.Since(start).Nanoseconds()

	out := make([]byte, 0, 12*count)
	for _, v := range phase {
		out = binary.LittleEndian.AppendUint32(out, v)
	}
	for _, v := range positions {
		out = binary.LittleEndian.AppendUint32(out, math.Float32bits(v))
	}
	check(os.WriteFile(os.Args[2], out, 0o644))
	fmt.Println(elapsed)
}
