# scripts/

Backlog generator and verifiers (from the SRS package, doc 30 §1 / START_HERE).

- `data.py` — **the single source of the backlog.** User Stories (doc 04), Gaps (doc 05)
  and the UAT Plan (doc 06) are generated from it. Edit the data, regenerate, then run the
  verifiers. (To be imported from the SRS package in sprint S0.)
- Verifiers (must pass after every change to the documents or the backlog):
  - `verify_all.py` → "ALL CHECKS PASSED"
  - `check_roadmap.py` → "RESULT PASS"
  - `audit_gaps.py` → "0 findings"
  - `deep_audit.py` → "0 findings"

> Placeholder. The real scripts live in the SRS package under `srs-docs/` and are brought
> in during S0 (re-estimate every story; stand up the generator + verifiers).
