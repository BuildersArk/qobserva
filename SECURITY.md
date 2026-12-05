# Security Policy

## Supported versions

Security fixes go into the latest release on PyPI (`qobserva` and its packages `qobserva-agent`,
`qobserva-collector` and `qobserva-local`). Please upgrade before reporting:

```bash
pip install --upgrade qobserva qobserva-agent
```

## Reporting a vulnerability

Please **do not open a public GitHub issue** for security problems. Email **support@qobserva.com** with:

- a description of the problem and its impact,
- the affected versions,
- steps to reproduce it.

You will get a reply within a few working days. Once a fix is released, we are happy to credit you in the
changelog if you wish.

## Design notes

QObserva is local-first: by default the collector and the dashboard listen on 127.0.0.1 only and nothing is
sent to any external service. Setting `QOBSERVA_LOCAL_TOKEN` makes the collector require a bearer token.
