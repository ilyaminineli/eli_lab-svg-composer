(function(root){"use strict";var E=root.SVGComposerEngine;if(!E)throw Error("Load engine first");
function M(a,b,c,d,e,f){return{a:a,b:b,c:c,d:d,e:e,f:f};}
function I(){return M(1,0,0,1,0,0);}
function mul(A,B){return M(A.a*B.a+A.c*B.b,A.b*B.a+A.d*B.b,A.a*B.c+A.c*B.d,A.b*B.c+A.d*B.d,A.a*B.e+A.c*B.f+A.e,A.b*B.e+A.d*B.f+A.f);}
function pt(A,p){return{x:A.a*p.x+A.c*p.y+A.e,y:A.b*p.x+A.d*p.y+A.f};}
function inv(A){var d=A.a*A.d-A.b*A.c;if(Math.abs(d)<1e-9)throw Error("Singular transform");return M(A.d/d,-A.b/d,-A.c/d,A.a/d,(A.c*A.f-A.d*A.e)/d,(A.b*A.e-A.a*A.f)/d);}
function transform(s){var out=I(),re=/([a-z]+)\s*\(([^)]*)\)/ig,m;while((m=re.exec(String(s||"")))){var n=m[1].toLowerCase(),v=(m[2].match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/ig)||[]).map(Number),q=I();if(n==="matrix"&&v.length===6)q=M.apply(null,v);else if(n==="translate")q=M(1,0,0,1,v[0]||0,v[1]||0);else if(n==="scale")q=M(v[0]===undefined?1:v[0],0,0,v[1]===undefined?(v[0]===undefined?1:v[0]):v[1],0,0);else if(n==="rotate"){var a=(v[0]||0)*Math.PI/180,c=Math.cos(a),z=Math.sin(a);q=M(c,z,-z,c,0,0);if(v.length>2)q=mul(mul(M(1,0,0,1,v[1],v[2]),q),M(1,0,0,1,-v[1],-v[2]));}else if(n==="skewx")q=M(1,0,Math.tan((v[0]||0)*Math.PI/180),1,0,0);else if(n==="skewy")q=M(1,Math.tan((v[0]||0)*Math.PI/180),0,1,0,0);out=mul(out,q);}return out;}
function nm(n){return transform(n&&n.attrs&&n.attrs.transform);}
function world(t,id,p){p=p||I();if(!t)return null;var w=mul(p,nm(t));if(t.nodeId===id)return w;for(var i=0;i<(t.children||[]).length;i++){var f=world(t.children[i],id,w);if(f)return f;}return null;}
function parentWorld(t,id,p){p=p||I();if(!t)return null;if(t.nodeId===id)return p;var w=mul(p,nm(t));for(var i=0;i<(t.children||[]).length;i++){var f=parentWorld(t.children[i],id,w);if(f)return f;}return null;}
function parsePath(d){var t=String(d||"").match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/ig)||[],i=0,c=null,x=0,y=0,sx=0,sy=0,lastC=null,out=[],ar={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};while(i<t.length){if(/^[a-z]$/i.test(t[i]))c=t[i++];if(!c)throw Error("Path must start with a command");var u=c.toUpperCase(),rel=c!==u,k=ar[u];if(k===undefined)throw Error("Unsupported path command "+c);if(u==="Z"){out.push({command:"Z",from:{x:x,y:y},to:{x:sx,y:sy}});x=sx;y=sy;c=null;lastC=null;continue;}if(i+k>t.length||/^[a-z]$/i.test(t[i]))throw Error("Incomplete path command "+c);var v=t.slice(i,i+k).map(Number);i+=k;function p(a,b){return{x:a+(rel?x:0),y:b+(rel?y:0)};}var q={command:u,from:{x:x,y:y}};if(u==="M"||u==="L"||u==="T")q.to=p(v[0],v[1]);if(u==="H")q.to={x:v[0]+(rel?x:0),y:y};if(u==="V")q.to={x:x,y:v[0]+(rel?y:0)};if(u==="C"){q.c1=p(v[0],v[1]);q.c2=p(v[2],v[3]);q.to=p(v[4],v[5]);}if(u==="S"){q.c1=lastC?{x:2*x-lastC.x,y:2*y-lastC.y}:{x:x,y:y};q.c2=p(v[0],v[1]);q.to=p(v[2],v[3]);}if(u==="Q"){q.c=p(v[0],v[1]);q.to=p(v[2],v[3]);}if(u==="A"){q.rx=v[0];q.ry=v[1];q.rotation=v[2];q.largeArc=!!v[3];q.sweep=!!v[4];q.to=p(v[5],v[6]);}if(u==="M"){sx=q.to.x;sy=q.to.y;c=rel?"l":"L";}x=q.to.x;y=q.to.y;lastC=q.c2||null;if(u!=="C"&&u!=="S")lastC=null;out.push(q);}return out;}
function arcGeometry(segment){
  var rx=Math.abs(segment.rx),ry=Math.abs(segment.ry),from=segment.from,to=segment.to;
  if(!rx||!ry||from.x===to.x&&from.y===to.y)return null;
  var phi=segment.rotation*Math.PI/180,cp=Math.cos(phi),sp=Math.sin(phi),dx=(from.x-to.x)/2,dy=(from.y-to.y)/2;
  var xp=cp*dx+sp*dy,yp=-sp*dx+cp*dy,lambda=xp*xp/(rx*rx)+yp*yp/(ry*ry);
  if(lambda>1){var scale=Math.sqrt(lambda);rx*=scale;ry*=scale;}
  var sign=segment.largeArc===segment.sweep?-1:1,num=Math.max(0,rx*rx*ry*ry-rx*rx*yp*yp-ry*ry*xp*xp),den=rx*rx*yp*yp+ry*ry*xp*xp,coef=den?sign*Math.sqrt(num/den):0;
  var cxp=coef*rx*yp/ry,cyp=-coef*ry*xp/rx,cx=cp*cxp-sp*cyp+(from.x+to.x)/2,cy=sp*cxp+cp*cyp+(from.y+to.y)/2;
  return{center:{x:cx,y:cy},rx:rx,ry:ry,rotation:phi};
}
function handles(d){var out=[];parsePath(d).forEach(function(s,i){if(s.command==="Z")return;out.push({kind:"anchor",segment:i,point:{x:s.to.x,y:s.to.y}});if(s.c)out.push({kind:"quadratic",segment:i,point:s.c,anchor:s.from});if(s.c1)out.push({kind:"cubic-in",segment:i,point:s.c1,anchor:s.from});if(s.c2)out.push({kind:"cubic-out",segment:i,point:s.c2,anchor:s.to});if(s.command==="A"){var arc=arcGeometry(s);if(arc){var center=arc.center,ux={x:Math.cos(arc.rotation),y:Math.sin(arc.rotation)},uy={x:-Math.sin(arc.rotation),y:Math.cos(arc.rotation)};out.push({kind:"arc-rx",segment:i,point:{x:center.x+ux.x*arc.rx,y:center.y+ux.y*arc.rx},anchor:center});out.push({kind:"arc-ry",segment:i,point:{x:center.x+uy.x*arc.ry,y:center.y+uy.y*arc.ry},anchor:center});out.push({kind:"arc-rotation",segment:i,point:{x:center.x+ux.x*(arc.rx+24),y:center.y+ux.y*(arc.rx+24)},anchor:center});}}});return out;}
function serializePath(a){return a.map(function(s){if(s.command==="Z")return"Z";var p=s.to,v;if(s.command==="M"||s.command==="L"||s.command==="T")v=[p.x,p.y];else if(s.command==="H")v=[p.x];else if(s.command==="V")v=[p.y];else if(s.command==="C")v=[s.c1.x,s.c1.y,s.c2.x,s.c2.y,p.x,p.y];else if(s.command==="S")v=[s.c2.x,s.c2.y,p.x,p.y];else if(s.command==="Q")v=[s.c.x,s.c.y,p.x,p.y];else if(s.command==="A")v=[s.rx,s.ry,s.rotation,s.largeArc?1:0,s.sweep?1:0,p.x,p.y];return s.command+" "+v.join(" ");}).join(" ");}
function setHandle(d,index,kind,p){var a=parsePath(d),s=a[index];if(!s)throw Error("Path segment not found");if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))throw Error("Path handle coordinates must be finite");if(kind==="anchor"){var dx=p.x-s.to.x,dy=p.y-s.to.y,old={x:s.to.x,y:s.to.y};s.to={x:p.x,y:p.y};if(s.c2)s.c2={x:s.c2.x+dx,y:s.c2.y+dy};var following=a[index+1];if(following&&following.from&&Math.abs(following.from.x-old.x)<1e-7&&Math.abs(following.from.y-old.y)<1e-7){if(following.c)following.c={x:following.c.x+dx,y:following.c.y+dy};if(following.c1)following.c1={x:following.c1.x+dx,y:following.c1.y+dy};}}else if(kind==="quadratic"&&s.c)s.c={x:p.x,y:p.y};else if(kind==="cubic-in"&&s.c1){if(s.command==="S")s.command="C";s.c1={x:p.x,y:p.y};}else if(kind==="cubic-out"&&s.c2)s.c2={x:p.x,y:p.y};else if((kind==="arc-rx"||kind==="arc-ry"||kind==="arc-rotation")&&s.command==="A"){var arc=arcGeometry(s);if(!arc)throw Error("Arc geometry is degenerate");var dx=p.x-arc.center.x,dy=p.y-arc.center.y;if(kind==="arc-rotation"){if(Math.hypot(dx,dy)<1e-6)throw Error("Arc rotation handle is too close to its pivot");s.rotation=Math.atan2(dy,dx)*180/Math.PI;}else{var axis=kind==="arc-rx"?{x:Math.cos(arc.rotation),y:Math.sin(arc.rotation)}:{x:-Math.sin(arc.rotation),y:Math.cos(arc.rotation)};s.rx=arc.rx;s.ry=arc.ry;s[kind==="arc-rx"?"rx":"ry"]=Math.max(.1,Math.abs(dx*axis.x+dy*axis.y));}}else throw Error("Missing path handle");return serializePath(a);}
function rect(x,y,w,h){return{x:x,y:y,width:w,height:h};}
function box(points){if(!points.length)return rect(0,0,0,0);var xs=points.map(function(p){return p.x;}),ys=points.map(function(p){return p.y;}),x=Math.min.apply(null,xs),y=Math.min.apply(null,ys);return rect(x,y,Math.max.apply(null,xs)-x,Math.max.apply(null,ys)-y);}
function corners(b){return[{x:b.x,y:b.y},{x:b.x+b.width,y:b.y},{x:b.x+b.width,y:b.y+b.height},{x:b.x,y:b.y+b.height}];}
function pathGeometryBounds(d){
  var segments=parsePath(d),points=[],TAU=Math.PI*2;
  function add(p){if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))points.push({x:p.x,y:p.y});}
  function lerp(a,b,t){return a+(b-a)*t;}
  function angleOnArc(a,start,delta){var rel=((a-start)%TAU+TAU)%TAU;return delta>=0?rel<=delta+1e-8:(TAU-rel)<=-delta+1e-8;}
  function roots(a,b,c){if(Math.abs(a)<1e-12)return Math.abs(b)<1e-12?[]:[-c/b];var disc=b*b-4*a*c;if(disc<0)return[];var q=-.5*(b+(b<0?-1:1)*Math.sqrt(disc));return q===0?[-b/(2*a)]:[q/a,c/q];}
  segments.forEach(function(seg){
    add(seg.from);add(seg.to);
    if(seg.command==="Q"){
      ["x","y"].forEach(function(k){var den=seg.from[k]-2*seg.c[k]+seg.to[k];if(Math.abs(den)>1e-12){var t=(seg.from[k]-seg.c[k])/den;if(t>0&&t<1){var u=1-t;add({x:u*u*seg.from.x+2*u*t*seg.c.x+t*t*seg.to.x,y:u*u*seg.from.y+2*u*t*seg.c.y+t*t*seg.to.y});}}});
    }else if(seg.command==="C"||seg.command==="S"){
      ["x","y"].forEach(function(k){var p0=seg.from[k],p1=seg.c1[k],p2=seg.c2[k],p3=seg.to[k],a=-p0+3*p1-3*p2+p3,b=2*(p0-2*p1+p2),c=p1-p0;roots(3*a,3*b,3*c).forEach(function(t){if(t>0&&t<1){var u=1-t;add({x:u*u*u*seg.from.x+3*u*u*t*seg.c1.x+3*u*t*t*seg.c2.x+t*t*t*seg.to.x,y:u*u*u*seg.from.y+3*u*u*t*seg.c1.y+3*u*t*t*seg.c2.y+t*t*t*seg.to.y});}});});
    }else if(seg.command==="A"&&seg.rx&&seg.ry&&(seg.from.x!==seg.to.x||seg.from.y!==seg.to.y)){
      var rx=Math.abs(seg.rx),ry=Math.abs(seg.ry),phi=seg.rotation*Math.PI/180,cp=Math.cos(phi),sp=Math.sin(phi),dx=(seg.from.x-seg.to.x)/2,dy=(seg.from.y-seg.to.y)/2;
      var xp=cp*dx+sp*dy,yp=-sp*dx+cp*dy,lam=xp*xp/(rx*rx)+yp*yp/(ry*ry);
      if(lam>1){var scale=Math.sqrt(lam);rx*=scale;ry*=scale;}
      var sign=seg.largeArc===seg.sweep?-1:1,num=Math.max(0,rx*rx*ry*ry-rx*rx*yp*yp-ry*ry*xp*xp),den=rx*rx*yp*yp+ry*ry*xp*xp,coef=den?sign*Math.sqrt(num/den):0;
      var cxp=coef*rx*yp/ry,cyp=-coef*ry*xp/rx,cx=cp*cxp-sp*cyp+(seg.from.x+seg.to.x)/2,cy=sp*cxp+cp*cyp+(seg.from.y+seg.to.y)/2;
      var ux=(xp-cxp)/rx,uy=(yp-cyp)/ry,vx=(-xp-cxp)/rx,vy=(-yp-cyp)/ry,start=Math.atan2(uy,ux),delta=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);
      if(!seg.sweep&&delta>0)delta-=TAU;if(seg.sweep&&delta<0)delta+=TAU;
      var candidates=[Math.atan2(-ry*sp,rx*cp),Math.atan2(-ry*sp,rx*cp)+Math.PI,Math.atan2(ry*cp,rx*sp),Math.atan2(ry*cp,rx*sp)+Math.PI];
      candidates.forEach(function(a){if(angleOnArc(a,start,delta))add({x:cx+rx*cp*Math.cos(a)-ry*sp*Math.sin(a),y:cy+rx*sp*Math.cos(a)+ry*cp*Math.sin(a)});});
    }
  });
  return box(points);
}
function expandStroke(b,n){
  var a=n.attrs||{},width=Number(a["stroke-width"]),stroke=a.stroke;
  if(!Number.isFinite(width)||width<=0||stroke===undefined||stroke==="none"||stroke==="transparent")return b;
  var half=width/2,cap=a["stroke-linecap"]==="square"?Math.SQRT2*half:half;
  if(a["stroke-linejoin"]==="miter")cap=Math.max(cap,half*Math.max(1,Number(a["stroke-miterlimit"])||4));
  return rect(b.x-cap,b.y-cap,b.width+2*cap,b.height+2*cap);
}
function approximateTextBounds(n){
  var a=n.attrs||{},size=Number(a["font-size"])||16,content=String(n.text||"");
  var width=a.textLength!==undefined?Number(a.textLength):Array.from(content).reduce(function(sum,ch){return sum+size*(/[MW@#%]/.test(ch)?.85:/[il.,' ]/.test(ch)?.3:.6);},0);
  width+=Math.max(0,content.length-1)*(Number(a["letter-spacing"])||0);
  var x=Number(a.x)||0,y=Number(a.y)||0,anchor=a["text-anchor"]||"start";
  if(anchor==="middle")x-=width/2;else if(anchor==="end")x-=width;
  var ascent=size*.82,descent=size*.24;
  return rect(x,y-ascent,width,ascent+descent);
}
function localBounds(n){var a=n.attrs||{},v=function(k){return Number(a[k])||0;},tag=n.tag,b;if(tag==="rect"||tag==="image")b=rect(v("x"),v("y"),v("width"),v("height"));else if(tag==="circle")b=rect(v("cx")-v("r"),v("cy")-v("r"),2*v("r"),2*v("r"));else if(tag==="ellipse")b=rect(v("cx")-v("rx"),v("cy")-v("ry"),2*v("rx"),2*v("ry"));else if(tag==="line")b=box([{x:v("x1"),y:v("y1")},{x:v("x2"),y:v("y2")}]);else if(tag==="polygon"||tag==="polyline"){var nums=(String(a.points||"").match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)/g)||[]).map(Number),points=[];for(var i=0;i+1<nums.length;i+=2)points.push({x:nums[i],y:nums[i+1]});b=box(points);}else if(tag==="path")b=pathGeometryBounds(a.d||"");else if(tag==="text")b=approximateTextBounds(n);else{var pts=[];(n.children||[]).forEach(function(ch){var childBounds=transformedBounds(ch,nm(ch));corners(childBounds).forEach(function(p){pts.push(p);});});return expandStroke(box(pts),n);}return expandStroke(b,n);}
function transformedBounds(n,m){return box(corners(localBounds(n)).map(function(p){return pt(m||I(),p);}));}
function nodeBounds(n,id,p){p=p||I();if(!n)return null;var w=mul(p,nm(n));if(n.nodeId===id)return transformedBounds(n,w);for(var i=0;i<(n.children||[]).length;i++){var b=nodeBounds(n.children[i],id,w);if(b)return b;}return null;}
function refs(p){var out=[];function scan(n,path){if(!n)return;Object.keys(n.attrs||{}).forEach(function(k){var v=String(n.attrs[k]),m,rx=/url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)|^#([^#]+)$/g;while((m=rx.exec(v)))out.push({id:m[1]||m[2],path:path,attribute:k,value:v});});(n.children||[]).forEach(function(c,i){scan(c,path.concat(["children",i]));});} (p.layers||[]).forEach(function(l,i){scan(l.tree,["layers",i,"tree"]);});(p.definitions||[]).forEach(function(d,i){scan(d,["definitions",i]);});return out;}
function refsTo(p,id){return refs(p).filter(function(r){return r.id===id;});}
function locate(p,path){var n=p;path.forEach(function(k){n=n[k];});return n;}
function replaceRefValue(value,oldId,newId){var escaped=String(oldId).replace(/[.*+?^$()|[\]\\]/g,"\\$&");return String(value).replace(new RegExp("url\\(\\s*(['\"]?)#"+escaped+"\\1\\s*\\)","g"),"url(#"+newId+")").replace(new RegExp("^#"+escaped+"$"),"#"+newId);}
function renameDef(p,oldId,newId){if(!newId||oldId===newId)throw Error("New distinct ID required");if((p.definitions||[]).some(function(d){return d.attrs&&d.attrs.id===newId;}))throw Error("Definition ID already exists");var d=(p.definitions||[]).find(function(x){return x.attrs&&x.attrs.id===oldId;});if(!d)throw Error("Definition not found");var r=refsTo(p,oldId);d.attrs.id=newId;r.forEach(function(x){var n=locate(p,x.path);n.attrs[x.attribute]=replaceRefValue(n.attrs[x.attribute],oldId,newId);});return{renamed:oldId,id:newId,updatedReferences:r.length};}
function removeDef(p,id,mode){var r=refsTo(p,id);if(r.length&&mode!=="remove-references")return{removed:false,blocked:true,references:r};if(mode==="remove-references")r.forEach(function(x){var n=locate(p,x.path);delete n.attrs[x.attribute];});var i=(p.definitions||[]).findIndex(function(d){return d.attrs&&d.attrs.id===id;});if(i<0)throw Error("Definition not found");p.definitions.splice(i,1);return{removed:true,blocked:false,references:r};}
function definition(tag,id,children,attrs){if(["clipPath","mask","symbol"].indexOf(tag)<0)throw Error("Unsupported definition");return{tag:tag,attrs:Object.assign({id:id||E.id("def")},attrs||{}),children:children||[]};}
function instance(id,attrs){return{tag:"use",attrs:Object.assign({href:"#"+id},attrs||{}),children:[]};}
function findParent(tree,id){var result=null;function walk(parent){(parent.children||[]).some(function(child,index){if(child.nodeId===id){result={parent:parent,index:index,node:child};return true;}return walk(child);});}walk(tree);return result;}
function nodeState(tree,id){var result={found:false,locked:false,visible:true};function walk(node,locked,visible){if(!node)return false;locked=locked||node.locked===true;visible=visible&&node.visible!==false;if(node.nodeId===id){result={found:true,locked:locked,visible:visible};return true;}return(node.children||[]).some(function(child){return walk(child,locked,visible);});}walk(tree,false,true);return result;}
function clearAndRemapIds(node,map){if(node.nodeId)node.nodeId=E.id("node");if(node.attrs&&node.attrs.id){var old=node.attrs.id,next=E.id("object");map[old]=next;node.attrs.id=next;}(node.children||[]).forEach(function(c){clearAndRemapIds(c,map);});}
function rewriteIds(node,map){Object.keys(node.attrs||{}).forEach(function(k){var v=String(node.attrs[k]);Object.keys(map).forEach(function(old){v=v.replace(new RegExp("url\\(#"+old.replace(/[.*+?^$()|[\]\\]/g,"\\$&")+"\\)","g"),"url(#"+map[old]+")").replace(new RegExp("^#"+old.replace(/[.*+?^$()|[\]\\]/g,"\\$&")+"$"),"#"+map[old]);});node.attrs[k]=v;});(node.children||[]).forEach(function(c){rewriteIds(c,map);});}
function duplicate(tree,id){if(nodeState(tree,id).locked)return null;var found=findParent(tree,id);if(!found)return null;var copy=E.clone(found.node),map={};clearAndRemapIds(copy,map);rewriteIds(copy,map);found.parent.children.splice(found.index+1,0,copy);return copy;}
function groupNode(tree,id){if(nodeState(tree,id).locked)return null;var found=findParent(tree,id);if(!found)return null;var wrapper={tag:"g",name:"Group",nodeId:E.id("node"),attrs:{},children:[found.node]};found.parent.children[found.index]=wrapper;return wrapper;}
function removeNode(tree,id){if(nodeState(tree,id).locked)return null;var found=findParent(tree,id);if(!found)return null;return found.parent.children.splice(found.index,1)[0];}
function findNodeParent(tree,id){if(tree&&tree.nodeId===id)return{parent:null,index:-1,node:tree};return findParent(tree,id);}
function groupNodes(tree,ids){
  var unique=Array.from(new Set(ids||[]));if(unique.some(function(id){return nodeState(tree,id).locked;}))throw Error("Cannot group locked objects");var found=unique.map(function(id){return findParent(tree,id);});
  if(unique.length<2||found.some(function(x){return !x;}))throw Error("Select at least two non-root objects");
  var parent=found[0].parent;if(found.some(function(x){return x.parent!==parent;}))throw Error("Objects must share the same parent group");
  found.sort(function(a,b){return a.index-b.index;});
  var nodes=found.map(function(x){return x.node;}),first=found[0].index;
  found.slice().reverse().forEach(function(x){parent.children.splice(x.index,1);});
  var group={tag:"g",name:"Group",nodeId:E.id("node"),attrs:{},children:nodes};
  parent.children.splice(first,0,group);return group;
}
function ungroupNode(tree,id){
  if(nodeState(tree,id).locked)throw Error("Cannot ungroup a locked object");var found=findParent(tree,id);if(!found||found.node.tag!=="g")return null;
  if(Object.keys(found.node.attrs||{}).length)throw Error("Cannot ungroup a transformed or styled group without baking inherited attributes");
  found.parent.children.splice.apply(found.parent.children,[found.index,1].concat(found.node.children||[]));
  return found.node.children||[];
}
function reorderNode(tree,id,direction){
  if(direction!==-1&&direction!==1)return false;
  if(nodeState(tree,id).locked)return false;
  var found=findParent(tree,id);if(!found)return false;
  var next=found.index+(direction<0?-1:1);if(next<0||next>=found.parent.children.length)return false;
  var list=found.parent.children,node=list.splice(found.index,1)[0];list.splice(next,0,node);return true;
}
function insertChild(parent,child,index){if(!parent||!Array.isArray(parent.children))throw Error("Parent is not a group");if(child===parent)throw Error("Cannot parent node to itself");parent.children.splice(index===undefined?parent.children.length:index,0,child);return child;}
function variationBase(n){var base={};["transform","fill","stroke"].forEach(function(key){base[key]={present:Object.prototype.hasOwnProperty.call(n.attrs||{},key),value:n.attrs&&n.attrs[key]};});return base;}
function restoreVariationBase(n,base){n.attrs=n.attrs||{};["transform","fill","stroke"].forEach(function(key){var entry=base&&base[key];if(entry&&entry.present)n.attrs[key]=entry.value;else delete n.attrs[key];});}
function randomizeNode(tree,id,seed,amount,paletteName){
  var n=E.findTreeNode(tree,id);if(!n)throw Error("Object not found");n.attrs=n.attrs||{};
  var base=n.variation&&n.variation.version===1&&n.variation.base?E.clone(n.variation.base):variationBase(n);
  restoreVariationBase(n,base);
  var state=(Number(seed)||1)>>>0;function rnd(){state=(state*1664525+1013904223)>>>0;return state/4294967296;}
  var a=Math.max(0,Math.min(1,Number(amount)||.35)),b=localBounds(n),span=Math.max(12,Math.min(240,Math.max(b.width,b.height)*.35))*a;
  var dx=(rnd()*2-1)*span,dy=(rnd()*2-1)*span,rot=(rnd()*2-1)*32*a,sx=1+(rnd()*2-1)*.28*a,sy=1+(rnd()*2-1)*.28*a;
  var old=base.transform.present?String(base.transform.value||""):"";
  n.attrs.transform="translate("+dx.toFixed(2)+" "+dy.toFixed(2)+") rotate("+rot.toFixed(2)+") scale("+sx.toFixed(3)+" "+sy.toFixed(3)+")"+(old?" "+old:"");
  var palette=E.palettes[paletteName]||E.palettes.mono;
  ["fill","stroke"].forEach(function(key){var entry=base[key];if(entry&&entry.present&&entry.value&&entry.value!=="none"&&entry.value!=="transparent"){var choices=[palette.ink,palette.secondary,palette.accent];n.attrs[key]=choices[Math.floor(rnd()*choices.length)];}});
  n.variation={version:1,seed:Number(seed)||1,amount:a,base:base};
  return{node:n,seed:n.variation.seed,transform:{x:dx,y:dy,rotation:rot,scaleX:sx,scaleY:sy}};
}
function resetNodeVariation(tree,id){var n=E.findTreeNode(tree,id);if(!n)throw Error("Object not found");if(!n.variation||n.variation.version!==1||!n.variation.base)return false;restoreVariationBase(n,n.variation.base);delete n.variation;return true;}
E.objectModel={matrix:M,identity:I,multiply:mul,point:pt,inverse:inv,parseTransform:transform,nodeMatrix:nm,worldMatrix:world,parentWorldMatrix:parentWorld,parsePath:parsePath,pathHandles:handles,serializePath:serializePath,setPathHandle:setHandle,localBounds:localBounds,transformedBounds:transformedBounds,nodeWorldBounds:nodeBounds,nodeState:nodeState,referenceIndex:refs,referencesTo:refsTo,renameDefinition:renameDef,removeDefinition:removeDef,makeDefinition:definition,makeInstance:instance,insertChild:insertChild,groupNodes:groupNodes,ungroupNode:ungroupNode,reorderNode:reorderNode,duplicateNode:duplicate,groupNode:groupNode,removeNode:removeNode,randomizeNode:randomizeNode,resetNodeVariation:resetNodeVariation};
})(globalThis);