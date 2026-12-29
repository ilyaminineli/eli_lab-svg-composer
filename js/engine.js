(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var palettes = {
    mono: { background: "#e8e8e2", ink: "#191b18", secondary: "#a6a99f", accent: "#c7d98a" },
    signal: { background: "#e7e3d9", ink: "#171816", secondary: "#d64d3c", accent: "#d64d3c" },
    mineral: { background: "#d9d9c9", ink: "#252c23", secondary: "#71816a", accent: "#a4b18d" },
    paper: { background: "#eee6d6", ink: "#39332d", secondary: "#aa987f", accent: "#866e58" }
  };
  function id(prefix) { return (prefix || "id") + "-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 0xffffff).toString(36); }
  function clone(value) { return typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value)); }
  function random(seed) {
    var value = (Number(seed) || 1) >>> 0;
    return function () { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
  }
  function node(tag, attrs, text) { var n = { tag: tag, attrs: attrs || {}, children: [] }; if (text !== undefined) n.text = String(text); return n; }
  function group(name, children) { return { tag: "g", name: name, attrs: {}, children: children }; }
  function context(raw) {
    raw = raw || {};
    return {
      width: Math.max(16, Number(raw.width) || 1200),
      height: Math.max(16, Number(raw.height) || 1200),
      seed: Number(raw.seed) || 1,
      density: Math.max(1, Math.min(10, Number(raw.density) || 5)),
      complexity: Math.max(1, Math.min(10, Number(raw.complexity) || 6)),
      palette: palettes[raw.palette] || palettes.mono
    };
  }
  var generators = Object.create(null);
  function registerGenerator(definition) { if (!definition || !definition.id || generators[definition.id]) throw new Error("Invalid or duplicate generator."); generators[definition.id] = definition; }
  function generate(type, raw) {
    var definition = generators[type];
    if (!definition) throw new Error("Unknown generator: " + type);
    var result = definition.generate(context(raw));
    if (!result || !result.tree || !result.bounds) throw new Error("Invalid generator result.");
    result.source = { type: "generator", generatorId: type, generatorVersion: definition.version || 1, seed: Number(raw && raw.seed) || 1, width: context(raw).width, height: context(raw).height, palette: raw && palettes[raw.palette] ? raw.palette : "mono", parameters: { density: Number(raw && raw.density) || 5, complexity: Number(raw && raw.complexity) || 6 } };
    result.layer = {
      id: id("layer"), name: result.name, kind: "vector", visible: true, locked: false, opacity: 1,
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
      bounds: result.bounds, tree: result.tree, source: result.source
    };
    return result.layer;
  }
  registerGenerator({ id: "geometry-field", name: "Geometry Field", symbol: "◈", generate: function (c) {
    var r = random(c.seed), p = c.palette, children = [], margin = Math.min(c.width, c.height) * .12, count = 7 + c.density * 2;
    for (var i = 0; i < count; i++) {
      var size = Math.min(c.width, c.height) * (.025 + r() * (.06 + c.complexity * .009));
      var x = margin + r() * (c.width - margin * 2), y = margin + r() * (c.height - margin * 2);
      var base = { fill: i % 5 === 0 ? p.secondary : "none", stroke: p.ink, "stroke-width": 1.4 + c.complexity * .22 };
      if (i % 4 === 0) children.push(node("rect", Object.assign({ x: x-size/2, y: y-size/2, width: size, height: size, transform: "rotate(" + Math.round(r()*90) + " " + x + " " + y + ")" }, base)));
      else if (i % 4 === 1) children.push(node("circle", Object.assign({ cx: x, cy: y, r: size/2 }, base)));
      else if (i % 4 === 2) children.push(node("polygon", Object.assign({ points: x+","+(y-size/2)+" "+(x+size/2)+","+(y+size/2)+" "+(x-size/2)+","+(y+size/2) }, base)));
      else children.push(node("path", { d: "M "+(x-size/2)+" "+y+" H "+(x+size/2)+" M "+x+" "+(y-size/2)+" V "+(y+size/2), fill: "none", stroke: p.ink, "stroke-width": 2 }));
    }
    var rad = Math.min(c.width,c.height)*.19, cx=c.width/2, cy=c.height/2;
    children.push(node("circle",{cx:cx,cy:cy,r:rad,fill:"none",stroke:p.ink,"stroke-width":3}));
    children.push(node("circle",{cx:cx,cy:cy,r:rad*.68,fill:"none",stroke:p.secondary,"stroke-width":1.5,"stroke-dasharray":"5 8"}));
    children.push(node("path",{d:"M "+(cx-rad*1.2)+" "+cy+" H "+(cx+rad*1.2)+" M "+cx+" "+(cy-rad*1.2)+" V "+(cy+rad*1.2),stroke:p.ink,"stroke-width":1.2}));
    return {name:"GEOMETRY FIELD",tree:group("Geometry Field",children),bounds:{x:margin,y:margin,width:c.width-2*margin,height:c.height-2*margin}};
  }});
  registerGenerator({ id: "orbital-system", name: "Orbital System", symbol: "◎", generate: function (c) {
    var r=random(c.seed),p=c.palette,children=[],cx=c.width/2,cy=c.height/2,base=Math.min(c.width,c.height)*.34,rings=3+c.complexity;
    for(var i=0;i<rings;i++){var radius=base*(.25+i/(rings+1)*.78);children.push(node("circle",{cx:cx,cy:cy,r:radius,fill:"none",stroke:i%3===0?p.secondary:p.ink,"stroke-width":i%2?1:2,"stroke-dasharray":i%3===1?"3 7":"none"}));}
    var marks=12+c.density*4;
    for(var j=0;j<marks;j++){var a=Math.PI*2*j/marks+r()*.04,inside=base*(.13+r()*.12),outside=base*(.93+r()*.12),x1=cx+Math.cos(a)*inside,y1=cy+Math.sin(a)*inside,x2=cx+Math.cos(a)*outside,y2=cy+Math.sin(a)*outside;children.push(node("line",{x1:x1,y1:y1,x2:x2,y2:y2,stroke:p.ink,"stroke-width":j%4===0?2:.8,opacity:.45+r()*.55}));if(j%3===0)children.push(node("circle",{cx:x2,cy:y2,r:3+r()*5,fill:j%2?p.ink:p.secondary}));}
    children.push(node("circle",{cx:cx,cy:cy,r:base*.055,fill:p.ink}));
    return {name:"ORBITAL SYSTEM",tree:group("Orbital System",children),bounds:{x:cx-base*1.1,y:cy-base*1.1,width:base*2.2,height:base*2.2}};
  }});
  registerGenerator({ id: "modular-grid", name: "Modular Grid", symbol: "▦", generate: function (c) {
    var r=random(c.seed),p=c.palette,children=[],cols=5+c.density,rows=5+Math.round(c.density*.7),m=Math.min(c.width,c.height)*.12,cw=(c.width-2*m)/cols,ch=(c.height-2*m)/rows;
    children.push(node("rect",{x:m,y:m,width:cw*cols,height:ch*rows,fill:"none",stroke:p.ink,"stroke-width":1}));
    for(var x=1;x<cols;x++)children.push(node("line",{x1:m+x*cw,y1:m,x2:m+x*cw,y2:m+rows*ch,stroke:p.secondary,"stroke-width":.7}));
    for(var y=1;y<rows;y++)children.push(node("line",{x1:m,y1:m+y*ch,x2:m+cols*cw,y2:m+y*ch,stroke:p.secondary,"stroke-width":.7}));
    for(var k=0;k<cols*rows;k++)if(r()<.2+c.complexity*.035){var gx=k%cols,gy=Math.floor(k/cols),inset=Math.min(cw,ch)*(.12+r()*.18);children.push(node("rect",{x:m+gx*cw+inset,y:m+gy*ch+inset,width:cw-2*inset,height:ch-2*inset,fill:r()>.55?p.ink:p.secondary,opacity:.35+r()*.55}));}
    return {name:"MODULAR GRID",tree:group("Modular Grid",children),bounds:{x:m,y:m,width:cw*cols,height:ch*rows}};
  }});
  registerGenerator({ id: "organic-contours", name: "Organic Contours", symbol: "⌁", generate: function (c) {
    var r=random(c.seed),p=c.palette,children=[],cx=c.width/2,cy=c.height/2,size=Math.min(c.width,c.height)*.32,count=7+c.density*2;
    for(var i=0;i<count;i++){var y=cy-size+i*(size*2/(count-1)),amp=size*(.1+r()*.35),phase=r()*6.28,steps=26+c.complexity*5,d="";for(var j=0;j<=steps;j++){var x=cx-size+j*(size*2/steps),yy=y+Math.sin(j/steps*6.28+phase)*amp+Math.sin(j/steps*18.8+phase*1.3)*amp*.16;d+=(j===0?"M ":" L ")+x.toFixed(2)+" "+yy.toFixed(2);}children.push(node("path",{d:d,fill:"none",stroke:i%4===0?p.secondary:p.ink,"stroke-width":i%3===0?1.8:.9,opacity:.45+r()*.5}));}
    return {name:"ORGANIC CONTOURS",tree:group("Organic Contours",children),bounds:{x:cx-size,y:cy-size*1.5,width:size*2,height:size*3}};
  }});
  registerGenerator({ id: "type-specimen", name: "Type Specimen", symbol: "T", generate: function (c) {
    var p=c.palette,m=Math.min(c.width,c.height)*.1,s=Math.min(c.width,c.height)*.105,children=[];
    children.push(node("text",{x:m,y:c.height*.43,fill:p.ink,"font-family":"Arial, sans-serif","font-size":s,"font-weight":"700","letter-spacing":-s*.055},"FORM / FIELD"));
    children.push(node("text",{x:m+3,y:c.height*.49,fill:p.secondary,"font-family":"monospace","font-size":s*.16,"letter-spacing":s*.025},"GENERATIVE STUDY — 001"));
    children.push(node("line",{x1:m,y1:c.height*.54,x2:c.width-m,y2:c.height*.54,stroke:p.ink,"stroke-width":1.2}));
    children.push(node("text",{x:m,y:c.height*.59,fill:p.ink,"font-family":"monospace","font-size":s*.12},"ELI LAB / VECTOR COMPOSITION"));
    children.push(node("rect",{x:m,y:m,width:c.width-2*m,height:c.height-2*m,fill:"none",stroke:p.ink,"stroke-width":1}));
    for(var i=0;i<7;i++)children.push(node("line",{x1:c.width*.63,y1:c.height*.68+i*12,x2:c.width-m,y2:c.height*.68+i*12,stroke:p.secondary,"stroke-width":1}));
    return {name:"TYPE SPECIMEN",tree:group("Type Specimen",children),bounds:{x:m,y:m,width:c.width-2*m,height:c.height-2*m}};
  }});
  var sceneFamilies = [
    {id:"station-crossing",name:"Station / Crossing",slotIds:["paper","architecture","railway","train","signals","figure","annotation"]},
    {id:"street-corner",name:"Street Corner",slotIds:["sky","architecture","street","street-furniture","vegetation","vehicles","annotation"]},
    {id:"interior-room",name:"Interior / Room",slotIds:["architecture","windows","furniture","objects","annotation"]},
    {id:"landscape",name:"Landscape",slotIds:["sky","terrain","vegetation","foreground","annotation"]},
    {id:"editorial-environment",name:"Editorial Environment",slotIds:["surface","hero-object","supporting-forms","annotation"]}
  ];

  var sceneGrammars = {
    "station-crossing": {
      version: 1, name: "STATION / CROSSING",
      roles: [
        { slotId: "paper", role: "substrate", label: "Paper / registration", dependsOn: [] },
        { slotId: "architecture", role: "structure", label: "Station / platform", dependsOn: ["paper"] },
        { slotId: "railway", role: "infrastructure", label: "Tracks / crossing", dependsOn: ["architecture"] },
        { slotId: "train", role: "vehicle", label: "Local train", dependsOn: ["railway"] },
        { slotId: "signals", role: "infrastructure", label: "Signals / barrier", dependsOn: ["railway"] },
        { slotId: "figure", role: "presence", label: "Waiting figure", dependsOn: ["railway"] },
        { slotId: "annotation", role: "notation", label: "Editorial annotation", dependsOn: ["paper", "architecture"] }
      ],
      anchors: {},
      constraints: [
        { id: "train-clearance", label: "Train / track clearance", type: "gap", source: "train", target: "railway", axis: "y", relation: "before", gap: 0.035, unit: "ratio" },
        { id: "figure-train-clearance", label: "Figure / train clearance", type: "gap", source: "figure", target: "train", axis: "x", relation: "before", gap: 0.025, unit: "ratio" },
        { id: "annotation-safe-frame", label: "Annotation / safe frame", type: "frame", source: "annotation", padding: { x: 0.025, y: 0.025 }, unit: "ratio" }
      ]
    },
    "street-corner": {
      version: 1, name: "STREET CORNER",
      roles: [
        { slotId: "sky", role: "atmosphere", label: "Sky / light", dependsOn: [] },
        { slotId: "architecture", role: "structure", label: "Buildings", dependsOn: ["sky"] },
        { slotId: "street", role: "infrastructure", label: "Road / pavement", dependsOn: ["architecture"] },
        { slotId: "street-furniture", role: "objects", label: "Street furniture", dependsOn: ["street"] },
        { slotId: "vegetation", role: "organic", label: "Vegetation", dependsOn: ["street"] },
        { slotId: "vehicles", role: "vehicles", label: "Vehicles", dependsOn: ["street"] },
        { slotId: "annotation", role: "notation", label: "Annotation", dependsOn: ["sky"] }
      ],
      anchors: {},
      constraints: [
        { id: "building-road-separation", label: "Building / road separation", type: "gap", source: "architecture", target: "street", axis: "y", relation: "before", gap: 0.005, unit: "ratio" },
        { id: "street-furniture-frame", label: "Street furniture / frame", type: "frame", source: "street-furniture", padding: { x: 0.02, y: 0.02 }, unit: "ratio" },
        { id: "street-annotation-frame", label: "Annotation / safe frame", type: "frame", source: "annotation", padding: { x: 0.025, y: 0.025 }, unit: "ratio" }
      ]
    },
    "interior-room": {
      version: 1, name: "INTERIOR / ROOM",
      roles: [
        { slotId: "architecture", role: "enclosure", label: "Wall / floor", dependsOn: [] },
        { slotId: "windows", role: "light-source", label: "Window / light", dependsOn: ["architecture"] },
        { slotId: "furniture", role: "furniture", label: "Furniture", dependsOn: ["architecture"] },
        { slotId: "objects", role: "object", label: "Room objects", dependsOn: ["furniture"] },
        { slotId: "annotation", role: "notation", label: "Annotation", dependsOn: ["architecture"] }
      ],
      anchors: { furniture: { surface: { x: 0.5, y: 0.28 } } },
      constraints: [
        { id: "window-in-room", label: "Window / room enclosure", type: "contain", source: "windows", target: "architecture", padding: { x: 0.015, y: 0.015 }, unit: "ratio" },
        { id: "object-on-table", label: "Object / tabletop contact", type: "anchor", source: "objects", target: "furniture", axis: "y", sourceAnchor: "bottom", targetAnchor: "surface", offset: 0, unit: "ratio" },
        { id: "interior-annotation-frame", label: "Annotation / safe frame", type: "frame", source: "annotation", padding: { x: 0.025, y: 0.025 }, unit: "ratio" }
      ]
    },
    "landscape": {
      version: 1, name: "LANDSCAPE",
      roles: [
        { slotId: "sky", role: "atmosphere", label: "Sky / light", dependsOn: [] },
        { slotId: "terrain", role: "landform", label: "Terrain", dependsOn: ["sky"] },
        { slotId: "vegetation", role: "organic", label: "Vegetation", dependsOn: ["terrain"] },
        { slotId: "foreground", role: "foreground", label: "Foreground", dependsOn: ["terrain"] },
        { slotId: "annotation", role: "notation", label: "Annotation", dependsOn: ["sky"] }
      ],
      anchors: {},
      constraints: [
        { id: "vegetation-in-terrain", label: "Vegetation / terrain region", type: "contain", source: "vegetation", target: "terrain", padding: { x: 0.01, y: 0.01 }, unit: "ratio" },
        { id: "landscape-annotation-frame", label: "Annotation / safe frame", type: "frame", source: "annotation", padding: { x: 0.025, y: 0.025 }, unit: "ratio" }
      ]
    },
    "editorial-environment": {
      version: 1, name: "EDITORIAL ENVIRONMENT",
      roles: [
        { slotId: "surface", role: "substrate", label: "Paper / grid", dependsOn: [] },
        { slotId: "hero-object", role: "subject", label: "Hero object", dependsOn: ["surface"] },
        { slotId: "supporting-forms", role: "support", label: "Supporting forms", dependsOn: ["hero-object"] },
        { slotId: "annotation", role: "notation", label: "Typography", dependsOn: ["surface"] }
      ],
      anchors: {},
      constraints: [
        { id: "hero-on-plate", label: "Hero object / plate", type: "contain", source: "hero-object", target: "surface", padding: { x: 0.02, y: 0.02 }, unit: "ratio" },
        { id: "editorial-type-on-plate", label: "Typography / plate", type: "contain", source: "annotation", target: "surface", padding: { x: 0.02, y: 0.02 }, unit: "ratio" }
      ]
    }
  };
  function validateSceneGrammar(family) {
    var grammar = sceneGrammars[family];
    if (!grammar || !Array.isArray(grammar.roles) || !Array.isArray(grammar.constraints)) throw new Error("Unknown or invalid scene grammar.");
    var roles = Object.create(null), visiting = new Set(), visited = new Set();
    grammar.roles.forEach(function (role) {
      if (!role.slotId || roles[role.slotId]) throw new Error("Scene grammar contains a duplicate role.");
      roles[role.slotId] = role;
    });
    function visit(slotId) {
      if (visited.has(slotId)) return;
      if (visiting.has(slotId)) throw new Error("Scene grammar dependency cycle.");
      if (!roles[slotId]) throw new Error("Scene grammar dependency references an unknown role.");
      visiting.add(slotId);
      (roles[slotId].dependsOn || []).forEach(visit);
      visiting.delete(slotId);
      visited.add(slotId);
    }
    Object.keys(roles).forEach(visit);
    grammar.constraints.forEach(function (constraint) {
      if (!constraint.id || !roles[constraint.source]) throw new Error("Scene grammar constraint has an unknown source role.");
      if (constraint.target && !roles[constraint.target]) throw new Error("Scene grammar constraint has an unknown target role.");
      if (["gap", "anchor", "contain", "frame"].indexOf(constraint.type) < 0) throw new Error("Unsupported scene grammar constraint.");
    });
    return true;
  }
  function sceneLayerRect(layer) {
    var bounds = layer.bounds || { x: 0, y: 0, width: 0, height: 0 };
    var transform = layer.transform || {};
    var sx = Math.abs(Number(transform.scaleX) || 1), sy = Math.abs(Number(transform.scaleY) || 1);
    var left = Number(bounds.x || 0) * sx + (Number(transform.x) || 0);
    var top = Number(bounds.y || 0) * sy + (Number(transform.y) || 0);
    var width = Math.max(0, Number(bounds.width) || 0) * sx;
    var height = Math.max(0, Number(bounds.height) || 0) * sy;
    return { left: left, top: top, right: left + width, bottom: top + height, width: width, height: height };
  }
  function sceneAnchor(rect, anchor, axis, custom) {
    if (custom && Number.isFinite(custom.x) && Number.isFinite(custom.y)) {
      return axis === "x" ? rect.left + rect.width * custom.x : rect.top + rect.height * custom.y;
    }
    if (axis === "x") {
      if (anchor === "left") return rect.left;
      if (anchor === "right") return rect.right;
      return rect.left + rect.width * 0.5;
    }
    if (anchor === "top") return rect.top;
    if (anchor === "bottom") return rect.bottom;
    return rect.top + rect.height * 0.5;
  }
  function scenePadding(value, axis, size) {
    if (value && typeof value === "object") return Math.max(0, Number(value[axis]) || 0) * size;
    return Math.max(0, Number(value) || 0) * size;
  }
  function sceneContainDelta(source, target, paddingX, paddingY) {
    var left = target.left + paddingX, right = target.right - paddingX;
    var top = target.top + paddingY, bottom = target.bottom - paddingY;
    if (source.width > right - left || source.height > bottom - top) return { unsatisfied: true, dx: 0, dy: 0 };
    var dx = source.left < left ? left - source.left : (source.right > right ? right - source.right : 0);
    var dy = source.top < top ? top - source.top : (source.bottom > bottom ? bottom - source.bottom : 0);
    return { unsatisfied: false, dx: dx, dy: dy };
  }
  function applySceneGrammar(scene) {
    var grammar = sceneGrammars[scene.family];
    if (!grammar) return scene;
    validateSceneGrammar(scene.family);
    var results = [];
    grammar.constraints.forEach(function (rule) {
      var source = scene.layers.find(function (layer) { return layer.source && layer.source.slotId === rule.source; });
      var target = rule.target ? scene.layers.find(function (layer) { return layer.source && layer.source.slotId === rule.target; }) : null;
      if (!source || (rule.target && !target)) {
        results.push({ id: rule.id, status: "missing", dx: 0, dy: 0 });
        return;
      }
      var sourceRect = sceneLayerRect(source), targetRect = target ? sceneLayerRect(target) : null;
      var dx = 0, dy = 0, unsatisfied = false;
      if (rule.type === "gap") {
        var axis = rule.axis === "x" ? "x" : "y";
        var extent = axis === "x" ? scene.width : scene.height;
        var gap = (Number(rule.gap) || 0) * (rule.unit === "ratio" ? extent : 1);
        if (axis === "y" && rule.relation === "before") dy = Math.min(0, targetRect.top - gap - sourceRect.bottom);
        else if (axis === "y" && rule.relation === "after") dy = Math.max(0, targetRect.bottom + gap - sourceRect.top);
        else if (axis === "x" && rule.relation === "before") dx = Math.min(0, targetRect.left - gap - sourceRect.right);
        else if (axis === "x" && rule.relation === "after") dx = Math.max(0, targetRect.right + gap - sourceRect.left);
      } else if (rule.type === "anchor") {
        var anchorAxis = rule.axis === "x" ? "x" : "y";
        var dimension = anchorAxis === "x" ? scene.width : scene.height;
        var custom = grammar.anchors && grammar.anchors[rule.target] && grammar.anchors[rule.target][rule.targetAnchor];
        var sourcePoint = sceneAnchor(sourceRect, rule.sourceAnchor, anchorAxis, null);
        var targetPoint = sceneAnchor(targetRect, rule.targetAnchor, anchorAxis, custom);
        var offset = (Number(rule.offset) || 0) * (rule.unit === "ratio" ? dimension : 1);
        if (anchorAxis === "x") dx = targetPoint + offset - sourcePoint;
        else dy = targetPoint + offset - sourcePoint;
      } else if (rule.type === "contain") {
        var px = scenePadding(rule.padding, "x", scene.width), py = scenePadding(rule.padding, "y", scene.height);
        var contained = sceneContainDelta(sourceRect, targetRect, px, py);
        dx = contained.dx; dy = contained.dy; unsatisfied = contained.unsatisfied;
      } else if (rule.type === "frame") {
        var fx = scenePadding(rule.padding, "x", scene.width), fy = scenePadding(rule.padding, "y", scene.height);
        var frame = { left: fx, top: fy, right: scene.width - fx, bottom: scene.height - fy };
        frame.width = frame.right - frame.left; frame.height = frame.bottom - frame.top;
        var framed = sceneContainDelta(sourceRect, frame, 0, 0);
        dx = framed.dx; dy = framed.dy; unsatisfied = framed.unsatisfied;
      }
      var locked = scene.slots && scene.slots.some(function (slot) { return slot.id === rule.source && slot.locked; });
      var status = unsatisfied ? (locked ? "locked" : "unsatisfied") : "satisfied";
      if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
        if (locked) status = "locked";
        else {
          source.transform = source.transform || { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
          source.transform.x = (Number(source.transform.x) || 0) + dx;
          source.transform.y = (Number(source.transform.y) || 0) + dy;
          status = "adjusted";
        }
      }
      results.push({ id: rule.id, status: status, dx: Number(dx.toFixed(3)), dy: Number(dy.toFixed(3)) });
    });
    scene.grammar = { id: "scene-grammar/" + scene.family, version: grammar.version, name: grammar.name,
      roles: clone(grammar.roles), constraints: clone(grammar.constraints), results: results };
    return scene;
  }

  function sceneSlot(idValue,label,description,enabled){return {id:idValue,label:label,description:description||label,enabled:enabled!==false,locked:false,version:1};}
  function makeSceneLayer(name,slotId,children,bounds){
    return {id:id("layer"),name:name,kind:"vector",visible:true,locked:false,opacity:1,transform:{x:0,y:0,rotation:0,scaleX:1,scaleY:1},bounds:bounds,tree:group(name,children),source:{type:"scene-assembly",slotId:slotId,editable:true}};
  }
  function buildStationScene(c){
    var r=random(c.seed),p=c.palette,w=c.width,h=c.height,layers=[],ink=p.ink,mid=p.secondary,accent=p.accent,m=w*.055;
    var paper=[node("rect",{x:0,y:0,width:w,height:h,fill:p.background}),node("rect",{x:m,y:m,width:w-2*m,height:h-2*m,fill:"none",stroke:ink,"stroke-width":2}),node("path",{d:"M "+(m+18)+" "+(m+18)+" h 26 M "+(w-m-18)+" "+(m+18)+" h -26 M "+(m+18)+" "+(h-m-18)+" h 26 M "+(w-m-18)+" "+(h-m-18)+" h -26",fill:"none",stroke:mid,"stroke-width":1})];
    for(var i=0;i<92;i++){var x=m+24+r()*(w-2*m-48),y=m+24+r()*(h-2*m-48);paper.push(node("circle",{cx:x,cy:y,r:.5+r()*1.8,fill:i%4?ink:mid,opacity:.06+r()*.13}));}
    layers.push(makeSceneLayer("01 / PAPER & FIELD","paper",paper,{x:0,y:0,width:w,height:h}));
    var ax=w*.12,ay=h*.22,aw=w*.52,ah=h*.27,roof=h*.18;
    var architecture=[node("rect",{x:ax,y:ay,width:aw,height:ah,fill:p.background,stroke:ink,"stroke-width":5}),node("polygon",{points:(ax-28)+","+ay+" "+(ax+aw*.12)+","+roof+" "+(ax+aw*.9)+","+roof+" "+(ax+aw+28)+","+ay,fill:mid,stroke:ink,"stroke-width":5}),node("rect",{x:ax+34,y:ay+44,width:aw-68,height:ah-80,fill:"none",stroke:ink,"stroke-width":2})];
    for(var wi=0;wi<5;wi++){var wx=ax+58+wi*(aw-116)/5;architecture.push(node("rect",{x:wx,y:ay+74,width:aw*.085,height:ah*.43,fill:wi%2?mid:p.background,stroke:ink,"stroke-width":3}));}
    architecture.push(node("rect",{x:ax+aw*.33,y:ay+ah*.43,width:aw*.18,height:ah*.57,fill:mid,stroke:ink,"stroke-width":3}));
    var py=h*.57;architecture.push(node("polygon",{points:"0 "+(py+38)+" "+w*.72+" "+(py+38)+" "+w*.92+" "+(py+105)+" 0 "+(py+105),fill:mid,stroke:ink,"stroke-width":3}),node("path",{d:"M 0 "+(py+25)+" H "+(w*.75)+" L "+(w*.94)+" "+(py+89),fill:"none",stroke:ink,"stroke-width":7}));
    for(var post=0;post<5;post++){var px=ax+post*aw*.19;architecture.push(node("rect",{x:px,y:ay+ah-5,width:12,height:py-ay-ah+14,fill:ink}));}
    layers.push(makeSceneLayer("02 / STATION & PLATFORM","architecture",architecture,{x:0,y:roof,width:w*.94,height:py+105-roof}));
    var horizon=h*.63,bottom=h*.96,vx=w*.69,rail=[node("polygon",{points:(vx-78)+","+horizon+" "+(vx+78)+","+horizon+" "+(w*.98)+","+bottom+" "+(w*.36)+","+bottom,fill:"#c2c0b4",stroke:ink,"stroke-width":4}),node("path",{d:"M "+(vx-28)+" "+horizon+" L "+(w*.47)+" "+bottom+" M "+(vx+28)+" "+horizon+" L "+(w*.81)+" "+bottom,fill:"none",stroke:ink,"stroke-width":10})];
    for(var sl=0;sl<25;sl++){var t=sl/24,yy=horizon+Math.pow(t,1.5)*(bottom-horizon),half=14+t*w*.18,cx=vx+t*(w*.62-vx);rail.push(node("line",{x1:cx-half,y1:yy,x2:cx+half,y2:yy+3+t*7,stroke:ink,"stroke-width":1.2+t*5,opacity:.72+r()*.28}));}
    rail.push(node("path",{d:"M 0 "+(h*.79)+" L "+(w*.38)+" "+(h*.79)+" L "+(w*.52)+" "+(h*.92)+" L 0 "+(h*.92)+" Z",fill:p.background,stroke:ink,"stroke-width":3}));
    for(var mark=0;mark<6;mark++){var mx=w*.04+mark*w*.045;rail.push(node("line",{x1:mx,y1:h*.81,x2:mx+36,y2:h*.9,stroke:ink,"stroke-width":8}));}
    layers.push(makeSceneLayer("03 / TRACKS & CROSSING PATH","railway",rail,{x:0,y:horizon,width:w,height:bottom-horizon}));
    var tx=w*.69,ty=h*.34,tw=w*.24,th=h*.22,train=[node("path",{d:"M "+tx+" "+(ty+th*.26)+" Q "+(tx+8)+" "+(ty-14)+" "+(tx+tw*.2)+" "+(ty-14)+" H "+(tx+tw*.88)+" Q "+(tx+tw)+" "+(ty-14)+" "+(tx+tw)+" "+(ty+th*.25)+" V "+(ty+th)+" H "+tx+" Z",fill:accent,stroke:ink,"stroke-width":5}),node("rect",{x:tx+20,y:ty+16,width:tw-40,height:th*.42,fill:p.background,stroke:ink,"stroke-width":3})];
    for(var win=0;win<4;win++)train.push(node("rect",{x:tx+32+win*(tw-76)/4,y:ty+26,width:tw*.13,height:th*.29,fill:mid,stroke:ink,"stroke-width":2}));
    train.push(node("line",{x1:tx+8,y1:ty+th*.69,x2:tx+tw-8,y2:ty+th*.69,stroke:ink,"stroke-width":4}),node("circle",{cx:tx+tw*.22,cy:ty+th*.98,r:13,fill:ink}),node("circle",{cx:tx+tw*.78,cy:ty+th*.98,r:13,fill:ink}));
    layers.push(makeSceneLayer("04 / LOCAL TRAIN","train",train,{x:tx,y:ty-15,width:tw,height:th+30}));
    var mx0=w*.86,signals=[node("line",{x1:mx0,y1:h*.27,x2:mx0,y2:h*.67,stroke:ink,"stroke-width":9}),node("rect",{x:mx0-22,y:h*.29,width:44,height:94,fill:mid,stroke:ink,"stroke-width":4}),node("circle",{cx:mx0,cy:h*.33,r:12,fill:accent,stroke:ink,"stroke-width":3}),node("circle",{cx:mx0,cy:h*.39,r:12,fill:p.background,stroke:ink,"stroke-width":3}),node("line",{x1:w*.56,y1:h*.72,x2:w*.95,y2:h*.72,stroke:ink,"stroke-width":8}),node("line",{x1:w*.56,y1:h*.72-11,x2:w*.95,y2:h*.72-11,stroke:accent,"stroke-width":3}),node("path",{d:"M "+(w*.1)+" "+(h*.2)+" Q "+(w*.48)+" "+(h*.09)+" "+(w*.83)+" "+(h*.23),stroke:ink,"stroke-width":2,fill:"none"})];
    for(var stripe=0;stripe<9;stripe++){var bx=w*.56+stripe*w*.043;signals.push(node("line",{x1:bx,y1:h*.72-3,x2:bx+18,y2:h*.72+3,stroke:stripe%2?ink:accent,"stroke-width":5}));}
    layers.push(makeSceneLayer("05 / SIGNALS & OVERHEAD WIRES","signals",signals,{x:w*.1,y:h*.09,width:w*.85,height:h*.63}));
    var fx=w*.25,fy=h*.68,figure=[node("ellipse",{cx:fx+20,cy:fy+82,rx:31,ry:8,fill:ink,opacity:.22}),node("circle",{cx:fx,cy:fy,r:16,fill:mid,stroke:ink,"stroke-width":3}),node("path",{d:"M "+(fx-20)+" "+(fy+20)+" Q "+fx+" "+(fy+10)+" "+(fx+19)+" "+(fy+23)+" L "+(fx+25)+" "+(fy+68)+" L "+(fx-24)+" "+(fy+68)+" Z",fill:mid,stroke:ink,"stroke-width":4}),node("path",{d:"M "+(fx-9)+" "+(fy+67)+" L "+(fx-18)+" "+(fy+107)+" M "+(fx+13)+" "+(fy+67)+" L "+(fx+25)+" "+(fy+107),stroke:ink,"stroke-width":8,"stroke-linecap":"round"}),node("path",{d:"M "+(fx-18)+" "+(fy+28)+" L "+(fx-38)+" "+(fy+59)+" M "+(fx+15)+" "+(fy+29)+" L "+(fx+38)+" "+(fy+50),stroke:ink,"stroke-width":7,"stroke-linecap":"round"})];
    layers.push(makeSceneLayer("06 / WAITING FIGURE","figure",figure,{x:fx-45,y:fy-20,width:90,height:132}));
    var annotations=[node("text",{x:w*.065,y:h*.105,fill:ink,"font-family":"monospace","font-size":18,"letter-spacing":3},"ELI LAB / FIELD STUDY"),node("text",{x:w*.065,y:h*.91,fill:ink,"font-family":"serif","font-size":38,"font-weight":"700"},"PATHS CROSSING"),node("text",{x:w*.065,y:h*.945,fill:ink,"font-family":"monospace","font-size":15,"letter-spacing":2},"駅前踏切 — STATION / 001"),node("rect",{x:w*.67,y:h*.82,width:w*.25,height:h*.075,fill:p.background,stroke:ink,"stroke-width":2}),node("text",{x:w*.685,y:h*.85,fill:ink,"font-family":"monospace","font-size":13},"PLATFORM / LOCAL LINE"),node("text",{x:w*.685,y:h*.875,fill:mid,"font-family":"monospace","font-size":10},"ARRIVAL : 06:42 / NO. 07")];
    layers.push(makeSceneLayer("07 / EDITORIAL ANNOTATION","annotation",annotations,{x:w*.05,y:h*.07,width:w*.88,height:h*.9}));
    return {name:"PATHS CROSSING / STATION",family:"station-crossing",width:w,height:h,seed:c.seed,layers:layers,slots:[
      sceneSlot("paper","PAPER / REGISTRATION","Paper field and deterministic fibre marks"),
      sceneSlot("architecture","STATION / PLATFORM","Station roof, facade, windows, supports and platform"),
      sceneSlot("railway","TRACKS / CROSSING","Perspective ballast, rails, sleepers and road"),
      sceneSlot("train","TRAIN CARRIAGE","Independent train carriage assembly"),
      sceneSlot("signals","SIGNALS / BARRIER","Signal mast, lamps, barrier and overhead wire"),
      sceneSlot("figure","WAITING FIGURE","Person silhouette and ground shadow"),
      sceneSlot("annotation","EDITORIAL ANNOTATION","Station signage, Japanese label and caption")
    ]};
  }
  function buildStreetScene(c){
    var p=c.palette,w=c.width,h=c.height,m=w*.06,layers=[];
    function add(name,slot,children,bounds){layers.push(makeSceneLayer(name,slot,children,bounds));}
    add("01 / SKY & FIELD","sky",[node("rect",{x:0,y:0,width:w,height:h,fill:p.background}),node("circle",{cx:w*.8,cy:h*.14,r:55,fill:p.accent,opacity:.6})],{x:0,y:0,width:w,height:h*.4});
    var buildings=[node("rect",{x:m,y:h*.22,width:w*.4,height:h*.48,fill:p.secondary,stroke:p.ink,"stroke-width":4}),node("polygon",{points:m+","+(h*.22)+" "+(m+90)+","+(h*.12)+" "+(m+w*.4)+","+(h*.22),fill:p.background,stroke:p.ink,"stroke-width":4}),node("rect",{x:w*.52,y:h*.17,width:w*.37,height:h*.53,fill:p.background,stroke:p.ink,"stroke-width":4})];
    for(var i=0;i<6;i++)buildings.push(node("rect",{x:m+25+i*48,y:h*.3,width:30,height:55,fill:p.background,stroke:p.ink,"stroke-width":2}));
    for(var j=0;j<4;j++)buildings.push(node("rect",{x:w*.56+j*76,y:h*.25,width:48,height:76,fill:p.secondary,stroke:p.ink,"stroke-width":2}));
    add("02 / BUILDINGS","architecture",buildings,{x:m,y:h*.12,width:w*.84,height:h*.58});
    add("03 / ROAD & PAVEMENT","street",[node("polygon",{points:"0 "+(h*.69)+" "+w+" "+(h*.69)+" "+w+" "+h+" 0 "+h,fill:"#c0beb4",stroke:p.ink,"stroke-width":3}),node("path",{d:"M "+(w*.45)+" "+(h*.7)+" L "+(w*.39)+" "+h+" M "+(w*.55)+" "+(h*.7)+" L "+(w*.61)+" "+h,stroke:p.ink,"stroke-width":4,fill:"none"})],{x:0,y:h*.69,width:w,height:h*.31});
    var objects=[];for(var k=0;k<4;k++){var x=w*(.13+k*.23);objects.push(node("line",{x1:x,y1:h*.55,x2:x,y2:h*.79,stroke:p.ink,"stroke-width":5}),node("circle",{cx:x,cy:h*.52,r:13,fill:p.accent,stroke:p.ink,"stroke-width":3}));}
    add("04 / STREET FURNITURE","street-furniture",objects,{x:w*.1,y:h*.48,width:w*.72,height:h*.35});
    add("05 / ANNOTATION","annotation",[node("text",{x:m,y:h*.09,fill:p.ink,"font-family":"monospace","font-size":17},"ELI LAB / URBAN OBSERVATION"),node("text",{x:m,y:h*.94,fill:p.ink,"font-family":"serif","font-size":36,"font-weight":"700"},"STREET CORNER")],{x:m,y:h*.06,width:w*.8,height:h*.9});
    return {name:"STREET CORNER / STUDY",family:"street-corner",width:w,height:h,layers:layers,slots:[sceneSlot("sky","SKY / LIGHT"),sceneSlot("architecture","BUILDINGS"),sceneSlot("street","ROAD / PAVEMENT"),sceneSlot("street-furniture","STREET FURNITURE"),sceneSlot("vegetation","VEGETATION","Trees and street planting",false),sceneSlot("vehicles","VEHICLES","Cars, bicycles and transit",false),sceneSlot("annotation","ANNOTATION")]};
  }
  function buildInteriorScene(c){
    var p=c.palette,w=c.width,h=c.height,layers=[];
    function add(name,slot,children,bounds){layers.push(makeSceneLayer(name,slot,children,bounds));}
    add("01 / WALL & FLOOR","architecture",[node("rect",{x:0,y:0,width:w,height:h,fill:p.background}),node("polygon",{points:"0 "+(h*.68)+" "+w*.12+" "+(h*.53)+" "+w+" "+(h*.53)+" "+w+" "+h+" 0 "+h,fill:p.secondary,stroke:p.ink,"stroke-width":4}),node("line",{x1:0,y1:h*.68,x2:w,y2:h*.53,stroke:p.ink,"stroke-width":3})],{x:0,y:0,width:w,height:h});
    add("02 / WINDOW & LIGHT","windows",[node("rect",{x:w*.13,y:h*.12,width:w*.32,height:h*.45,fill:"none",stroke:p.ink,"stroke-width":8}),node("line",{x1:w*.29,y1:h*.12,x2:w*.29,y2:h*.57,stroke:p.ink,"stroke-width":4}),node("line",{x1:w*.13,y1:h*.34,x2:w*.45,y2:h*.34,stroke:p.ink,"stroke-width":4}),node("polygon",{points:w*.13+","+(h*.57)+" "+w*.45+","+(h*.57)+" "+w*.7+","+h+" "+w*.02+","+h,fill:p.accent,opacity:.16})],{x:w*.02,y:h*.1,width:w*.68,height:h*.9});
    add("03 / TABLE & FURNITURE","furniture",[node("rect",{x:w*.48,y:h*.54,width:w*.34,height:h*.055,fill:p.ink}),node("line",{x1:w*.52,y1:h*.595,x2:w*.49,y2:h*.88,stroke:p.ink,"stroke-width":10}),node("line",{x1:w*.78,y1:h*.595,x2:w*.82,y2:h*.88,stroke:p.ink,"stroke-width":10}),node("rect",{x:w*.59,y:h*.43,width:w*.12,height:h*.1,fill:p.accent,stroke:p.ink,"stroke-width":3})],{x:w*.45,y:h*.4,width:w*.4,height:h*.5});
    add("04 / OBJECTS","objects",[node("circle",{cx:w*.76,cy:h*.45,r:28,fill:p.secondary,stroke:p.ink,"stroke-width":3}),node("path",{d:"M "+(w*.76)+" "+(h*.42)+" v -60",stroke:p.ink,"stroke-width":4}),node("path",{d:"M "+(w*.7)+" "+(h*.37)+" Q "+(w*.76)+" "+(h*.25)+" "+(w*.82)+" "+(h*.37),fill:"none",stroke:p.ink,"stroke-width":3})],{x:w*.66,y:h*.23,width:w*.2,height:h*.3});
    add("05 / ANNOTATION","annotation",[node("text",{x:w*.07,y:h*.9,fill:p.ink,"font-family":"serif","font-size":34,"font-weight":"700"},"A ROOM / A LIGHT"),node("text",{x:w*.07,y:h*.94,fill:p.ink,"font-family":"monospace","font-size":13},"INTERIOR STUDY — 002")],{x:w*.05,y:h*.85,width:w*.8,height:h*.12});
    return {name:"INTERIOR / ROOM STUDY",family:"interior-room",width:w,height:h,layers:layers,slots:[sceneSlot("architecture","WALL / FLOOR"),sceneSlot("windows","WINDOW / LIGHT"),sceneSlot("furniture","FURNITURE"),sceneSlot("objects","ROOM OBJECTS"),sceneSlot("annotation","ANNOTATION")]};
  }
  function buildLandscapeScene(c){
    var p=c.palette,w=c.width,h=c.height,r=random(c.seed),layers=[];
    function add(name,slot,children,bounds){layers.push(makeSceneLayer(name,slot,children,bounds));}
    add("01 / SKY","sky",[node("rect",{x:0,y:0,width:w,height:h*.7,fill:p.background}),node("circle",{cx:w*.78,cy:h*.2,r:h*.07,fill:p.accent,opacity:.8}),node("path",{d:"M 0 "+(h*.48)+" Q "+(w*.22)+" "+(h*.22)+" "+(w*.44)+" "+(h*.49)+" T "+w+" "+(h*.42),fill:"none",stroke:p.secondary,"stroke-width":4})],{x:0,y:0,width:w,height:h*.7});
    add("02 / DISTANT TERRAIN","terrain",[node("path",{d:"M 0 "+(h*.62)+" Q "+(w*.2)+" "+(h*.43)+" "+(w*.38)+" "+(h*.61)+" T "+w+" "+(h*.55)+" V "+h+" H 0 Z",fill:p.secondary,stroke:p.ink,"stroke-width":3})],{x:0,y:h*.42,width:w,height:h*.58});
    var plants=[];for(var i=0;i<5;i++){var x=w*(.08+i*.2),y=h*(.65+r()*.12);plants.push(node("path",{d:"M "+x+" "+y+" q 50 -85 110 0",stroke:p.ink,fill:"none","stroke-width":2}));}
    add("03 / VEGETATION","vegetation",plants,{x:0,y:h*.55,width:w,height:h*.35});
    add("04 / FOREGROUND","foreground",[node("path",{d:"M 0 "+(h*.8)+" Q "+(w*.4)+" "+(h*.68)+" "+w+" "+(h*.8)+" V "+h+" H 0 Z",fill:p.ink,opacity:.14}),node("path",{d:"M "+(w*.12)+" "+h+" L "+(w*.33)+" "+(h*.68)+" L "+(w*.55)+" "+h,fill:"none",stroke:p.ink,"stroke-width":3})],{x:0,y:h*.68,width:w,height:h*.32});
    add("05 / ANNOTATION","annotation",[node("text",{x:w*.07,y:h*.91,fill:p.ink,"font-family":"serif","font-size":38,"font-weight":"700"},"FIELD / LANDSCAPE"),node("text",{x:w*.07,y:h*.95,fill:p.ink,"font-family":"monospace","font-size":14},"LAND STUDY — 003")],{x:w*.05,y:h*.86,width:w*.8,height:h*.12});
    return {name:"FIELD / LANDSCAPE STUDY",family:"landscape",width:w,height:h,layers:layers,slots:[sceneSlot("sky","SKY / LIGHT"),sceneSlot("terrain","TERRAIN"),sceneSlot("vegetation","VEGETATION"),sceneSlot("foreground","FOREGROUND"),sceneSlot("annotation","ANNOTATION")]};
  }
  function buildEditorialScene(c){
    var p=c.palette,w=c.width,h=c.height,layers=[];
    var paper=[node("rect",{x:0,y:0,width:w,height:h,fill:p.background}),node("rect",{x:w*.09,y:h*.1,width:w*.82,height:h*.8,fill:"none",stroke:p.ink,"stroke-width":3}),node("path",{d:"M "+(w*.13)+" "+(h*.22)+" H "+(w*.87)+" M "+(w*.13)+" "+(h*.78)+" H "+(w*.87),stroke:p.secondary,"stroke-width":2})];
    layers.push(makeSceneLayer("01 / PAPER & GRID","surface",paper,{x:0,y:0,width:w,height:h}));
    var hero=[node("circle",{cx:w*.5,cy:h*.47,r:Math.min(w,h)*.2,fill:p.secondary,stroke:p.ink,"stroke-width":4}),node("rect",{x:w*.38,y:h*.34,width:w*.24,height:h*.26,fill:p.background,stroke:p.ink,"stroke-width":3}),node("path",{d:"M "+(w*.3)+" "+(h*.47)+" H "+(w*.7),stroke:p.ink,"stroke-width":2})];
    layers.push(makeSceneLayer("02 / HERO OBJECT","hero-object",hero,{x:w*.25,y:h*.2,width:w*.5,height:h*.55}));
    var annotation=[node("text",{x:w*.13,y:h*.17,fill:p.ink,"font-family":"monospace","font-size":16},"ELI LAB / OBJECT ARCHIVE"),node("text",{x:w*.13,y:h*.73,fill:p.ink,"font-family":"serif","font-size":42,"font-weight":"700"},"FORM / STUDY"),node("text",{x:w*.13,y:h*.81,fill:p.ink,"font-family":"monospace","font-size":14},"SPECIMEN 004 — COMPOSITION")];
    layers.push(makeSceneLayer("03 / TYPOGRAPHY","annotation",annotation,{x:w*.1,y:h*.1,width:w*.8,height:h*.8}));
    return {name:"EDITORIAL ENVIRONMENT / 004",family:"editorial-environment",width:w,height:h,layers:layers,slots:[sceneSlot("surface","PAPER / GRID"),sceneSlot("hero-object","HERO OBJECT"),sceneSlot("supporting-forms","SUPPORTING FORMS","Additional structures",false),sceneSlot("annotation","TYPOGRAPHY")]};
  }
  function generateScene(family,raw){
    var source=raw||{},c=context(source),builders={"station-crossing":buildStationScene,"street-corner":buildStreetScene,"interior-room":buildInteriorScene,"landscape":buildLandscapeScene,"editorial-environment":buildEditorialScene};
    if(!builders[family])throw new Error("Unknown scene family: "+family);
    var scene=builders[family](c);scene.seed=c.seed;scene.palette=source.palette&&palettes[source.palette]?source.palette:"mono";
    scene.parameters={density:c.density,complexity:c.complexity};
    scene.layers.forEach(function(layer){layer.source=Object.assign({},layer.source,{family:family,generatorVersion:1,seed:c.seed,width:c.width,height:c.height,palette:scene.palette,parameters:clone(scene.parameters)});});
    return applySceneGrammar(scene);
  }
  function treePathToNode(tree,nodeId){
    var path=null;
    function visit(current,parts){
      if(!current||path)return;
      if(current.nodeId===nodeId){path=parts;return;}
      (current.children||[]).forEach(function(child,index){visit(child,parts.concat(index));});
    }
    visit(tree,[]);return path;
  }
  function nodeAtPath(tree,path){
    var current=tree;
    for(var i=0;i<path.length;i++){if(!current||!Array.isArray(current.children))return null;current=current.children[path[i]];}
    return current||null;
  }
  function transferNodeIdentity(previous,next,isRoot){
    if(!previous||!next)return next;
    if(previous.nodeId)next.nodeId=previous.nodeId;
    ["locked","visible","name"].forEach(function(key){if(Object.prototype.hasOwnProperty.call(previous,key))next[key]=previous[key];});
    if(Array.isArray(previous.children)&&Array.isArray(next.children)&&previous.children.length===next.children.length&&
      previous.children.every(function(child,index){return child.tag===next.children[index].tag;})){
      next.children.forEach(function(child,index){transferNodeIdentity(previous.children[index],child,false);});
    }
    return next;
  }
  function prepareSubtreeRegeneration(layer,nodeId,options){
    options=options||{};
    function rejected(reasonCode,message,details){
      return Object.assign({supported:false,status:"unsupported",reasonCode:reasonCode,message:message,
        layerId:layer&&layer.id||null,nodeId:nodeId||null,preservesSelectedNodeIdentity:false,
        preservesCompatibleDescendantIdentity:false,leavesUnrelatedSiblingsUntouched:true},details||{});
    }
    if(!layer||!layer.tree||!nodeId)return {inspection:rejected("invalid-target","A generated layer and selected node are required.")};
    if(layer.locked)return {inspection:rejected("layer-locked","Cannot regenerate a locked layer.")};
    var source=layer.source||{},family=source.family||options.sceneFamily,generatedLayer=null,sourceParameters=source.parameters||{};
    var raw={width:options.width||source.width,height:options.height||source.height,seed:options.seed===undefined?source.seed:options.seed,
      density:options.density===undefined?sourceParameters.density:options.density,
      complexity:options.complexity===undefined?sourceParameters.complexity:options.complexity,
      palette:options.palette||source.palette};
    try{
      if(source.type==="generator"&&source.generatorId){
        generatedLayer=generate(source.generatorId,raw);
      }else if(source.type==="scene-assembly"&&source.slotId&&family){
        var scene=generateScene(family,raw);
        generatedLayer=scene.layers.find(function(candidate){return candidate.source&&candidate.source.slotId===source.slotId;})||null;
        if(!generatedLayer)return {inspection:rejected("unsupported-scene-slot","The scene generator does not produce this semantic slot.",{family:family,slotId:source.slotId})};
      }else{
        return {inspection:rejected("unsupported-source","This object has no supported generator source.",{sourceType:source.type||"unknown",slotId:source.slotId||null})};
      }
    }catch(error){
      var unknownGenerator=source.type==="generator"&&/Unknown generator/.test(String(error&&error.message));
      return {inspection:rejected(unknownGenerator?"unknown-generator":"generation-failed",String(error&&error.message||error),{
        generatorId:source.generatorId||null,family:family||null,slotId:source.slotId||null
      })};
    }
    var oldPath=treePathToNode(layer.tree,nodeId);
    if(!oldPath)return {inspection:rejected("node-not-found","Selected object is no longer in the generated tree.",{generatorId:source.generatorId||null,family:family||null,slotId:source.slotId||null})};
    var oldParent=layer.tree,freshParent=generatedLayer.tree;
    for(var pathIndex=0;pathIndex<oldPath.length;pathIndex++){
      if(!oldParent||!freshParent||!Array.isArray(oldParent.children)||!Array.isArray(freshParent.children)||
        oldParent.children.length!==freshParent.children.length||
        !oldParent.children.every(function(child,index){return child.tag===freshParent.children[index].tag;})){
        return {inspection:rejected("topology-mismatch","This generator changed sibling structure; selective regeneration is not safe at this object depth.",{
          path:oldPath.slice(),generatorId:source.generatorId||null,family:family||null,slotId:source.slotId||null,
          preservesSelectedNodeIdentity:false
        })};
      }
      oldParent=oldParent.children[oldPath[pathIndex]];
      freshParent=freshParent.children[oldPath[pathIndex]];
    }
    var oldNode=nodeAtPath(layer.tree,oldPath),freshNode=nodeAtPath(generatedLayer.tree,oldPath);
    if(!oldNode||!freshNode)return {inspection:rejected("unmappable-subtree","This generator cannot map the selected subtree at its current structure.",{path:oldPath.slice()})};
    return {
      layer:layer,source:source,generatedLayer:generatedLayer,path:oldPath,oldNode:oldNode,freshNode:freshNode,
      inspection:{
        supported:true,status:"supported",reasonCode:"ready",message:"The selected generated subtree can be replaced safely.",
        layerId:layer.id||null,nodeId:nodeId,path:oldPath.slice(),sourceType:source.type,
        generatorId:source.generatorId||null,family:family||null,slotId:source.slotId||null,
        generatorVersion:source.generatorVersion||1,seed:Number(raw.seed)||1,
        preservesSelectedNodeIdentity:true,preservesCompatibleDescendantIdentity:true,
        leavesUnrelatedSiblingsUntouched:true,editableTreeOutput:true
      }
    };
  }
  function inspectSubtreeRegeneration(layer,nodeId,options){
    return clone(prepareSubtreeRegeneration(layer,nodeId,options).inspection);
  }
  function regenerateSubtree(layer,nodeId,options){
    var prepared=prepareSubtreeRegeneration(layer,nodeId,options),report=prepared.inspection;
    if(!report.supported){var error=new Error(report.message);error.code=report.reasonCode;error.inspection=clone(report);throw error;}
    var oldPath=prepared.path,oldNode=prepared.oldNode,freshNode=prepared.freshNode,generatedLayer=prepared.generatedLayer,source=prepared.source;
    transferNodeIdentity(oldNode,freshNode,true);
    if(oldPath.length===0){
      layer.tree=freshNode;
    }else{
      var parent=nodeAtPath(layer.tree,oldPath.slice(0,-1));
      if(!parent||!Array.isArray(parent.children)){var parentError=new Error("Generated subtree parent is unavailable.");parentError.code="unmappable-subtree";throw parentError;}
      parent.children[oldPath[oldPath.length-1]]=freshNode;
    }
    if(oldPath.length===0){
      layer.bounds=clone(generatedLayer.bounds);
      if(generatedLayer.name)layer.name=layer.name||generatedLayer.name;
    }
    layer.source=clone(generatedLayer.source);
    if(source.slotId){
      layer.source.type="scene-assembly";
      layer.source.slotId=source.slotId;
      layer.source.editable=true;
      if(source.recipeId)layer.source.recipeId=source.recipeId;
    }
    return {layer:layer,node:freshNode,nodeId:freshNode.nodeId,path:oldPath,seed:layer.source.seed,inspection:clone(report)};
  }
  function validateSceneRecipe(recipe){
    if(!recipe||recipe.format!=="ELI-LAB-SCENE-RECIPE"||recipe.formatVersion!==1||recipe.schemaVersion!==1)throw new Error("Unsupported scene recipe format.");
    if(!sceneFamilies.some(function(f){return f.id===recipe.family;}))throw new Error("Unknown scene recipe family.");
    if(!Number.isFinite(recipe.seed)||!recipe.document||!Number.isFinite(recipe.document.width)||!Number.isFinite(recipe.document.height)||recipe.document.width<=0||recipe.document.height<=0)throw new Error("Invalid scene recipe dimensions or seed.");
    if(recipe.grammar&&(!Array.isArray(recipe.grammar.roles)||!Array.isArray(recipe.grammar.constraints)||!Array.isArray(recipe.grammar.results)||recipe.grammar.version!==1))throw new Error("Invalid scene recipe grammar.");
    if(!Array.isArray(recipe.slots)||!Array.isArray(recipe.assemblies))throw new Error("Scene recipe is missing slots or assemblies.");
    var slotIds=new Set();
    recipe.slots.forEach(function(slot){if(!slot.id||slotIds.has(slot.id))throw new Error("Duplicate or missing scene slot ID.");slotIds.add(slot.id);slot.locked=!!slot.locked;});
    var assemblySlots=new Set();
    recipe.assemblies.forEach(function(assembly){
      if(!assembly.slotId||!slotIds.has(assembly.slotId)||assemblySlots.has(assembly.slotId))throw new Error("Invalid or duplicate scene assembly slot.");
      assemblySlots.add(assembly.slotId);
      if(!assembly.tree||assembly.tree.tag!=="g"||!Array.isArray(assembly.tree.children))throw new Error("Invalid scene assembly tree.");
      if(!assembly.bounds||![assembly.bounds.x,assembly.bounds.y,assembly.bounds.width,assembly.bounds.height].every(Number.isFinite))throw new Error("Invalid scene assembly bounds.");
    });
    if(recipe.extras!==undefined&&!Array.isArray(recipe.extras))throw new Error("Invalid extra scene layers.");
    (recipe.extras||[]).forEach(function(layer){
      if(!layer||!layer.id||!layer.tree||!layer.transform||!layer.bounds||
        ![layer.bounds.x,layer.bounds.y,layer.bounds.width,layer.bounds.height].every(Number.isFinite))throw new Error("Invalid extra scene layer.");
    });
    return true;
  }
  function createSceneRecipe(scene){
    var semanticLayers=scene.layers.filter(function(layer){return layer.source&&typeof layer.source.slotId==="string";});
    var extraLayers=scene.layers.filter(function(layer){return !layer.source||typeof layer.source.slotId!=="string";});
    var recipe={format:"ELI-LAB-SCENE-RECIPE",formatVersion:1,schemaVersion:1,id:id("recipe"),version:1,
      family:scene.family,seed:scene.seed||1,name:scene.name,document:{width:scene.width,height:scene.height},
      generatorId:"scene-builder/"+scene.family,generatorVersion:1,palette:scene.palette||"mono",
      parameters:clone(scene.parameters||{}),grammar:clone(scene.grammar||null),slots:clone(scene.slots),assemblies:semanticLayers.map(function(layer){
        return {slotId:layer.source.slotId,layerId:layer.id,name:layer.name,tree:clone(layer.tree),bounds:clone(layer.bounds),transform:clone(layer.transform),visible:layer.visible!==false,source:clone(layer.source||{})};
      }),extras:clone(extraLayers),source:"svg-composer-scene-builder"};
    validateSceneRecipe(recipe);return recipe;
  }
  function restoreSceneFromRecipe(recipe){
    validateSceneRecipe(recipe);
    var layers=recipe.assemblies.map(function(assembly){
      return {id:assembly.layerId||id("layer"),name:assembly.name,kind:"vector",visible:assembly.visible!==false,locked:false,opacity:1,
        transform:clone(assembly.transform||{x:0,y:0,rotation:0,scaleX:1,scaleY:1}),bounds:clone(assembly.bounds),tree:clone(assembly.tree),
        source:Object.assign({type:"scene-assembly",slotId:assembly.slotId,editable:true,recipeId:recipe.id},clone(assembly.source||{}))};
    });
    layers=layers.concat(clone(recipe.extras||[]));
    return {name:recipe.name,family:recipe.family,width:recipe.document.width,height:recipe.document.height,seed:recipe.seed,palette:recipe.palette||"mono",
      parameters:clone(recipe.parameters||{}),grammar:clone(recipe.grammar||null),layers:layers,slots:clone(recipe.slots),recipe:clone(recipe)};
  }
  function applySceneLocks(scene,recipe,previousLayers){
    if(!recipe||!Array.isArray(recipe.slots)||!previousLayers)return scene;
    recipe.slots.forEach(function(slot){
      if(!slot.locked)return;
      var old=previousLayers.find(function(l){return l.source&&l.source.slotId===slot.id;});
      var fresh=scene.layers.find(function(l){return l.source&&l.source.slotId===slot.id;});
      if(old&&fresh){fresh.tree=clone(old.tree);fresh.source=clone(old.source);fresh.id=old.id;fresh.bounds=clone(old.bounds);fresh.transform=clone(old.transform);fresh.visible=old.visible!==false;}
    });
    scene.slots=clone(recipe.slots);
    return applySceneGrammar(scene);
  }


  var presets = [
    {id:"halation",name:"HALATION / BLOOM",symbol:"◉",category:"OPTICS",intensity:24,renderer:"halation"},
    {id:"optical-softness",name:"OPTICAL SOFTNESS",symbol:"◍",category:"OPTICS",intensity:12,renderer:"softness"},
    {id:"print-grain",name:"PRINT GRAIN",symbol:"⠿",category:"PRINT",intensity:25,renderer:"grain"},
    {id:"micro-displacement",name:"MICRO DISPLACEMENT",symbol:"⌁",category:"GEOMETRY",intensity:10,renderer:"displacement"},
    {id:"ink-registration",name:"INK REGISTRATION",symbol:"╱",category:"PRINT",intensity:8,renderer:"registration"},
    {id:"contour-edge",name:"CONTOUR EDGE",symbol:"◇",category:"GEOMETRY",intensity:8,renderer:"contour"},
    {id:"contrast-map",name:"CONTRAST MAP",symbol:"◐",category:"COLOR",intensity:20,renderer:"contrast"}
  ];
  function preset(idValue) { return presets.find(function (p) { return p.id === idValue; }) || null; }
  function createStage(type) {
    var p=preset(type);
    if(!p)throw new Error("Unknown preset: "+type);
    return {id:id("stage"),type:p.id,version:1,enabled:true,intensity:p.intensity,parameters:{},scope:{type:"all-layers"}};
  }
  function evaluate(pipeline) {
    if(!Array.isArray(pipeline))throw new Error("Pipeline must be an array.");
    return pipeline.filter(function(s){return s.enabled!==false;}).map(function(s,index){
      var p=preset(s.type);if(!p)throw new Error("Unregistered preset stage: "+s.type);
      return {id:s.id,type:s.type,version:s.version||1,index:index,intensity:Math.max(0,Math.min(100,Number(s.intensity)||0)),parameters:s.parameters||{},scope:s.scope||{type:"all-layers"},renderer:p.renderer};
    });
  }
  function getWorkflowManifest(){
    return {
      format:"ELI-LAB-SVG-COMPOSER-WORKFLOW",
      schemaVersion:1,
      generatorOutput:"editable-svg-tree",
      stageOutput:"svg-filter",
      generators:Object.keys(generators).sort().map(function(key){
        var definition=generators[key];
        return {id:definition.id,name:definition.name,symbol:definition.symbol,version:definition.version||1,deterministic:true,parameters:["width","height","seed","density","complexity","palette"]};
      }),
      presetStages:presets.map(function(definition){
        return {id:definition.id,name:definition.name,category:definition.category,renderer:definition.renderer,version:1,defaultIntensity:definition.intensity,intensityRange:{min:0,max:100},scopeTypes:["all-layers","layer"],bypass:true,parameters:[]};
      })
    };
  }
  function createPrimitiveLayer(type,width,height,paletteId) {
    var w=Math.max(16,Number(width)||1200),h=Math.max(16,Number(height)||1200),p=palettes[paletteId]||palettes.mono;
    var cx=w/2,cy=h/2,size=Math.min(w,h)*.34,attrs={},tag=type,textValue,box={x:cx-size/2,y:cy-size/2,width:size,height:size};
    var common={fill:p.secondary,stroke:p.ink,"stroke-width":4,"stroke-linejoin":"round","stroke-linecap":"round"};
    if(type==="rect"){attrs=Object.assign({x:cx-size/2,y:cy-size/2,width:size,height:size*.68,rx:0,fill:"none"},common);box.height=size*.68;}
    else if(type==="circle"){attrs=Object.assign({cx:cx,cy:cy,r:size*.45,fill:"none"},common);box={x:cx-size*.45,y:cy-size*.45,width:size*.9,height:size*.9};}
    else if(type==="ellipse"){attrs=Object.assign({cx:cx,cy:cy,rx:size*.5,ry:size*.29,fill:"none"},common);box={x:cx-size*.5,y:cy-size*.29,width:size,height:size*.58};}
    else if(type==="line"){attrs={x1:cx-size/2,y1:cy-size*.28,x2:cx+size/2,y2:cy+size*.28,stroke:p.ink,"stroke-width":5,fill:"none"};box={x:cx-size/2,y:cy-size*.28,width:size,height:size*.56};}
    else if(type==="polygon"){attrs=Object.assign({points:cx+","+(cy-size/2)+" "+(cx+size/2)+" "+(cy+size/2)+" "+(cx-size/2)+" "+(cy+size/2)},common);box={x:cx-size/2,y:cy-size/2,width:size,height:size};}
    else if(type==="polyline"){attrs={points:(cx-size/2)+","+(cy+size*.25)+" "+(cx-size*.15)+","+(cy-size*.2)+" "+(cx+size*.12)+","+(cy+size*.12)+" "+(cx+size/2)+","+(cy-size*.34),fill:"none",stroke:p.ink,"stroke-width":5,"stroke-linecap":"round","stroke-linejoin":"round"};box={x:cx-size/2,y:cy-size*.34,width:size,height:size*.59};}
    else if(type==="path"){attrs={d:"M "+(cx-size/2)+" "+cy+" C "+(cx-size*.25)+" "+(cy-size*.8)+", "+(cx+size*.25)+" "+(cy+size*.8)+", "+(cx+size/2)+" "+cy,fill:"none",stroke:p.ink,"stroke-width":6,"stroke-linecap":"round"};box={x:cx-size/2,y:cy-size*.42,width:size,height:size*.84};}
    else if(type==="text"){attrs={x:cx-size/2,y:cy,fill:p.ink,"font-family":"Arial, sans-serif","font-size":size*.22,"font-weight":"700","letter-spacing":-size*.008};textValue="UNFIXED";}
    else throw new Error("Unsupported SVG primitive: "+type);
    var tree={tag:"g",attrs:{},children:[node(tag,attrs,textValue)]};
    return {id:id("layer"),name:type.toUpperCase(),kind:"vector",visible:true,locked:false,opacity:1,transform:{x:0,y:0,rotation:0,scaleX:1,scaleY:1},bounds:box,tree:tree,source:{type:"primitive",primitiveType:type,editable:true}};
  }
  function createProject() {
    return {format:"ELI-LAB-SVG-COMPOSER",formatVersion:1,schemaVersion:1,id:id("project"),name:"Untitled Composition",
      document:{width:1200,height:1200,background:palettes.mono.background,transparent:false,viewBox:[0,0,1200,1200]},
      seed:284731,palette:"mono",generatorSettings:{density:5,complexity:6},layers:[],pipeline:[],definitions:[],
      metadata:{createdAt:new Date().toISOString(),modifiedAt:new Date().toISOString(),provenance:"SVG Composer native project"}};
  }
  function validateProject(p) {
    if(!p||p.format!=="ELI-LAB-SVG-COMPOSER")throw new Error("Unsupported project format.");
    if(!p.document||!Number.isFinite(p.document.width)||!Number.isFinite(p.document.height)||p.document.width<16||p.document.height<16||p.document.width>16384||p.document.height>16384)throw new Error("Invalid artboard dimensions.");
    if(!Array.isArray(p.layers)||!Array.isArray(p.pipeline)||!Array.isArray(p.definitions||[]))throw new Error("Project structure is incomplete.");
    p.layers.forEach(function(l){if(!l.id||!l.tree||!l.transform)throw new Error("A layer is missing its editable tree or transform.");});
    evaluate(p.pipeline);return true;
  }
  var allowedTags = new Set(("g rect circle ellipse line polyline polygon path text tspan textPath defs linearGradient radialGradient stop pattern marker clipPath mask symbol use image filter feBlend feColorMatrix feComponentTransfer feFuncA feFuncB feFuncG feFuncR feComposite feDisplacementMap feFlood feGaussianBlur feMerge feMergeNode feMorphology feOffset feTurbulence").split(" "));
  function isSafeSvgAttribute(key,value) {
    var name=String(key),text=String(value);
    if(/^on/i.test(name)||name==="xml:base"||name==="xmlns"||name==="xmlns:xlink")return false;
    if(/javascript:|vbscript:|data:text\/html/i.test(text))return false;
    if(name==="href"||name==="xlink:href")return text.charAt(0)==="#"||/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(text);
    var urls=text.match(/url\s*\(([^)]*)\)/ig)||[];
    for(var i=0;i<urls.length;i++){
      var ref=urls[i].slice(urls[i].indexOf("(")+1,-1).trim().replace(/["\x27]/g,"");
      if(ref.charAt(0)!=="#")return false;
    }
    return true;
  }
  function makeSvg(tag,attrs,parent) {
    var el=document.createElementNS(NS,tag);
    Object.keys(attrs||{}).forEach(function(k){var v=attrs[k];if(v===undefined||v===null||!isSafeSvgAttribute(k,v))return;el.setAttribute(k,String(v));});
    if(parent)parent.appendChild(el);return el;
  }
  function appendTree(parent,tree) {
    if(!tree||!allowedTags.has(tree.tag)||tree.visible===false)return;
    if(!tree.nodeId)tree.nodeId=id("node");
    var attrs=Object.assign({},tree.attrs||{},{"data-node-id":tree.nodeId});if(tree.locked)attrs["data-object-locked"]="true";
    var el=makeSvg(tree.tag,attrs,parent);
    if(tree.text!==undefined)el.textContent=String(tree.text);
    (tree.children||[]).forEach(function(child){appendTree(el,child);});
  }
  function walkTree(tree,callback,path) {
    if(!tree)return;
    path=path||[];
    callback(tree,path);
    (tree.children||[]).forEach(function(child,index){walkTree(child,callback,path.concat(index));});
  }
  function findTreeNode(tree,nodeId) {
    var found=null;
    walkTree(tree,function(item){if(item.nodeId===nodeId)found=item;});
    return found;
  }
  function makeFilter(defs,stage,seed,suffix) {
    var idValue="fx-"+String(stage.id).replace(/[^a-zA-Z0-9_-]/g,"")+"-"+String(suffix||"scene").replace(/[^a-zA-Z0-9_-]/g,""),a=stage.intensity/100;
    var f=makeSvg("filter",{id:idValue,x:"-25%",y:"-25%",width:"150%",height:"150%",colorInterpolationFilters:"sRGB"},defs);
    if(stage.renderer==="softness"){
      makeSvg("feGaussianBlur",{in:"SourceGraphic",stdDeviation:.15+a*2.4,result:"soft"},f);
      makeSvg("feBlend",{in:"SourceGraphic",in2:"soft",mode:"normal"},f);
    }else if(stage.renderer==="halation"){
      makeSvg("feGaussianBlur",{in:"SourceGraphic",stdDeviation:1+a*8,result:"halo"},f);
      makeSvg("feColorMatrix",{in:"halo",type:"saturate",values:"0",result:"mono"},f);
      makeSvg("feFlood",{"flood-color":stage.parameters.tint||"#f0a17c","flood-opacity":.08+a*.55,result:"tint"},f);
      makeSvg("feComposite",{in:"tint",in2:"mono",operator:"in",result:"colored"},f);
      var merge=makeSvg("feMerge",{},f);makeSvg("feMergeNode",{in:"colored"},merge);makeSvg("feMergeNode",{in:"SourceGraphic"},merge);
    }else if(stage.renderer==="grain"){
      makeSvg("feTurbulence",{type:"fractalNoise",baseFrequency:(.35+a*1.8).toFixed(3),numOctaves:2,seed:seed,stitchTiles:"stitch",result:"noise"},f);
      makeSvg("feColorMatrix",{in:"noise",type:"saturate",values:"0",result:"gray"},f);
      var grainOpacity=makeSvg("feComponentTransfer",{in:"gray",result:"grain-mix"},f);
      makeSvg("feFuncA",{type:"table",tableValues:"0 "+(a*.42).toFixed(2)},grainOpacity);
      makeSvg("feBlend",{in:"SourceGraphic",in2:"grain-mix",mode:"multiply"},f);
    }else if(stage.renderer==="displacement"){
      makeSvg("feTurbulence",{type:"fractalNoise",baseFrequency:"0.018 0.024",numOctaves:2,seed:seed,result:"warp"},f);
      makeSvg("feDisplacementMap",{in:"SourceGraphic",in2:"warp",scale:(a*24).toFixed(2),xChannelSelector:"R",yChannelSelector:"G"},f);
    }else if(stage.renderer==="registration"){
      makeSvg("feOffset",{in:"SourceGraphic",dx:(a*8).toFixed(2),dy:(a*-4).toFixed(2),result:"offset"},f);
      makeSvg("feColorMatrix",{in:"offset",type:"matrix",values:"0.8 0 0 0 0.1 0 0.1 0 0 0 0 0 0.1 0 0 0 0 0 0.45 0",result:"ink"},f);
      var reg=makeSvg("feMerge",{},f);makeSvg("feMergeNode",{in:"SourceGraphic"},reg);makeSvg("feMergeNode",{in:"ink"},reg);
    }else if(stage.renderer==="contour"){
      makeSvg("feMorphology",{in:"SourceAlpha",operator:"dilate",radius:(.2+a*2).toFixed(2),result:"wide"},f);
      makeSvg("feComposite",{in:"wide",in2:"SourceAlpha",operator:"out",result:"edge"},f);
      makeSvg("feFlood",{"flood-color":"#252821",result:"edge-color"},f);
      makeSvg("feComposite",{in:"edge-color",in2:"edge",operator:"in",result:"ink"},f);
      var edge=makeSvg("feMerge",{},f);makeSvg("feMergeNode",{in:"ink"},edge);makeSvg("feMergeNode",{in:"SourceGraphic"},edge);
    }else if(stage.renderer==="contrast"){
      var gain=1+a*1.8,offset=-(gain-1)*.5;
      makeSvg("feColorMatrix",{in:"SourceGraphic",type:"matrix",values:gain+" 0 0 0 "+offset+" 0 "+gain+" 0 0 "+offset+" 0 0 "+gain+" 0 "+offset+" 0 0 0 1 0"},f);
    }
    return idValue;
  }
  function render(project,target,selectedId,selectedNodeId,selectedNodeIds) {
    while(target.firstChild)target.removeChild(target.firstChild);
    var w=project.document.width,h=project.document.height;
    target.setAttribute("viewBox","0 0 "+w+" "+h);target.setAttribute("width",w);target.setAttribute("height",h);
    var defs=makeSvg("defs",{},target);
    (project.definitions||[]).forEach(function(d){appendTree(defs,d);});
    var source=makeSvg("g",{id:"source-scene"},null),overlays=[],stages=evaluate(project.pipeline),E=root.SVGComposerEngine,OM=E.objectModel;
    project.layers.forEach(function(layer){
      if(layer.visible===false)return;
      var t=layer.transform||{},g=makeSvg("g",{id:layer.id,"data-layer-id":layer.id,opacity:layer.opacity===undefined?1:layer.opacity,transform:"translate("+(t.x||0)+" "+(t.y||0)+") rotate("+(t.rotation||0)+") scale("+(t.scaleX||1)+" "+(t.scaleY||1)+")"},source);
      var current=makeSvg("g",{},null);appendTree(current,layer.tree);
      stages.filter(function(stage){return !stage.scope||stage.scope.type==="all-layers"||(stage.scope.type==="layer"&&stage.scope.layerId===layer.id);}).forEach(function(stage){
        var filterId=makeFilter(defs,stage,project.seed,layer.id),wrapper=makeSvg("g",{"data-pipeline-stage":stage.id,filter:"url(#"+filterId+")"},null);
        wrapper.appendChild(current);current=wrapper;
      });
      g.appendChild(current);
      if(selectedId===layer.id&&layer.bounds){
        var b=layer.bounds,tx=Number(t.x)||0,ty=Number(t.y)||0,sx=Number(t.scaleX)||1,sy=Number(t.scaleY)||1,rotation=Number(t.rotation)||0;
        var overlay=makeSvg("g",{"data-transform-overlay":"true",transform:"translate("+tx+" "+ty+") rotate("+rotation+") scale("+sx+" "+sy+")","pointer-events":"all"},null);overlays.push(overlay);
        makeSvg("rect",{x:b.x,y:b.y,width:b.width,height:b.height,fill:"none",stroke:"#9bb56d","stroke-width":1.5,"stroke-dasharray":"5 4","vector-effect":"non-scaling-stroke","pointer-events":"none"},overlay);
        var handles=[["nw",b.x,b.y],["n",b.x+b.width/2,b.y],["ne",b.x+b.width,b.y],["e",b.x+b.width,b.y+b.height/2],["se",b.x+b.width,b.y+b.height],["s",b.x+b.width/2,b.y+b.height],["sw",b.x,b.y+b.height],["w",b.x,b.y+b.height/2]];
        handles.forEach(function(h){makeSvg("rect",{x:h[1]-5,y:h[2]-5,width:10,height:10,fill:"#171a16",stroke:"#b5ce82","stroke-width":1.5,"vector-effect":"non-scaling-stroke","data-handle":h[0],"data-layer-id":layer.id,cursor:h[0]+"-resize"},overlay);});
        var rotateX=b.x+b.width/2,rotateY=b.y-28;
        makeSvg("line",{x1:rotateX,y1:b.y,x2:rotateX,y2:rotateY,stroke:"#b5ce82","stroke-width":1,"vector-effect":"non-scaling-stroke","pointer-events":"none"},overlay);
        makeSvg("circle",{cx:rotateX,cy:rotateY,r:5,fill:"#171a16",stroke:"#b5ce82","stroke-width":1.5,"vector-effect":"non-scaling-stroke","data-handle":"rotate","data-layer-id":layer.id,cursor:"grab"},overlay);
      }
      if(selectedId===layer.id&&selectedNodeIds&&selectedNodeIds.length>1&&OM){
        var multiLayerMatrix=OM.parseTransform("translate("+(t.x||0)+" "+(t.y||0)+") rotate("+(t.rotation||0)+") scale("+(t.scaleX||1)+" "+(t.scaleY||1)+")"),multiPoints=[];
        selectedNodeIds.forEach(function(nodeId){var nodeBox=OM.nodeWorldBounds(layer.tree,nodeId);if(!nodeBox)return;[{x:nodeBox.x,y:nodeBox.y},{x:nodeBox.x+nodeBox.width,y:nodeBox.y},{x:nodeBox.x+nodeBox.width,y:nodeBox.y+nodeBox.height},{x:nodeBox.x,y:nodeBox.y+nodeBox.height}].forEach(function(p){multiPoints.push(OM.point(multiLayerMatrix,p));});});
        if(multiPoints.length){var mx=multiPoints.map(function(p){return p.x;}),my=multiPoints.map(function(p){return p.y;}),ml=Math.min.apply(null,mx),mt=Math.min.apply(null,my),mr=Math.max.apply(null,mx),mb=Math.max.apply(null,my),cx=(ml+mr)/2,cy=(mt+mb)/2,multiOverlay=makeSvg("g",{"data-multi-transform-overlay":"true","data-layer-id":layer.id,"pointer-events":"all"},null);overlays.push(multiOverlay);
          makeSvg("rect",{x:ml,y:mt,width:mr-ml,height:mb-mt,fill:"rgba(181,206,130,.035)",stroke:"#b5ce82","stroke-width":1.5,"stroke-dasharray":"5 4","vector-effect":"non-scaling-stroke","data-multi-handle":"move",cursor:"move"},multiOverlay);
          [["nw",ml,mt],["n",cx,mt],["ne",mr,mt],["e",mr,cy],["se",mr,mb],["s",cx,mb],["sw",ml,mb],["w",ml,cy]].forEach(function(h){makeSvg("rect",{x:h[1]-5,y:h[2]-5,width:10,height:10,fill:"#171a16",stroke:"#b5ce82","stroke-width":1.5,"vector-effect":"non-scaling-stroke","data-multi-handle":h[0],cursor:h[0]+"-resize"},multiOverlay);});
          makeSvg("line",{x1:cx,y1:mt,x2:cx,y2:mt-28,stroke:"#b5ce82","stroke-width":1,"vector-effect":"non-scaling-stroke","pointer-events":"none"},multiOverlay);makeSvg("circle",{cx:cx,cy:mt-28,r:5,fill:"#171a16",stroke:"#b5ce82","stroke-width":1.5,"vector-effect":"non-scaling-stroke","data-multi-handle":"rotate",cursor:"grab"},multiOverlay);
        }
      }
      if(selectedId===layer.id&&selectedNodeId&&(!selectedNodeIds||selectedNodeIds.length<2)&&OM){
        var selected=E.findTreeNode(layer.tree,selectedNodeId);
        if(selected){
          var layerMatrix=OM.parseTransform("translate("+(t.x||0)+" "+(t.y||0)+") rotate("+(t.rotation||0)+") scale("+(t.scaleX||1)+" "+(t.scaleY||1)+")");
          var localMatrix=OM.worldMatrix(layer.tree,selectedNodeId),worldMatrix=OM.multiply(layerMatrix,localMatrix);
          var nodeBox=OM.nodeWorldBounds(layer.tree,selectedNodeId),corners=[{x:nodeBox.x,y:nodeBox.y},{x:nodeBox.x+nodeBox.width,y:nodeBox.y},{x:nodeBox.x+nodeBox.width,y:nodeBox.y+nodeBox.height},{x:nodeBox.x,y:nodeBox.y+nodeBox.height}].map(function(p){return OM.point(layerMatrix,p);});
          var xs=corners.map(function(p){return p.x;}),ys=corners.map(function(p){return p.y;}),left=Math.min.apply(null,xs),top=Math.min.apply(null,ys),right=Math.max.apply(null,xs),bottom=Math.max.apply(null,ys);
          var nodeOverlay=makeSvg("g",{"data-node-overlay":"true","data-layer-id":layer.id,"data-node-id":selectedNodeId,"pointer-events":"all"},null);overlays.push(nodeOverlay);
          makeSvg("rect",{x:left,y:top,width:right-left,height:bottom-top,fill:"none",stroke:"#d0a46d","stroke-width":1.2,"stroke-dasharray":"3 4","vector-effect":"non-scaling-stroke","pointer-events":"none"},nodeOverlay);
          if(selected.tag==="path"&&selected.attrs&&selected.attrs.d&&OM.pathHandles){
            OM.pathHandles(selected.attrs.d).forEach(function(handle){
              var p=OM.point(worldMatrix,handle.point),anchor=handle.anchor?OM.point(worldMatrix,handle.anchor):null;
              if(anchor)makeSvg("line",{x1:anchor.x,y1:anchor.y,x2:p.x,y2:p.y,stroke:"#d0a46d","stroke-width":1,"vector-effect":"non-scaling-stroke","pointer-events":"none"},nodeOverlay);
              makeSvg("circle",{cx:p.x,cy:p.y,r:handle.kind==="anchor"?5.5:handle.kind.indexOf("arc-")===0?5:4.5,fill:handle.kind==="anchor"?"#b5ce82":handle.kind.indexOf("arc-")===0?"#d0a46d":"#171a16",stroke:handle.kind==="anchor"?"#171a16":"#d0a46d","stroke-width":1.5,"vector-effect":"non-scaling-stroke","data-path-handle":"true","data-path-kind":handle.kind,"data-path-segment":handle.segment,"data-node-id":selectedNodeId,"data-layer-id":layer.id,cursor:handle.kind==="arc-rotation"?"crosshair":"nwse-resize"},nodeOverlay);
            });
          }
        }
      }
    });
    target.appendChild(source);overlays.forEach(function(overlay){target.appendChild(overlay);});
    if(!project.document.transparent)makeSvg("rect",{x:0,y:0,width:w,height:h,fill:project.document.background||palettes.mono.background,"data-document-background":"true"},target).parentNode.insertBefore(target.lastChild,target.children[1]||null);
    return {nodeCount:target.querySelectorAll("*").length,layerCount:project.layers.length,activeStages:stages.length};
  }
  root.SVGComposerEngine={
    id:id,clone:clone,random:random,node:node,group:group,palettes:palettes,
    generators:Object.keys(generators).map(function(key){return generators[key];}),
    generate:generate,regenerateSubtree:regenerateSubtree,inspectSubtreeRegeneration:inspectSubtreeRegeneration,getWorkflowManifest:getWorkflowManifest,createPrimitiveLayer:createPrimitiveLayer,sceneFamilies:sceneFamilies,sceneGrammars:sceneGrammars,validateSceneGrammar:validateSceneGrammar,applySceneGrammar:applySceneGrammar,generateScene:generateScene,createSceneRecipe:createSceneRecipe,validateSceneRecipe:validateSceneRecipe,restoreSceneFromRecipe:restoreSceneFromRecipe,applySceneLocks:applySceneLocks,presets:presets,preset:preset,createStage:createStage,evaluatePipeline:evaluate,isSafeSvgAttribute:isSafeSvgAttribute,
    createProject:createProject,validateProject:validateProject,allowedTags:allowedTags,appendTree:appendTree,walkTree:walkTree,findTreeNode:findTreeNode,render:render
  };
})(globalThis);
