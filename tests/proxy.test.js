const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const nodes=JSON.parse(fs.readFileSync(path.join(root,'nodered','hyper2000-zensdk-flow.json')));
function harness() {
 const s={},store={},calls=[];
 const global={get:()=>({homeAssistant:{states:s}})};
 const flow={get:k=>store[k],set:(k,v)=>{store[k]=v;}};
 const compiled=Object.fromEntries(nodes.filter(n=>n.type==='function').map(n=>[n.id.replace('hyper_zen_',''),new Function('msg','global','flow',n.func)]));
 const invoke=(id,msg)=>compiled[id](msg,global,flow);
 const cfg=invoke('config',{}).cfg;cfg.serial='HYPER_TEST';
 function set(key,value,attributes={}) { s[cfg.entities[key]]={state:String(value),attributes}; }
 for(const [key,value] of Object.entries({soc:55,mode:'output',input:0,output:100,minSoc:10,maxSoc:95,gridIn:0,gridOut:100,batteryIn:0,batteryOut:110,solar:10,temperature:25,voltage:51.2,chargeCap:1200,dischargeCap:1200,packCount:2,fault:0})) set(key,value,{min:0,max:1200,step:1,options:['input','output']});
 s[cfg.entities.minSoc].attributes={min:5,max:50,step:1};
 s[cfg.entities.maxSoc].attributes={min:70,max:100,step:1};
 function plan(properties,body={}) { return invoke('write',{cfg,payload:{sn:cfg.serial,properties,...body}}); }
 function execute(msg,failAt=-1) {
  for(let i=0;i<20;i++) {
   const [action,done]=invoke('next',msg);
   if(done)return done;
   if(i===failAt)return invoke('failure',action);
   // Check the actual Action-node input, including zero and select data.
   const serviceNode=nodes.find(n=>n.type==='api-call-service');
   assert.equal(serviceNode.blockInputOverrides,false);
   const payload=action.payload;
   assert.ok(payload.action,'Action-node payload must have a nonempty action');
   assert.equal(payload.target.entity_id.length,1);
   const op={action:payload.action,entity_id:payload.target.entity_id[0],data:payload.data};
   assert.deepEqual(op,action.ha);
   calls.push(op);
   s[op.entity_id].state=String(op.data.value ?? op.data.option);
  }
  throw Error('dispatcher did not finish');
 }
 function write(properties,body={}) {const [m,error]=plan(properties,body);return error || execute(m);}
 return {s,store,calls,cfg,set,invoke,plan,execute,write,get:()=>invoke('report',{cfg})};
}

