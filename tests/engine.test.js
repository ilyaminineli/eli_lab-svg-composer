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

test("scene builder emits seven semantic station assemblies with editable trees", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("station-crossing", { width: 1920, height: 1080, seed: 240713, palette: "mono" });
  assert.equal(scene.layers.length, 7);
  assert.deepEqual(Array.from(scene.layers, (layer) => layer.source.slotId), ["paper", "architecture", "railway", "train", "signals", "figure", "annotation"]);
  assert.ok(scene.layers.every((layer) => layer.tree.tag === "g" && layer.tree.children.length > 0));
});
test("all complete scene families are deterministic and composed of semantic groups", () => {
  const engine = loadEngine();
  for (const family of engine.sceneFamilies) {
    const a = engine.generateScene(family.id, { width: 1200, height: 900, seed: 77, density: 5, complexity: 6 });
    const b = engine.generateScene(family.id, { width: 1200, height: 900, seed: 77, density: 5, complexity: 6 });
    assert.equal(JSON.stringify(a.layers.map((layer) => layer.tree)), JSON.stringify(b.layers.map((layer) => layer.tree)), family.id);
    assert.ok(a.layers.length >= 3);
  }
});
test("scene recipes preserve locked slots and stable layer identity on reroll", () => {
  const engine = loadEngine();
  const oldScene = engine.generateScene("station-crossing", { width: 1200, height: 900, seed: 1 });
  const recipe = engine.createSceneRecipe(oldScene);
  recipe.slots.find((slot) => slot.id === "train").locked = true;
  const changed = engine.generateScene("station-crossing", { width: 1200, height: 900, seed: 2 });
  engine.applySceneLocks(changed, recipe, oldScene.layers);
  const before = oldScene.layers.find((layer) => layer.source.slotId === "train");
  const after = changed.layers.find((layer) => layer.source.slotId === "train");
  assert.equal(after.id, before.id);
  assert.equal(JSON.stringify(after.tree), JSON.stringify(before.tree));
});
test("scene recipe export and restore preserve authored assemblies and slot locks", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("station-crossing", { width: 1920, height: 1080, seed: 240713 });
  scene.slots.find((slot) => slot.id === "train").locked = true;
  const recipe = engine.createSceneRecipe(scene);
  assert.equal(engine.validateSceneRecipe(recipe), true);
  const restored = engine.restoreSceneFromRecipe(recipe);
  assert.equal(restored.layers.length, scene.layers.length);
  assert.equal(restored.layers[3].source.slotId, "train");
  assert.equal(JSON.stringify(restored.layers[3].tree), JSON.stringify(scene.layers[3].tree));
  assert.equal(restored.slots.find((slot) => slot.id === "train").locked, true);
});
test("scene recipe validation rejects broken scene assembly data", () => {
  const engine = loadEngine();
  const recipe = engine.createSceneRecipe(engine.generateScene("landscape", { width: 1200, height: 900, seed: 5 }));
  const broken = JSON.parse(JSON.stringify(recipe));
  broken.assemblies[0].tree = null;
  assert.throws(() => engine.validateSceneRecipe(broken), /Invalid scene assembly tree/);
});

