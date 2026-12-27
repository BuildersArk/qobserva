# QObserva

Quantum program observability and benchmarking. Local-first, security-first observability for quantum computing.

> ⚠️ **Beta:** QObserva is currently in beta. APIs may change.

## Quick Start

### Prerequisites

- **Python 3.10+** (see [Python Version Compatibility](#python-version-compatibility) for SDK-specific requirements)
- No Node.js needed: the dashboard is prebuilt and included

**Recommendation:** For best compatibility with all SDKs, use **Python 3.12**.

### Installation

**From PyPI (recommended):**

```bash
pip install qobserva
```

For SDK adapters, install the agent with extras:

```bash
pip install qobserva-agent[qiskit]      # Qiskit
pip install qobserva-agent[all-sdks]    # All supported SDKs
```

**From source (development):**

```bash
git clone https://github.com/BuildersArk/qobserva.git
cd qobserva
pip install -e packages/qobserva_agent
pip install -e packages/qobserva_collector
pip install -e packages/qobserva_local
pip install -e packages/qobserva
# One-time: cd packages/qobserva_ui_react && npm install
```

### Start QObserva

```bash
qobserva up
```

Dashboard opens at **http://localhost:3000**

### Stop QObserva

```bash
qobserva down
```

## What is QObserva?

QObserva provides standardized telemetry, metrics, and visualizations for quantum program executions across all major Python quantum SDKs.

### Features

- **Decorator-first instrumentation**: `@observe_run()` decorator with a simple API
- **Multi-SDK support**: Qiskit, Braket, Cirq, PennyLane, pyQuil, D-Wave (all tested)
- **Dashboard** with a dark and a light theme
  - Home with recent runs, runs over time and the most used backends
  - Run Details in tabs: Results, Statistics, Circuit, Execution and Details, with a drawn circuit diagram
  - Compare two runs side by side: outcomes, circuits, gates and setup
  - Run Analytics per backend, and Algorithm Analytics across SDKs
  - Reports: summary, benchmark, reliability or one run, saved as PDF or CSV
  - Search and filter
- **Local-first**: Everything runs locally, no cloud required
- **Standardized schema**: Common event format across all SDKs, recorded through the open-source [OpenQLogbook](https://github.com/openqlogbook/spec) format
- **One-command setup**: `qobserva up` starts collector and dashboard
- **Energy metrics**: D-Wave optimization metrics (energy, approximation ratio)
- **Comprehensive metrics**: Entropy, top-K dominance, shot efficiency, runtime analysis

## Usage

### Instrument Your Code

**Always include the `sdk` tag for reliable adapter selection.**

```python
from qobserva import observe_run

@observe_run(
    project="my_project",
    tags={
        "sdk": "qiskit",       # Required
        "algorithm": "vqe"     # Optional but recommended
    },
    benchmark_id="vqe_h2_ground_state",
    benchmark_params={"energy": -1.137, "convergence_iterations": 10}
)
def my_quantum_algorithm():
    # Your quantum code here
    return execute_quantum_circuit()
```

**Supported SDK values:** `"qiskit"`, `"braket"`, `"cirq"`, `"pennylane"`, `"pyquil"`, `"dwave"`

Add an `"algorithm"` tag (e.g. `"vqe"`, `"grover"`, `"qaoa"`) to enable algorithm-specific dashboards and cross-SDK comparison.

### View Dashboard

Open http://localhost:3000 for:

- **Home**: all runs at a glance, runs over time and the most used backends
- **Search Runs**: find runs by project, backend, SDK, algorithm or job ID
- **Compare**: two runs side by side, with outcomes, circuits, gates and setup
- **Run Analytics**: backends by results and median runtime
- **Algorithm Analytics**: the same algorithm across SDKs (add an `algorithm` tag, or name runs in the dashboard)
- **Reports**: summary, benchmark, reliability or single-run reports, as PDF or CSV
- **Settings**: theme, where your data is stored, and the installed versions

## Architecture

- **qobserva-agent**: Telemetry agent with decorators and adapters for all major quantum SDKs
- **qobserva-collector**: FastAPI service for ingestion, validation, and storage
- **qobserva-local**: One-command orchestrator for the local stack (includes React dashboard)
- **qobserva**: This meta-package and CLI (`qobserva up` / `qobserva down`)

The React dashboard is part of the local stack and runs automatically when you run `qobserva up`.

## SDK Support

```bash
pip install qobserva-agent[all-sdks]

# Or individual SDKs
pip install qobserva-agent[qiskit]
pip install qobserva-agent[braket]
pip install qobserva-agent[cirq]
pip install qobserva-agent[pennylane]
pip install qobserva-agent[pyquil]
pip install qobserva-agent[dwave]
```

### Python Version Compatibility

QObserva 0.2.0 was tested with all six SDKs on Python 3.12 (December 2026). The SDKs were last checked on 3.13 and 3.14 in September 2026:

| SDK | 3.12 | 3.13 | 3.14 |
|-----|------|------|------|
| Qiskit | ✅ | ✅ | ✅ |
| Braket | ✅ | ✅ | ✅ |
| Cirq | ✅ | ✅ | ✅ |
| PennyLane | ✅ | ✅ | ✅ |
| pyQuil | ✅ | ❌ | ❌ |
| D-Wave | ✅ | ✅ | ✅ |

**Recommendations:** Use **Python 3.12** for all 6 SDKs. pyQuil itself supports only Python 3.11–3.12; every other SDK also runs on 3.13 and 3.14.

## Project, Provider, and Backend

- **Project**: From `@observe_run(project="...")` — user-defined, for grouping runs.
- **Provider**: Extracted from the result (e.g. `ibm`, `aws_braket`, `local_sim`), or `unknown` when the result doesn't say.
- **Backend**: Extracted from the result (e.g. `ibm_brisbane`, `aer_simulator`), or `unknown`.
- When the SDK result doesn't identify its backend (e.g. Qiskit V2 primitives), pass it: `@observe_run(..., backend=AerSimulator())` or `backend="statevector_sampler", provider="local_sim"`.

Filter by these in the dashboard to compare providers and backends. Always set `tags={"sdk": "..."}` so adapter selection is correct.

## Documentation

- [Getting Started](https://github.com/BuildersArk/qobserva/blob/main/docs/GETTING_STARTED.md)
- [Testing Guide](https://github.com/BuildersArk/qobserva/blob/main/docs/TESTING_GUIDE.md)
- [API Reference](https://github.com/BuildersArk/qobserva/blob/main/docs/API_REFERENCE.md)
- [SDK Compatibility](https://github.com/BuildersArk/qobserva/blob/main/docs/SDK_COMPATIBILITY.md)
- [Troubleshooting](https://github.com/BuildersArk/qobserva/blob/main/docs/TROUBLESHOOTING.md)

## Links

- **Website**: [qobserva.com](https://qobserva.com)
- **Documentation**: [qobserva.com/docs.html](https://qobserva.com/docs.html)
- **GitHub**: [github.com/BuildersArk/qobserva](https://github.com/BuildersArk/qobserva)
- **Issues**: [github.com/BuildersArk/qobserva/issues](https://github.com/BuildersArk/qobserva/issues)

## Reporting Issues / Getting Help

If you encounter bugs, have questions, or would like to request features for the `qobserva` CLI / meta-package, please open an issue on GitHub:

- [https://github.com/BuildersArk/qobserva/issues](https://github.com/BuildersArk/qobserva/issues)

## License

The `qobserva` meta-package and CLI are provided under the
**QObserva Community License v2.0** (source-available): free for one person, including at work.
For team use, contact support@qobserva.com. See the `LICENSE` file in this
package for full terms. Commercial hosting, distribution of modified versions, or
commercial products based on QObserva require a separate license from BuildersArk LLC.
