# ELI LAB — SVG Composer

A browser-native procedural vector composition workflow. Visual direction: UNFIXED. Integration destination: HENKEI / SCENE.

SVG Composer is developed in this repository as an independently testable workflow implementation. It is not intended to become a competing HENKEI project system. Its application shell is a development and authoring surface; the integration target is a native HENKEI SCENE workflow using ELIHK, the shared scene graph, command history and canonical renderer.

## Run

Open index.html in a modern browser. The application uses ordered classic scripts and can run directly from the filesystem. No Node.js, npm, server, framework or remote rendering service is required at runtime. Node.js 20+ is only needed for development tests.

## Current foundation

- Five deterministic procedural generators: Geometry Field, Orbital System, Modular Grid, Organic Contours and Type Specimen.
- Editable layer tree using native SVG element descriptors.
- Seeded variation with density and complexity controls.
- Four restrained palettes.
- Ordered, versioned preset stages: Halation, Optical Softness, Print Grain, Micro Displacement, Ink Registration, Contour Edge and Contrast Map.
- SVG-native filter primitives for optical and print treatments.
- Per-stage intensity, enable/bypass, reorder and removal.
- SVG and PNG export.
- SVG import with an allowlisted element vocabulary and removal of scripts, event handlers and external references.
- Project JSON export/open and localStorage save/restore.
- Undo/redo snapshots for project edits.
- Plain HTML, CSS and JavaScript; no framework or build step.

## Architecture

The engine contains the project model, seeded generator registry, versioned preset registry, pipeline evaluator and native SVG renderer. The UI adapter owns interface interactions, history snapshots, local persistence and export. Source layer trees remain distinct from the evaluated filter stack. The visible SVG is an evaluated result, not the authoritative project representation.

## HENKEI integration direction

When integrated, generator and preset definitions should adapt to HENKEI's editable-definition and instance model, use the canonical ELIHK project as the source of truth, dispatch changes through HENKEI command/history APIs and render through HENKEI's canonical frame renderer. SVG remains interchange and delivery format, not a replacement project format.

This repository is currently a development foundation. It does not yet implement the HENKEI adapter or claim renderer parity.

## HENKEI integration boundary

SVG Composer remains an independently testable authoring workflow, not a competing project system. Its most reusable contribution to HENKEI is the separation between editable SVG source trees and an ordered, versioned stage pipeline. Keep geometry editable until an operation genuinely needs raster samples.

The next integration should adapt:
- generator definitions and editable SVG element descriptors into HENKEI SCENE definitions/instances;
- stage descriptors into the shared HENKEI render-effect/process descriptor model;
- SVG-native morphology, compositing, turbulence, displacement and per-plate registration into vector-native or hybrid MATERIAL operators;
- explicit geometry-to-mask/coverage conversion for physical print/film operations.

Do not make SVG filters the universal physical-media backend. Use them where their semantics are appropriate; use typed raster fields for radiance, negative density, paper reflectance, ink coverage, registration and defects. HENKEI owns ELIHK persistence, command history, MATERIAL authoring and canonical preview/OUTPUT evaluation. The workflow app shell and private local project store are not embedded.

