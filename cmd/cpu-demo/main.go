package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"math/rand/v2"
	"os"
	"runtime"
	"time"
)

type results struct {
	Method         string     `json:"method"`
	Platform       string     `json:"platform"`
	GoVersion      string     `json:"go_version"`
	CPUDescription string     `json:"cpu_description,omitempty"`
	LogicalCPUs    int        `json:"logical_cpus"`
	GoParallelism  int        `json:"go_parallelism"`
	Seed           uint64     `json:"seed"`
	Repeats        int        `json:"timing_repeats"`
	TimingWindowMS float64    `json:"timing_window_ms"`
	Digit          digitDemo  `json:"digit_demo"`
	Timing         []timing   `json:"timing"`
	Accuracy       []accuracy `json:"accuracy"`
}

func main() {
	seed := flag.Uint64("seed", 20261210, "reproducible experiment seed")
	trials := flag.Int("trials", 50_000, "valid and invalid trials per round count")
	repeats := flag.Int("repeats", 11, "timing windows per method and setting")
	window := flag.Duration("window", 40*time.Millisecond, "minimum time for a measurement window")
	path := flag.String("json", "", "write full results to this JSON file")
	flag.Parse()
	if *trials < 1 || *repeats < 1 || *window <= 0 || flag.NArg() != 0 {
		fmt.Fprintln(os.Stderr, "provide positive trials, repeats and window; see -help")
		os.Exit(2)
	}
	runtime.GOMAXPROCS(1)
	report := results{
		Method:   "exact versus randomized batch verification, binary Freivalds over F_65521",
		Platform: runtime.GOOS + "/" + runtime.GOARCH, GoVersion: runtime.Version(),
		CPUDescription: os.Getenv("PROCESSOR_IDENTIFIER"), LogicalCPUs: runtime.NumCPU(), GoParallelism: runtime.GOMAXPROCS(0),
		Seed: *seed, Repeats: *repeats, TimingWindowMS: float64(*window) / float64(time.Millisecond),
		Digit: runDigitDemo(), Timing: benchmark(*seed, *repeats, *window), Accuracy: missRates(*seed, *trials),
	}
	printResults(report)
	if *path != "" {
		data, err := json.MarshalIndent(report, "", "  ")
		if err == nil {
			err = os.WriteFile(*path, append(data, '\n'), 0644)
		}
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	}
}

func newRNG(seed, stream uint64) *rand.Rand {
	return rand.New(rand.NewPCG(seed, stream))
}

func printResults(report results) {
	fmt.Printf("CPU demo | %s | %s | parallelism %d | seed %d\n", report.Platform, report.GoVersion, report.GoParallelism, report.Seed)
	d := report.Digit
	fmt.Printf("Digit %d | A predicts %d (score %d), B predicts %d (score %d) | exact check: A=%t, B=%t\n\n",
		d.InputDigit, d.ExpectedPrediction, d.ModelAExpectedScore, d.ReplacementPrediction, d.ModelBExpectedScore,
		d.ExactAcceptsA, d.ExactAcceptsB)
	fmt.Println("VALID WORKLOAD  (median microseconds per batch)")
	fmt.Printf("%6s %7s %12s %12s %11s %10s\n", "batch", "rounds", "exact", "projection", "reduction", "speedup")
	for _, t := range report.Timing {
		fmt.Printf("%6d %7d %12.2f %12.2f %10.1f%% %9.2fx\n", t.Batch, t.Rounds, t.ExactMicros, t.ProjectionMicros, t.ReductionPercent, t.Speedup)
	}
	fmt.Println("\nINVALID WORKLOAD  (one modified entry, Wilson 95% interval)")
	fmt.Printf("%7s %15s %10s %23s %10s %12s\n", "rounds", "missed/invalid", "miss rate", "interval", "bound", "valid reject")
	for _, a := range report.Accuracy {
		fmt.Printf("%7d %7d/%-7d %9.4f%% [%9.4f%%, %9.4f%%] %9.4f%% %12d\n",
			a.Rounds, a.Missed, a.InvalidTrials, 100*a.MissRate, 100*a.WilsonLow, 100*a.WilsonHigh, 100*a.TheoreticalMax, a.ValidRejected)
	}
}
