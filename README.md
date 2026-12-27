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
