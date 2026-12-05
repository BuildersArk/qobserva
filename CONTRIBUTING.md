# Contributing to QObserva

Thanks for your interest in QObserva. Bug reports, SDK compatibility reports, documentation fixes and code
are all welcome.

## Licence

QObserva is source-available under the [QObserva Community License](LICENSE). Contributions are accepted under
the [Contributor License Agreement](CLA.md), so please read both before you open a pull request.

## Before you start

- **Bugs and SDK breakage:** open an issue with the bug report template. Include the SDK name and version
  (`pip show qiskit`, `pip show amazon-braket-sdk`, ...), the QObserva versions (`pip show qobserva qobserva-agent`)
  and a minimal script that reproduces it.
- **New features:** open an issue first so we can agree on the approach before you write code.
- **Security problems:** please do not open a public issue; see [SECURITY.md](SECURITY.md).
- By submitting a pull request you agree to the [Contributor License Agreement](CLA.md).

## Repository layout

| Path | What it is |
|---|---|
| `packages/qobserva_agent` | The `@observe_run` decorator and the SDK adapters (Qiskit, Braket, Cirq, PennyLane, pyQuil, D-Wave) |
| `packages/qobserva_collector` | FastAPI + SQLite service that stores runs and computes analysis |
| `packages/qobserva_local` | `qobserva up` / `qobserva down`; bundles the built dashboard |
| `packages/qobserva_ui_react` | The React + Vite dashboard |
| `packages/qobserva` | Meta package and the `qobserva` CLI |
| `tests/` | pytest suite (SDK tests skip when that SDK is not installed) |

## Development setup

Python 3.10 or newer (pyQuil needs 3.11 or 3.12):

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -e packages/qobserva_agent -e packages/qobserva_collector -e packages/qobserva_local -e packages/qobserva
pip install -r tests/requirements.txt
pytest tests -q
```

Install an SDK (for example `pip install qiskit qiskit-aer`) to run its adapter tests. The pyQuil tests need the
Rigetti QVM and quilc servers:

```bash
docker run -d -p 5000:5000 rigetti/qvm -S
docker run -d -p 5555:5555 rigetti/quilc -R
```

Dashboard (Node 22):

```bash
cd packages/qobserva_ui_react
npm ci
npm run lint
npm run build
npm run dev        # http://localhost:3000, proxies /api to a collector on 127.0.0.1:8080
```

## Pull requests

- Keep each pull request focused on one change, and add or update tests for it.
- Run `pytest tests -q` (and `npm run lint && npm run build` if you touched the dashboard) before you push.
- Describe what changed and how you verified it. Results from real SDK runs are much more useful than
  descriptions of expected behaviour; please never paste invented output.
- CI runs the suite on Python 3.10 to 3.14, the SDK adapter tests, the pyQuil tests and the dashboard build.

## Questions

Open a GitHub issue, or write to support@qobserva.com.
