# AI feature and data policy

## Current position

VT has no approved AI product capability. Adding a model, agent, embedding store,
automated recommendation, document extraction, or AI decision requires a PRD/TRD
amendment, privacy/security review, evaluation plan, cost/latency budget, failure
mode, human-control design, and ADR.

## Prohibited autonomous decisions

AI must not independently:

- approve identity, KYC, licences, vehicle documents, or compliance;
- set or change listing, bid, offer, order, freight, payment, or refund amounts;
- assign a driver/vehicle when safety or legal constraints are involved;
- generate an official invoice, e-way bill, proof of delivery, or legal conclusion;
- disclose tenant, location, evidence, or personal data to another participant;
- execute a destructive database or production operation.

## Data handling

- Do not send secrets, session cookies, OTPs, database URLs, private evidence,
  precise driver location, or unnecessary PII to an external model.
- Define lawful purpose, retention, region, vendor terms, opt-out, and deletion
  before using user data.
- Use synthetic/redacted evaluation data wherever possible.
- Treat prompts, model outputs, tool calls, and retrieved documents as untrusted
  inputs subject to validation, authorization, and injection defenses.
- Never use production customer data for training without explicit approved policy.

## Required controls for a future feature

1. Narrow user-visible purpose and explicit non-goals.
2. Human confirmation for consequential actions.
3. Deterministic authorization outside the model.
4. Structured output validation and safe fallback.
5. Versioned prompts/models/tools and reproducible evaluations.
6. Quality, safety, hallucination, bias, privacy, latency, and cost thresholds.
7. Auditability without logging sensitive prompt content unnecessarily.
8. Kill switch and degradation path that preserves core VT workflows.

AI suggestions must be labelled as suggestions with provenance and freshness;
canonical database/API state remains authoritative.
