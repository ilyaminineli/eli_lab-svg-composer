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

The standalone facade remains contract 1.1.0 and is not itself a HENKEI transaction adapter. The I1.1 capability manifest is published at `interchange/capabilities.json`; its source-pinned editable vector fixture is `interchange/fixtures/vector-tree-v1.json`. These files define stable feature IDs, source schema/version provenance and explicit limitations without adding a HENKEI runtime dependency. The adapter still lacks a transaction handshake, change subscription, typed definition export and complete loss report.

The HENKEI integration sequence begins with I0/I1 in [HENKEI's Cross-Project Integration Roadmap](https://github.com/ilyaminineli/eli_lab-henkei/blob/main/docs/CROSS_PROJECT_INTEGRATION.md). SVG Composer remains independent: it does not gain a HENKEI runtime dependency, and HENKEI-side translation remains responsible for mapping supported content into ELIHK and HENKEI commands. Contract tests must continue to run in this repository alone.


## C0.21 geometry contract note

Arc path segments expose editable endpoint, horizontal-radius, vertical-radius and rotation handles. Radius/rotation controls are local path-space controls; edits serialize back to the existing SVG `A` command and do not convert the arc to a path approximation. Path-handle coordinates must be finite. Text bounds remain explicitly conservative estimates and must not be treated as exact font metrics. This is a standalone SVG editing contract; HENKEI adoption must translate supported geometry into its existing ELIHK definition/instance and session contracts, not import this application's tree or project model.


## HENKEI contract alignment — inspected main baseline

The integration target is the current HENKEI implementation, not a newly invented vector interchange schema. The following contracts were inspected against HENKEI `main` at `222e819e99f7aecc451743d8d0e82741fdfb4a6f`:

- **Canonical project:** ELIHK project fields `assets[]`, `scenes[]`, `smartObjects[]`, `timeline` and `extensions`. HENKEI's project/session owns persistence and history.
- **Imported SVG source:** `createAsset({ name, mimeType: "image/svg+xml", data, intrinsic })` creates an asset with `kind: "vector"`, embedded `source` identity and provenance. `sanitizeSvg(source)` removes active elements and unsafe/external references. `createImageLayer(asset, options)` creates an `image` layer with `assetId`; the canonical image-layer renderer embeds the SVG data as an SVG image. This preserves the original SVG asset but does not make its nested path tree native-editable in HENKEI.
- **Existing editable vector preset:** a project `smartObjects[]` record with `type: "smart-object"`, `version: 1`, `kind: "vector-preset"`, `sourceLibrary: "henkei-presets"`, `rendererId: "henkei-vector-preset"`, `rendererVersion: 1`, `sourcePresetId` and `defaults`. Its placed `vector` layer references `smartObjectId` and `presetId`, with `instanceOverrides` for parameters, palette and editable elements. Resolution is routed through `resolveEditableDefinition(project, instance)`; the current `renderVectorLayer` consumes a flat `elements[]` collection, not SVG Composer's recursive `tree` / `definitions[]` model.
- **Mutation and history:** edits must produce a next project and commit through the existing project session's `commitProject(next)`; undo/redo remain owned by HENKEI's history/session. An SVG Composer adapter must not write directly into ELIHK or create another persistent store.
- **Evaluation and delivery:** imported/adapted content must enter HENKEI's canonical project-frame renderer and OUTPUT path. SVG remains explicit interchange; the standalone SVG Composer renderer is not a HENKEI rendering backend.

### Consequence for SVG Composer development

C0.21 is standalone vector-authoring completion. Its recursive SVG tree, arc editing, arbitrary SVG definitions and filter pipeline remain SVG Composer-owned source data. Do not label those structures as HENKEI-native editable objects merely because they can be serialized as SVG. Until HENKEI has a native editable path/tree contract and a matching resolver/renderer, the safe existing HENKEI route for a complete SVG composition is an embedded, sanitized vector asset placed by `assetId`; editability inside HENKEI is then asset-level, not path-node-level. Native preset mapping is limited to the existing `vector-preset` definition/instance contract and the element vocabulary its renderer actually supports.

The future I2 bridge should therefore be implemented as a selective adapter over these existing records and services, with explicit capability/loss reporting. It must extend HENKEI's existing `resolveEditableDefinition`, project session, native scene model and canonical renderer only when the feature is genuinely supported. It must not introduce a parallel `svgDocument`, scene graph, object registry, history stack or renderer.