test('GET presents real Hyper values as a capped SolarFlow, no package',()=>{
 const h=harness(),r=h.get();assert.equal(r.statusCode,200);
 assert.equal(r.payload.product,'solarFlow2400AC');assert.equal(r.payload.productKey,'BC8B7F');
 assert.equal(r.payload.sn,'HYPER_TEST');
 assert.equal(r.payload.properties.chargeMaxLimit,1200);assert.equal(r.payload.properties.inverseMaxPower,1200);
 assert.equal(r.payload.properties.electricLevel,55);assert.equal(r.payload.properties.outputHomePower,100);
 assert.equal(r.payload.properties.hyperTmp,2981);assert.equal(r.payload.properties.BatVolt,5120);
 assert.equal(r.payload.properties.minSoc,100);assert.equal(r.payload.properties.socSet,950);
});
test('missing core measurements fail instead of fabricated zeros',()=>{
 for(const invalid of ['unavailable','unknown','NaN','']) {
  const h=harness();h.set('soc',invalid);assert.equal(h.get().statusCode,503);
 }
});
test('optional telemetry can be omitted',()=>{
 const h=harness();delete h.s[h.cfg.entities.temperature];delete h.s[h.cfg.entities.solar];
 const p=h.get().payload.properties;assert.equal('hyperTmp' in p,false);assert.equal('solarInputPower' in p,false);
});
test('normal Omnibattery-style charge command directly calls existing HA entities',()=>{
 const h=harness();const r=h.write({smartMode:1,acMode:1,inputLimit:500,outputLimit:0});
 assert.equal(r.statusCode,200);assert.deepEqual(r.payload.properties,{writeRsp:0});
 assert.deepEqual(h.calls.slice(0,3).map(o=>[o.entity_id,Object.values(o.data)[0]]),[
 ['number.hyper2000_input_limit',0],['number.hyper2000_output_limit',0],['select.hyper2000_ac_mode','input']]);
 assert.equal(h.s[h.cfg.entities.input].state,'500');assert.equal(h.s[h.cfg.entities.output].state,'0');
 assert.equal(h.get().payload.properties.smartMode,1);
});
test('discharge and idle commands do not call any HA scripts or helpers',()=>{
 const h=harness();assert.equal(h.write({smartMode:1,acMode:2,inputLimit:0,outputLimit:250}).statusCode,200);
 assert.equal(h.write({smartMode:1,acMode:2,inputLimit:0,outputLimit:0}).statusCode,200);
 assert.ok(h.calls.every(o=>['number.set_value','select.select_option'].includes(o.action)));
 assert.equal(h.s[h.cfg.entities.output].state,'0');
});
test('both power ceilings may be positive: AC mode selects the active direction',()=>{
 const h=harness();assert.equal(h.write({acMode:1,inputLimit:500,outputLimit:400}).statusCode,200);
 assert.equal(h.s[h.cfg.entities.mode].state,'input');
});
test('2400W model commands are clamped to physical and user ceilings',()=>{
 const h=harness();h.set('chargeCap',900);h.cfg.maxDischarge=800;
 assert.equal(h.write({acMode:1,inputLimit:2400,outputLimit:2400}).statusCode,200);
 assert.equal(h.s[h.cfg.entities.input].state,'900');assert.equal(h.s[h.cfg.entities.output].state,'800');
});
test('SOC config writes use decipercent and leave unrelated controls unchanged',()=>{
 const h=harness();assert.equal(h.write({smartMode:0,minSoc:150,socSet:900}).statusCode,200);
 assert.deepEqual(h.calls.map(o=>[o.entity_id,o.data.value]),[['number.hyper2000_min_soc',15],['number.hyper2000_soc_set',90]]);
 assert.equal(h.get().payload.properties.smartMode,0);
});
test('smartMode is emulated without requiring an absent physical entity',()=>{
 const h=harness();assert.equal(h.write({smartMode:1}).statusCode,200);assert.equal(h.calls.length,0);
 assert.equal(h.write({smartMode:0}).statusCode,200);assert.equal(h.get().payload.properties.smartMode,0);
});
test('inverseMaxPower is a real proxy ceiling, not a fictional physical control',()=>{
 const h=harness();assert.equal(h.write({inverseMaxPower:80}).statusCode,200);
 assert.equal(h.get().payload.properties.inverseMaxPower,80);
 assert.equal(h.s[h.cfg.entities.output].state,'80');
 assert.equal(h.write({outputLimit:1200}).statusCode,200);assert.equal(h.s[h.cfg.entities.output].state,'80');
});
test('malformed writes and forbidden hardware settings never cause a service call',()=>{
 const cases=[[{outputLimit:'100'},400],[{outputLimit:null},400],[{outputLimit:NaN},400],[{outputLimit:-1},422],[{outputLimit:2401},422],[{acMode:0},422],[{smartMode:2},422],[{minSoc:0},422],[{socSet:1100},422],[{gridStandard:4},422],[{},400]];
 for(const [p,status] of cases) {const h=harness();assert.equal(h.write(p).statusCode,status,JSON.stringify(p));assert.equal(h.calls.length,0);}
});
test('serial and read-only flag prevent writes',()=>{
 const h=harness();assert.equal(h.write({outputLimit:100},{sn:'OTHER'}).statusCode,400);
 h.cfg.control=false;assert.equal(h.write({outputLimit:100}).statusCode,409);assert.equal(h.calls.length,0);
});
test('all HA targets/options/limits/steps are preflighted before sending anything',()=>{
 const h=harness();h.s[h.cfg.entities.output].attributes.step=10;
 assert.equal(h.write({acMode:1,inputLimit:100,outputLimit:105}).statusCode,422);assert.equal(h.calls.length,0);
});
test('concurrent writes are rejected and errors release the lock without committing state',()=>{
 const h=harness();const [m]=h.plan({smartMode:0,outputLimit:100});
 assert.equal(h.plan({outputLimit:200})[1].statusCode,429);
 const result=h.execute(m,0);assert.equal(result.statusCode,502);assert.equal(h.store.hyper2000_busy,false);
 assert.equal(h.get().payload.properties.smartMode,1);
 assert.equal(h.write({outputLimit:200}).statusCode,200);
});
test('mode-only request is accepted',()=>{
 const h=harness();assert.equal(h.write({acMode:2}).statusCode,200);
});
test('optional pack telemetry converts based on source units',()=>{
 const h=harness();h.cfg.packs=[{serial:'PACK_TEST',prefix:'sensor.pack',packType:70}];
 for(const [k,v,u] of [['soc_level',50,'%'],['max_temp',25,'°C'],['min_vol',3300,'mV'],['max_vol',3.4,'V']])h.s['sensor.pack_'+k]={state:String(v),attributes:{unit_of_measurement:u}};
 const r=h.get();assert.equal(r.statusCode,200);assert.equal(r.payload.properties.packNum,1);
 assert.deepEqual(r.payload.packData[0],{sn:'PACK_TEST',packType:70,socLevel:50,maxTemp:2981,minVol:330,maxVol:340});
});
test('built flow uses documented payload overrides and a valid static action fallback',()=>{
 const ids=new Set(nodes.map(n=>n.id));assert.equal(ids.size,nodes.length);
 for(const n of nodes)for(const id of (n.wires||[]).flat())assert.ok(ids.has(id),id);
 const action=nodes.find(n=>n.type==='api-call-service');
 assert.equal(action.blockInputOverrides,false);assert.equal(action.queue,'none');
 assert.equal(action.action,'number.set_value');assert.deepEqual(action.entityId,[]);
 assert.equal(action.domain,'number');assert.equal(action.service,'set_value');
 assert.equal(action.data,'{}');assert.equal(action.dataType,'json');
 assert.equal(nodes.find(n=>n.type==='server').enableGlobalContextStore,true);
 assert.doesNotMatch(JSON.stringify(nodes),/script\.zendure|input_boolean\.|input_number\./);
});

