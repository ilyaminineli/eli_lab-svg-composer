const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "interchange/capabilities.json"), "utf8"));
const fixture = JSON.parse(fs.readFileSync(path.join(root, "interchange/fixtures/vector-tree-v1.json"), "utf8"));
const nestedFixture = JSON.parse(fs.readFileSync(path.join(root, "interchange/fixtures/nested-vector-v1.json"), "utf8"));
const generatorFixture = JSON.parse(fs.readFileSync(path.join(root, "interchange/fixtures/generator-regeneration-v1.json"), "utf8"));
const pipelineFixture = JSON.parse(fs.readFileSync(path.join(root, "interchange/fixtures/pipeline-descriptors-v1.json"), "utf8"));

test("capability manifest and fixtures pin explicit compatible schemas and source revision", () => {
  assert.equal(manifest.format, "ELI-LAB-CAPABILITY-MANIFEST");
  assert.equal(manifest.formatVersion, 1);
  assert.equal(manifest.manifestVersion, "1.1.0");
  assert.equal(manifest.schemas.adapterCapabilityManifest, 1);
  assert.equal(manifest.source.adapterContractVersion, "1.2.0");
  assert.equal(manifest.source.adapterCapabilitySchemaVersion, 1);
  assert.match(manifest.source.revision, /^[0-9a-f]{40}$/);
  const declared = new Map(manifest.features.map(feature => [feature.id, feature.version]));
  for (const item of [fixture, nestedFixture, generatorFixture, pipelineFixture]) {
    assert.equal(item.format, "ELI-LAB-CROSS-PROJECT-FIXTURE");
    assert.equal(item.formatVersion, 1);
    assert.equal(item.source.revision, manifest.source.revision, item.fixtureId);
    assert.equal(item.source.adapterContractVersion, "1.2.0", item.fixtureId);
    for (const capability of item.capabilities) assert.equal(declared.get(capability.id), capability.version, item.fixtureId);
  }
  assert.deepEqual(manifest.fixtureSet, [
    "fixtures/vector-tree-v1.json",
    "fixtures/nested-vector-v1.json",
    "fixtures/generator-regeneration-v1.json",
    "fixtures/pipeline-descriptors-v1.json"
  ]);
});

test("vector fixture validates with the native SVG Composer project validator", () => {
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, "js/engine.js"), "utf8"), sandbox);
  const engine = sandbox.SVGComposerEngine;
  assert.ok(engine);
  assert.equal(engine.validateProject(fixture.payload), true);
  assert.equal(fixture.payload.layers[0].tree.nodeId, "svg-node-root");
  assert.equal(fixture.payload.layers[0].tree.children[0].nodeId, "svg-node-path");
  assert.equal(fixture.payload.definitions[0].id, "svg-def-gradient");
  assert.match(fixture.payload.layers[0].tree.children[0].attrs.stroke, /svg-def-gradient/);
});

test("fixture envelope declares all loss buckets and stable entity identities", () => {
  for (const key of ["preserved", "lossy", "rejected"]) assert.ok(Array.isArray(fixture.unsupported[key]));
  const ids = fixture.entities.map((entity) => entity.sourceId);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(fixture.expected.identityPreserved, ids);
});


test("nested vector fixture validates with identity, group transforms and local definitions intact", () => {
  const sandbox = {};
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(root, "js/engine.js"), "utf8"), sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(root, "js/object-model.js"), "utf8"), sandbox);
  const engine = sandbox.SVGComposerEngine;
  const objectModel = engine.objectModel;
  assert.equal(engine.validateProject(nestedFixture.payload), true);
  const layer = nestedFixture.payload.layers[0];
  assert.deepEqual([
    layer.tree.nodeId,
    layer.tree.children[0].nodeId,
    layer.tree.children[0].children[0].nodeId,
    layer.tree.children[0].children[0].children[0].nodeId
  ], nestedFixture.expected.hierarchy);
  assert.deepEqual([
    layer.tree.attrs.transform,
    layer.tree.children[0].attrs.transform,
    layer.tree.children[0].children[0].attrs.transform
  ], nestedFixture.expected.transforms);
  const references = objectModel.referenceIndex(nestedFixture.payload);
  for (const expected of nestedFixture.expected.references) {
    assert.ok(objectModel.referencesTo(nestedFixture.payload, expected.toSourceId).some(reference => reference.attribute === "stroke" || reference.attribute === "marker-end" || reference.attribute === "href"));
  }
  const entityIds = nestedFixture.entities.map(entity => entity.sourceId);
  assert.equal(new Set(entityIds).size, entityIds.length);
  assert.deepEqual(nestedFixture.expected.identityPreserved, entityIds);
  assert.ok(references.length >= nestedFixture.expected.references.length);
});

