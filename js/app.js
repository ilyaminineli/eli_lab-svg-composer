(function (root) {
  "use strict";
  var E=root.SVGComposerEngine, project=E.createProject(), selectedGenerator="geometry-field", selectedLayer=null, selectedNodeId=null, selectedNodeIds=[], collapsedNodeIds=[], zoom=1, history=[], historyIndex=-1, toastTimer, transformDrag=null, multiTransformDrag=null;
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
  function restore(i){if(i<0||i>=history.length)return;historyIndex=i;project=E.clone(history[i]);if(!project.layers.some(function(l){return l.id===selectedLayer;})){selectedLayer=null;selectedNodeId=null;selectedNodeIds=[];}else{var active=project.layers.find(function(l){return l.id===selectedLayer;});selectedNodeIds=normalizeSelection(active,selectedNodeIds);if(!selectedNodeIds.length)selectedNodeIds=[active.tree.nodeId];selectedNodeId=selectedNodeIds[selectedNodeIds.length-1];}renderAll();buttons();$("#save-status").textContent="UNSAVED";}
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


  function renderDefinitions(){
    var host=$("#definitions-manager");if(!host)return;host.replaceChildren();
    var head=section("SVG DEFINITIONS");head.appendChild(text("h3","","SVG DEFINITIONS"));
    var addRow=document.createElement("div");addRow.className="definition-add";
    [["linearGradient","LINEAR"],["radialGradient","RADIAL"],["pattern","PATTERN"],["clipPath","CLIP"],["mask","MASK"],["marker","MARKER"]].forEach(function(pair){
      var add=button("+ "+pair[1],"quiet-button","Add "+pair[0]);
      add.addEventListener("click",function(){
        var idValue=E.id("def");
        var definition={tag:pair[0],attrs:{id:idValue},children:[]};
        if(pair[0]==="linearGradient"||pair[0]==="radialGradient"){
          definition.children=[{tag:"stop",attrs:{offset:"0%","stop-color":"#20231d"},children:[]},{tag:"stop",attrs:{offset:"100%","stop-color":"#a5b77c"},children:[]}];
        }else if(pair[0]==="pattern"){definition.attrs={id:idValue,patternUnits:"userSpaceOnUse",width:"12",height:"12"};definition.children=[{tag:"path",attrs:{d:"M 0 0 L 12 12",stroke:"#777", "stroke-width":"1"},children:[]}];}
        project.definitions.push(definition);commit("SVG DEFINITION ADDED");
      });
      addRow.appendChild(add);
    });
    head.appendChild(addRow);
    (project.definitions||[]).forEach(function(definition,index){
      var card=section("DEFINITION"),title=button("▱ "+(definition.attrs.id||definition.tag),"definition-title",definition.tag);
      var remove=button("×","definition-delete","Remove definition");
      title.addEventListener("click",function(){card.classList.toggle("is-expanded");});
      remove.addEventListener("click",function(){var idValue=definition.attrs&&definition.attrs.id,refs=E.objectModel.referencesTo(project,idValue);if(refs.length&&!confirm("This definition is referenced by "+refs.length+" SVG attribute(s). Remove those reference attributes too?"))return;var result=E.objectModel.removeDefinition(project,idValue,refs.length?"remove-references":undefined);if(result.blocked){toast("DEFINITION IS STILL REFERENCED");return;}commit("DEFINITION REMOVED");});
      card.append(title,remove);
      var attrs=section("DEFINITION ATTRIBUTES");
      Object.keys(definition.attrs||{}).forEach(function(key){
        var label=text("label",""," "+key.toUpperCase()),field=input(definition.attrs[key],"text");
        field.addEventListener("change",function(){if(key==="id"&&field.value!==definition.attrs.id){var oldId=definition.attrs.id;try{E.objectModel.renameDefinition(project,oldId,field.value);commit("DEFINITION RENAMED");}catch(error){field.value=oldId;toast("RENAME FAILED: "+error.message);}}else{definition.attrs[key]=field.value;commit("DEFINITION UPDATED");}});
        label.appendChild(field);attrs.appendChild(label);
      });
      card.appendChild(attrs);
      (definition.children||[]).forEach(function(child,childIndex){
        var childRow=text("div","definition-child",child.tag.toUpperCase()+" / "+childIndex);
        Object.keys(child.attrs||{}).forEach(function(key){
          var field=input(child.attrs[key],"text");field.title=key;
          field.addEventListener("change",function(){child.attrs[key]=field.value;commit("DEFINITION STOP UPDATED");});
          childRow.appendChild(field);
        });
        card.appendChild(childRow);
      });
      head.appendChild(card);
    });
    if(!project.definitions.length)head.appendChild(text("p","empty-state","No reusable SVG definitions."));
    host.appendChild(head);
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

  function layerMatrix(layer){var t=layer.transform||{};return E.objectModel.parseTransform("translate("+(t.x||0)+" "+(t.y||0)+") rotate("+(t.rotation||0)+") scale("+(t.scaleX||1)+" "+(t.scaleY||1)+")");}
  function matrixText(m){return"matrix("+[m.a,m.b,m.c,m.d,m.e,m.f].map(function(v){return Number(v.toFixed(6));}).join(" ")+")";}
  function nodeDocumentBounds(layer,id){var OM=E.objectModel,b=OM.nodeWorldBounds(layer.tree,id),matrix=layerMatrix(layer);if(!b)return null;var pts=[{x:b.x,y:b.y},{x:b.x+b.width,y:b.y},{x:b.x+b.width,y:b.y+b.height},{x:b.x,y:b.y+b.height}].map(function(p){return OM.point(matrix,p);}),xs=pts.map(function(p){return p.x;}),ys=pts.map(function(p){return p.y;}),x=Math.min.apply(null,xs),y=Math.min.apply(null,ys);return{x:x,y:y,width:Math.max.apply(null,xs)-x,height:Math.max.apply(null,ys)-y};}
  function translateNodeDocument(layer,id,dx,dy){var OM=E.objectModel,node=E.findTreeNode(layer.tree,id);if(!node)return;var parent=OM.multiply(layerMatrix(layer),OM.parentWorldMatrix(layer.tree,id)),delta=OM.matrix(1,0,0,1,dx,dy),next=OM.multiply(OM.inverse(parent),OM.multiply(delta,OM.multiply(parent,OM.nodeMatrix(node))));node.attrs.transform=matrixText(next);}
  function normalizeSelection(layer,ids){var unique=Array.from(new Set(ids||[])).filter(function(id){return !!E.findTreeNode(layer.tree,id);});function contains(node,id){if(node.nodeId===id)return true;return(node.children||[]).some(function(child){return contains(child,id);});}return unique.filter(function(id){return !unique.some(function(other){return other!==id&&contains(E.findTreeNode(layer.tree,other),id);});});}
  function renderAll(){project.layers.forEach(function(layer){E.walkTree(layer.tree,function(item){if(!item.nodeId)item.nodeId=E.id("node");});});var active=project.layers.find(function(layer){return layer.id===selectedLayer;});if(active&&(!selectedNodeId||!E.findTreeNode(active.tree,selectedNodeId))){selectedNodeId=active.tree.nodeId;selectedNodeIds=[selectedNodeId];}else if(active){selectedNodeIds=normalizeSelection(active,selectedNodeIds);if(!selectedNodeIds.length)selectedNodeIds=[selectedNodeId];}var result=E.render(project,$("#artboard"),selectedLayer,selectedNodeId,selectedNodeIds);if(project.sceneRecipe&&!activeSceneRecipe)activeSceneRecipe=E.clone(project.sceneRecipe);renderDefinitions();$("#node-count").textContent=result.nodeCount+" SVG NODES";$("#layer-count").textContent=result.layerCount+" LAYERS";$("#pipeline-count").textContent=result.activeStages+" ACTIVE OPERATIONS";$("#pipeline-count-badge").textContent=String(project.pipeline.length).padStart(2,"0");$("#project-title").textContent=project.name.toUpperCase();renderPipeline();renderLayers();renderInspector();renderSceneGrammar();fitArtboard();}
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
      range.addEventListener("input",function(){stage.intensity=Number(range.value);output.textContent=range.value+"%";E.render(project,$("#artboard"),selectedLayer,selectedNodeId,selectedNodeIds);});
      range.addEventListener("change",function(){commit("PRESET UPDATED");});
      scope.addEventListener("change",function(){if(scope.value==="all")stage.scope={type:"all-layers"};else if(scope.value.indexOf("layer:")===0)stage.scope={type:"layer",layerId:scope.value.slice(6)};commit("PRESET TARGET UPDATED");});
    });
  }
  function button(value,cls,title){var b=document.createElement("button");b.type="button";b.textContent=value;b.className=cls;b.title=title;return b;}
  function text(tag,cls,value){var e=document.createElement(tag);e.className=cls;e.textContent=value;return e;}
  function renderLayers(){var list=$("#layer-list");list.replaceChildren();project.layers.slice().reverse().forEach(function(layer){var row=button("", "layer-row"+(layer.id===selectedLayer?" is-selected":""),layer.name);row.append(text("span","",layer.name),text("small","",layer.visible===false?"HIDDEN":"VECTOR"));row.addEventListener("click",function(){selectedLayer=layer.id;selectedNodeId=layer.tree.nodeId;selectedNodeIds=[selectedNodeId];renderAll();setTab("inspector");});list.appendChild(row);});}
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
    var treePanel=section("SVG NODE TREE");treePanel.appendChild(text("h3","","OBJECT HIERARCHY"));
    treePanel.appendChild(text("p","empty-state","Select one object or Shift-select siblings. Reorder with arrows; group multiple siblings."));
    function treeRow(item,depth){
      var children=item.children||[],hasChildren=children.length>0,row=document.createElement("div");
      row.className="hierarchy-row"+(selectedNodeIds.indexOf(item.nodeId)>=0?" is-selected":"");
      row.style.paddingLeft=(4+depth*11)+"px";
      var disclosure=button(hasChildren?(collapsedNodeIds.indexOf(item.nodeId)>=0?"＋":"−"):"·","hierarchy-toggle","Expand or collapse this group");
      disclosure.disabled=!hasChildren;
      disclosure.addEventListener("click",function(event){event.stopPropagation();var i=collapsedNodeIds.indexOf(item.nodeId);if(i>=0)collapsedNodeIds.splice(i,1);else collapsedNodeIds.push(item.nodeId);renderAll();setTab("inspector");});
      var select=button("","hierarchy-select",item.tag.toUpperCase());
      select.append(text("span","","▱ "+(item.name||item.tag)),text("small","",children.length?String(children.length).padStart(2,"0")+" CHILD":""));
      select.addEventListener("click",function(event){
        if(E.objectModel.nodeState(layer.tree,item.nodeId).locked){toast("OBJECT OR PARENT GROUP IS LOCKED");return;}
        if(event.shiftKey){
          if(selectedNodeIds.indexOf(item.nodeId)>=0)selectedNodeIds=selectedNodeIds.filter(function(id){return id!==item.nodeId;});
          else selectedNodeIds=selectedNodeIds.concat(item.nodeId);
          selectedNodeIds=normalizeSelection(layer,selectedNodeIds);selectedNodeId=item.nodeId;
        }else{selectedNodeId=item.nodeId;selectedNodeIds=[item.nodeId];}
        renderAll();setTab("inspector");
      });
      var up=button("↑","hierarchy-order","Move object forward in SVG paint order");
      var down=button("↓","hierarchy-order","Move object backward in SVG paint order");var rowLocked=E.objectModel.nodeState(layer.tree,item.nodeId).locked;up.disabled=rowLocked;down.disabled=rowLocked;
      up.addEventListener("click",function(event){event.stopPropagation();if(E.objectModel.reorderNode(layer.tree,item.nodeId,1))commit("OBJECT ORDER UPDATED");});
      down.addEventListener("click",function(event){event.stopPropagation();if(E.objectModel.reorderNode(layer.tree,item.nodeId,-1))commit("OBJECT ORDER UPDATED");});
      row.append(disclosure,select,up,down);treePanel.appendChild(row);
      if(collapsedNodeIds.indexOf(item.nodeId)<0)children.forEach(function(child){treeRow(child,depth+1);});
    }
    treeRow(layer.tree,0);root.appendChild(treePanel);
    var selectedNode=selectedNodeId?E.findTreeNode(layer.tree,selectedNodeId):null;
    if(!selectedNode){selectedNode=layer.tree;selectedNodeId=selectedNode.nodeId;selectedNodeIds=[selectedNodeId];}
    function arrangeSelection(mode){var layer=project.layers.find(function(item){return item.id===selectedLayer;}),ids=selectedNodeIds.filter(function(id){return !E.objectModel.nodeState(project.layers.find(function(item){return item.id===selectedLayer;}).tree,id).locked;});if(!layer||ids.length<2)return;var items=ids.map(function(id){var b=nodeDocumentBounds(layer,id);return{id:id,b:b,cx:b.x+b.width/2,cy:b.y+b.height/2};}).filter(function(item){return !!item.b;});if(items.length<2)return;
      if(mode==="distribute-x"||mode==="distribute-y"){if(items.length<3){toast("DISTRIBUTION NEEDS AT LEAST THREE OBJECTS");return;}var axis=mode==="distribute-x"?"x":"y",size=mode==="distribute-x"?"width":"height";items.sort(function(a,b){return a.b[axis]-b.b[axis];});var start=items[0].b[axis],end=items[items.length-1].b[axis]+items[items.length-1].b[size],total=items.reduce(function(sum,item){return sum+item.b[size];},0),gap=(end-start-total)/(items.length-1),cursor=start;items.forEach(function(item){var delta=cursor-item.b[axis];translateNodeDocument(layer,item.id,mode==="distribute-x"?delta:0,mode==="distribute-y"?delta:0);cursor+=item.b[size]+gap;});}
      else{var left=Math.min.apply(null,items.map(function(x){return x.b.x;})),right=Math.max.apply(null,items.map(function(x){return x.b.x+x.b.width;})),top=Math.min.apply(null,items.map(function(x){return x.b.y;})),bottom=Math.max.apply(null,items.map(function(x){return x.b.y+x.b.height;}));items.forEach(function(item){var dx=0,dy=0;if(mode==="align-left")dx=left-item.b.x;else if(mode==="align-center")dx=(left+right)/2-item.cx;else if(mode==="align-right")dx=right-(item.b.x+item.b.width);else if(mode==="align-top")dy=top-item.b.y;else if(mode==="align-middle")dy=(top+bottom)/2-item.cy;else if(mode==="align-bottom")dy=bottom-(item.b.y+item.b.height);translateNodeDocument(layer,item.id,dx,dy);});}
      commit("OBJECTS "+mode.toUpperCase().replace(/-/g," ")+"ED");
    }
    if(selectedNodeIds.length>1){
      var multi=section("MULTI OBJECT SELECTION");multi.appendChild(text("h3","","MULTI-OBJECT SELECTION"));
      multi.appendChild(text("p","empty-state",selectedNodeIds.length+" objects selected. Drag the shared frame to move, its handles to scale, or the upper handle to rotate. Individual transforms remain editable."));
      var clearSelection=button("CLEAR MULTI-SELECTION","quiet-button","Return to single-object selection");clearSelection.addEventListener("click",function(){selectedNodeId=selectedNodeIds[selectedNodeIds.length-1];selectedNodeIds=[selectedNodeId];renderAll();});
      var arrangement=section("ALIGN AND DISTRIBUTE");arrangement.appendChild(text("h3","","ARRANGEMENT"));
      [["ALIGN LEFT","align-left"],["ALIGN CENTRE","align-center"],["ALIGN RIGHT","align-right"],["ALIGN TOP","align-top"],["ALIGN MIDDLE","align-middle"],["ALIGN BOTTOM","align-bottom"],["DISTRIBUTE HORIZONTALLY","distribute-x"],["DISTRIBUTE VERTICALLY","distribute-y"]].forEach(function(pair){var control=button(pair[0],"quiet-button","Arrange selected objects: "+pair[1]);control.disabled=pair[1].indexOf("distribute")===0&&selectedNodeIds.length<3;control.addEventListener("click",function(){arrangeSelection(pair[1]);});arrangement.appendChild(control);});
      var groupMany=button("GROUP SELECTED OBJECTS","quiet-button","Create one editable group from selected sibling objects");
      groupMany.addEventListener("click",function(){try{var group=E.objectModel.groupNodes(layer.tree,selectedNodeIds.filter(function(id){return !E.objectModel.nodeState(layer.tree,id).locked;}));selectedNodeId=group.nodeId;selectedNodeIds=[group.nodeId];commit("OBJECTS GROUPED");}catch(error){toast("GROUP FAILED: "+error.message);}});
      var deleteMany=button("DELETE SELECTED OBJECTS","quiet-button","Delete selected non-root objects");
      deleteMany.addEventListener("click",function(){try{if(selectedNodeIds.indexOf(layer.tree.nodeId)>=0)throw Error("The root SVG group cannot be deleted");selectedNodeIds.filter(function(id){return !E.objectModel.nodeState(layer.tree,id).locked;}).slice().forEach(function(id){E.objectModel.removeNode(layer.tree,id);});selectedNodeId=layer.tree.nodeId;selectedNodeIds=[selectedNodeId];commit("OBJECTS DELETED");}catch(error){toast("DELETE FAILED: "+error.message);}});
      multi.append(clearSelection,arrangement,groupMany,deleteMany);root.appendChild(multi);return;
    }
    var selectedNodeLocked=E.objectModel.nodeState(layer.tree,selectedNodeId).locked;
    var shape=section("NODE ATTRIBUTES");shape.appendChild(text("h3","","NODE / "+selectedNode.tag.toUpperCase()));
    Object.keys(selectedNode.attrs||{}).filter(function(key){return key!=="data-node-id";}).forEach(function(key){
      var wrapper=text("label",""," "+key.toUpperCase()),field=input(selectedNode.attrs[key],"text");field.disabled=selectedNodeLocked;
      field.addEventListener("change",function(){selectedNode.attrs[key]=field.value;commit("SVG NODE UPDATED");});
      wrapper.appendChild(field);shape.appendChild(wrapper);
    });
    if(selectedNode.tag==="text")shape.appendChild(text("p","empty-state","Text bounds use conservative character-width estimates; actual glyph metrics depend on the browser and font."));
    if(selectedNode.text!==undefined){
      var content=text("label","","TEXT CONTENT"),area=document.createElement("textarea");area.value=selectedNode.text;area.disabled=selectedNodeLocked;
      area.addEventListener("change",function(){selectedNode.text=area.value;commit("TEXT NODE UPDATED");});
      content.appendChild(area);shape.appendChild(content);
    }
    if(selectedNode.tag==="path"){
      var pathPanel=section("PATH POINTS");pathPanel.appendChild(text("h3","","PATH GEOMETRY"));
      var tokens=(selectedNode.attrs.d||"").match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/ig)||[];
      var arity={M:2,L:2,T:2,H:1,V:1,C:6,S:4,Q:4,A:7,Z:0},command="",cursor=0,pairIndex=0,editable=[],arcEntries=[];
      while(cursor<tokens.length){
        if(/^[a-z]$/i.test(tokens[cursor])){command=tokens[cursor].toUpperCase();cursor++;if(command==="Z")continue;}
        var count=arity[command];if(count===undefined||count===0)break;
        if(cursor+count>tokens.length)break;
        var startIndex=cursor,values=tokens.slice(cursor,cursor+count);
        if(command==="A"){arcEntries.push({startIndex:startIndex,label:"A / "+(pairIndex+1)});cursor+=count;pairIndex++;continue;}
        for(var vi=0;vi<count;vi+=2){
          if(vi+1<count)editable.push({xIndex:startIndex+vi,yIndex:startIndex+vi+1,label:command+" / "+(pairIndex+1)});
        }
        cursor+=count;pairIndex++;
        if(command==="M")command="L";
      }
      if(editable.length||arcEntries.length){
        editable.forEach(function(point,index){
          var row=section("PATH POINT"),label=text("span","path-point-label",point.label);
          var x=input(tokens[point.xIndex],"number"),y=input(tokens[point.yIndex],"number");x.step="any";y.step="any";x.disabled=selectedNodeLocked;y.disabled=selectedNodeLocked;
          function updatePoint(){tokens[point.xIndex]=x.value;tokens[point.yIndex]=y.value;selectedNode.attrs.d=tokens.join(" ");commit("PATH POINT UPDATED");}
          x.addEventListener("change",updatePoint);y.addEventListener("change",updatePoint);
          row.append(label,text("label","","X"),x,text("label","","Y"),y);pathPanel.appendChild(row);
        });
        arcEntries.forEach(function(arc){
          var row=section("ARC PARAMETERS");row.appendChild(text("span","path-point-label",arc.label+" / radii · rotation · flags · endpoint"));
          [["RX",0],["RY",1],["ROTATION",2],["LARGE ARC",3],["SWEEP",4],["END X",5],["END Y",6]].forEach(function(fieldSpec){
            var index=arc.startIndex+fieldSpec[1],field=input(tokens[index],"number");field.step=fieldSpec[1]===3||fieldSpec[1]===4?"1":"any";field.disabled=selectedNodeLocked;
            if(fieldSpec[1]===3||fieldSpec[1]===4){field.min="0";field.max="1";}
            field.addEventListener("change",function(){var value=Number(field.value);if(!Number.isFinite(value)){field.value=tokens[index];return;}if((fieldSpec[1]===3||fieldSpec[1]===4)&&value!==0&&value!==1){field.value=tokens[index];return;}tokens[index]=String(value);selectedNode.attrs.d=tokens.join(" ");commit("ARC PARAMETER UPDATED");});
            row.append(text("label","",fieldSpec[0]),field);
          });
          pathPanel.appendChild(row);
        });
      }else pathPanel.appendChild(text("p","empty-state","This path command set has no supported coordinate pairs. Edit its path data above."));
      shape.appendChild(pathPanel);
    }
    root.appendChild(shape);
    var actions=section("OBJECT ACTIONS");actions.appendChild(text("h3","","OBJECT / GEOMETRY"));
    var nodeState=section("OBJECT STATE"),nodeVisibility=button(selectedNode.visible===false?"SHOW OBJECT":"HIDE OBJECT","quiet-button","Toggle visibility without deleting the object"),nodeLock=button(selectedNode.locked?"UNLOCK OBJECT":"LOCK OBJECT","quiet-button","Prevent selection and editing of this object");nodeVisibility.disabled=selectedNodeLocked&&!selectedNode.locked;nodeLock.disabled=selectedNodeLocked&&!selectedNode.locked;
    nodeVisibility.addEventListener("click",function(){selectedNode.visible=selectedNode.visible===false?true:false;commit(selectedNode.visible===false?"OBJECT HIDDEN":"OBJECT SHOWN");});
    nodeLock.addEventListener("click",function(){selectedNode.locked=!selectedNode.locked;commit(selectedNode.locked?"OBJECT LOCKED":"OBJECT UNLOCKED");});
    nodeState.append(nodeVisibility,nodeLock);
    var flipX=button("FLIP HORIZONTAL","quiet-button","Reflect selected object around its own centre"),flipY=button("FLIP VERTICAL","quiet-button","Reflect selected object around its own centre");flipX.disabled=selectedNodeLocked;flipY.disabled=selectedNodeLocked;
    function flipObject(axis){var bounds=nodeDocumentBounds(layer,selectedNodeId);if(!bounds)return;var sx=axis==="x"?-1:1,sy=axis==="y"?-1:1,cx=bounds.x+bounds.width/2,cy=bounds.y+bounds.height/2,OM=E.objectModel,parent=OM.multiply(layerMatrix(layer),OM.parentWorldMatrix(layer.tree,selectedNodeId)),delta=OM.multiply(OM.matrix(1,0,0,1,cx,cy),OM.multiply(OM.matrix(sx,0,0,sy,0,0),OM.matrix(1,0,0,1,-cx,-cy))),next=OM.multiply(OM.inverse(parent),OM.multiply(delta,OM.multiply(parent,OM.nodeMatrix(selectedNode))));selectedNode.attrs.transform=matrixText(next);commit(axis==="x"?"OBJECT FLIPPED HORIZONTALLY":"OBJECT FLIPPED VERTICALLY");}
    flipX.addEventListener("click",function(){flipObject("x");});flipY.addEventListener("click",function(){flipObject("y");});nodeState.append(flipX,flipY);actions.appendChild(nodeState);
    var generatedSource=layer.source&&(layer.source.generatorId||(layer.source.slotId&&project.sceneRecipe&&project.sceneRecipe.family));
    if(generatedSource){
      var regenerate=button("REGENERATE GENERATED SUBTREE","quiet-button","Replace this object's generated geometry while retaining its identity and editable SVG structure");
      regenerate.disabled=selectedNodeLocked||layer.locked;
      regenerate.addEventListener("click",function(){
        var seed=((Number(project.seed)||1)+7919)>>>0;
        var context={width:project.document.width,height:project.document.height,seed:seed,palette:project.palette,
          sceneFamily:project.sceneRecipe&&project.sceneRecipe.family};
        try{
          var inspection=globalThis.SVGComposerAdapter.inspectSubtreeRegeneration({layerId:layer.id,nodeId:selectedNodeId,context:context});
          if(!inspection.supported){toast("REGENERATION UNAVAILABLE: "+inspection.message);return;}
          globalThis.SVGComposerAdapter.dispatch("regenerate-subtree",{layerId:layer.id,nodeId:selectedNodeId,context:context});
          $("#seed-input").value=project.seed;
        }catch(error){toast("REGENERATION UNAVAILABLE: "+error.message);}
      });
      actions.appendChild(regenerate);
    }
    var randomize=button("RANDOMISE OBJECT","quiet-button","Apply a seeded variation to the selected SVG object");randomize.disabled=selectedNodeLocked;
    randomize.addEventListener("click",function(){
      var seed=(Number(project.seed)||1)+1;project.seed=seed;
      try{E.objectModel.randomizeNode(layer.tree,selectedNodeId,seed,.65,project.palette);commit("SVG OBJECT RANDOMISED");}
      catch(error){toast("RANDOMISE FAILED: "+error.message);}
    });
    if(selectedNode.variation){
      var resetVariation=button("RESET OBJECT VARIATION","quiet-button","Restore the selected node's original transform and palette attributes");
      resetVariation.disabled=selectedNodeLocked;
      resetVariation.addEventListener("click",function(){if(E.objectModel.resetNodeVariation(layer.tree,selectedNodeId))commit("OBJECT VARIATION RESET");});
      actions.appendChild(resetVariation);
    }
    var duplicate=button("DUPLICATE OBJECT","quiet-button","Create an editable copy beside this object");
    duplicate.disabled=selectedNode===layer.tree||selectedNodeLocked;
    duplicate.addEventListener("click",function(){var copy=E.objectModel.duplicateNode(layer.tree,selectedNodeId);if(!copy){toast("ROOT GROUP CANNOT BE DUPLICATED HERE");return;}selectedNodeId=copy.nodeId;selectedNodeIds=[copy.nodeId];commit("SVG OBJECT DUPLICATED");});
    var groupObject=button("WRAP IN GROUP","quiet-button","Place this object inside a new editable SVG group");
    groupObject.disabled=selectedNode===layer.tree||selectedNodeLocked;
    groupObject.addEventListener("click",function(){var wrapped=E.objectModel.groupNode(layer.tree,selectedNodeId);if(!wrapped)return;selectedNodeId=wrapped.nodeId;selectedNodeIds=[wrapped.nodeId];commit("SVG GROUP CREATED");});
    if(selectedNode.tag==="g"){var ungroup=button("UNGROUP CHILDREN","quiet-button","Remove an unstyled group wrapper while preserving child order");ungroup.addEventListener("click",function(){try{var children=E.objectModel.ungroupNode(layer.tree,selectedNodeId);if(!children)return;selectedNodeId=children[0]?children[0].nodeId:layer.tree.nodeId;selectedNodeIds=[selectedNodeId];commit("GROUP UNWRAPPED");}catch(error){toast("UNGROUP FAILED: "+error.message);}});actions.appendChild(ungroup);}
    var deleteObject=button("DELETE OBJECT","quiet-button","Remove this SVG node from its parent group");
    deleteObject.disabled=selectedNode===layer.tree||selectedNodeLocked;
    deleteObject.addEventListener("click",function(){var removed=E.objectModel.removeNode(layer.tree,selectedNodeId);if(!removed)return;selectedNodeId=layer.tree.nodeId;selectedNodeIds=[selectedNodeId];commit("SVG OBJECT DELETED");});
    var duplicateLayer=button("DUPLICATE LAYER","quiet-button","Duplicate the complete editable SVG layer");
    duplicateLayer.addEventListener("click",function(){var copy=E.clone(layer);copy.id=E.id("layer");copy.name=layer.name+" COPY";project.layers.push(copy);selectedLayer=copy.id;selectedNodeId=copy.tree.nodeId;selectedNodeIds=[selectedNodeId];commit("SVG LAYER DUPLICATED");});
    actions.append(randomize,duplicate,groupObject,deleteObject,duplicateLayer);
    if(layer.source&&layer.source.type==="generator"&&layer.source.generatorId){
      var reroll=button("REROLL GENERATED SVG","quiet-button","Regenerate this vector source using a new seed");
      reroll.addEventListener("click",function(){
        var index=project.layers.findIndex(function(item){return item.id===layer.id;}),seed=Math.floor(Math.random()*2147483646)+1;
        var next=E.generate(layer.source.generatorId,{width:project.document.width,height:project.document.height,seed:seed,density:Number($("#density-input").value),complexity:Number($("#complexity-input").value),palette:project.palette});
        next.id=layer.id;next.name=layer.name;next.transform=E.clone(layer.transform);next.visible=layer.visible;next.locked=layer.locked;next.opacity=layer.opacity;
        project.layers[index]=next;project.seed=seed;$("#seed-input").value=seed;selectedNodeId=null;selectedNodeIds=[];commit("GENERATED SVG REROLLED");
      });
      actions.appendChild(reroll);
    }
    root.appendChild(actions);
    var c=section("VISIBILITY"),vis=button(layer.visible===false?"SHOW LAYER":"HIDE LAYER","quiet-button","Toggle layer visibility"),del=button("DELETE LAYER","quiet-button","Delete this layer");
    vis.addEventListener("click",function(){layer.visible=layer.visible===false;commit("VISIBILITY UPDATED");});
    del.addEventListener("click",function(){project.layers=project.layers.filter(function(l){return l.id!==layer.id;});selectedLayer=null;selectedNodeId=null;selectedNodeIds=[];commit("LAYER REMOVED");});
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

  function prepareExportSvg(){
    var svg=$("#artboard").cloneNode(true);
    svg.querySelectorAll("[data-transform-overlay],[data-multi-transform-overlay],[data-node-overlay]").forEach(function(overlay){overlay.remove();});
    var editorAttributes=["data-node-id","data-layer-id","data-object-locked","data-handle","data-multi-handle","data-path-handle","data-path-kind","data-path-segment","data-pipeline-stage","data-document-background"];
    svg.querySelectorAll("*").forEach(function(element){editorAttributes.forEach(function(attribute){element.removeAttribute(attribute);});});
    svg.setAttribute("xmlns","http://www.w3.org/2000/svg");svg.setAttribute("version","1.1");
    svg.setAttribute("width",project.document.width);svg.setAttribute("height",project.document.height);
    return svg;
  }
  function serializeExportSvg(){return new XMLSerializer().serializeToString(prepareExportSvg());}
  function exportSvg(){download(new Blob([serializeExportSvg()],{type:"image/svg+xml;charset=utf-8"}),safeName(project.name)+".svg");toast("SVG EXPORTED");}
  function exportPng(){var url=URL.createObjectURL(new Blob([serializeExportSvg()],{type:"image/svg+xml;charset=utf-8"})),img=new Image();img.onload=function(){var c=document.createElement("canvas");c.width=project.document.width;c.height=project.document.height;var ctx=c.getContext("2d");if(!ctx){URL.revokeObjectURL(url);toast("PNG EXPORT FAILED");return;}ctx.drawImage(img,0,0);c.toBlob(function(blob){URL.revokeObjectURL(url);if(!blob){toast("PNG EXPORT FAILED");return;}download(blob,safeName(project.name)+".png");toast("PNG EXPORTED");},"image/png");};img.onerror=function(){URL.revokeObjectURL(url);toast("PNG EXPORT FAILED");};img.src=url;}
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
  function exportProject(){project.metadata=project.metadata||{};project.metadata.exportedAt=new Date().toISOString();download(new Blob([JSON.stringify(project,null,2)],{type:"application/json;charset=utf-8"}),safeName(project.name)+".elisc");}
  function createTemplateProject(){var template=E.clone(project);template.id=E.id("template");template.metadata={createdAt:new Date().toISOString(),modifiedAt:new Date().toISOString(),provenance:"SVG Composer reusable composition template",template:true};template.name=(template.name||"Composition")+" Template";return template;}
  function exportTemplate(){var template=createTemplateProject();download(new Blob([JSON.stringify(template,null,2)],{type:"application/json;charset=utf-8"}),safeName(template.name)+".elitemplate");toast("REUSABLE TEMPLATE EXPORTED");}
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
    function undo(){restore(historyIndex-1);}function redo(){restore(historyIndex+1);}
    $("#undo-button").addEventListener("click",undo);$("#redo-button").addEventListener("click",redo);
    $("#new-project").addEventListener("click",function(){if(!confirm("Create a new composition? Unsaved changes will be lost."))return;project=E.createProject();selectedLayer=null;history=[];historyIndex=-1;snapshot();renderAll();toast("NEW COMPOSITION");});
    $("#save-project").addEventListener("click",saveProject);$("#export-template").addEventListener("click",exportTemplate);$("#export-svg").addEventListener("click",exportSvg);$("#export-png").addEventListener("click",exportPng);$("#open-project").addEventListener("click",function(){$("#project-file").click();});$("#import-svg").addEventListener("click",function(){$("#svg-file").click();});
    $("#project-file").addEventListener("change",function(){var f=this.files[0];if(f){var r=new FileReader();r.onload=function(){try{openProject(JSON.parse(r.result));}catch(e){toast("OPEN FAILED: "+e.message);}};r.readAsText(f);}this.value="";});
    $("#svg-file").addEventListener("change",function(){if(this.files[0])importSvg(this.files[0]);this.value="";});
    $("#document-width").addEventListener("change",function(){updateSize(this.value,project.document.height);});$("#document-height").addEventListener("change",function(){updateSize(project.document.width,this.value);});
    $("#document-ratio").addEventListener("change",function(){var sizes={"16:9":[1600,900],"4:3":[1200,900],"1:1":[1200,1200],"3:4":[900,1200],"9:16":[900,1600],"21:9":[1680,720]};if(sizes[this.value])updateSize(sizes[this.value][0],sizes[this.value][1]);});
    

    function editingField(target){return !!(target&&(/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)||target.isContentEditable));}
    function activeEditableLayer(){return project.layers.find(function(layer){return layer.id===selectedLayer;});}
    function selectedObjects(layer){return normalizeSelection(layer,selectedNodeIds.length?selectedNodeIds:[selectedNodeId]).filter(function(id){return !E.objectModel.nodeState(layer.tree,id).locked;}).map(function(id){return E.findTreeNode(layer.tree,id);}).filter(Boolean);}
    function keyboardDuplicate(layer){var ids=normalizeSelection(layer,selectedNodeIds.length?selectedNodeIds:[selectedNodeId]).filter(function(id){return !E.objectModel.nodeState(layer.tree,id).locked;}),copies=[];ids.forEach(function(id){var copy=E.objectModel.duplicateNode(layer.tree,id);if(copy)copies.push(copy.nodeId);});if(copies.length){selectedNodeIds=copies;selectedNodeId=copies[copies.length-1];commit(copies.length>1?"OBJECTS DUPLICATED":"OBJECT DUPLICATED");}}
    function keyboardDelete(layer){var ids=normalizeSelection(layer,selectedNodeIds.length?selectedNodeIds:[selectedNodeId]);if(ids.indexOf(layer.tree.nodeId)>=0){toast("ROOT GROUP CANNOT BE DELETED");return;}ids=ids.filter(function(id){return !E.objectModel.nodeState(layer.tree,id).locked;});var removed=0;ids.forEach(function(id){if(E.objectModel.removeNode(layer.tree,id))removed++;});if(removed){selectedNodeId=layer.tree.nodeId;selectedNodeIds=[selectedNodeId];commit(removed>1?"OBJECTS DELETED":"OBJECT DELETED");}}
    function keyboardGroup(layer){try{var ids=selectedNodeIds.filter(function(id){return !E.objectModel.nodeState(layer.tree,id).locked;});var group=E.objectModel.groupNodes(layer.tree,ids);selectedNodeId=group.nodeId;selectedNodeIds=[group.nodeId];commit("OBJECTS GROUPED");}catch(error){toast("GROUP FAILED: "+error.message);}}
    function keyboardUngroup(layer){if(selectedNodeIds.length!==1||E.objectModel.nodeState(layer.tree,selectedNodeId).locked)return;try{var children=E.objectModel.ungroupNode(layer.tree,selectedNodeId);if(children){selectedNodeIds=children.map(function(n){return n.nodeId;});selectedNodeId=selectedNodeIds[selectedNodeIds.length-1]||layer.tree.nodeId;if(!selectedNodeIds.length)selectedNodeIds=[layer.tree.nodeId];commit("GROUP UNWRAPPED");}}catch(error){toast("UNGROUP FAILED: "+error.message);}}
    function navigateSelection(layer,direction){var nodes=[];function walk(node,locked,visible){locked=locked||node.locked===true;visible=visible&&node.visible!==false;if(node!==layer.tree&&visible&&!locked)nodes.push(node.nodeId);(node.children||[]).forEach(function(child){walk(child,locked,visible);});}walk(layer.tree,false,true);if(!nodes.length)return;var current=nodes.indexOf(selectedNodeId),next=(current+(direction<0?-1:1)+nodes.length)%nodes.length;selectedNodeId=nodes[next];selectedNodeIds=[selectedNodeId];renderAll();}
    document.addEventListener("keydown",function(event){
      if(editingField(event.target)||event.defaultPrevented)return;
      var mod=event.metaKey||event.ctrlKey,key=event.key.toLowerCase(),layer=activeEditableLayer();
      if(mod&&key==="z"){event.preventDefault();if(event.shiftKey)redo();else undo();return;}
      if(mod&&key==="y"){event.preventDefault();redo();return;}
      if(!layer)return;
      if(layer.locked){if(event.key==="Escape"){selectedNodeIds=[selectedNodeId];renderAll();}return;}
      if(mod&&key==="d"){event.preventDefault();keyboardDuplicate(layer);return;}
      if(mod&&key==="g"){event.preventDefault();if(event.shiftKey)keyboardUngroup(layer);else if(selectedNodeIds.length>1)keyboardGroup(layer);return;}
      if(mod&&key==="a"){event.preventDefault();selectedNodeIds=(layer.tree.children||[]).filter(function(n){var state=E.objectModel.nodeState(layer.tree,n.nodeId);return !state.locked&&state.visible;}).map(function(n){return n.nodeId;});if(!selectedNodeIds.length)selectedNodeIds=[layer.tree.nodeId];selectedNodeId=selectedNodeIds[selectedNodeIds.length-1];renderAll();return;}
      if(event.key==="Delete"||event.key==="Backspace"){event.preventDefault();keyboardDelete(layer);return;}
      if(event.key==="Escape"){event.preventDefault();selectedNodeId=selectedNodeIds[selectedNodeIds.length-1]||layer.tree.nodeId;selectedNodeIds=[selectedNodeId];renderAll();return;}
      if(event.altKey&&(event.key==="ArrowLeft"||event.key==="ArrowRight")){event.preventDefault();navigateSelection(layer,event.key==="ArrowLeft"?-1:1);return;}
      if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].indexOf(event.key)>=0){
        event.preventDefault();var step=event.shiftKey?10:1,dx=event.key==="ArrowLeft"?-step:event.key==="ArrowRight"?step:0,dy=event.key==="ArrowUp"?-step:event.key==="ArrowDown"?step:0;
        selectedObjects(layer).forEach(function(node){if(node.locked)return;translateNodeDocument(layer,node.nodeId,dx,dy);});commit("OBJECTS NUDGED");return;
      }
    });
    function pointerPosition(event){
      var svg=$("#artboard");
      if(svg.createSVGPoint&&svg.getScreenCTM()){
        var p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;
        var q=p.matrixTransform(svg.getScreenCTM().inverse());return{x:q.x,y:q.y};
      }
      var rect=svg.getBoundingClientRect();
      return{x:(event.clientX-rect.left)/rect.width*project.document.width,y:(event.clientY-rect.top)/rect.height*project.document.height};
    }
    function selectionBounds(layer,ids){var OM=E.objectModel,matrix=layerMatrix(layer),points=[];(ids||[]).forEach(function(id){var b=OM.nodeWorldBounds(layer.tree,id);if(!b)return;[{x:b.x,y:b.y},{x:b.x+b.width,y:b.y},{x:b.x+b.width,y:b.y+b.height},{x:b.x,y:b.y+b.height}].forEach(function(p){points.push(OM.point(matrix,p));});});if(!points.length)return{x:0,y:0,width:0,height:0};var xs=points.map(function(p){return p.x;}),ys=points.map(function(p){return p.y;});var x=Math.min.apply(null,xs),y=Math.min.apply(null,ys);return{x:x,y:y,width:Math.max.apply(null,xs)-x,height:Math.max.apply(null,ys)-y};}
    function beginMultiTransform(layer,handle,start){var OM=E.objectModel,ids=selectedNodeIds.slice(),bounds=selectionBounds(layer,ids),center={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2};multiTransformDrag={layerId:layer.id,ids:ids,handle:handle,start:start,bounds:bounds,center:center,originals:ids.map(function(id){var node=E.findTreeNode(layer.tree,id),parent=OM.multiply(layerMatrix(layer),OM.parentWorldMatrix(layer.tree,id));return{id:id,parent:parent,local:OM.nodeMatrix(node)};}),changed:false};}
    function applyMultiTransform(d,point){var OM=E.objectModel,dx=point.x-d.start.x,dy=point.y-d.start.y,delta=OM.identity(),h=d.handle;if(h==="move")delta=OM.matrix(1,0,0,1,dx,dy);else if(h==="rotate"){var a0=Math.atan2(d.start.y-d.center.y,d.start.x-d.center.x),a1=Math.atan2(point.y-d.center.y,point.x-d.center.x),angle=a1-a0,c=Math.cos(angle),s=Math.sin(angle);delta=OM.multiply(OM.matrix(1,0,0,1,d.center.x,d.center.y),OM.multiply(OM.matrix(c,s,-s,c,0,0),OM.matrix(1,0,0,1,-d.center.x,-d.center.y)));}else{var sx=1,sy=1;if(h.indexOf("e")>=0||h.indexOf("w")>=0){var startX=d.start.x-d.center.x,nowX=point.x-d.center.x;if(Math.abs(startX)>1e-6)sx=nowX/startX;}if(h.indexOf("n")>=0||h.indexOf("s")>=0){var startY=d.start.y-d.center.y,nowY=point.y-d.center.y;if(Math.abs(startY)>1e-6)sy=nowY/startY;}sx=Math.max(.02,Math.min(100,sx));sy=Math.max(.02,Math.min(100,sy));delta=OM.multiply(OM.matrix(1,0,0,1,d.center.x,d.center.y),OM.multiply(OM.matrix(sx,0,0,sy,0,0),OM.matrix(1,0,0,1,-d.center.x,-d.center.y)));}d.originals.forEach(function(item){var node=E.findTreeNode(project.layers.find(function(l){return l.id===d.layerId;}).tree,item.id);if(!node)return;var local=OM.multiply(OM.inverse(item.parent),OM.multiply(delta,OM.multiply(item.parent,item.local)));node.attrs.transform=matrixText(local);});d.changed=true;}
    function beginCanvasInteraction(event){
      var multiHandle=event.target.closest("[data-multi-handle]");
      var pathHandle=event.target.closest("[data-path-handle]");
      var layerElement=event.target.closest("[data-layer-id]");
      if(!layerElement)return;
      var layer=project.layers.find(function(item){return item.id===layerElement.getAttribute("data-layer-id");});
      if(!layer||layer.locked)return;
      var attemptedNode=event.target.closest("[data-node-id]"),attemptedId=attemptedNode&&attemptedNode.getAttribute("data-node-id"),attemptedObject=attemptedId&&E.findTreeNode(layer.tree,attemptedId);if(attemptedObject&&E.objectModel.nodeState(layer.tree,attemptedId).locked)return;
      var docPoint=pointerPosition(event),OM=E.objectModel;
      selectedLayer=layer.id;
      var nodeTarget=event.target.closest("[data-node-id]");
      if(nodeTarget&&E.objectModel.nodeState(layer.tree,nodeTarget.getAttribute("data-node-id")).locked)return;
      if(event.shiftKey&&nodeTarget){event.preventDefault();return;}
      if(multiHandle&&selectedNodeIds.length>1){beginMultiTransform(layer,multiHandle.getAttribute("data-multi-handle"),docPoint);$("#artboard").setPointerCapture(event.pointerId);event.preventDefault();event.stopPropagation();return;}
      if(pathHandle){
        var pathNodeId=pathHandle.getAttribute("data-node-id"),pathNode=E.findTreeNode(layer.tree,pathNodeId);
        if(!pathNode||pathNode.tag!=="path"||!pathNode.attrs.d)return;
        selectedNodeId=pathNodeId;selectedNodeIds=[pathNodeId];
        var pathWorld=OM.multiply(layerMatrix(layer),OM.worldMatrix(layer.tree,pathNodeId));
        pathDrag={layerId:layer.id,nodeId:pathNodeId,segment:Number(pathHandle.getAttribute("data-path-segment")),kind:pathHandle.getAttribute("data-path-kind"),initialD:pathNode.attrs.d,inverse:OM.inverse(pathWorld),changed:false};
        $("#artboard").setPointerCapture(event.pointerId);event.preventDefault();event.stopPropagation();return;
      }
      if(nodeTarget){
        var nodeId=nodeTarget.getAttribute("data-node-id"),node=E.findTreeNode(layer.tree,nodeId);
        if(node){
          selectedNodeId=nodeId;selectedNodeIds=[nodeId];
          var parentWorld=OM.multiply(layerMatrix(layer),OM.parentWorldMatrix(layer.tree,nodeId));
          var localStart=OM.point(OM.inverse(parentWorld),docPoint);
          nodeDrag={layerId:layer.id,nodeId:nodeId,start:localStart,initialTransform:node.attrs.transform||"",changed:false};
          $("#artboard").setPointerCapture(event.pointerId);event.preventDefault();return;
        }
      }
      var handle=event.target.getAttribute("data-handle")||"move";
      var t=E.clone(layer.transform||{x:0,y:0,rotation:0,scaleX:1,scaleY:1}),b=layer.bounds||{x:0,y:0,width:project.document.width,height:project.document.height};
      var sx=t.scaleX||1,sy=t.scaleY||1,angle=(t.rotation||0)*Math.PI/180;
      var cx=(b.x+b.width/2)*sx*Math.cos(angle)-(b.y+b.height/2)*sy*Math.sin(angle)+(t.x||0);
      var cy=(b.x+b.width/2)*sx*Math.sin(angle)+(b.y+b.height/2)*sy*Math.cos(angle)+(t.y||0);
      transformDrag={layerId:layer.id,handle:handle,start:docPoint,transform:t,bounds:E.clone(b),center:{x:cx,y:cy},changed:false};
      $("#artboard").setPointerCapture(event.pointerId);event.preventDefault();
    }
    function moveCanvasInteraction(event){
      var OM=E.objectModel,p=pointerPosition(event);
      if(multiTransformDrag){applyMultiTransform(multiTransformDrag,p);E.render(project,$("#artboard"),selectedLayer,selectedNodeId,selectedNodeIds);return;}
      if(pathDrag){
        var d=pathDrag,layer=project.layers.find(function(item){return item.id===d.layerId;});
        if(!layer)return;var pathNode=E.findTreeNode(layer.tree,d.nodeId);if(!pathNode)return;
        var local=OM.point(d.inverse,p);
        pathNode.attrs.d=OM.setPathHandle(d.initialD,d.segment,d.kind,local);d.changed=true;
        E.render(project,$("#artboard"),selectedLayer,selectedNodeId);return;
      }
      if(nodeDrag){
        var nd=nodeDrag,nLayer=project.layers.find(function(item){return item.id===nd.layerId;});
        if(!nLayer)return;var object=E.findTreeNode(nLayer.tree,nd.nodeId);if(!object)return;
        var parentWorld=OM.multiply(layerMatrix(nLayer),OM.parentWorldMatrix(nLayer.tree,nd.nodeId));
        var localNow=OM.point(OM.inverse(parentWorld),p),dx=localNow.x-nd.start.x,dy=localNow.y-nd.start.y;
        object.attrs.transform="translate("+dx.toFixed(3)+" "+dy.toFixed(3)+") "+nd.initialTransform;
        nd.changed=true;E.render(project,$("#artboard"),selectedLayer,selectedNodeId);return;
      }
      if(!transformDrag)return;
      var d=transformDrag,layer=project.layers.find(function(item){return item.id===d.layerId;});if(!layer)return;
      var dx=p.x-d.start.x,dy=p.y-d.start.y,t=E.clone(d.transform),h=d.handle;
      if(h==="move"){t.x=(d.transform.x||0)+dx;t.y=(d.transform.y||0)+dy;}
      else if(h==="rotate"){
        var a0=Math.atan2(d.start.y-d.center.y,d.start.x-d.center.x),a1=Math.atan2(p.y-d.center.y,p.x-d.center.x);
        t.rotation=(d.transform.rotation||0)+(a1-a0)*180/Math.PI;
      }else{
        var angle=(d.transform.rotation||0)*Math.PI/180,rx=dx*Math.cos(angle)+dy*Math.sin(angle),ry=-dx*Math.sin(angle)+dy*Math.cos(angle);
        if(h.indexOf("e")>=0||h.indexOf("w")>=0)t.scaleX=Math.max(.02,Math.abs((d.bounds.width*(d.transform.scaleX||1)/2)+(h.indexOf("w")>=0?-rx:rx))/(d.bounds.width/2));
        if(h.indexOf("n")>=0||h.indexOf("s")>=0)t.scaleY=Math.max(.02,Math.abs((d.bounds.height*(d.transform.scaleY||1)/2)+(h.indexOf("n")>=0?-ry:ry))/(d.bounds.height/2));
      }
      layer.transform=t;d.changed=true;E.render(project,$("#artboard"),selectedLayer,selectedNodeId);
    }
    function endCanvasInteraction(){
      if(multiTransformDrag){var multiChanged=multiTransformDrag.changed;multiTransformDrag=null;if(multiChanged)commit("MULTI-OBJECT TRANSFORMED");else renderAll();return;}
      if(pathDrag){var changed=pathDrag.changed;pathDrag=null;if(changed)commit("PATH GEOMETRY EDITED");else renderAll();return;}
      if(nodeDrag){var nodeChanged=nodeDrag.changed;nodeDrag=null;if(nodeChanged)commit("SVG OBJECT TRANSFORMED");else renderAll();return;}
      if(!transformDrag)return;var changed=transformDrag.changed;transformDrag=null;
      if(changed)commit("LAYER TRANSFORMED");else renderAll();
    }
    var nodeDrag=null,pathDrag=null;
    $("#artboard").addEventListener("pointerdown",beginCanvasInteraction);
    $("#artboard").addEventListener("pointermove",moveCanvasInteraction);
    $("#artboard").addEventListener("pointerup",endCanvasInteraction);
    $("#artboard").addEventListener("pointercancel",endCanvasInteraction);
    $("#artboard").addEventListener("click",function(event){
      var target=event.target.closest("[data-layer-id]");
      if(target){
        selectedLayer=target.getAttribute("data-layer-id");var activeLayer=project.layers.find(function(item){return item.id===selectedLayer;});
        var nodeTarget=event.target.closest("[data-node-id]");
        if(nodeTarget){var clickedId=nodeTarget.getAttribute("data-node-id"),clickedNode=E.findTreeNode(activeLayer.tree,clickedId);if(clickedNode&&E.objectModel.nodeState(activeLayer.tree,clickedId).locked)return;if(event.shiftKey){if(selectedNodeIds.indexOf(clickedId)>=0)selectedNodeIds=selectedNodeIds.filter(function(id){return id!==clickedId;});else selectedNodeIds=selectedNodeIds.concat(clickedId);selectedNodeIds=normalizeSelection(activeLayer,selectedNodeIds);selectedNodeId=clickedId;}else{selectedNodeId=clickedId;selectedNodeIds=[clickedId];}}
        renderAll();setTab("inspector");
      }
    });
    
    $("#canvas-area").addEventListener("mousemove",function(event){var rect=$("#artboard").getBoundingClientRect(),x=Math.round((event.clientX-rect.left)/rect.width*project.document.width),y=Math.round((event.clientY-rect.top)/rect.height*project.document.height);$("#canvas-position").textContent="X "+String(x).padStart(4,"0")+" / Y "+String(y).padStart(4,"0");});
    $("#zoom-in").addEventListener("click",function(){zoom=Math.min(2,zoom+.1);fitArtboard();});$("#zoom-out").addEventListener("click",function(){zoom=Math.max(.3,zoom-.1);fitArtboard();});$("#fit-button").addEventListener("click",function(){zoom=1;fitArtboard();});
    $("#collapse-left").addEventListener("click",function(){$("#left-content").classList.toggle("is-hidden");this.textContent=$("#left-content").classList.contains("is-hidden")?"+":"−";});
    try{var saved=localStorage.getItem("eli-lab-svg-composer:last-project");if(saved){var parsed=JSON.parse(saved);E.validateProject(parsed);project=parsed;$("#save-status").textContent="RESTORED";}}catch(e){console.warn("Local restore skipped.",e);}
    if(!project.layers.length){var sample=E.generate("orbital-system",{width:1200,height:1200,seed:project.seed,density:6,complexity:7,palette:project.palette});project.layers.push(sample);project.pipeline.push(E.createStage("halation"),E.createStage("print-grain"));}
    if(project.sceneRecipe){activeSceneRecipe=E.clone(project.sceneRecipe);renderSceneSlots();}
    snapshot();renderAll();root.SVGComposerApp={getProject:function(){return E.clone(project);},getTemplateProject:createTemplateProject,getExportSvg:serializeExportSvg,openProject:openProject,render:renderAll,undo:undo,redo:redo,exportSvg:exportSvg,exportPng:exportPng};
    var adapterCapabilities=[
      {id:"svg.editable-tree",version:1,status:"implemented",scope:"recursive editable SVG trees with stable node identities",limitations:["Allowlisted SVG vocabulary only."]},
      {id:"svg.layers",version:1,status:"implemented",scope:"ordered layers with visibility, lock, opacity and transforms"},
      {id:"svg.definitions-references",version:1,status:"implemented",scope:"SVG definitions and local fragment references",limitations:["External references are rejected."]},
      {id:"svg.path-editing",version:1,status:"implemented",scope:"editable path anchors, Bézier controls and elliptical arc parameters",limitations:["Path commands are limited to M/L/H/V/C/S/Q/T/A/Z."]},
      {id:"svg.procedural-generators",version:1,status:"implemented",scope:"five seeded generators with persisted source context",limitations:["Generated node IDs are not deterministic across runs."]},
      {id:"svg.semantic-scene-grammar",version:1,status:"implemented",scope:"five semantic scene families, slots, locks and constraints"},
      {id:"svg.pipeline-presets",version:1,status:"implemented-standalone",scope:"versioned SVG filter stages",limitations:["Standalone SVG semantics; not a HENKEI physical-process contract."]},
      {id:"svg.safe-import",version:1,status:"implemented",scope:"sanitized allowlisted SVG import",limitations:["Active content and external references are rejected."]},
      {id:"svg.export",version:1,status:"implemented",scope:"clean SVG and browser-backed PNG delivery",limitations:["Browser rasterization is not a canonical HENKEI renderer contract."]},
      {id:"svg.adapter-inspection",version:1,status:"implemented",scope:"detached project, layer, capability and compatibility snapshots"},
      {id:"svg.regeneration.subtree",version:1,status:"implemented",scope:"selective regeneration from registered generators or semantic scene slots",limitations:["Selected-path ancestor topology must remain structurally compatible.","Imported SVG and non-semantic extras are not regenerable."]},
      {id:"svg.regeneration.inspection",version:1,status:"implemented",scope:"non-mutating regeneration preflight with stable reason codes"},
      {id:"svg.compatibility-report",version:1,status:"implemented",scope:"project validation and explicit preserved/lossy/rejected semantic reporting"}
    ];
    var adapterContractVersion="1.2.0";
    function getAdapterCapabilityManifest(){
      return E.clone({format:"ELI-LAB-SVG-COMPOSER-ADAPTER-CAPABILITIES",schemaVersion:1,
        contractVersion:adapterContractVersion,projectFormat:"ELI-LAB-SVG-COMPOSER",projectSchemaVersion:1,
        features:adapterCapabilities});
    }
    function inspectAdapterRegeneration(args){
      args=args||{};
      var layerId=args.layerId||selectedLayer,nodeId=args.nodeId||selectedNodeId;
      var layer=project.layers.find(function(item){return item.id===layerId;});
      if(!layer)return {supported:false,status:"unsupported",reasonCode:"layer-not-found",message:"The requested layer does not exist.",layerId:layerId||null,nodeId:nodeId||null};
      var state=nodeId&&E.objectModel.nodeState(layer.tree,nodeId);
      if(state&&state.found&&state.locked)return {supported:false,status:"unsupported",reasonCode:"node-locked",message:"The selected object or one of its ancestors is locked.",layerId:layer.id,nodeId:nodeId};
      var slot=layer.source&&layer.source.slotId&&project.sceneRecipe&&project.sceneRecipe.slots.find(function(item){return item.id===layer.source.slotId;});
      if(slot&&slot.locked)return {supported:false,status:"unsupported",reasonCode:"slot-locked",message:"This semantic scene slot is locked.",layerId:layer.id,nodeId:nodeId,slotId:slot.id};
      var context=args.context||args;
      return E.inspectSubtreeRegeneration(layer,nodeId,Object.assign({},context,{sceneFamily:context.sceneFamily||args.sceneFamily||(project.sceneRecipe&&project.sceneRecipe.family)}));
    }
    function compatibilityReport(document){
      var candidate=document||project,unsupported={preserved:[],lossy:[],rejected:[]},errors=[],valid=true;
      try{E.validateProject(candidate);}catch(error){valid=false;errors.push(String(error&&error.message||error));}
      function add(bucket,id,reason){unsupported[bucket].push({id:id,handling:bucket==="preserved"?"preserved-extension":bucket,reason:reason});}
      var hasText=false,hasExternal=false,hasActive=false;
      (candidate&&candidate.layers||[]).forEach(function(layer){
        E.walkTree(layer.tree,function(item){
          if(item.tag==="text"||item.tag==="tspan"||item.text!==undefined)hasText=true;
          if(!E.allowedTags.has(item.tag))hasActive=true;
          Object.keys(item.attrs||{}).forEach(function(key){
            var value=String(item.attrs[key]===undefined?"":item.attrs[key]);
            if(/^on/i.test(key))hasActive=true;
            if((key==="href"||key==="xlink:href")&&value.charAt(0)!=="#"&&value.indexOf("data:image/")!==0)hasExternal=true;
            if(/url\s*\(\s*['"]?(?!#|data:)/i.test(value))hasExternal=true;
          });
        });
      });
      if(candidate&&candidate.pipeline&&candidate.pipeline.length)add("preserved","svg.pipeline-presets","Standalone SVG filter stages remain in the SVG Composer project/pipeline; they are not translated into HENKEI physical-process semantics.");
      if(candidate&&candidate.sceneRecipe)add("preserved","svg.semantic-scene-grammar","Scene family, slot and constraint metadata remain source extensions until a consumer implements an explicit native mapping.");
      if(hasText)add("lossy","svg.text-metrics","Text content is retained, but geometric bounds use conservative estimates and exact font metrics are renderer-dependent.");
      if(hasExternal)add("rejected","svg.external-resource-reference","External href and CSS url() resources are not accepted by the safe import boundary.");
      if(hasActive)add("rejected","svg.active-or-unsupported-content","Scripts, event handlers and elements outside the explicit SVG allowlist are not accepted.");
      return {format:"ELI-LAB-SVG-COMPOSER-COMPATIBILITY-REPORT",schemaVersion:1,contractVersion:adapterContractVersion,
        projectFormat:"ELI-LAB-SVG-COMPOSER",projectSchemaVersion:1,validation:{valid:valid,errors:errors},
        supportedFeatureIds:adapterCapabilities.filter(function(item){return item.status==="implemented"||item.status==="implemented-standalone";}).map(function(item){return item.id;}),
        unsupported:unsupported,henkeiRuntimeDependency:false,henkeiNativeEditabilityClaim:false};
    }
    function dispatchAdapterCommand(command,args){
      args=args||{};
      if(command==="undo"){undo();return true;}
      if(command==="redo"){redo();return true;}
      if(command==="regenerate-subtree"){
        var layerId=args.layerId||selectedLayer,nodeId=args.nodeId||selectedNodeId,inspection=inspectAdapterRegeneration(args);
        if(!inspection.supported){var blocked=new Error(inspection.message);blocked.code=inspection.reasonCode;blocked.inspection=E.clone(inspection);throw blocked;}
        var layer=project.layers.find(function(item){return item.id===layerId;}),context=E.clone(args.context||{});
        if(args.seed!==undefined&&context.seed===undefined)context.seed=args.seed;
        if(context.seed===undefined)context.seed=((Number(project.seed)||1)+7919)>>>0;
        if(context.sceneFamily===undefined&&project.sceneRecipe)context.sceneFamily=project.sceneRecipe.family;
        var result=E.regenerateSubtree(layer,nodeId,context);
        project.seed=result.seed||context.seed;
        if(layer.source&&layer.source.slotId&&project.sceneRecipe)project.sceneRecipe.seed=project.seed;
        selectedLayer=layer.id;selectedNodeId=nodeId;selectedNodeIds=[nodeId];
        commit("GENERATED SUBTREE REGENERATED");
        return {applied:true,layerId:layer.id,nodeId:nodeId,seed:project.seed,sourceType:layer.source&&layer.source.type,
          generatorId:layer.source&&layer.source.generatorId||null,slotId:layer.source&&layer.source.slotId||null};
      }
      var layer=activeEditableLayer();
      if(command==="nudge"){var dx=Number(args.dx),dy=Number(args.dy);if(!Number.isFinite(dx)||!Number.isFinite(dy))throw Error("Nudge requires finite dx and dy values");if(!layer)return false;var nodes=selectedObjects(layer).filter(function(node){return !node.locked;});if(!nodes.length)return false;nodes.forEach(function(node){translateNodeDocument(layer,node.nodeId,dx,dy);});commit("OBJECTS NUDGED");return true;}
      if(!layer)throw Error("No active layer");
      if(command==="duplicate"){keyboardDuplicate(layer);return true;}
      if(command==="delete"){keyboardDelete(layer);return true;}
      if(command==="group"){keyboardGroup(layer);return true;}
      if(command==="ungroup"){keyboardUngroup(layer);return true;}
      throw Error("Unsupported adapter command: "+command);
    }
    root.SVGComposerAdapter={
      contractVersion:adapterContractVersion,capabilitySchemaVersion:1,projectSchemaVersion:1,format:"ELI-LAB-SVG-COMPOSER",
      getProject:function(){return E.clone(project);},getTemplateProject:createTemplateProject,getExportSvg:serializeExportSvg,
      replaceProject:function(data){openProject(data);return E.clone(project);},
      validateProject:function(data){try{E.validateProject(data);return{valid:true,errors:[]};}catch(error){return{valid:false,errors:[String(error&&error.message||error)]};}},
      getDocumentInfo:function(){return{id:project.id,name:project.name,width:project.document.width,height:project.document.height,viewBox:E.clone(project.document.viewBox),palette:project.palette,layerCount:project.layers.length,definitionCount:project.definitions.length,pipelineStageCount:project.pipeline.length};},
      getLayerSummaries:function(){return project.layers.map(function(layer,index){return{id:layer.id,name:layer.name,kind:layer.kind,index:index,visible:layer.visible!==false,locked:!!layer.locked,opacity:layer.opacity};});},
      getCapabilities:function(){return ["editable-svg-tree","layer-stack","versioned-pipeline","procedural-generators","multi-object-transform","arrangement","keyboard-editing","object-state","project-json","reusable-templates","svg-import-export","png-export","project-validation","document-inspection","layer-summaries","subtree-regeneration","regeneration-inspection","compatibility-report"];},
      getCapabilityManifest:getAdapterCapabilityManifest,inspectSubtreeRegeneration:inspectAdapterRegeneration,
      getCompatibilityReport:compatibilityReport,
      getSelection:function(){return{layerId:selectedLayer,nodeIds:selectedNodeIds.slice()};},
      dispatch:dispatchAdapterCommand,exportSvg:function(){exportSvg();},exportPng:function(){exportPng();}
    };
  }
  init();
})(globalThis);