test("scene grammar roles form valid dependency graphs for every family", () => {
  const engine = loadEngine();
  for (const family of engine.sceneFamilies) {
    assert.equal(engine.validateSceneGrammar(family.id), true);
    const grammar = engine.sceneGrammars[family.id];
    assert.equal(new Set(grammar.roles.map((role) => role.slotId)).size, grammar.roles.length);
  }
});
test("constraint solver repairs gap and reports locked violations", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("station-crossing", { width: 1000, height: 800, seed: 11 });
  const figure = scene.layers.find((layer) => layer.source.slotId === "figure");
  figure.transform.x = 10000;
  engine.applySceneGrammar(scene);
  const result = scene.grammar.results.find((item) => item.id === "figure-train-clearance");
  assert.equal(result.status, "adjusted");
  assert.ok(figure.transform.x < 10000);

  const lockedScene = engine.generateScene("station-crossing", { width: 1000, height: 800, seed: 12 });
  const lockedTrain = lockedScene.layers.find((layer) => layer.source.slotId === "train");
  lockedTrain.transform.y = 10000;
  lockedScene.slots.find((slot) => slot.id === "train").locked = true;
  engine.applySceneGrammar(lockedScene);
  const lockedResult = lockedScene.grammar.results.find((item) => item.id === "train-clearance");
  assert.equal(lockedResult.status, "locked");
  assert.equal(lockedTrain.transform.y, 10000);
});
test("all scene families produce unique assembly slots and validated grammar recipes", () => {
  const engine = loadEngine();
  for (const family of engine.sceneFamilies) {
    const scene = engine.generateScene(family.id, { width: 1440, height: 900, seed: 91, palette: "mineral" });
    const ids = scene.layers.map((layer) => layer.source.slotId);
    assert.equal(new Set(ids).size, ids.length, family.id);
    const recipe = engine.createSceneRecipe(scene);
    assert.equal(engine.validateSceneRecipe(recipe), true, family.id);
    assert.equal(recipe.grammar.id, "scene-grammar/" + family.id);
  }
});
test("restored scene recipes retain the evaluated composition grammar", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("interior-room", { width: 1200, height: 900, seed: 4 });
  const recipe = engine.createSceneRecipe(scene);
  const restored = engine.restoreSceneFromRecipe(recipe);
  assert.deepEqual(JSON.parse(JSON.stringify(restored.grammar)), JSON.parse(JSON.stringify(scene.grammar)));
});
test("UI binds multi-element handlers through querySelectorAll", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.doesNotMatch(app, /(?<!\$)\$\("\.scene-family"\)\.forEach/);
  assert.doesNotMatch(app, /(?<!\$)\$\("\[data-primitive\]"\)\.forEach/);
  assert.match(app, /\$\$\("\.scene-family"\)\.forEach/);
  assert.match(app, /\$\$\("\[data-primitive\]"\)\.forEach/);
});

test("scene constraint bounds account for layer scale", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("station-crossing", { width: 1000, height: 800, seed: 14 });
  const figure = scene.layers.find((layer) => layer.source.slotId === "figure");
  figure.bounds.x = 100;
  figure.bounds.width = 20;
  figure.transform.scaleX = 2;
  figure.transform.x = 10000;
  engine.applySceneGrammar(scene);
  assert.equal(figure.transform.x, 425);
});
test("scene grammar evaluation is idempotent after solving", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("interior-room", { width: 1200, height: 900, seed: 18 });
  const transforms = JSON.stringify(scene.layers.map((layer) => layer.transform));
  engine.applySceneGrammar(scene);
  assert.equal(JSON.stringify(scene.layers.map((layer) => layer.transform)), transforms);
});
test("scene grammar is recalculated on committed UI edits", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.match(app, /var sceneState=\{family:project\.sceneRecipe\.family/);
  assert.match(app, /E\.applySceneGrammar\(sceneState\);project\.sceneRecipe\.grammar=sceneState\.grammar/);
});
test("scene recipes preserve non-slot vector layers as editable extras", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("station-crossing", { width: 1200, height: 900, seed: 6 });
  const semanticCount = scene.layers.length;
  const primitive = engine.createPrimitiveLayer("circle", 1200, 900, "mono");
  scene.layers.push(primitive);
  const recipe = engine.createSceneRecipe(scene);
  assert.equal(recipe.assemblies.length, semanticCount);
  assert.equal(recipe.extras.length, 1);
  const restored = engine.restoreSceneFromRecipe(recipe);
  assert.equal(restored.layers.length, semanticCount + 1);
  assert.equal(restored.layers[semanticCount].source.primitiveType, "circle");
});
test("station waiting figure stays on the near side of the railway by default", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("station-crossing", { width: 1920, height: 1080, seed: 240713 });
  const figure = scene.layers.find((layer) => layer.source.slotId === "figure");
  const result = scene.grammar.results.find((item) => item.id === "figure-train-clearance");
  assert.equal(figure.transform.x, 0);
  assert.equal(result.status, "satisfied");
});
test("containment solver repairs a window assembly outside the room enclosure", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("interior-room", { width: 1200, height: 900, seed: 31 });
  const windows = scene.layers.find((layer) => layer.source.slotId === "windows");
  windows.transform.x = 10000;
  engine.applySceneGrammar(scene);
  const result = scene.grammar.results.find((item) => item.id === "window-in-room");
  assert.equal(result.status, "adjusted");
  assert.ok(windows.transform.x < 10000);
});

