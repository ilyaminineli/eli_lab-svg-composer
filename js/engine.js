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
    result.source = { type: "generator", generatorId: type, generatorVersion: definition.version || 1, seed: Number(raw && raw.seed) || 1, parameters: { density: Number(raw && raw.density) || 5, complexity: Number(raw && raw.complexity) || 6 } };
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
    if(!tree||!allowedTags.has(tree.tag))return;
    var el=makeSvg(tree.tag,tree.attrs||{},parent);
    if(tree.text!==undefined)el.textContent=String(tree.text);
    (tree.children||[]).forEach(function(child){appendTree(el,child);});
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
  function render(project,target,selectedId) {
    while(target.firstChild)target.removeChild(target.firstChild);
    var w=project.document.width,h=project.document.height;
    target.setAttribute("viewBox","0 0 "+w+" "+h);target.setAttribute("width",w);target.setAttribute("height",h);
    var defs=makeSvg("defs",{},target);
    (project.definitions||[]).forEach(function(d){appendTree(defs,d);});
    var source=makeSvg("g",{id:"source-scene"},null),stages=evaluate(project.pipeline);
    project.layers.forEach(function(layer){
      if(layer.visible===false)return;
      var t=layer.transform||{},g=makeSvg("g",{id:layer.id,"data-layer-id":layer.id,opacity:layer.opacity===undefined?1:layer.opacity,transform:"translate("+(t.x||0)+" "+(t.y||0)+") rotate("+(t.rotation||0)+") scale("+(t.scaleX||1)+" "+(t.scaleY||1)+")"},source);
      var current=makeSvg("g",{},null);appendTree(current,layer.tree);
      stages.filter(function(stage){return !stage.scope||stage.scope.type==="all-layers"||(stage.scope.type==="layer"&&stage.scope.layerId===layer.id);}).forEach(function(stage){
        var filterId=makeFilter(defs,stage,project.seed,layer.id),wrapper=makeSvg("g",{"data-pipeline-stage":stage.id,filter:"url(#"+filterId+")"},null);
        wrapper.appendChild(current);current=wrapper;
      });
      g.appendChild(current);
      if(selectedId===layer.id&&layer.bounds){var b=layer.bounds;makeSvg("rect",{x:b.x,y:b.y,width:b.width,height:b.height,fill:"none",stroke:"#7b9849","stroke-width":1.5,"stroke-dasharray":"5 5","vector-effect":"non-scaling-stroke","pointer-events":"none"},g);}
    });
    target.appendChild(source);
    if(!project.document.transparent)makeSvg("rect",{x:0,y:0,width:w,height:h,fill:project.document.background||palettes.mono.background,"data-document-background":"true"},target).parentNode.insertBefore(target.lastChild,target.children[1]||null);
    return {nodeCount:target.querySelectorAll("*").length,layerCount:project.layers.length,activeStages:stages.length};
  }
  root.SVGComposerEngine={
    id:id,clone:clone,random:random,node:node,group:group,palettes:palettes,
    generators:Object.keys(generators).map(function(key){return generators[key];}),
    generate:generate,createPrimitiveLayer:createPrimitiveLayer,presets:presets,preset:preset,createStage:createStage,evaluatePipeline:evaluate,isSafeSvgAttribute:isSafeSvgAttribute,
    createProject:createProject,validateProject:validateProject,allowedTags:allowedTags,appendTree:appendTree,render:render
  };
})(globalThis);
