const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadEngine() {
  const context = vm.createContext({ console, Date, Math, JSON, Number, String, Object, Array, Set, structuredClone });
  context.globalThis = context;
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8"), context);
  return context.SVGComposerEngine;
}
test("five built-in generators are registered", () => { assert.equal(loadEngine().generators.length, 5); });
test("generators return deterministic editable SVG trees for the same seed", () => {
  const engine = loadEngine();
  for (const generator of engine.generators) {
    const a = engine.generate(generator.id, { width: 1600, height: 900, seed: 81273, density: 7, complexity: 8, palette: "mineral" });
    const b = engine.generate(generator.id, { width: 1600, height: 900, seed: 81273, density: 7, complexity: 8, palette: "mineral" });
    assert.equal(JSON.stringify(a.tree), JSON.stringify(b.tree));
    assert.ok(a.bounds.width > 0 && a.bounds.height > 0);
  }
});
test("preset pipeline preserves order and bypasses disabled stages", () => {
  const engine = loadEngine();
  const stack = [engine.createStage("halation"), engine.createStage("print-grain"), engine.createStage("micro-displacement")];
  stack[2].enabled = false;
  stack[0].intensity = 140;
  assert.deepEqual(Array.from(engine.evaluatePipeline(stack), (s) => s.type), ["halation", "print-grain"]);
  assert.equal(engine.evaluatePipeline(stack)[0].intensity, 100);
});
test("project validation accepts a generated layer and rejects wrong formats", () => {
  const engine = loadEngine(), project = engine.createProject();
  project.layers.push(engine.generate("geometry-field", { width: 900, height: 900, seed: 42 }));
  project.pipeline.push(engine.createStage("optical-softness"));
  assert.equal(engine.validateProject(project), true);
  assert.throws(() => engine.validateProject({ format: "wrong" }), /Unsupported project format/);
});

test("SVG import attribute policy blocks active and external references", () => {
  const engine = loadEngine();
  assert.equal(engine.isSafeSvgAttribute("fill", "url(#local-gradient)"), true);
  assert.equal(engine.isSafeSvgAttribute("href", "#local-symbol"), true);
  assert.equal(engine.isSafeSvgAttribute("onload", "alert(1)"), false);
  assert.equal(engine.isSafeSvgAttribute("href", "https://example.com/image.svg"), false);
  assert.equal(engine.isSafeSvgAttribute("filter", "url(https://example.com/filter.svg#fx)"), false);
  assert.equal(engine.isSafeSvgAttribute("style", "fill:url(https://example.com/a.svg#x)"), false);
  assert.equal(engine.isSafeSvgAttribute("href", "data:image/svg+xml;base64,PHN2Zz4="), false);
});

test("native SVG primitive factory builds editable object layers", () => {
  const engine = loadEngine();
  for (const tag of ["rect", "circle", "ellipse", "line", "polygon", "polyline", "path", "text"]) {
    const layer = engine.createPrimitiveLayer(tag, 1200, 900, "mono");
    assert.equal(layer.tree.children[0].tag, tag);
    assert.equal(layer.source.primitiveType, tag);
    assert.ok(layer.bounds.width > 0 && layer.bounds.height > 0);
  }
});
test("preset scope is persisted and evaluated for the selected layer", () => {
  const engine = loadEngine();
  const stage = engine.createStage("halation");
  stage.scope = { type: "layer", layerId: "layer-a" };
  const evaluated = engine.evaluatePipeline([stage]);
  assert.equal(evaluated[0].scope.type, "layer");
  assert.equal(evaluated[0].scope.layerId, "layer-a");
});