test("recursive SVG tree traversal preserves stable node identity and paths", () => {
  const engine = loadEngine();
  const tree = { tag: "g", attrs: {}, children: [{ tag: "g", attrs: {}, children: [{ tag: "path", attrs: { d: "M0 0L10 10" }, children: [] }] }] };
  const visited = [];
  engine.walkTree(tree, (node, path) => { if (!node.nodeId) node.nodeId = "node-" + path.join("-"); visited.push({ node, path }); });
  assert.equal(visited.length, 3);
  assert.equal(visited[2].path.join("."), "0.0");
  assert.equal(engine.findTreeNode(tree, visited[2].node.nodeId), visited[2].node);
});
test("recursive SVG node lookup resolves stable identities in editable primitive trees", () => {
  const engine = loadEngine();
  const project = engine.createProject();
  const layer = engine.createPrimitiveLayer("path", 1200, 1200, "mono");
  project.layers.push(layer);
  const calls = [];
  const target = {
    firstChild: null, children: [],
    setAttribute() {},
    appendChild(node) { this.children.push(node); this.firstChild = this.children[0] || null; return node; },
    querySelectorAll() { return []; },
    get lastChild() { return this.children[this.children.length - 1]; }
  };
  assert.ok(layer.tree.children[0].attrs.d);
  layer.tree.children[0].nodeId = "stable-path-node";
  assert.equal(engine.findTreeNode(layer.tree, "stable-path-node"), layer.tree.children[0]);
  assert.equal(typeof engine.walkTree, "function");
  assert.equal(typeof engine.findTreeNode, "function");
});

test("app implements pointer-driven move, resize and rotation handles", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.match(app, /addEventListener\("pointerdown",beginCanvasInteraction\)/);
  assert.match(app, /addEventListener\("pointermove",moveCanvasInteraction\)/);
  assert.match(app, /h==="rotate"/);
  assert.match(app, /t\.scaleX=Math\.max/);
  assert.match(app, /t\.scaleY=Math\.max/);
});
test("app exposes recursive node and reusable definition inspectors", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.match(app, /function treeRow\(item,depth\)/);
  assert.match(app, /E\.findTreeNode\(layer\.tree,selectedNodeId\)/);
  assert.match(app, /function renderDefinitions\(\)/);
  assert.match(app, /linearGradient/);
  assert.match(app, /clipPath/);
});
test("path point editor supports common coordinate-bearing SVG commands", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.match(app, /arity=\{M:2,L:2,T:2,H:1,V:1,C:6,S:4,Q:4,A:7,Z:0\}/);
  assert.match(app, /PATH POINT UPDATED/);
});

test("canvas selection exposes document-space path anchors and Bézier controls",()=>{
  const engine=fs.readFileSync(path.join(__dirname,"..","js/engine.js"),"utf8");
  const app=fs.readFileSync(path.join(__dirname,"..","js/app.js"),"utf8");
  assert.match(engine,/data-path-handle/);
  assert.match(engine,/OM\.pathHandles\(selected\.attrs\.d\)/);
  assert.match(app,/data-path-segment/);
  assert.match(app,/OM\.setPathHandle/);
  assert.match(app,/inverse:OM\.inverse/);
  assert.match(app,/commit\("PATH GEOMETRY EDITED"\)/);
});
test("SVG objects can be dragged, duplicated, grouped, deleted and randomised",()=>{
  const app=fs.readFileSync(path.join(__dirname,"..","js/app.js"),"utf8");
  assert.match(app,/nodeDrag=/);
  assert.match(app,/DUPLICATE OBJECT/);
  assert.match(app,/WRAP IN GROUP/);
  assert.match(app,/DELETE OBJECT/);
  assert.match(app,/RANDOMISE OBJECT/);
  assert.match(app,/REROLL GENERATED SVG/);
  assert.match(app,/DUPLICATE LAYER/);
});
test("app renderer receives both layer and selected node identities",()=>{
  const app=fs.readFileSync(path.join(__dirname,"..","js/app.js"),"utf8");
  assert.match(app,/E\.render\(project,\$\("#artboard"\),selectedLayer,selectedNodeId\)/);
});