Detailed integration target and acceptance contracts: [HENKEI HYBRID MATERIAL GRAPH](https://github.com/ilyaminineli/eli_lab-henkei/blob/main/docs/HYBRID_MATERIAL_GRAPH.md).



## Scene builder

The Scene Builder generates complete editable environments, not only abstract patterns. Initial scene families are Station / Crossing, Street Corner, Interior / Room, Landscape and Editorial Environment. Each scene is assembled from semantic, independent vector groups (for example paper, architecture, tracks, train, signals, figure and annotation). A scene recipe records family, seed, generator version and variation slots. The station acceptance scene is inspired by HENKEI's Paths Crossing / Station fixture but is authored as a standalone SVG Composer composition; it does not import HENKEI project files or its renderer.


Scene recipes use the versioned `.eliscene` JSON interchange format. A recipe preserves family, seed, document dimensions, palette, parameter snapshot, semantic slots and each assembly's editable source tree, bounds and transform. It can be exported separately from the working project and reopened as a reusable scene template. Recipe import validates family, slot identity, assembly uniqueness and editable group structure before replacing the current scene.


## Scene grammar and constraint composition

Each scene family now carries a versioned semantic role graph. Roles describe what an assembly represents and which other roles it depends on; the graph is validated for duplicate roles, unknown dependencies and cycles. The street-corner family separates road geometry from street furniture so every editable assembly has one stable variation-slot identity.

The deterministic scene solver evaluates typed relationships against editable layer bounds and transforms:

- **Gap** keeps a source assembly before or after another assembly with a minimum clearance.
- **Anchor** aligns a named source anchor to a named target anchor. Family grammars can define semantic points such as a tabletop surface.
- **Contain** keeps one assembly inside another assembly's usable bounds.
- **Frame** keeps an assembly inside the document's safe frame.

The solver changes layer transforms rather than baking geometry, and records each rule as **satisfied**, **adjusted**, **locked**, **unsatisfied** or **missing**. A locked source assembly is not silently moved to satisfy a relationship. The Scene Builder exposes these results under COMPOSITION GRAMMAR, and .eliscene recipes preserve the role graph, constraints and evaluation results. Constraint geometry currently uses axis-aligned layer bounds; rotation-aware polygon solving is not part of this milestone.


Grammar evaluation is also rerun through the UI's normal edit/commit path. Transform changes therefore update the constraint report immediately, rather than leaving generation-time diagnostics stale.


Scene recipes also retain additional non-slot vector layers (including native SVG primitives and imported SVG groups) as editable extras. These are restored alongside the semantic assemblies without pretending they are part of the scene grammar.


## Native vector manipulation (C0.7)

The artboard supports direct pointer manipulation of selected layers: drag to move, corner/edge handles to scale, and the upper circular handle to rotate. The inspector exposes the recursive SVG node tree, generic node attributes and text content. Path nodes include coordinate-pair editing for common M/L/T/H/V/C/S/Q commands; arc parameter editing remains available through the path data field. A reusable definitions manager creates and edits gradients, patterns, clip paths, masks and markers, including their attributes and immediate child attributes. Definitions remain stored in the project-level `definitions` array and are emitted into SVG `defs` on render/export.


## SVG geometry and object model (C0.8 foundation)

C0.8 introduces a reusable geometry/object-model layer alongside the existing project engine. It provides affine matrix composition and inversion, nested SVG transform resolution, document-space node bounds, path segment parsing for M/L/H/V/C/S/Q/T/A/Z (including relative commands), editable anchor and Bézier control handles, and native group/use/clipPath/mask/symbol object constructors.

Definition references are indexed across editable layer trees and definitions. Renaming a definition updates local `url(#id)` and `href="#id"` references. Deletion is blocked while references remain unless the caller explicitly requests reference removal. This avoids silently producing broken SVG documents.

This is the model foundation, not a claim that every C0.8 interaction is complete: on-canvas path-handle dragging, full recursive hierarchy controls, browser-level pointer acceptance and exact curve extrema bounds remain subsequent integration work within C0.8.


## Canvas geometry and object authoring (C0.8)

The object model is connected to the artboard. Selecting a path exposes document-space anchors and Bézier control handles; dragging a handle edits the path in its own local coordinates through the complete ancestor/layer transform chain. A completed drag is committed as one undoable edit. SVG nodes can also be dragged independently, with the resulting transform stored on the node rather than baked into its geometry.

The inspector provides object-level operations:
- Regenerate a selected subtree from its originating procedural generator or semantic scene slot while retaining the selected node identity and compatible descendant identities.
- Randomise a selected object with a seeded transform/style variation.
- Duplicate a nested SVG node while remapping its internal node and SVG IDs.
- Wrap a selected node in an editable SVG group.
- Delete a selected node without deleting its containing layer.
- Duplicate a complete SVG layer.
- Reroll a generated SVG source while preserving its layer identity and layer-level transform.

Imported SVG trees remain editable through the recursive node inspector and can use the same object operations. Generated SVGs remain editable after rerolling; the generator is not treated as a destructive raster or flattened result. Selective regeneration uses the existing generator registry or Scene Builder family/slot, replaces only the selected subtree and leaves its siblings untouched. Node identity is retained for the selected object and descendants only when their sibling structure remains compatible. Generators whose topology changes at the selected depth are rejected safely rather than mapping identities onto unrelated geometry. Imported SVG layers and non-generated extras do not expose this operation.

Current geometry caveats: path selection bounds use the Bézier control hull rather than analytically solving curve extrema; rendered text metrics and stroke expansion are not yet fully accounted for. The hierarchy is represented recursively in SVG trees, with group wrapping and inherited transforms, but a dedicated expandable hierarchy panel and multi-object group selection remain future work.


## Recursive object hierarchy (C0.9)

The inspector now exposes the SVG tree as a collapsible hierarchy. Nested groups can be expanded or collapsed independently; Shift-selection supports selecting multiple nodes; sibling nodes can be reordered in SVG paint order; and multiple siblings can be grouped without flattening their vector contents. Plain groups can be unwrapped while preserving child order. Groups carrying their own transform or style are deliberately protected from ungrouping, because removing those inherited attributes would change the artwork.

Multi-object selection supports structural grouping and deletion. Grouping requires the selected objects to share one parent. Reordering is limited to siblings.


## Geometry accuracy and browser acceptance (C0.10)

Path object bounds now solve quadratic and cubic Bézier extrema analytically and include SVG elliptical-arc extrema using endpoint-to-center conversion. Stroke bounds include conservative expansion for stroke width, square caps and miter joins. Text bounds use a documented conservative character-width estimate in the pure object model; exact glyph metrics remain browser/font dependent and are not represented as exact geometry.

The browser acceptance test launches Chromium against the actual local application, inserts a deterministic editable path fixture, drags the SVG node on the artboard, and verifies that the transform enters history and that undo/redo restore the expected node states. Run it with `npm run test:browser` when Chromium is installed. The application itself remains directly openable from `index.html` without a server or Node.js.




## Shared multi-object transforms (C0.11)

Shift-select objects in the hierarchy or on the artboard to expose a shared transform frame. Drag the frame to translate the selection, use its edge/corner handles to scale, or use the upper handle to rotate. The operation is applied as a document-space affine delta and converted back through each object's parent transform; it does not wrap, flatten or reparent selected objects. Selected descendants are excluded when an ancestor is already selected, preventing the same geometry from being transformed twice. Each gesture is committed as one project-history operation. Individual object identities and local geometry remain intact.


## Object arrangement tools (C0.12)

Multi-selection now includes six alignment commands (left, horizontal centre, right, top, vertical middle and bottom) and horizontal/vertical distribution. Alignment uses the union of selected document-space bounds. Distribution sorts objects along the chosen axis and spaces their bounding edges evenly between the outermost objects. Each object's change is applied as a document-space translation converted through its own parent transform; no temporary grouping or geometry flattening is used. Distribution is enabled for three or more objects.


## Keyboard editing (C0.13)

- Arrow keys nudge the selected object set by one document unit; Shift + Arrow nudges by ten.
- Alt + Left / Right navigates editable objects in the active layer (keeps normal Tab focus navigation intact).
- Shift-click adds or removes objects from the selection; Cmd/Ctrl + A selects top-level objects.
- Cmd/Ctrl + D duplicates the current selection; Delete / Backspace removes it.
- Cmd/Ctrl + G groups selected siblings; Cmd/Ctrl + Shift + G unwraps a plain group.
- Cmd/Ctrl + Z and Cmd/Ctrl + Shift + Z undo and redo. Escape returns to a single selection.
- Shortcuts are suspended while a text, number, select or editable control has focus.

## Object operations (C0.14)

Objects can be flipped horizontally or vertically around their document-space bounds, hidden without deletion, and locked against selection/editing. Object state is stored on editable tree nodes. Grouping remains non-destructive and preserves child identities; ungrouping a group with inherited SVG attributes remains guarded until an attribute-baking operation exists.

## Document workflow (C0.15)

Native project files remain versioned JSON documents (.elisc). The editor supports reusable composition templates (.elitemplate), which preserve editable layers, definitions and pipeline configuration while resetting project provenance. SVG remains an interchange/export format, and PNG remains a raster delivery format. Local recovery continues to use the most recent project snapshot.

## Adapter foundation (C0.16)

The standalone runtime exposes a narrow `SVGComposerAdapter` facade for project read/replace, capability discovery, selection inspection, history and core object commands. The adapter is a boundary contract only: this repository does not import HENKEI modules, mutate HENKEI state, or claim renderer parity. See [docs/ADAPTER-CONTRACT.md](docs/ADAPTER-CONTRACT.md).


## Clean interchange and raster delivery (C0.18)

SVG and PNG exports are serialized from a clean snapshot of the evaluated artboard. Editor-only selection bounds, transform handles, path controls and internal data attributes are removed before output. Both formats therefore represent document content rather than the current editing overlay state. PNG export is available from the top bar and reports rasterization/blob failures instead of presenting a false success state.


## Interaction and adapter acceptance (C0.19)

The Chromium acceptance flow now exercises pointer transforms with undo/redo, arrow-key nudging, duplicate/delete shortcuts, inherited parent-group locking, adapter capability discovery, reusable-template creation and clean SVG serialization. This is a smoke-level integration contract; it is not a full visual regression suite.


## Adapter inspection and validation (C0.20)

The standalone adapter contract is version 1.1.0. It exposes read-only document metadata and ordered layer summaries without returning live model references, plus a non-mutating project validation result suitable for host-side preflight. `dispatch("undo"|"redo")` is available independently of object selection. Nudge commands require finite document-space deltas and report `false` when no editable selection can be changed. These additions improve host integration and diagnostics without introducing a HENKEI dependency or changing project ownership.


## Continued development milestones

The standalone SVG Composer remains the primary home for vector-authoring development. HENKEI integration is a parallel consumer track, not a reason to stop improving this editor or to move its application shell into HENKEI.

### C0.21 — Geometry and authoring completion

- [x] Add direct SVG arc radius and rotation handles using endpoint-to-center ellipse geometry; retain native `A` commands and reject non-finite pointer coordinates.
- [x] Expose all seven arc parameters in the inspector and explicitly label text bounds as conservative estimates rather than exact font metrics.
- [x] Add model coverage for arc controls, path coordinate validation, Bézier handles, nested transforms, group operations and definition references.
- [x] Add Chromium coverage for arc handle rendering, direct manipulation, undo/redo and inspector parameter access.
- [x] Expand browser fixtures for nested transformed arc bounds and nested sibling grouping with undo/redo; verify stable child identities and inherited transforms.
- [x] Expand browser fixtures for gradient, clip-path, marker and symbol references; verify SVG export, import into an editable tree and a second export.
- [x] Strengthen recursive hierarchy and multi-object operations for nested sibling selections; preserve child identity and parent transforms, and reject mutation through locked ancestors.
- [x] Complete browser fixtures for nested group unwrapping, cross-parent selection rejection and inherited presentation attributes.
- [x] Preserve standalone .elisc compatibility and keep geometry edits undoable.

### C0.22 — Generator and preset workflow maturity

- [x] Consolidate generator/preset capability discovery into a documented, versioned manifest derived from the live engine registries.
- [x] Add deterministic fixtures for every shipped generator and preset stage, including seed provenance/repeatability, reorder/bypass behavior and clean SVG/PNG output.
- [x] Extend selected-object variation into generator-aware subtree regeneration; retain editable tree structure and node identity.
- [x] Make object-level variation non-accumulative, seed-repeatable and resettable without flattening generated vector trees.
- [x] Document the SVG import allowlist, rejected active/external content, generated filter boundary and browser-dependent rasterization behavior.

### C0.23 — HENKEI adapter compatibility fixtures

- [x] Extend SVGComposerAdapter capability discovery with stable feature identifiers and explicit contract/schema versions; retain the legacy string capability list.
- [x] Publish source-pinned fixtures for nested paths/groups/transforms, local definitions/references, seeded generator regeneration and ordered preset-stage descriptors.
- [x] Test clean SVG export, stable source identity, non-mutating regeneration preflight, history-routed regeneration and explicit preserved/lossy/rejected feature reporting.
- [x] Keep project schema 1 and existing inspection methods compatible; introduce adapter contract 1.2.0 and capability schema 1 without importing HENKEI code.

The standalone adapter contract is now **1.2.0** (capability schema 1; project schema remains 1). It exposes the versioned capability manifest, read-only selective-regeneration inspection, history-routed regeneration dispatch and a compatibility report with explicit preserved/lossy/rejected semantics. Portable fixtures are maintained under `interchange/fixtures/`; their source revisions are pinned in the capability manifest. See [docs/ADAPTER-CONTRACT.md](docs/ADAPTER-CONTRACT.md) for the reason codes and mapping boundary.

**Integration boundary:** HENKEI's I0/I1 audit and contract work may proceed in parallel. Native HENKEI VECTOR adoption is scheduled under I2 in the [HENKEI Cross-Project Integration Roadmap](https://github.com/ilyaminineli/eli_lab-henkei/blob/main/docs/CROSS_PROJECT_INTEGRATION.md). SVG Composer remains independently runnable and owns its editor shell, .elisc workflow, generator/preset engine and local recovery. HENKEI owns ELIHK, its scene graph, command/history and canonical renderer after integration. No direct HENKEI dependency or second HENKEI project store is introduced here.
