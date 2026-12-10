package main

import "math/rand/v2"

const prime uint64 = 65521

type workload struct {
	features, outputs, batch int
	weights, inputs, claims  []uint64
}

func (w workload) infer() []uint64 {
	result := make([]uint64, w.batch*w.outputs)
	for i := 0; i < w.batch; i++ {
		x := w.inputs[i*w.features : (i+1)*w.features]
		for j := 0; j < w.outputs; j++ {
			row := w.weights[j*w.features : (j+1)*w.features]
			result[i*w.outputs+j] = dot(row, x)
		}
	}
	return result
}

func (w workload) exact() bool {
	for i := 0; i < w.batch; i++ {
		x := w.inputs[i*w.features : (i+1)*w.features]
		for j := 0; j < w.outputs; j++ {
			row := w.weights[j*w.features : (j+1)*w.features]
			if dot(row, x) != w.claims[i*w.outputs+j] {
				return false
			}
		}
	}
	return true
}

func dot(a, b []uint64) uint64 {
	var sum uint64
	for i, value := range a {
		sum += value * b[i]
	}
	return sum % prime
}

type projection struct {
	input, claim []uint64
}

func newProjection(w workload) projection {
	return projection{make([]uint64, w.features), make([]uint64, w.outputs)}
}

// project checks W(Xr) = Yr for independent binary vectors r.
// The demo dimensions keep all integer sums below uint64 overflow.
func (p projection) project(w workload, rounds int, rng *rand.Rand) bool {
	for round := 0; round < rounds; round++ {
		clear(p.input)
		clear(p.claim)
		var bits uint64
		for sample := 0; sample < w.batch; sample++ {
			if sample%64 == 0 {
				bits = rng.Uint64()
			}
			include := bits & 1
			bits >>= 1
			if include == 0 {
				continue
			}
			for i, x := range w.inputs[sample*w.features : (sample+1)*w.features] {
				p.input[i] += x
			}
			for i, y := range w.claims[sample*w.outputs : (sample+1)*w.outputs] {
				p.claim[i] += y
			}
		}
		for i, value := range p.input {
			p.input[i] = value % prime
		}
		for j, value := range p.claim {
			row := w.weights[j*w.features : (j+1)*w.features]
			if dot(row, p.input) != value%prime {
				return false
			}
		}
	}
	return true
}