test("seeded generator fixture reproduces editable output and regeneration contract", () => {
  const sandbox = {};
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(root, "js/engine.js"), "utf8"), sandbox);
  const engine = sandbox.SVGComposerEngine;
  const descriptor = nestedFixture.source;
  const context = generatorFixture.generator.context;
  const first = engine.generate(generatorFixture.generator.id, context);
  const second = engine.generate(generatorFixture.generator.id, context);
  assert.equal(first.tree.tag, generatorFixture.generator.expected.rootTag);
  assert.equal(first.tree.children.length, generatorFixture.generator.expected.topLevelNodeCount);
  assert.equal(first.tree.children[0].tag, generatorFixture.generator.expected.firstChildTag);
  assert.equal(JSON.stringify(first.tree), JSON.stringify(second.tree));
  assert.equal(first.source.generatorVersion, generatorFixture.generator.version);
  assert.equal(first.source.seed, context.seed);
  assert.equal(first.source.width, context.width);
  assert.equal(first.source.height, context.height);
  let nextId = 0;
  engine.walkTree(first.tree, node => { node.nodeId = "generator-fixture-node-" + (++nextId); });
  const selectedId = first.tree.children[generatorFixture.regeneration.selectedPath[0]].nodeId;
  const inspection = engine.inspectSubtreeRegeneration(first, selectedId, {
    width: context.width, height: context.height, seed: generatorFixture.regeneration.nextSeed,
    density: context.density, complexity: context.complexity, palette: context.palette
  });
  assert.equal(inspection.supported, generatorFixture.regeneration.expected.supported);
  assert.equal(inspection.reasonCode, generatorFixture.regeneration.expected.reasonCode);
  const sibling = first.tree.children[1];
  const regenerated = engine.regenerateSubtree(first, selectedId, {
    width: context.width, height: context.height, seed: generatorFixture.regeneration.nextSeed,
    density: context.density, complexity: context.complexity, palette: context.palette
  });
  assert.equal(regenerated.node.nodeId, selectedId);
  assert.equal(first.tree.children[1], sibling);
  assert.equal(first.source.seed, generatorFixture.regeneration.nextSeed);

  const topology = generatorFixture.regeneration.topologyChange;
  const variable = engine.generate(topology.generatorId, topology.baseContext);
  let variableIndex = 0;
  engine.walkTree(variable.tree, node => { node.nodeId = "variable-fixture-node-" + (++variableIndex); });
  const before = JSON.stringify(variable);
  const incompatible = engine.inspectSubtreeRegeneration(variable, variable.tree.children[topology.selectedPath[0]].nodeId, topology.nextContext);
  assert.equal(incompatible.supported, topology.expected.supported);
  assert.equal(incompatible.reasonCode, topology.expected.reasonCode);
  assert.equal(JSON.stringify(variable), before);
});

test("pipeline fixture matches the registered standalone preset-stage descriptors", () => {
  const sandbox = {};
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(root, "js/engine.js"), "utf8"), sandbox);
  const engine = sandbox.SVGComposerEngine;
  const actual = engine.presets.map(stage => ({
    id: stage.id, version: 1, name: stage.name, category: stage.category,
    renderer: stage.renderer, defaultIntensity: stage.intensity
  }));
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), pipelineFixture.stages);
  const stack = pipelineFixture.stages.map(stage => engine.createStage(stage.id));
  const identities = stack.map(stage => stage.id);
  stack[2].enabled = false;
  assert.deepEqual(Array.from(engine.evaluatePipeline(stack), stage => stage.type),
    pipelineFixture.stages.filter((stage, index) => index !== 2).map(stage => stage.id));
  assert.deepEqual(stack.map(stage => stage.id), identities);
  assert.equal(pipelineFixture.expected.target, "standalone-svg-composer");
});

test("all portable fixtures expose preserved, lossy and rejected compatibility buckets", () => {
  const ids = new Set(manifest.unsupportedSemantics.map(item => item.id));
  for (const item of [fixture, nestedFixture, generatorFixture, pipelineFixture]) {
    for (const bucket of ["preserved", "lossy", "rejected"]) {
      assert.ok(Array.isArray(item.unsupported[bucket]), item.fixtureId + " / " + bucket);
      for (const entry of item.unsupported[bucket]) assert.ok(ids.has(entry.featureId), item.fixtureId + " / " + entry.featureId);
    }
  }
  assert.equal(manifest.unsupportedSemantics.find(item => item.id === "svg.pipeline-presets").handling, "preserved-extension");
  assert.equal(manifest.unsupportedSemantics.find(item => item.id === "svg.text-metrics").handling, "lossy");
  assert.equal(manifest.unsupportedSemantics.find(item => item.id === "svg.external-resource-reference").handling, "rejected");
});
