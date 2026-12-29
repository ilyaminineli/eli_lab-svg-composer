# SVG Composer Adapter Contract

Status: versioned adapter compatibility surface, C0.23 (contract 1.2.0; capability schema 1). This document describes the stable boundary offered by the standalone editor; it is not an implementation of the HENKEI adapter.

## Ownership

- SVG Composer owns its standalone project document, editable SVG trees, generator registry, pipeline descriptors, UI state and local recovery.
- A future HENKEI adapter must translate concepts into HENKEI's canonical project/definition/instance and command/history APIs.
- HENKEI must remain the source of truth after integration. Do not mirror an independent long-lived project store.
- SVG is an interchange and delivery representation, not a replacement for the canonical project model.

## Runtime facade

The browser runtime exposes `globalThis.SVGComposerAdapter`:

- `contractVersion`, `capabilitySchemaVersion`, `projectSchemaVersion`, `format`: explicit contract, capability-manifest, project-schema and project-format identifiers.
- `getProject()`: returns a deep clone; callers cannot mutate the live document through this method.
- `replaceProject(document)`: validates and replaces the active standalone project.
- `getCapabilities()`: legacy string capability names retained for existing clients.\n- `getCapabilityManifest()`: returns a detached, versioned manifest of stable feature IDs, feature versions, implementation status, scope and limitations.
- `getTemplateProject()`: returns a reusable template copy with a fresh identity and reset provenance.
- `getExportSvg()`: returns a clean, serialized SVG snapshot without editor overlays.
- `getSelection()`: returns active layer and selected object IDs.
- `dispatch(command, args)`: routes supported edit/history commands through the editor's existing history path.
- `exportSvg()`: invokes the standalone SVG delivery action.

Supported dispatch commands: `undo`, `redo`, `duplicate`, `delete`, `group`, `ungroup`, `nudge` (`{dx,dy}`), and `regenerate-subtree` (`{layerId, nodeId, seed?, context?}`). Regeneration dispatch returns an applied result and commits through the existing standalone history path.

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


## Contract 1.1.0 — inspection and preflight (retained)

The adapter continues to expose:

- `validateProject(document)`: returns `{ valid, errors }`; does not replace or mutate the active project.
- `getDocumentInfo()`: returns document identity, dimensions, viewBox, palette and aggregate layer/definition/pipeline counts.
- `getLayerSummaries()`: returns ordered, detached layer summaries (identity, name, kind, index, visibility, lock and opacity). It does not expose editable tree references.

`dispatch("undo")` and `dispatch("redo")` do not require an active editable layer. `dispatch("nudge", { dx, dy })` requires finite numeric deltas, uses document-space translation and returns `false` when there is no unlocked selected object to change. Existing names and result behavior remain compatible.

## Contract 1.2.0 — regeneration and compatibility

The 1.2.0 facade adds explicit version fields: `contractVersion: "1.2.0"`, `capabilitySchemaVersion: 1` and `projectSchemaVersion: 1`. The structured capability manifest is returned by `getCapabilityManifest()`; its feature IDs and per-feature versions are stable identifiers. The older `getCapabilities()` string list remains available for clients that already consume it.

`inspectSubtreeRegeneration({ layerId, nodeId, context })` is a non-mutating preflight. Its report includes `supported`, `status`, `reasonCode`, generator/scene source provenance, the selected tree path and the promises that can be made about identity and sibling preservation. Important reason codes include:

- `ready`: the selected source path can be mapped safely.
- `unsupported-source`, `unknown-generator`, `unsupported-scene-slot`: no usable procedural source exists.
- `layer-locked`, `node-locked`, `slot-locked`: edit is blocked by the source's lock state.
- `node-not-found`, `topology-mismatch`, `unmappable-subtree`: selected identity cannot be mapped safely.

`dispatch("regenerate-subtree", { layerId, nodeId, seed?, context? })` uses that preflight, applies the existing engine operation, and commits through the editor's existing undo/redo history. It does not return a mutable tree reference. Imported SVG layers and non-semantic scene extras are explicitly unsupported. If ancestor sibling topology changes between source and generated output, the operation is rejected without changing the project. The selected node identity is retained when supported; descendant IDs/editor state are transferred only where child structure and tag order are compatible.

`getCompatibilityReport(document?)` returns validation and three explicit semantic buckets:

- `preserved`: semantics retained as source extensions but not translated into another renderer's model, such as standalone SVG filter stages and scene grammar metadata.
- `lossy`: semantics whose content remains available but whose geometric equivalence is approximate, such as font-dependent text metrics.
- `rejected`: active or external SVG content excluded by the safe import boundary.

The report states that it does not establish HENKEI-native editability or add a HENKEI runtime dependency. It is a source-side compatibility description, not a completed HENKEI conversion result.

## Contract evolution and portable fixtures

The versioned capability manifest is published at `interchange/capabilities.json`. Portable fixtures cover the baseline editable vector tree, nested groups/paths/transforms and local definitions, seeded generator output and selective-regeneration compatibility, and ordered preset-stage descriptors. Each fixture declares source revision, project and adapter schema versions, stable source identities, and `preserved`/`lossy`/`rejected` buckets. Tests validate the fixtures using this repository's own engine/object model and Chromium acceptance suite; they do not import HENKEI code.

The adapter still does not provide a transaction handshake, change subscription, typed definition export or a native HENKEI lossless mapping. A future host must use its own project/session and history APIs.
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
