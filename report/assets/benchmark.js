window.benchmarkData = {
  "method": "exact versus randomized batch verification, binary Freivalds over F_65521",
  "platform": "windows/amd64",
  "go_version": "go1.26.0",
  "cpu_description": "Intel64 Family 6 Model 186 Stepping 2, GenuineIntel",
  "logical_cpus": 20,
  "go_parallelism": 1,
  "seed": 20261210,
  "timing_repeats": 11,
  "timing_window_ms": 40,
  "digit_demo": {
    "input_digit": 7,
    "model_a_prediction": 7,
    "model_b_prediction": 7,
    "model_a_score_for_digit": 7,
    "model_b_score_for_digit": 8,
    "exact_accepts_model_a": true,
    "exact_accepts_model_b": false
  },
  "timing": [
    {
      "batch": 8,
      "features": 128,
      "outputs": 64,
      "rounds": 1,
      "exact_us_per_batch": 27.196842105263155,
      "projection_us_per_batch": 4.628210694698355,
      "reduction_percent": 82.98254379392563,
      "speedup": 5.876318927402616
    },
    {
      "batch": 8,
      "features": 128,
      "outputs": 64,
      "rounds": 4,
      "exact_us_per_batch": 27.34796195652174,
      "projection_us_per_batch": 18.631774475524473,
      "reduction_percent": 31.871433399148398,
      "speedup": 1.467813062703568
    },
    {
      "batch": 8,
      "features": 128,
      "outputs": 64,
      "rounds": 8,
      "exact_us_per_batch": 27.19388440860215,
      "projection_us_per_batch": 36.98180147058824,
      "reduction_percent": -35.9930818080918,
      "speedup": 0.7353315232690745
    },
    {
      "batch": 8,
      "features": 128,
      "outputs": 64,
      "rounds": 16,
      "exact_us_per_batch": 27.782083333333333,
      "projection_us_per_batch": 74.62555147058823,
      "reduction_percent": -168.61035068976076,
      "speedup": 0.37228647274094767
    },
    {
      "batch": 32,
      "features": 128,
      "outputs": 64,
      "rounds": 1,
      "exact_us_per_batch": 111.09510869565217,
      "projection_us_per_batch": 5.713597972972973,
      "reduction_percent": 94.85702112356222,
      "speedup": 19.443984197202052
    },
    {
      "batch": 32,
      "features": 128,
      "outputs": 64,
      "rounds": 4,
      "exact_us_per_batch": 108.13229166666667,
      "projection_us_per_batch": 22.747159090909093,
      "reduction_percent": 78.96358364342218,
      "speedup": 4.75366137962616
    },
    {
      "batch": 32,
      "features": 128,
      "outputs": 64,
      "rounds": 8,
      "exact_us_per_batch": 103.25775,
      "projection_us_per_batch": 44.66282894736842,
      "reduction_percent": 56.74626945932057,
      "speedup": 2.311939311360707
    },
    {
      "batch": 32,
      "features": 128,
      "outputs": 64,
      "rounds": 16,
      "exact_us_per_batch": 103.568,
      "projection_us_per_batch": 89.5515625,
      "reduction_percent": 13.533560076471495,
      "speedup": 1.156518067454155
    },
    {
      "batch": 128,
      "features": 128,
      "outputs": 64,
      "rounds": 1,
      "exact_us_per_batch": 419.1239583333333,
      "projection_us_per_batch": 10.988011853448276,
      "reduction_percent": 97.37833840443227,
      "speedup": 38.143748288895694
    },
    {
      "batch": 128,
      "features": 128,
      "outputs": 64,
      "rounds": 4,
      "exact_us_per_batch": 424.08214285714286,
      "projection_us_per_batch": 43.421120689655176,
      "reduction_percent": 89.76115325273621,
      "speedup": 9.76672495139394
    },
    {
      "batch": 128,
      "features": 128,
      "outputs": 64,
      "rounds": 8,
      "exact_us_per_batch": 415.08214285714286,
      "projection_us_per_batch": 86.50668103448275,
      "reduction_percent": 79.15914174504601,
      "speedup": 4.798266884053561
    },
    {
      "batch": 128,
      "features": 128,
      "outputs": 64,
      "rounds": 16,
      "exact_us_per_batch": 434.30625,
      "projection_us_per_batch": 172.58,
      "reduction_percent": 60.263063218638926,
      "speedup": 2.516550295515123
    }
  ],
  "accuracy": [
    {
      "rounds": 1,
      "invalid_trials": 50000,
      "invalid_accepted": 24859,
      "miss_rate": 0.49718,
      "wilson_95_low": 0.4927978419824125,
      "wilson_95_high": 0.5015625913008536,
      "theoretical_max": 0.5,
      "valid_trials": 50000,
      "valid_rejected": 0,
      "exact_invalid_accepted": 0,
      "exact_valid_rejected": 0
    },
    {
      "rounds": 2,
      "invalid_trials": 50000,
      "invalid_accepted": 12543,
      "miss_rate": 0.25086,
      "wilson_95_low": 0.2470794414175437,
      "wilson_95_high": 0.2546788380834972,
      "theoretical_max": 0.25,
      "valid_trials": 50000,
      "valid_rejected": 0,
      "exact_invalid_accepted": 0,
      "exact_valid_rejected": 0
    },
    {
      "rounds": 4,
      "invalid_trials": 50000,
      "invalid_accepted": 3189,
      "miss_rate": 0.06378,
      "wilson_95_low": 0.06167145606897618,
      "wilson_95_high": 0.06595556762831888,
      "theoretical_max": 0.0625,
      "valid_trials": 50000,
      "valid_rejected": 0,
      "exact_invalid_accepted": 0,
      "exact_valid_rejected": 0
    },
    {
      "rounds": 8,
      "invalid_trials": 50000,
      "invalid_accepted": 197,
      "miss_rate": 0.00394,
      "wilson_95_low": 0.0034277059930969698,
      "wilson_95_high": 0.004528511913647767,
      "theoretical_max": 0.00390625,
      "valid_trials": 50000,
      "valid_rejected": 0,
      "exact_invalid_accepted": 0,
      "exact_valid_rejected": 0
    },
    {
      "rounds": 16,
      "invalid_trials": 50000,
      "invalid_accepted": 1,
      "miss_rate": 0.00002,
      "wilson_95_low": 0.000003530499822832098,
      "wilson_95_high": 0.00011328970139120264,
      "theoretical_max": 0.0000152587890625,
      "valid_trials": 50000,
      "valid_rejected": 0,
      "exact_invalid_accepted": 0,
      "exact_valid_rejected": 0
    }
  ]
};