test("definition inspector preserves local SVG references on rename and guarded deletion",()=>{
  const app=fs.readFileSync(path.join(__dirname,"..","js/app.js"),"utf8");
  assert.match(app,/E\.objectModel\.renameDefinition/);
  assert.match(app,/E\.objectModel\.referencesTo/);
  assert.match(app,/E\.objectModel\.removeDefinition/);
  assert.match(app,/Remove those reference attributes too/);
});

test("inspector provides recursive collapsible hierarchy, sibling selection and structural actions",()=>{
  const app=fs.readFileSync(path.join(__dirname,"..","js/app.js"),"utf8");
  assert.match(app,/OBJECT HIERARCHY/);
  assert.match(app,/collapsedNodeIds/);
  assert.match(app,/event\.shiftKey/);
  assert.match(app,/groupNodes\(layer\.tree,selectedNodeIds\.filter\(/);
  assert.match(app,/ungroupNode\(layer\.tree,selectedNodeId\)/);
  assert.match(app,/reorderNode\(layer\.tree,item\.nodeId/);
});


test("SVG and PNG export serialize a clean artboard snapshot without editor overlays",()=>{
  const app=fs.readFileSync(path.join(__dirname,"..","js/app.js"),"utf8");
  const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
  assert.match(app,/function prepareExportSvg/);
  assert.match(app,/function serializeExportSvg/);
  assert.match(app,/data-transform-overlay/);
  assert.match(app,/data-multi-transform-overlay/);
  assert.match(app,/data-node-overlay/);
  assert.ok(app.includes("function exportSvg(){download(new Blob([serializeExportSvg()]"));
  assert.ok(app.includes("function exportPng(){var url=URL.createObjectURL(new Blob([serializeExportSvg()]"));
  assert.match(html,/id="export-png"/);
});

test("document-space transform helpers are shared across inspector, keyboard and adapter scopes",()=>{
  const app=fs.readFileSync(path.join(__dirname,"..","js/app.js"),"utf8");
  assert.match(app,/function layerMatrix\(layer\)/);
  assert.match(app,/function matrixText\(m\)/);
  assert.match(app,/function nodeDocumentBounds\(layer,id\)/);
  assert.match(app,/function translateNodeDocument\(layer,id,dx,dy\)/);
  assert.match(app,/selectedObjects\(layer\)\.forEach\(function\(node\).*translateNodeDocument\(layer,node\.nodeId,dx,dy\)/);
});

test("versioned workflow manifest is derived from the registered generators and preset stages",()=>{
  const engine=loadEngine(),manifest=engine.getWorkflowManifest();
  assert.equal(manifest.format,"ELI-LAB-SVG-COMPOSER-WORKFLOW");
  assert.equal(manifest.schemaVersion,1);
  assert.equal(manifest.generatorOutput,"editable-svg-tree");
  assert.equal(manifest.stageOutput,"svg-filter");
  assert.deepEqual(Array.from(manifest.generators,x=>x.id).sort(),Array.from(engine.generators,x=>x.id).sort());
  assert.deepEqual(Array.from(manifest.presetStages,x=>x.id),Array.from(engine.presets,x=>x.id));
  assert.equal(new Set(manifest.generators.map(x=>x.id)).size,manifest.generators.length);
  assert.equal(new Set(manifest.presetStages.map(x=>x.id)).size,manifest.presetStages.length);
  assert.ok(manifest.generators.every(x=>x.version===1&&x.deterministic&&x.parameters.includes("seed")));
  assert.ok(manifest.presetStages.every(x=>x.version===1&&x.bypass&&x.intensityRange.min===0&&x.intensityRange.max===100));
});
test("workflow manifest returns detached descriptors rather than mutable engine registry objects",()=>{
  const engine=loadEngine(),first=engine.getWorkflowManifest();
  first.generators[0].name="MUTATED";first.presetStages[0].renderer="MUTATED";
  const second=engine.getWorkflowManifest();
  assert.notEqual(second.generators[0].name,"MUTATED");
  assert.notEqual(second.presetStages[0].renderer,"MUTATED");
});
test("every built-in generator preserves seed provenance and reproduces its editable output",()=>{
  const engine=loadEngine();
  for(const generator of engine.generators){
    const context={width:1600,height:900,seed:81273,density:7,complexity:8,palette:"mineral"};
    const a=engine.generate(generator.id,context),b=engine.generate(generator.id,context);
    assert.equal(JSON.stringify(a.tree),JSON.stringify(b.tree),generator.id);
    assert.equal(a.source.seed,context.seed,generator.id);
    assert.equal(a.source.generatorId,generator.id);
    assert.equal(a.source.generatorVersion,1);
  }
});
test("preset pipeline reordering and bypass preserve authored stage order and stage identities",()=>{
  const engine=loadEngine();
  const stack=[engine.createStage("halation"),engine.createStage("print-grain"),engine.createStage("micro-displacement")];
  const ids=stack.map(x=>x.id);
  const reordered=[stack[2],stack[0],stack[1]];
  reordered[1].enabled=false;
  const evaluated=engine.evaluatePipeline(reordered);
  assert.deepEqual(Array.from(evaluated,x=>x.type),["micro-displacement","print-grain"]);
  assert.deepEqual(Array.from(evaluated,x=>x.id),[ids[2],ids[1]]);
  assert.deepEqual(Array.from(evaluated,x=>x.index),[0,1]);
});

test("generator-aware subtree regeneration preserves selected and sibling identity", () => {
  const engine = loadEngine();
  const layer = engine.generate("geometry-field", { width: 900, height: 600, seed: 11, density: 4, complexity: 5, palette: "mono" });
  let nextId = 0;
  engine.walkTree(layer.tree, node => { node.nodeId = node.nodeId || "generated-" + (++nextId); });
  const selected = layer.tree.children[0], sibling = layer.tree.children[1];
  const selectedId = selected.nodeId, siblingSnapshot = JSON.stringify(sibling);
  const before = JSON.stringify(selected.attrs);
  const result = engine.regenerateSubtree(layer, selectedId, { width: 900, height: 600, seed: 29, density: 4, complexity: 5, palette: "mineral" });
  assert.equal(result.node.nodeId, selectedId);
  assert.notEqual(JSON.stringify(result.node.attrs), before);
  assert.equal(layer.tree.children[1], sibling);
  assert.equal(JSON.stringify(sibling), siblingSnapshot);
  assert.equal(layer.source.seed, 29);
  assert.equal(layer.source.generatorId, "geometry-field");
  assert.ok(layer.tree.children.every(node => node.tag && Array.isArray(node.children)));
});

test("scene assembly subtree regeneration retains slot provenance and node identity", () => {
  const engine = loadEngine();
  const scene = engine.generateScene("station-crossing", { width: 1200, height: 800, seed: 7, density: 4, complexity: 5, palette: "paper" });
  const layer = scene.layers.find(item => item.source.slotId === "train");
  let nextId = 0;
  engine.walkTree(layer.tree, node => { node.nodeId = node.nodeId || "scene-" + (++nextId); });
  const selected = layer.tree.children[0], sibling = layer.tree.children[1];
  const selectedId = selected.nodeId;
  const recipe = engine.createSceneRecipe(scene);
  const restored = engine.restoreSceneFromRecipe(recipe).layers.find(item => item.source.slotId === "train");
  assert.equal(restored.source.family, "station-crossing");
  assert.equal(restored.source.seed, 7);
  const result = engine.regenerateSubtree(layer, selectedId, { width: 1200, height: 800, seed: 18, density: 4, complexity: 5, palette: "paper", sceneFamily: "station-crossing" });
  assert.equal(result.node.nodeId, selectedId);
  assert.equal(layer.tree.children[1], sibling);
  assert.equal(layer.source.slotId, "train");
  assert.equal(layer.source.family, "station-crossing");
  assert.equal(layer.source.seed, 18);
  assert.equal(layer.source.type, "scene-assembly");
});

test("subtree regeneration retains originating parameters and rejects variable topology", () => {
  const engine = loadEngine();
  const layer = engine.generate("geometry-field", { width: 900, height: 600, seed: 11, density: 4, complexity: 5, palette: "mineral" });
  let nextId = 0;
  engine.walkTree(layer.tree, node => { node.nodeId = node.nodeId || "context-" + (++nextId); });
  const selectedId = layer.tree.children[0].nodeId;
  engine.regenerateSubtree(layer, selectedId, { width: 900, height: 600, seed: 12 });
  assert.equal(layer.source.parameters.density, 4);
  assert.equal(layer.source.parameters.complexity, 5);
  assert.equal(layer.source.palette, "mineral");
  const variable = engine.generate("modular-grid", { width: 900, height: 600, seed: 3, density: 2, complexity: 5 });
  let variableId = 0;
  engine.walkTree(variable.tree, node => { node.nodeId = node.nodeId || "variable-" + (++variableId); });
  const before = JSON.stringify(variable);
  assert.throws(() => engine.regenerateSubtree(variable, variable.tree.children[0].nodeId, { width: 900, height: 600, seed: 4, density: 10, complexity: 5 }), /sibling structure/);
  assert.equal(JSON.stringify(variable), before);
});

test("subtree regeneration rejects unsupported sources and unmappable paths without mutation", () => {
  const engine = loadEngine();
  const imported = { id: "imported", tree: { tag: "g", nodeId: "root", attrs: {}, children: [] }, source: { type: "imported-svg" } };
  const before = JSON.stringify(imported);
  assert.throws(() => engine.regenerateSubtree(imported, "root", { seed: 2 }), /no supported generator source/);
  assert.equal(JSON.stringify(imported), before);
  const generated = engine.generate("modular-grid", { width: 600, height: 400, seed: 2 });
  generated.tree.nodeId = "grid-root";
  assert.throws(() => engine.regenerateSubtree(generated, "missing-node", { width: 600, height: 400, seed: 3 }), /no longer in the generated tree/);
});


test("subtree regeneration inspection is non-mutating and reports stable compatibility codes", () => {
  const engine = loadEngine();
  const layer = engine.generate("geometry-field", { width: 900, height: 600, seed: 11, density: 4, complexity: 5, palette: "mono" });
  let nextId = 0;
  engine.walkTree(layer.tree, node => { node.nodeId = node.nodeId || "inspect-" + (++nextId); });
  const selectedId = layer.tree.children[0].nodeId;
  const before = JSON.stringify(layer);
  const report = engine.inspectSubtreeRegeneration(layer, selectedId, { width: 900, height: 600, seed: 19 });
  assert.equal(report.supported, true);
  assert.equal(report.status, "supported");
  assert.equal(report.reasonCode, "ready");
  assert.equal(report.preservesSelectedNodeIdentity, true);
  assert.equal(report.leavesUnrelatedSiblingsUntouched, true);
  assert.equal(JSON.stringify(layer), before);

  const imported = { id: "imported", tree: { tag: "g", nodeId: "root", attrs: {}, children: [] }, source: { type: "imported-svg" } };
  const unsupported = engine.inspectSubtreeRegeneration(imported, "root", { seed: 2 });
  assert.equal(unsupported.supported, false);
  assert.equal(unsupported.reasonCode, "unsupported-source");

  const variable = engine.generate("modular-grid", { width: 900, height: 600, seed: 3, density: 2, complexity: 5 });
  let variableId = 0;
  engine.walkTree(variable.tree, node => { node.nodeId = node.nodeId || "inspect-variable-" + (++variableId); });
  const variableBefore = JSON.stringify(variable);
  const incompatible = engine.inspectSubtreeRegeneration(variable, variable.tree.children[0].nodeId,
    { width: 900, height: 600, seed: 4, density: 10, complexity: 5 });
  assert.equal(incompatible.supported, false);
  assert.equal(incompatible.reasonCode, "topology-mismatch");
  assert.equal(JSON.stringify(variable), variableBefore);
});
