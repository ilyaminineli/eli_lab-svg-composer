const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "interchange/capabilities.json"), "utf8"));
const fixture = JSON.parse(fs.readFileSync(path.join(root, "interchange/fixtures/vector-tree-v1.json"), "utf8"));

test("capability manifest and fixture pin a compatible source revision", () => {
  assert.equal(manifest.format, "ELI-LAB-CAPABILITY-MANIFEST");
  assert.equal(manifest.formatVersion, 1);
  assert.match(manifest.source.revision, /^[0-9a-f]{40}$/);
  assert.equal(fixture.format, "ELI-LAB-CROSS-PROJECT-FIXTURE");
  assert.equal(fixture.formatVersion, 1);
  assert.equal(fixture.source.revision, manifest.source.revision);
  const declared = new Map(manifest.features.map((feature) => [feature.id, feature.version]));
  for (const capability of fixture.capabilities) assert.equal(declared.get(capability.id), capability.version);
});

test("vector fixture validates against the native SVG Composer project validator", () => {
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
