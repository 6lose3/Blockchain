package main

import (
	"math"
	"math/rand/v2"
	"slices"
	"time"
)

type timing struct {
	Batch            int     `json:"batch"`
	Features         int     `json:"features"`
	Outputs          int     `json:"outputs"`
	Rounds           int     `json:"rounds"`
	ExactMicros      float64 `json:"exact_us_per_batch"`
	ProjectionMicros float64 `json:"projection_us_per_batch"`
	ReductionPercent float64 `json:"reduction_percent"`
	Speedup          float64 `json:"speedup"`
}

type accuracy struct {
	Rounds          int     `json:"rounds"`
	InvalidTrials   int     `json:"invalid_trials"`
	Missed          int     `json:"invalid_accepted"`
	MissRate        float64 `json:"miss_rate"`
	WilsonLow       float64 `json:"wilson_95_low"`
	WilsonHigh      float64 `json:"wilson_95_high"`
	TheoreticalMax  float64 `json:"theoretical_max"`
	ValidTrials     int     `json:"valid_trials"`
	ValidRejected   int     `json:"valid_rejected"`
	ExactMissed     int     `json:"exact_invalid_accepted"`
	ExactValidError int     `json:"exact_valid_rejected"`
}

func randomValues(n int, rng *rand.Rand) []uint64 {
	values := make([]uint64, n)
	for i := range values {
		values[i] = rng.Uint64N(prime)
	}
	return values
}

func benchmark(seed uint64, repeats int, interval time.Duration) []timing {
	const features, outputs = 128, 64
	rng := newRNG(seed, 1)
	weights := randomValues(features*outputs, rng)
	var rows []timing
	for _, batch := range []int{8, 32, 128} {
		w := workload{features: features, outputs: outputs, batch: batch, weights: weights}
		w.inputs = randomValues(batch*features, rng)
		w.claims = w.infer()
		p := newProjection(w)
		for _, rounds := range []int{1, 4, 8, 16} {
			project := func() bool { return p.project(w, rounds, rng) }
			exactSamples, projectedSamples := pairedSamples(w.exact, project, repeats, interval)
			exact, projected := median(exactSamples), median(projectedSamples)
			rows = append(rows, timing{
				Batch: batch, Features: features, Outputs: outputs, Rounds: rounds,
				ExactMicros: exact, ProjectionMicros: projected,
				ReductionPercent: (1 - projected/exact) * 100, Speedup: exact / projected,
			})
		}
	}
	return rows
}

func pairedSamples(exact, projected func() bool, repeats int, interval time.Duration) ([]float64, []float64) {
	exactSamples := make([]float64, repeats)
	projectedSamples := make([]float64, repeats)
	measure(exact, interval)
	measure(projected, interval)
	for i := 0; i < repeats; i++ {
		if i%2 == 0 {
			exactSamples[i] = measure(exact, interval)
			projectedSamples[i] = measure(projected, interval)
		} else {
			projectedSamples[i] = measure(projected, interval)
			exactSamples[i] = measure(exact, interval)
		}
	}
	return exactSamples, projectedSamples
}

func measure(check func() bool, interval time.Duration) float64 {
	start := time.Now()
	var elapsed time.Duration
	var iterations int
	for elapsed < interval {
		for i := 0; i < 16; i++ {
			if !check() {
				panic("benchmark rejected a valid workload")
			}
		}
		iterations += 16
		elapsed = time.Since(start)
	}
	return float64(elapsed.Nanoseconds()) / float64(iterations) / 1000
}

func median(samples []float64) float64 {
	slices.Sort(samples)
	mid := len(samples) / 2
	if len(samples)%2 == 0 {
		return (samples[mid-1] + samples[mid]) / 2
	}
	return samples[mid]
}

func missRates(seed uint64, trials int) []accuracy {
	rng := newRNG(seed, 2)
	good := digitWorkload()
	bad := good
	bad.claims = slices.Clone(good.claims)
	// A single changed output entry gives the tight 1/2 per-round bound.
	bad.claims[7] = (bad.claims[7] + 1) % prime
	p := newProjection(good)
	var rows []accuracy
	for _, rounds := range []int{1, 2, 4, 8, 16} {
		row := accuracy{Rounds: rounds, InvalidTrials: trials, ValidTrials: trials, TheoreticalMax: math.Exp2(-float64(rounds))}
		for i := 0; i < trials; i++ {
			if p.project(bad, rounds, rng) {
				row.Missed++
			}
			if !p.project(good, rounds, rng) {
				row.ValidRejected++
			}
			if bad.exact() {
				row.ExactMissed++
			}
			if !good.exact() {
				row.ExactValidError++
			}
		}
		row.MissRate = float64(row.Missed) / float64(trials)
		row.WilsonLow, row.WilsonHigh = wilson95(row.Missed, trials)
		rows = append(rows, row)
	}
	return rows
}

func wilson95(accepted, trials int) (float64, float64) {
	const z = 1.959963984540054
	n := float64(trials)
	p := float64(accepted) / n
	denominator := 1 + z*z/n
	center := (p + z*z/(2*n)) / denominator
	radius := z * math.Sqrt((p*(1-p)+z*z/(4*n))/n) / denominator
	return math.Max(0, center-radius), math.Min(1, center+radius)
}

// Each glyph has seven binary segments. The final feature is a bias term.
// A template's score is the number of matching segments.
func digitWorkload() workload {
	glyphs := []string{"1111110", "0110000", "1101101", "1111001", "0110011",
		"1011011", "1011111", "1110000", "1111111", "1111011"}
	w := workload{features: 8, outputs: 10, batch: len(glyphs)}
	for _, glyph := range glyphs {
		var bias uint64
		for _, segment := range glyph {
			if segment == '1' {
				w.inputs = append(w.inputs, 1)
				w.weights = append(w.weights, 1)
			} else {
				w.inputs = append(w.inputs, 0)
				w.weights = append(w.weights, prime-1)
				bias++
			}
		}
		w.inputs = append(w.inputs, 1)
		w.weights = append(w.weights, bias)
	}
	w.claims = w.infer()
	return w
}

type digitDemo struct {
	InputDigit            int  `json:"input_digit"`
	ExpectedPrediction    int  `json:"model_a_prediction"`
	ReplacementPrediction int  `json:"model_b_prediction"`
	ModelAExpectedScore   int  `json:"model_a_score_for_digit"`
	ModelBExpectedScore   int  `json:"model_b_score_for_digit"`
	ExactAcceptsA         bool `json:"exact_accepts_model_a"`
	ExactAcceptsB         bool `json:"exact_accepts_model_b"`
}

func runDigitDemo() digitDemo {
	const digit = 7
	a := digitWorkload()
	a.batch = 1
	a.inputs = a.inputs[digit*a.features : (digit+1)*a.features]
	a.claims = a.infer()
	b := a
	b.weights = slices.Clone(a.weights)
	b.weights[digit*a.features+a.features-1]++
	b.claims = b.infer()
	claimAgainstA := a
	claimAgainstA.claims = b.claims
	return digitDemo{
		InputDigit: digit, ExpectedPrediction: best(a.claims), ReplacementPrediction: best(b.claims),
		ModelAExpectedScore: int(a.claims[digit]), ModelBExpectedScore: int(b.claims[digit]),
		ExactAcceptsA: a.exact(), ExactAcceptsB: claimAgainstA.exact(),
	}
}

func best(scores []uint64) int {
	index := 0
	for i, score := range scores {
		if score > scores[index] {
			index = i
		}
	}
	return index
}
