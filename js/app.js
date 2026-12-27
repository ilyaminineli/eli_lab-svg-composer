(function (root) {
  "use strict";
  var E=root.SVGComposerEngine, project=E.createProject(), selectedGenerator="geometry-field", selectedLayer=null, zoom=1, history=[], historyIndex=-1, toastTimer;
  function $(s){return document.querySelector(s);} function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s));}
  function toast(msg){var t=$("#toast");t.textContent=msg;t.classList.add("is-visible");clearTimeout(toastTimer);toastTimer=setTimeout(function(){t.classList.remove("is-visible");},1700);}
  function snapshot(){history=history.slice(0,historyIndex+1);history.push(E.clone(project));if(history.length>60)history.shift();historyIndex=history.length-1;buttons();}
  function buttons(){$("#undo-button").disabled=historyIndex<=0;$("#redo-button").disabled=historyIndex>=history.length-1;}
  function commit(message){
    if(project.sceneRecipe&&project.sceneRecipe.family){
      var sceneState={family:project.sceneRecipe.family,width:project.document.width,height:project.document.height,slots:project.sceneRecipe.slots,layers:project.layers};
      E.applySceneGrammar(sceneState);project.sceneRecipe.grammar=sceneState.grammar;
    }
    project.metadata.modifiedAt=new Date().toISOString();snapshot();renderAll();$("#save-status").textContent="UNSAVED";if(message)toast(message);
  }
  function restore(i){if(i<0||i>=history.length)return;historyIndex=i;project=E.clone(history[i]);if(!project.layers.some(function(l){return l.id===selectedLayer;}))selectedLayer=null;renderAll();buttons();$("#save-status").textContent="UNSAVED";}
  var selectedSceneFamily="station-crossing";
  var activeSceneRecipe=null;
  function generateCompleteScene(loadSample){
    var family=loadSample?"station-crossing":selectedSceneFamily;
    var seed=loadSample?240713:(Number($("#seed-input").value)||1);
    var result=E.generateScene(family,{width:project.document.width,height:project.document.height,seed:seed,density:Number($("#density-input").value),complexity:Number($("#complexity-input").value),palette:project.palette});
    if(activeSceneRecipe&&activeSceneRecipe.family===family)E.applySceneLocks(result,activeSceneRecipe,project.layers);
    project.layers=result.layers;
    project.name=loadSample?"Paths Crossing / Station — Eikyotan Study":result.name;
    project.seed=seed;project.sceneRecipe=E.createSceneRecipe(result);
    activeSceneRecipe=E.clone(project.sceneRecipe);selectedLayer=null;
    snapshot();project.metadata.modifiedAt=new Date().toISOString();renderAll();renderSceneSlots();
    $("#save-status").textContent="UNSAVED";toast(loadSample?"STATION ACCEPTANCE SCENE LOADED":"COMPLETE SCENE GENERATED");
  }
  function renderSceneSlots(){
    var list=$("#scene-slot-list");if(!list)return;list.replaceChildren();
    var slots=project.sceneRecipe&&project.sceneRecipe.slots||[];
    $("#scene-slot-count").textContent=String(slots.length).padStart(2,"0");
    if(!slots.length){list.appendChild(text("p","empty-state","Generate a scene to expose semantic variation slots."));return;}
    slots.forEach(function(slot){
      var row=document.createElement("div");row.className="scene-slot";
      var label=text("span","","");label.append(text("b","",slot.label),text("small","",slot.description||slot.id));
      var reroll=button("↻","reroll","Regenerate this slot");var lock=button(slot.locked?"LOCK":"FREE",slot.locked?"is-locked":"","Toggle variation lock");
      lock.addEventListener("click",function(){slot.locked=!slot.locked;activeSceneRecipe=E.clone(project.sceneRecipe);commit(slot.label+(slot.locked?" LOCKED":" UNLOCKED"));renderSceneSlots();});
      reroll.addEventListener("click",function(){
        if(slot.locked){toast("SLOT IS LOCKED");return;}
        var old=project.layers.find(function(layer){return layer.source&&layer.source.slotId===slot.id;});
        var nextSeed=(project.seed+7919)>>>0;
        var generated=E.generateScene(project.sceneRecipe.family,{width:project.document.width,height:project.document.height,seed:nextSeed,density:Number($("#density-input").value),complexity:Number($("#complexity-input").value),palette:project.palette});
        E.applySceneLocks(generated,project.sceneRecipe,project.layers);
        var replacement=generated.layers.find(function(layer){return layer.source&&layer.source.slotId===slot.id;});
        if(!replacement){toast("SLOT HAS NO GENERATOR IN THIS SCENE");return;}
        if(old){replacement.id=old.id;project.layers=project.layers.map(function(layer){return layer.id===old.id?replacement:layer;});}
        else project.layers.push(replacement);
        project.seed=nextSeed;project.sceneRecipe.seed=nextSeed;project.sceneRecipe.grammar=E.clone(generated.grammar);activeSceneRecipe=E.clone(project.sceneRecipe);
        snapshot();project.metadata.modifiedAt=new Date().toISOString();renderAll();renderSceneSlots();$("#save-status").textContent="UNSAVED";toast("SCENE SLOT REGENERATED");
      });
      row.append(label,reroll,lock);list.appendChild(row);
    });
  }

  function renderSceneGrammar(){
    var list=$("#scene-grammar-list"),count=$("#scene-grammar-count");
    if(!list||!count)return;
    list.replaceChildren();
    var grammar=project.sceneRecipe&&project.sceneRecipe.grammar;
    if(!grammar||!Array.isArray(grammar.constraints)){
      count.textContent="00";list.appendChild(text("p","empty-state","Generate a scene to evaluate its composition rules."));return;
    }
    count.textContent=String(grammar.constraints.length).padStart(2,"0");
    grammar.constraints.forEach(function(rule){
      var result=(grammar.results||[]).find(function(item){return item.id===rule.id;})||{status:"missing"};
      var row=document.createElement("div");row.className="scene-rule is-"+result.status;
      var label=text("span","","");label.append(text("b","",rule.label||rule.id),text("small","",rule.source.toUpperCase()+(rule.target?"  /  "+rule.target.toUpperCase():"")));
      var status=text("em","",result.status.toUpperCase());row.append(label,status);list.appendChild(row);
    });
  }

  function renderAll(){var result=E.render(project,$("#artboard"),selectedLayer);if(project.sceneRecipe&&!activeSceneRecipe)activeSceneRecipe=E.clone(project.sceneRecipe);$("#node-count").textContent=result.nodeCount+" SVG NODES";$("#layer-count").textContent=result.layerCount+" LAYERS";$("#pipeline-count").textContent=result.activeStages+" ACTIVE OPERATIONS";$("#pipeline-count-badge").textContent=String(project.pipeline.length).padStart(2,"0");$("#project-title").textContent=project.name.toUpperCase();renderPipeline();renderLayers();renderInspector();renderSceneGrammar();fitArtboard();}
  function fitArtboard(){var shell=$("#artboard-shell"),ratio=project.document.width/project.document.height;shell.style.aspectRatio=project.document.width+" / "+project.document.height;if(ratio>1.45){shell.style.width="min(82%,calc(100% - 70px))";shell.style.height="auto";}else if(ratio<.72){shell.style.width="auto";shell.style.height="min(82%,calc(100% - 70px))";}else{shell.style.width="min(72%,calc(100% - 90px))";shell.style.height="auto";}shell.style.transform="scale("+zoom+")";$("#zoom-readout").textContent=Math.round(zoom*100)+"%";$("#canvas-position").textContent=project.document.width+" × "+project.document.height;}
  function addLayer(){var ctx={width:project.document.width,height:project.document.height,seed:Number($("#seed-input").value)||1,density:Number($("#density-input").value),complexity:Number($("#complexity-input").value),palette:project.palette};var layer=E.generate(selectedGenerator,ctx);project.layers.push(layer);selectedLayer=layer.id;project.seed=ctx.seed;commit("GENERATED "+layer.name);setTab("inspector");}
  function addPrimitive(type){var layer=E.createPrimitiveLayer(type,project.document.width,project.document.height,project.palette);project.layers.push(layer);selectedLayer=layer.id;commit("SVG "+type.toUpperCase()+" CREATED");setTab("inspector");}
  function renderPipeline(){
    var list=$("#pipeline-list");list.replaceChildren();
    project.pipeline.forEach(function(stage,i){
      var def=E.preset(stage.type),card=document.createElement("article");
      card.className="stage-card"+(stage.enabled===false?" is-disabled":"");
      var head=document.createElement("div");head.className="stage-card-head";
      var move=button("⠿","stage-move","Move stage up"),num=text("span","stage-num",String(i+1).padStart(2,"0"));
      var symbol=text("span","stage-symbol",def.symbol),name=text("span","stage-name",def.name);
      var toggle=button(stage.enabled===false?"OFF":"ON","stage-toggle"+(stage.enabled===false?"":" is-on"),"Enable or bypass");
      var del=button("×","stage-delete","Remove stage");head.append(move,num,symbol,name,toggle,del);
      var param=document.createElement("div");param.className="stage-parameter";
      var label=text("label","","INTENSITY"),range=document.createElement("input");range.type="range";range.min="0";range.max="100";range.value=stage.intensity;
      var output=text("output","",stage.intensity+"%");param.append(label,range,output);
      var scopeRow=document.createElement("div");scopeRow.className="stage-scope-row";
      var scopeLabel=text("label","","TARGET"),scope=document.createElement("select");scope.className="stage-scope";
      var all=document.createElement("option");all.value="all";all.textContent="ALL LAYERS";scope.appendChild(all);
      project.layers.forEach(function(layer){var option=document.createElement("option");option.value="layer:"+layer.id;option.textContent=layer.name.toUpperCase();scope.appendChild(option);});
      if(stage.scope&&stage.scope.type==="layer"&&!project.layers.some(function(l){return l.id===stage.scope.layerId;})){var missing=document.createElement("option");missing.value="missing";missing.textContent="MISSING TARGET";scope.appendChild(missing);}
      scope.value=stage.scope&&stage.scope.type==="layer"?"layer:"+stage.scope.layerId:"all";scopeRow.append(scopeLabel,scope);
      var meta=document.createElement("div");meta.className="stage-meta";meta.append(text("span","meta-tag",def.category),text("span","meta-tag","SVG FILTER"));
      card.append(head,param,scopeRow,meta);list.appendChild(card);
      toggle.addEventListener("click",function(){stage.enabled=stage.enabled===false;commit(stage.enabled?"PRESET ENABLED":"PRESET BYPASSED");});
      del.addEventListener("click",function(){project.pipeline.splice(i,1);commit("PRESET REMOVED");});
      move.addEventListener("click",function(){if(i<1)return;var v=project.pipeline.splice(i,1)[0];project.pipeline.splice(i-1,0,v);commit("PRESET REORDERED");});
      range.addEventListener("input",function(){stage.intensity=Number(range.value);output.textContent=range.value+"%";E.render(project,$("#artboard"),selectedLayer);});
      range.addEventListener("change",function(){commit("PRESET UPDATED");});
      scope.addEventListener("change",function(){if(scope.value==="all")stage.scope={type:"all-layers"};else if(scope.value.indexOf("layer:")===0)stage.scope={type:"layer",layerId:scope.value.slice(6)};commit("PRESET TARGET UPDATED");});
    });
  }
  function button(value,cls,title){var b=document.createElement("button");b.type="button";b.textContent=value;b.className=cls;b.title=title;return b;}
  function text(tag,cls,value){var e=document.createElement(tag);e.className=cls;e.textContent=value;return e;}
  function renderLayers(){var list=$("#layer-list");list.replaceChildren();project.layers.slice().reverse().forEach(function(layer){var row=button("", "layer-row"+(layer.id===selectedLayer?" is-selected":""),layer.name);row.append(text("span","",layer.name),text("small","",layer.visible===false?"HIDDEN":"VECTOR"));row.addEventListener("click",function(){selectedLayer=layer.id;renderAll();setTab("inspector");});list.appendChild(row);});}
  function renderInspector(){
    var root=$("#inspector-content");root.replaceChildren();
    var layer=project.layers.find(function(l){return l.id===selectedLayer;});
    if(!layer){root.appendChild(text("p","empty-state","Select a layer from the list or artboard to inspect its source and transform."));return;}
    var source=text("h3","","SOURCE / "+(layer.source&&layer.source.type?layer.source.type.toUpperCase():"VECTOR"));
    var a=section("SOURCE");a.appendChild(source);
    var nameLabel=text("label","","LAYER NAME"),nameInput=input(layer.name,"text");
    nameInput.addEventListener("change",function(){layer.name=nameInput.value;commit("LAYER RENAMED");});a.append(nameLabel,nameInput);
    var b=section("TRANSFORM"),h=text("h3","","TRANSFORM");b.appendChild(h);
    var grid=document.createElement("div");grid.className="inspector-grid";
    [["X","x"],["Y","y"],["ROTATION","rotation"],["SCALE X","scaleX"],["SCALE Y","scaleY"]].forEach(function(pair){
      var label=text("label","",pair[0]),field=input(layer.transform[pair[1]]===undefined?0:layer.transform[pair[1]],"number");
      field.step=pair[1].indexOf("scale")===0?".05":"1";
      field.addEventListener("change",function(){layer.transform[pair[1]]=Number(field.value);commit("TRANSFORM UPDATED");});
      label.appendChild(field);grid.appendChild(label);
    });
    b.appendChild(grid);
    root.append(a,b);
    var primitive=layer.tree&&layer.tree.children&&layer.tree.children.length===1?layer.tree.children[0]:null;
    if(primitive&&["rect","circle","ellipse","line","polygon","polyline","path","text"].indexOf(primitive.tag)>=0){
      var shape=section("SVG ELEMENT");shape.appendChild(text("h3","","SVG ELEMENT / "+primitive.tag.toUpperCase()));
      function attrField(label,key,type){
        var wrapper=text("label","",label),field;
        if(type==="textarea"){field=document.createElement("textarea");field.value=primitive.attrs&&primitive.attrs[key]!==undefined?primitive.attrs[key]:"";}
        else{field=input(primitive.attrs&&primitive.attrs[key]!==undefined?primitive.attrs[key]:"",type||"text");}
        field.addEventListener("change",function(){primitive.attrs=primitive.attrs||{};primitive.attrs[key]=type==="number"?Number(field.value):field.value;commit("SVG ELEMENT UPDATED");});
        wrapper.appendChild(field);shape.appendChild(wrapper);
      }
      if(primitive.tag==="text"){
        var textWrap=text("label","","TEXT CONTENT"),textArea=document.createElement("textarea");textArea.value=primitive.text||"";
        textArea.addEventListener("change",function(){primitive.text=textArea.value;commit("TEXT CONTENT UPDATED");});textWrap.appendChild(textArea);shape.appendChild(textWrap);
      }
      attrField("FILL","fill","text");attrField("STROKE","stroke","text");attrField("STROKE WIDTH","stroke-width","number");
      var attributes={rect:[["X","x"],["Y","y"],["WIDTH","width"],["HEIGHT","height"],["RX","rx"],["RY","ry"]],circle:[["CX","cx"],["CY","cy"],["RADIUS","r"]],ellipse:[["CX","cx"],["CY","cy"],["RADIUS X","rx"],["RADIUS Y","ry"]],line:[["X1","x1"],["Y1","y1"],["X2","x2"],["Y2","y2"]],polygon:[["POINTS","points","textarea"]],polyline:[["POINTS","points","textarea"]],path:[["PATH DATA","d","textarea"]],text:[["X","x"],["Y","y"],["FONT SIZE","font-size","number"],["FONT FAMILY","font-family"],["FONT WEIGHT","font-weight"],["ANCHOR","text-anchor"]]};
      (attributes[primitive.tag]||[]).forEach(function(item){var t=item[2]||(["x","y","width","height","rx","ry","cx","cy","r","x1","y1","x2","y2","font-size"].indexOf(item[1])>=0?"number":"text");attrField(item[0],item[1],t);});
      root.appendChild(shape);
    }else{
      var note=section("SVG ELEMENT");note.appendChild(text("p","empty-state","This layer contains a multi-element composition. Its source tree remains editable; node-level selection is the next editing layer."));
      root.appendChild(note);
    }
    var c=section("VISIBILITY"),vis=button(layer.visible===false?"SHOW LAYER":"HIDE LAYER","quiet-button","Toggle layer visibility"),del=button("DELETE LAYER","quiet-button","Delete this layer");
    vis.addEventListener("click",function(){layer.visible=layer.visible===false;commit("VISIBILITY UPDATED");});
    del.addEventListener("click",function(){project.layers=project.layers.filter(function(l){return l.id!==layer.id;});selectedLayer=null;commit("LAYER REMOVED");});
    c.append(vis,document.createElement("br"),del);root.appendChild(c);
  }
  function section(label){var e=document.createElement("div");e.className="inspector-group";if(label)e.dataset.group=label;return e;}
  function input(value,type){var e=document.createElement("input");e.type=type;e.value=value;return e;}
  function setTab(tab){$$(".right-tab").forEach(function(b){b.classList.toggle("is-active",b.dataset.tab===tab);});$("#pipeline-pane").classList.toggle("is-hidden",tab!=="pipeline");$("#inspector-pane").classList.toggle("is-hidden",tab!=="inspector");}
  function addStage(){var type=$("#preset-select").value;if(!type){toast("SELECT A PRESET STAGE");return;}project.pipeline.push(E.createStage(type));$("#preset-select").value="";commit("PRESET STAGE ADDED");}
  function choosePalette(id){project.palette=id;project.document.background=E.palettes[id].background;$$(".palette").forEach(function(b){b.classList.toggle("is-selected",b.dataset.palette===id);});commit("PALETTE CHANGED");}
  function updateSize(w,h){w=Math.max(16,Math.min(16384,Math.round(Number(w)||1200)));h=Math.max(16,Math.min(16384,Math.round(Number(h)||1200)));project.document.width=w;project.document.height=h;project.document.viewBox=[0,0,w,h];commit("ARTBOARD UPDATED");}
  function safeName(v){return String(v||"composition").toLowerCase().replace(/[^a-z0-9-_]+/g,"-").replace(/^-|-$/g,"")||"composition";}
  function download(blob,name){var url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1200);}
  function exportSvg(){var svg=$("#artboard").cloneNode(true);svg.setAttribute("xmlns","http://www.w3.org/2000/svg");svg.setAttribute("version","1.1");svg.setAttribute("width",project.document.width);svg.setAttribute("height",project.document.height);download(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml;charset=utf-8"}),safeName(project.name)+".svg");toast("SVG EXPORTED");}
  function exportPng(){var svg=$("#artboard").cloneNode(true);svg.setAttribute("xmlns","http://www.w3.org/2000/svg");svg.setAttribute("width",project.document.width);svg.setAttribute("height",project.document.height);var url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"})),img=new Image();img.onload=function(){var c=document.createElement("canvas");c.width=project.document.width;c.height=project.document.height;var ctx=c.getContext("2d");ctx.drawImage(img,0,0);c.toBlob(function(blob){if(blob)download(blob,safeName(project.name)+".png");URL.revokeObjectURL(url);toast("PNG EXPORTED");},"image/png");};img.onerror=function(){URL.revokeObjectURL(url);toast("PNG EXPORT FAILED");};img.src=url;}
  function saveSceneRecipe(){
    if(!project.sceneRecipe){toast("NO SCENE RECIPE TO SAVE");return;}
    var recipe=E.createSceneRecipe({family:project.sceneRecipe.family,seed:project.seed,name:project.name,width:project.document.width,height:project.document.height,palette:project.palette,slots:project.sceneRecipe.slots,layers:project.layers,parameters:project.sceneRecipe.parameters,grammar:project.sceneRecipe.grammar});
    download(new Blob([JSON.stringify(recipe,null,2)],{type:"application/json;charset=utf-8"}),safeName(recipe.name)+".eliscene");
    toast("SCENE RECIPE EXPORTED");
  }
  function openSceneRecipe(file){
    var reader=new FileReader();
    reader.onload=function(){try{
      var recipe=JSON.parse(String(reader.result));E.validateSceneRecipe(recipe);
      var scene=E.restoreSceneFromRecipe(recipe);
      project.layers=scene.layers;project.sceneRecipe=recipe;project.name=scene.name;project.seed=scene.seed;project.palette=scene.palette;
      project.document.width=scene.width;project.document.height=scene.height;project.document.viewBox=[0,0,scene.width,scene.height];
      selectedLayer=null;activeSceneRecipe=E.clone(recipe);history=[];historyIndex=-1;snapshot();renderAll();renderSceneSlots();
      $("#save-status").textContent="UNSAVED";toast("SCENE RECIPE OPENED");
    }catch(error){toast("SCENE RECIPE FAILED: "+error.message);}};
    reader.readAsText(file);
  }
  function exportProject(){download(new Blob([JSON.stringify(project,null,2)],{type:"application/json;charset=utf-8"}),safeName(project.name)+".elisc");}
  function saveProject(){try{localStorage.setItem("eli-lab-svg-composer:last-project",JSON.stringify(project));$("#save-status").textContent="SAVED";exportProject();toast("PROJECT SAVED");}catch(e){toast("SAVE FAILED: "+e.message);}}
  function openProject(data){E.validateProject(data);project=E.clone(data);selectedLayer=null;activeSceneRecipe=project.sceneRecipe?E.clone(project.sceneRecipe):null;history=[];historyIndex=-1;snapshot();renderAll();$("#save-status").textContent="OPENED";$$(".palette").forEach(function(b){b.classList.toggle("is-selected",b.dataset.palette===project.palette);});toast("PROJECT OPENED");}
  function safeSvgElement(el){
    var tag=el.localName;
    if(!E.allowedTags.has(tag))return null;
    var item={tag:tag,attrs:{},children:[]};
    Array.prototype.forEach.call(el.attributes,function(a){if(E.isSafeSvgAttribute(a.name,a.value))item.attrs[a.name]=a.value;});
    if(tag==="text"||tag==="tspan")item.text=el.textContent;
    else Array.prototype.forEach.call(el.children,function(child){var safe=safeSvgElement(child);if(safe)item.children.push(safe);});
    return item;
  }
  function importSvg(file){var reader=new FileReader();reader.onload=function(){try{var parsed=new DOMParser().parseFromString(String(reader.result),"image/svg+xml");if(parsed.querySelector("parsererror")||parsed.documentElement.localName!=="svg")throw new Error("Invalid SVG.");var source=parsed.documentElement,view=(source.getAttribute("viewBox")||"0 0 300 150").split(/[ ,]+/).map(Number);if(view.length!==4||view.some(function(n){return !Number.isFinite(n);})||view[2]<=0||view[3]<=0)view=[0,0,300,150];var children=[];Array.prototype.forEach.call(source.children,function(child){var item=safeSvgElement(child);if(item)children.push(item);});if(!children.length)throw new Error("No supported SVG elements.");var layer={id:E.id("layer"),name:file.name.replace(/\.svg$/i,""),kind:"vector",visible:true,locked:false,opacity:1,transform:{x:0,y:0,rotation:0,scaleX:1,scaleY:1},bounds:{x:view[0],y:view[1],width:view[2],height:view[3]},tree:{tag:"g",attrs:{},children:children},source:{type:"imported-svg",editable:true,filename:file.name,originalViewBox:view}};project.layers.push(layer);selectedLayer=layer.id;commit("SVG IMPORTED");setTab("inspector");}catch(e){toast("IMPORT FAILED: "+e.message);}};reader.readAsText(file);}
  function init(){E.presets.forEach(function(p){var o=document.createElement("option");o.value=p.id;o.textContent=p.name;$("#preset-select").appendChild(o);});$$(".generator").forEach(function(b){b.addEventListener("click",function(){selectedGenerator=b.dataset.generator;$$(".generator").forEach(function(x){x.classList.toggle("is-selected",x===b);});});});
    $("#generate-button").addEventListener("click",addLayer);
    $$(".scene-family").forEach(function(b){b.addEventListener("click",function(){selectedSceneFamily=b.dataset.scene;$$(".scene-family").forEach(function(x){x.classList.toggle("is-selected",x===b);});});});
    $("#generate-scene").addEventListener("click",function(){generateCompleteScene(false);});
    $("#sample-scene").addEventListener("click",function(){selectedSceneFamily="station-crossing";$$(".scene-family").forEach(function(x){x.classList.toggle("is-selected",x.dataset.scene===selectedSceneFamily);});generateCompleteScene(true);});
    $("#save-scene-recipe").addEventListener("click",saveSceneRecipe);
    $("#open-scene-recipe").addEventListener("click",function(){$("#scene-recipe-file").click();});
    $("#scene-recipe-file").addEventListener("change",function(){if(this.files[0])openSceneRecipe(this.files[0]);this.value="";});
    $$("[data-primitive]").forEach(function(b){b.addEventListener("click",function(){addPrimitive(b.dataset.primitive);});});$("#reroll-seed").addEventListener("click",function(){$("#seed-input").value=Math.floor(Math.random()*999999999);});
    $("#density-input").addEventListener("input",function(){$("#density-value").textContent=String(this.value).padStart(2,"0");});$("#complexity-input").addEventListener("input",function(){$("#complexity-value").textContent=String(this.value).padStart(2,"0");});
    $$(".palette").forEach(function(b){b.addEventListener("click",function(){choosePalette(b.dataset.palette);});});$$(".right-tab").forEach(function(b){b.addEventListener("click",function(){setTab(b.dataset.tab);});});
    $$("[data-view]").forEach(function(b){b.addEventListener("click",function(){$$(".rail-item").forEach(function(x){x.classList.toggle("is-active",x===b);});setTab(b.dataset.view==="pipeline"?"pipeline":"inspector");});});
    $("#add-stage").addEventListener("click",addStage);$("#insert-stage").addEventListener("click",addStage);$("#preset-select").addEventListener("change",function(){if(this.value)addStage();});
    $("#undo-button").addEventListener("click",function(){restore(historyIndex-1);});$("#redo-button").addEventListener("click",function(){restore(historyIndex+1);});
    $("#new-project").addEventListener("click",function(){if(!confirm("Create a new composition? Unsaved changes will be lost."))return;project=E.createProject();selectedLayer=null;history=[];historyIndex=-1;snapshot();renderAll();toast("NEW COMPOSITION");});
    $("#save-project").addEventListener("click",saveProject);$("#export-svg").addEventListener("click",exportSvg);$("#open-project").addEventListener("click",function(){$("#project-file").click();});$("#import-svg").addEventListener("click",function(){$("#svg-file").click();});
    $("#project-file").addEventListener("change",function(){var f=this.files[0];if(f){var r=new FileReader();r.onload=function(){try{openProject(JSON.parse(r.result));}catch(e){toast("OPEN FAILED: "+e.message);}};r.readAsText(f);}this.value="";});
    $("#svg-file").addEventListener("change",function(){if(this.files[0])importSvg(this.files[0]);this.value="";});
    $("#document-width").addEventListener("change",function(){updateSize(this.value,project.document.height);});$("#document-height").addEventListener("change",function(){updateSize(project.document.width,this.value);});
    $("#document-ratio").addEventListener("change",function(){var sizes={"16:9":[1600,900],"4:3":[1200,900],"1:1":[1200,1200],"3:4":[900,1200],"9:16":[900,1600],"21:9":[1680,720]};if(sizes[this.value])updateSize(sizes[this.value][0],sizes[this.value][1]);});
    $("#artboard").addEventListener("click",function(event){var target=event.target.closest("[data-layer-id]");if(target){selectedLayer=target.getAttribute("data-layer-id");renderAll();setTab("inspector");}});$("#artboard").addEventListener("dblclick",exportPng);
    $("#canvas-area").addEventListener("mousemove",function(event){var rect=$("#artboard").getBoundingClientRect(),x=Math.round((event.clientX-rect.left)/rect.width*project.document.width),y=Math.round((event.clientY-rect.top)/rect.height*project.document.height);$("#canvas-position").textContent="X "+String(x).padStart(4,"0")+" / Y "+String(y).padStart(4,"0");});
    $("#zoom-in").addEventListener("click",function(){zoom=Math.min(2,zoom+.1);fitArtboard();});$("#zoom-out").addEventListener("click",function(){zoom=Math.max(.3,zoom-.1);fitArtboard();});$("#fit-button").addEventListener("click",function(){zoom=1;fitArtboard();});
    $("#collapse-left").addEventListener("click",function(){$("#left-content").classList.toggle("is-hidden");this.textContent=$("#left-content").classList.contains("is-hidden")?"+":"−";});
    try{var saved=localStorage.getItem("eli-lab-svg-composer:last-project");if(saved){var parsed=JSON.parse(saved);E.validateProject(parsed);project=parsed;$("#save-status").textContent="RESTORED";}}catch(e){console.warn("Local restore skipped.",e);}
    if(!project.layers.length){var sample=E.generate("orbital-system",{width:1200,height:1200,seed:project.seed,density:6,complexity:7,palette:project.palette});project.layers.push(sample);project.pipeline.push(E.createStage("halation"),E.createStage("print-grain"));}
    if(project.sceneRecipe){activeSceneRecipe=E.clone(project.sceneRecipe);renderSceneSlots();}
    snapshot();renderAll();root.SVGComposerApp={getProject:function(){return E.clone(project);},openProject:openProject,render:renderAll,exportSvg:exportSvg};
  }
  init();
})(globalThis);