test('client payload cannot inject an action or target into the HA service call',()=>{
 const h=harness();
 const [msg,error]=h.plan({outputLimit:0},{action:'homeassistant.restart',target:{entity_id:['all']},data:{option:'bad'}});
 assert.equal(error,null);
 msg.req={requestMarker:true};msg.res={responseMarker:true};
 const [ready]=h.invoke('next',msg);
 assert.deepEqual(ready.payload,{action:'number.set_value',target:{entity_id:['number.hyper2000_output_limit']},data:{value:0}});
 assert.equal(ready.req.requestMarker,true);assert.equal(ready.res.responseMarker,true);
});
test('select action replaces number fallback on relay changes',()=>{
 const h=harness();h.write({acMode:1,inputLimit:100,outputLimit:0});
 const mode=h.calls.find(c=>c.action==='select.select_option');
 assert.deepEqual(mode,{action:'select.select_option',entity_id:'select.hyper2000_ac_mode',data:{option:'input'}});
});
test('public example serials must be replaced before reads or writes',()=>{
 for(const serial of ['YOUR_HYPER_SERIAL_NUMBER','VUL_HIER_HET_SERIENUMMER_VAN_DE_HYPER_IN','']) {
  const h=harness();h.cfg.serial=serial;
  assert.equal(h.get().statusCode,503);
  assert.equal(h.write({outputLimit:100}).statusCode,503);
  assert.equal(h.calls.length,0);
 }
});
