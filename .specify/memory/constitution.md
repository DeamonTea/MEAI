<!--
Sync Impact Report
Version change: unversioned template → 1.0.0 (initial adoption)
Modified principles: five template placeholders defined as project principles
Added sections: Engineering Constraints; Development Workflow
Removed sections: none
Follow-up TODOs: confirm the original ratification date
-->
# MEAI Constitution

## Core Principles

### I. Requirements Traceability
Every change MUST trace to an approved requirement, defect, or maintenance need. For
feature work, specifications and acceptance criteria MUST be written before implementation
and kept consistent with the plan and task list. This keeps changes reviewable and scoped.

### II. Correctness and Verification
Changes MUST be checked against their stated acceptance criteria using the smallest
reliable verification method available. Regressions and known failures MUST be reported;
verification results MUST not be claimed unless the checks were run. Tests are required
when the feature specification or task plan calls for them.

### III. Security and Privacy
Changes MUST protect credentials and sensitive data, validate untrusted input at system
boundaries, and apply least privilege to access. Secrets MUST NOT be committed or exposed
in logs. Security-sensitive exceptions require explicit justification and review.

### IV. Maintainable Interfaces
Public interfaces and persisted data formats MUST have explicit, stable contracts. Breaking
changes MUST be documented with their migration impact. Code and documentation MUST use
clear names and preserve a single source of truth for behavior and constraints.

### V. Simplicity and Focus
Implementations MUST meet specified needs with the least complexity that preserves
correctness, security, and maintainability. New dependencies and abstractions MUST have a
documented need. Unrequested behavior MUST NOT be added to feature work.

## Engineering Constraints

Technology choices MUST follow the feature plan and existing project conventions. When a
choice is unspecified, prefer supported tools already present in the project and record
material decisions in the plan. Requirements involving legal, regulatory, or performance
constraints MUST be documented in the feature artifacts before implementation.

## Development Workflow

Feature work MUST keep the specification, plan, tasks, and implementation aligned. Tasks
MUST be actionable and traceable to the feature intent. Review MUST consider acceptance
criteria, security, interface compatibility, and any affected documentation. Any deviation
from this constitution MUST be recorded with its rationale and scope in the relevant review
or feature artifact.

## Governance

This constitution governs project specifications, plans, tasks, implementation, and review.
Amendments MUST update this document, explain the change and its impact, and follow semantic
versioning: MAJOR for incompatible principle changes, MINOR for new or materially expanded
principles, and PATCH for clarifications that do not change obligations. The ratification
date records the original adoption date; the last-amended date changes whenever the text is
amended. Reviewers MUST check changes against the current constitution, and any exception
MUST be explicitly justified in the relevant feature or review record.

**Version**: 1.0.0 | **Ratified**: TODO(RATIFICATION_DATE): original adoption date unknown | **Last Amended**: 2026-11-27
