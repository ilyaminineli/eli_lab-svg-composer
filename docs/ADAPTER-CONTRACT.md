# SVG Composer Adapter Contract

Status: adapter inspection and validation, C0.20 (contract 1.1.0). This document describes the stable boundary offered by the standalone editor; it is not an implementation of the HENKEI adapter.

## Ownership

- SVG Composer owns its standalone project document, editable SVG trees, generator registry, pipeline descriptors, UI state and local recovery.
- A future HENKEI adapter must translate concepts into HENKEI's canonical project/definition/instance and command/history APIs.
- HENKEI must remain the source of truth after integration. Do not mirror an independent long-lived project store.
- SVG is an interchange and delivery representation, not a replacement for the canonical project model.

## Runtime facade

The browser runtime exposes `globalThis.SVGComposerAdapter`:

- `contractVersion`, `format`: contract and project-format identifiers.
- `getProject()`: returns a deep clone; callers cannot mutate the live document through this method.
- `replaceProject(document)`: validates and replaces the active standalone project.
- `getCapabilities()`: returns supported capability identifiers.
- `getTemplateProject()`: returns a reusable template copy with a fresh identity and reset provenance.
- `getExportSvg()`: returns a clean, serialized SVG snapshot without editor overlays.
- `getSelection()`: returns active layer and selected object IDs.
- `dispatch(command, args)`: routes supported edit/history commands through the editor's existing history path.
- `exportSvg()`: invokes the standalone SVG delivery action.

Supported dispatch commands: `undo`, `redo`, `duplicate`, `delete`, `group`, `ungroup`, `nudge` (`{dx,dy}`).

## Translation requirements for a future adapter

1. Map project metadata and artboard settings without discarding unknown HENKEI metadata.
2. Map editable SVG tree nodes to canonical definitions/instances; preserve stable source IDs and parent relationships.
3. Map layer ordering, visibility, lock state, opacity and transforms to native HENKEI layer/instance state.
4. Translate pipeline stages into typed process descriptors. Do not assume SVG filters are a universal physical-media backend.
5. Dispatch edits through HENKEI commands and history; do not write directly into HENKEI's persisted state.
6. Treat SVG import/export as explicit boundary operations with security filtering and round-trip limitations.
7. Keep unsupported or lossy conversions explicit. Never silently flatten editable geometry or discard unsupported operators.

## Non-goals

- No HENKEI dependency in this repository.
- No direct HENKEI filesystem, storage or API access.
- No duplicate HENKEI document model.
- No claim that SVG rendering matches HENKEI's canonical renderer.


## Export boundary

Both delivery methods serialize the evaluated artboard through a clean export snapshot. Selection overlays, path-editing controls, and editor-only data attributes are excluded. PNG rasterization is browser-backed and remains an explicit output operation; it is not persisted project state.


## Contract 1.1.0 — inspection and preflight

The adapter additionally exposes:

- `validateProject(document)`: returns `{ valid, errors }`; does not replace or mutate the active project.
- `getDocumentInfo()`: returns document identity, dimensions, viewBox, palette and aggregate layer/definition/pipeline counts.
- `getLayerSummaries()`: returns ordered, detached layer summaries (identity, name, kind, index, visibility, lock and opacity). It does not expose editable tree references.

`dispatch("undo")` and `dispatch("redo")` do not require an active editable layer. `dispatch("nudge", { dx, dy })` requires finite numeric deltas, uses document-space translation and returns `false` when there is no unlocked selected object to change. Other supported command names and ownership rules are unchanged.

Host adapters should treat these inspection results as snapshots, not subscriptions. The host must still route edits through `dispatch` or a future explicitly versioned command surface; it must not mutate returned objects and expect the live editor to change.


## Contract evolution and companion milestone

C0.19 verifies the current facade at smoke-test level. C0.23 will add explicit capability identifiers, contract/schema version reporting and portable fixtures; until then, consumers must treat the current facade as a foundation contract rather than a stable cross-version interchange guarantee.

The HENKEI integration sequence begins with I0/I1 in [HENKEI's Cross-Project Integration Roadmap](https://github.com/ilyaminineli/eli_lab-henkei/blob/main/docs/CROSS_PROJECT_INTEGRATION.md). SVG Composer remains independent: it does not gain a HENKEI runtime dependency, and HENKEI-side translation remains responsible for mapping supported content into ELIHK and HENKEI commands. Contract tests must continue to run in this repository alone.


## C0.21 geometry contract note

Arc path segments expose editable endpoint, horizontal-radius, vertical-radius and rotation handles. Radius/rotation controls are local path-space controls; edits serialize back to the existing SVG `A` command and do not convert the arc to a path approximation. Path-handle coordinates must be finite. Text bounds remain explicitly conservative estimates and must not be treated as exact font metrics. This is a standalone SVG editing contract; HENKEI adoption must translate supported geometry into its existing ELIHK definition/instance and session contracts, not import this application's tree or project model.
