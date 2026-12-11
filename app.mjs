import {parseCSV,CSV_FIELDS,suggestMapping,schemaMapping,planAdditions,validateProjectedPoint,shouldCollapse} from './core.mjs?v=1.3.0';
const $=id=>document.getElementById(id), status=text=>{$('status').textContent=text;};
function panel(id,open){$(id).hidden=!open;document.querySelector(`[data-panel="${id}"]`).setAttribute('aria-expanded',String(open));}
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{const open=$(b.dataset.panel).hidden;document.querySelectorAll('[data-panel]').forEach(x=>panel(x.dataset.panel,false));panel(b.dataset.panel,open);});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{panel(b.dataset.close,false);document.querySelector(`[data-panel="${b.dataset.close}"]`).focus();});
const modules=['Map','WebMap','views/MapView','layers/FeatureLayer','Graphic','geometry/Point','geometry/operators/projectOperator','identity/OAuthInfo','identity/IdentityManager','widgets/BasemapGallery','widgets/Legend','widgets/Search','widgets/Home','widgets/Print'];
try{
const [ArcGISMap,WebMap,MapView,FeatureLayer,Graphic,Point,project,OAuthInfo,identity,BasemapGallery,Legend,Search,Home,Print]=await new Promise((resolve,reject)=>window.require(modules.map(x=>'esri/'+x),(...args)=>resolve(args),reject));
const response = await fetch('./settings.json', {cache:'no-store'});
if (!response.ok) throw Error('Could not load RI viewer settings.');
const {portal, clientId, webMapId, layerUrl, printServiceUrl} = await response.json();
let targetUrl = layerUrl.trim().replace(/\/$/, '');
if (targetUrl && !/^https:\/\/[^?#]+\/FeatureServer\/\d+$/i.test(targetUrl)) {
  $('login').disabled = true;
  throw Error('Set layerUrl to a numbered Rhode Island FeatureServer layer URL.');
}
if (!targetUrl && !webMapId) throw Error('Set webMapId in settings.json to your Rhode Island web map item ID.');
identity.registerOAuthInfos([new OAuthInfo({appId:clientId,portalUrl:portal,popup:false,flowType:'auto'})]);
let layer,view,displayLayer,baseWhere='',table,plan,busy=false,report={},mapping={},timer,started=false,categoryField;

const message=text=>{$('import-status').textContent=text;};
function invalidate(){plan=null;$('confirm').checked=false;$('save').disabled=true;}
async function run(fn){if(busy)return;busy=true;clearTimeout(timer);$('import-controls').disabled=true;try{await fn();}catch(e){invalidate();message(e.message||String(e));}finally{busy=false;$('import-controls').disabled=!layer;}}
function fields(){const system=Object.values(layer.editFieldsInfo||{});return layer.fields.filter(f=>!system.includes(f.name));}
function mappingUI(){const names=table?.headers.filter(n=>CSV_FIELDS.includes(n)) || ['id','name','latitude','longitude'];$('mapping').replaceChildren();mapping=suggestMapping(fields());for(const name of names){const label=document.createElement('label');label.textContent=name;const select=document.createElement('select');select.add(new Option('Select destination field…',''));for(const f of fields().filter(f=>f.editable!==false&&['string','integer','small-integer','double','single'].includes(f.type)))select.add(new Option(f.name,f.name));select.value=mapping[name]||'';select.onchange=()=>{mapping[name]=select.value;invalidate();};label.append(select);$('mapping').append(label);}}
async function snapshot(source=layer){const ids=await source.queryObjectIds({where:'1=1'})||[];if(ids.length>50000)throw Error('Maximum 50,000 target records supported.');ids.sort((a,b)=>a-b);const rows=[];for(let i=0;i<ids.length;i+=100){const part=ids.slice(i,i+100),res=await source.queryFeatures({objectIds:part,outFields:['*'],returnGeometry:true});if(res.exceededTransferLimit||res.features.length!==part.length)throw Error('Could not read all target records.');rows.push(...res.features);}rows.sort((a,b)=>a.attributes[source.objectIdField]-b.attributes[source.objectIdField]);return {rows,signature:JSON.stringify(rows.map(f=>f.toJSON()))};}
async function applyFilters(){
 const value=$('category').value;
 const clause=value ? categoryField.name+" = '"+value.replaceAll("'","''")+"'" : '';
 displayLayer.definitionExpression=[baseWhere && '('+baseWhere+')',clause].filter(Boolean).join(' AND ');
 $('filter-note').textContent=value ? 'Showing '+value+'.' : 'Showing all categories.';
}
async function refreshCategories(){
 if(!categoryField)return;
 const selected=$('category').value;
 const {rows}=await snapshot(layer);
 const values=[...new Set(rows.map(f=>f.attributes[categoryField.name]).filter(v=>v!=null&&v!==''))].sort();
 $('category').replaceChildren(new Option('All categories',''),...values.map(v=>new Option(v,v)));
 $('category').value=values.includes(selected)?selected:'';
 $('category').disabled=false;
 $('reset').disabled=false;
 await applyFilters();
}
function serviceLayerUrl(candidate) {
 const url = candidate.url.replace(/\/$/, '');
 return /\/\d+$/.test(url) ? url : url + '/' + candidate.layerId;
}
async function start(){if(started)return;started=true;status('Loading your map…');try{
 let map;
 if (webMapId) {
   map = new WebMap({portalItem:{id:webMapId, portal:{url:portal}}});
   await map.loadAll();
   const candidates = map.allLayers.filter(candidate => {
     if (candidate.type !== 'feature' || candidate.geometryType !== 'point' || !candidate.url) return false;
     const url = serviceLayerUrl(candidate);
     return targetUrl ? url.toLowerCase() === targetUrl.toLowerCase()
       : /\/FeatureServer\/\d+$/i.test(url) && candidate.fields.some(field => field.name.toLowerCase() === 'category');
   });
   if (candidates.length !== 1) throw Error('Set layerUrl in settings.json to the exact Rhode Island point layer in this web map.');
   displayLayer = candidates.getItemAt(0);
   targetUrl = serviceLayerUrl(displayLayer);
 } else {
   displayLayer = new FeatureLayer({url:targetUrl,title:'Rhode Island Sacred Sites'});
   map = new ArcGISMap({basemap:'topo-vector',layers:[displayLayer]});
 }
 await connectTarget();
 view = new MapView({container:'map',map,...(webMapId ? {} : {center:[-71.5,41.68],zoom:9})});
 await Promise.all([view.when(),displayLayer.load()]);
 baseWhere=displayLayer.definitionExpression||'';
 categoryField=displayLayer.fields.find(f=>f.name.toLowerCase()==='category');
 new BasemapGallery({view,container:'basemap-content'});new Legend({view,container:'legend-content'});new Print({view,container:'print-content',printServiceUrl:printServiceUrl});view.ui.add(new Search({view}),'top-left');view.ui.add(new Home({view}),'top-left');
 if(categoryField) await refreshCategories();
 else $('filter-note').textContent='This layer has no category field.';
 $('category').onchange=()=>applyFilters().catch(e=>status(e.message));
 $('reset').onclick=()=>{$('category').value='';applyFilters().catch(e=>status(e.message));};
 message('Ready. Choose a CSV to preview new points.');status('Map ready.');$('login').textContent='Signed in';$('login').disabled=true;
 }catch(e){status(e.message);message(e.message);started=false;}}
$('login').onclick=async()=>{try{await identity.getCredential(portal+'/sharing');await start();}catch(e){status('Sign-in failed: '+e.message);}};
async function connectTarget(){
 layer=null;invalidate();$('import-controls').disabled=true;
 message('Connecting to the destination layer…');
 const candidate=new FeatureLayer({url:targetUrl});await candidate.load();
 if(candidate.geometryType!=='point'||candidate.hasZ||candidate.hasM||candidate.typeIdField)throw Error('Importer requires a 2D point layer without subtypes.');
 if(!candidate.capabilities?.operations?.supportsQuery)throw Error('Query access is required to check existing IDs.');
 layer=candidate;mappingUI();$('import-controls').disabled=false;
 message('Ready. Choose a CSV to preview new points.');
}
$('file').onchange=()=>run(async()=>{invalidate();table=null;$('report').replaceChildren();const f=$('file').files[0];if(!f)return;if(f.size>5*1024*1024)throw Error('Maximum file size is 5 MB.');table=parseCSV(await f.text());if(['id','name','latitude','longitude'].some(h=>!table.headers.includes(h))){table=null;throw Error('CSV requires id, name, latitude, and longitude columns.');}mappingUI();message(`${table.rows.length} rows loaded. Review mappings, then preview.`);});
$('preview').onclick=()=>run(async()=>{invalidate();if(!layer)throw Error('Connect the target layer first.');if(!table)throw Error('Choose a CSV first.');if(['id','name','latitude','longitude'].some(h=>!table.headers.includes(h)))throw Error('CSV requires id, name, latitude, and longitude columns.');const map=schemaMapping(fields(),table.headers,mapping);const before=await snapshot();const result=planAdditions(table,fields(),before.rows.map(f=>f.attributes[map.id.name]),layer.spatialReference.isWebMercator,mapping);if(result.additions.length&&!layer.capabilities.operations.supportsAdd)throw Error('This account/connection does not allow additions.');await project.load();const adds=result.additions.map(a=>{const p=new Point({x:a.longitude,y:a.latitude,spatialReference:{wkid:4326}}),geometry=layer.spatialReference.isWGS84?p:project.execute(p,layer.spatialReference);validateProjectedPoint(geometry,layer.spatialReference);return new Graphic({geometry,attributes:a.attributes});});plan={adds,signature:before.signature,time:Date.now(),rows:result.report,targetUrl:layer.url};report={stage:'preview',targetUrl:layer.url,rows:result.report};$('download').hidden=false;$('report').replaceChildren();for(const r of result.report){const p=document.createElement('p');p.textContent=`Row ${r.row} · ${r.id}: ${r.action} — ${r.reason}`;$('report').append(p);}message(`${adds.length} new points; ${result.report.filter(r=>r.action==='Skipped').length} skipped; ${result.report.filter(r=>r.action==='Invalid').length} invalid.`);});
$('confirm').onchange=()=>{$('save').disabled=!plan?.adds.length||!$('confirm').checked;};
$('save').onclick=()=>run(async()=>{const pending=plan;if(!pending||!$('confirm').checked||!pending.adds.length)return;invalidate();if(pending.targetUrl!==layer.url)throw Error('Destination changed. Preview again.');if(Date.now()-pending.time>300000)throw Error('Preview expired. Validate again.');if((await snapshot()).signature!==pending.signature)throw Error('Target records changed. Validate again.');message('Saving… Keep this tab open.');let results;try{results=(await layer.applyEdits({addFeatures:pending.adds},{rollbackOnFailureEnabled:true})).addFeatureResults;}catch(e){throw Error('Save outcome uncertain. Check the layer before retrying. '+e.message);}report={stage:'save',targetUrl:pending.targetUrl,rows:pending.rows,results};const complete=results.length===pending.adds.length&&results.every(r=>!r.error);message(complete?`Added ${results.length} points. Existing IDs were skipped.`:'Service errors or incomplete results. Review the report and layer before retrying.');layer.refresh();displayLayer?.refresh();await refreshCategories();if(shouldCollapse($('autoclose').checked,pending.adds.length,results,pending.rows))timer=setTimeout(()=>panel('importer',false),1800);});
$('download').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='csv-import-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
try{await identity.checkSignInStatus(portal+'/sharing');await start();}catch{status('Sign in with your organization account to begin.');}
}catch(e){status(e.message||String(e));$('import-status').textContent=e.message||String(e);}

