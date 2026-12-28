# SVG Composer workflow manifest

The workflow manifest is the stable discovery surface for built-in generators and preset stages. It is returned by `SVGComposerEngine.getWorkflowManifest()` and is derived from the generator registry and preset-stage definitions already used by the editor. It is not a second registry and must not become a source of execution logic.

## Envelope

- `format`: `ELI-LAB-SVG-COMPOSER-WORKFLOW`
- `schemaVersion`: `1`
- `generatorOutput`: `editable-svg-tree`
- `stageOutput`: `svg-filter`

The manifest is a fresh snapshot. Consumers may inspect or cache it, but mutating a returned object does not mutate engine registrations.

## Generators

Each descriptor contains:

- `id`: stable generator identifier used by `SVGComposerEngine.generate(id, context)`.
- `name` and `symbol`: presentation metadata.
- `version`: generator output/parameter contract version; currently defaults to 1.
- `deterministic`: the same generator version, seed and context produce the same editable tree.
- `parameters`: supported context fields: `width`, `height`, `seed`, `density`, `complexity`, and `palette`.

Generators return editable SVG node trees, not flattened SVG strings or raster images. The generated layer stores generator provenance, version, seed, document dimensions, palette and the density/complexity parameters used. Selective regeneration reuses that originating context unless the caller explicitly overrides it.

## Preset stages

Each descriptor contains:

- `id`, `name`, `category`, and `renderer`.
- `version`: persisted stage contract version; currently 1.
- `defaultIntensity` and the clamped `intensityRange` (0–100).
- `scopeTypes`: `all-layers` or a specific `layer`.
- `bypass`: whether `enabled: false` excludes the stage from evaluation.
- `parameters`: currently empty; the shipped renderers are controlled by intensity and stage scope.

The ordered project pipeline is authoritative. Reordering changes effect composition order; bypassing a stage does not delete it or change its identity.

## Versioning policy

- Keep generator and stage IDs stable. Do not reuse an ID for a different creative operation.
- Increment a generator's `version` when its output grammar or parameter meaning changes in a way that affects saved provenance or reproducibility.
- Increment a stage's `version` when its persisted behavior or parameter contract changes.
- Increment `schemaVersion` only when the manifest envelope or descriptor shape changes incompatibly.
- Add optional descriptor fields compatibly. Do not silently reinterpret existing project data.
- Unknown generator IDs and stage IDs remain validation errors; consumers should not guess a substitute.

## Rendering boundary

Preset stages are implemented as SVG filter graphs and serialized as SVG. Their visual result is evaluated by the consuming browser's SVG filter implementation. PNG export rasterizes that SVG through the browser's image/canvas pipeline; pixel-level equivalence across browsers, GPU paths, color-management settings and fonts is not guaranteed. The editor does not support arbitrary SVG documents. Import accepts only the engine's explicit SVG element allowlist; it drops unsupported elements such as scripts, stylesheets and foreign objects, rejects event-handler attributes and external URL references, and accepts only local fragment references (plus supported embedded raster image data).

The current element allowlist is: `g`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `path`, `text`, `tspan`, `textPath`, `defs`, `linearGradient`, `radialGradient`, `stop`, `pattern`, `marker`, `clipPath`, `mask`, `symbol`, `use`, `image`, `filter`, and the implemented `fe*` primitives (`feBlend`, `feColorMatrix`, `feComponentTransfer`, `feFuncA/B/G/R`, `feComposite`, `feDisplacementMap`, `feFlood`, `feGaussianBlur`, `feMerge`, `feMergeNode`, `feMorphology`, `feOffset`, `feTurbulence`). Elements outside this list—including `script`, `style`, `foreignObject` and SVG animation elements—are not imported. Event-handler attributes, `xml:base`, namespace redeclarations and external `href`/CSS `url()` targets are rejected. The renderer generates only the filter graphs registered in the preset engine; arbitrary imported filter graphs are not a promise of visual equivalence. SVG filter and font behavior remains browser-dependent. This manifest does not claim support for the complete SVG specification.

## Generator-aware subtree regeneration

SVGComposerEngine.regenerateSubtree(layer, nodeId, context) reuses the existing generator registry for standalone generated layers and the existing Scene Builder family/slot grammar for semantic scene assemblies. It regenerates the selected node's corresponding subtree and replaces only that node in the existing editable tree; layer identity, transforms, visibility and unrelated siblings remain intact.

The selected node keeps its nodeId. Descendant identities and editor state are transferred only when their sibling structure is compatible (same child count and tag order). If the generator changes topology along the selected path, the operation is rejected without mutating the layer. This is intentional: variable-topology outputs such as some modular-grid rerolls cannot safely infer semantic identity from array position alone. Root-level regeneration remains available where the root group is stable. Scene assembly source provenance (family, slot, generator version, seed, palette and parameters) is retained in scene recipes; older recipes without this optional source metadata remain valid.

Imported SVG layers and non-semantic scene extras are not generator-backed and do not expose selective regeneration. This operation does not flatten, rasterize, or introduce a second generator registry.

## Object-level variation

The editor's selected-object variation remains a separate non-destructive operation: it changes only the selected node's transform and eligible fill/stroke palette values. A variation stores the original presence/value of those attributes in editor project data, so rerolling replaces the previous variation instead of stacking transforms and RESET restores the original attributes. Child nodes and sibling order remain untouched. Generator-aware subtree regeneration changes source geometry; object variation does not.
