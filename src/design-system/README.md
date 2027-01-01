# Econ System Design System

This directory contains presentation primitives and semantic visual tokens shared by feature modules.

## Principles

- Reuse semantic tokens for brand, neutral, success, warning, danger and informational states.
- Keep business rules, API calls, permission checks, validation and navigation inside their existing feature modules.
- Standardize visual primitives without forcing different workflows into one generic page or data model.
- Preserve RTL behavior; numeric identifiers, amounts and dates may require explicit LTR treatment.
- Prefer incremental adoption. Do not replace feature-specific controls until their behavior and accessibility have been checked.

## Button

Import `Button` from `src/design-system/components/Button`. It supports semantic variants, sizes, loading and disabled states. Its default type is `button` to prevent accidental form submission; submit actions must explicitly pass `type="submit"`.

The component is intentionally behavior-agnostic. Callers retain ownership of click handlers, permissions, confirmation flows and business logic.


## Semantic status controls

Use `StatusBadge` for read-only states and `StatusSelect` for editable status fields in dense tables. Each feature owns its status values, labels, permissions and change handlers; the shared component only renders the selected semantic color and control.

## Responsive tables

Use `TableContainer` as the horizontal-scroll boundary for data tables and provide a descriptive Persian `aria-label`. Set a deliberate minimum table width when columns would otherwise become unreadable on narrow screens. Keep sorting, pagination, row actions and business rules in the feature.

## Tokens and page structure

Treat `tokens.css` as the source of truth for semantic colors, typography, spacing, elevation and motion. Prefer the `--ds-*` variables in shared styles. The global page-shell rules intentionally target only a direct `section` child of `.app-main`; nested sections are content groups and must not inherit page-level width or padding.
