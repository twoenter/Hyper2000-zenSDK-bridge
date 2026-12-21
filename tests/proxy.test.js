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
test('pack states and numeric telemetry remain correctly typed after conversion',()=>{
 for(const [state,expected] of [['standby',0],['Charging',1],['discharging',2],['0',0],['1',1],['2',2],['unknown_state',undefined]]) {
  const h=harness();h.cfg.packs=[{serial:'PACK_TEST',prefix:'sensor.pack'}];
  const values={soc_level:['55','%'],state:[state,undefined],power:['0','W'],max_temp:['-10','°C'],total_vol:['51.25','V'],min_vol:['3250','mV'],max_vol:['3.4','V']};
  for(const [key,[value,unit]] of Object.entries(values))h.s['sensor.pack_'+key]={state:value,attributes:{unit_of_measurement:unit}};
  const r=h.get();assert.equal(r.statusCode,200);
  const pack=r.payload.packData[0];
  assert.equal(pack.state,expected);assert.equal(pack.power,0);assert.equal(pack.maxTemp,2631);
  assert.equal(pack.totalVol,5125);assert.equal(pack.minVol,325);assert.equal(pack.maxVol,340);
  for(const key of ['socLevel','power','maxTemp','totalVol','minVol','maxVol'])assert.equal(typeof pack[key],'number',key);
 }
});
test('invalid pack readings still fail instead of being coerced to zero',()=>{
 for(const value of ['not-a-number','   ']) {
  const h=harness();h.cfg.packs=[{serial:'PACK_TEST',prefix:'sensor.pack'}];
  h.s['sensor.pack_soc_level']={state:'55',attributes:{}};
  h.s['sensor.pack_max_temp']={state:value,attributes:{unit_of_measurement:'°C'}};
  assert.equal(h.get().statusCode,503);
 }
});


// Zendure-HA behaviour: the select changes at once, a limit only after the Hyper reports it.
function limits(h) {const p=h.get().payload.properties;return [p.acMode,p.inputLimit,p.outputLimit];}
function atTime(run) {
 const real=Date.now;let now=1e12;Date.now=()=>now;
 try { run(ms=>{now+=ms;}); } finally { Date.now=real; }
}
function lagging(h) {
 const late=[];
 return {late,apply:()=>{for(const [id,v] of late.splice(0))h.s[id].state=String(v);},
  write:(properties,during=()=>{})=>{
   const [m,error]=h.plan(properties);assert.equal(error,null);
   for(let i=0;i<20;i++) {
    during();
    const [action,done]=h.invoke('next',m);
    if(done)return done;
    const {target,data}=action.payload,id=target.entity_id[0];
    if('option' in data)h.s[id].state=data.option;else late.push([id,data.value]);
   }
   throw Error('dispatcher did not finish');
  }};
}
test('a direction change never shows intermediate or stale settings',()=>atTime(()=>{
 const h=harness(),ha=lagging(h);h.set('output',500,{min:0,max:1200,step:1});
 const during=[];
 ha.write({smartMode:1,acMode:1,inputLimit:300,outputLimit:0},()=>during.push(limits(h)));
 assert.ok(during.length>3);for(const seen of during)assert.deepEqual(seen,[2,0,500]);
 assert.deepEqual(limits(h),[1,300,0]);
 h.s[h.cfg.entities.output].state='0';assert.deepEqual(limits(h),[1,300,0]);
 ha.apply();assert.deepEqual(limits(h),[1,300,0]);
}));
test('after confirmation a change made elsewhere is visible at once',()=>atTime(()=>{
 const h=harness();h.write({acMode:2,inputLimit:0,outputLimit:400});
 assert.deepEqual(limits(h),[2,0,400]);
 h.s[h.cfg.entities.output].state='700';assert.deepEqual(limits(h),[2,0,700]);
}));
test('an unconfirmed command expires and the physical settings return',()=>atTime(tick=>{
 const h=harness(),ha=lagging(h);ha.write({inputLimit:0,outputLimit:400});
 tick(14999);assert.deepEqual(limits(h),[2,0,400]);
 tick(1);assert.deepEqual(limits(h),[2,0,100]);
}));
test('the accepted command is shown after clamping; measured power stays real',()=>atTime(()=>{
 const h=harness(),ha=lagging(h);h.cfg.maxDischarge=800;
 assert.equal(ha.write({outputLimit:2400}).payload.proxy.powerLimited,true);
 assert.deepEqual(limits(h),[2,0,800]);assert.equal(h.get().payload.properties.outputHomePower,100);
}));
test('a SOC write keeps the pending power command and does not extend it',()=>atTime(tick=>{
 const h=harness(),ha=lagging(h);ha.write({outputLimit:400});tick(10000);
 ha.write({minSoc:150,socSet:900});assert.deepEqual(limits(h),[2,0,400]);
 tick(5000);assert.deepEqual(limits(h),[2,0,100]);
}));
test('a failed action and a lost write both return to the physical settings',()=>atTime(tick=>{
 const h=harness();let [m]=h.plan({acMode:1,inputLimit:300,outputLimit:0});
 h.execute(m,1);assert.deepEqual(limits(h),[2,0,100]);
 [m]=h.plan({outputLimit:400});h.s[h.cfg.entities.output].state='50';
 assert.deepEqual(limits(h),[2,0,100]);tick(15000);assert.deepEqual(limits(h),[2,0,50]);
}));
test('an unavailable limit entity still fails while a command is pending',()=>atTime(()=>{
 const h=harness(),ha=lagging(h);ha.write({outputLimit:400});
 h.s[h.cfg.entities.output].state='unavailable';assert.equal(h.get().statusCode,503);
}));

test('successive power requests cannot extend the original feedback deadline',()=>atTime(tick=>{
 const h=harness(),ha=lagging(h);ha.write({outputLimit:400});
 tick(10000);ha.write({outputLimit:500});assert.deepEqual(limits(h),[2,0,500]);
 tick(5000);assert.deepEqual(limits(h),[2,0,100]);
 ha.write({outputLimit:600});assert.deepEqual(limits(h),[2,0,100]);
 tick(15000);ha.write({outputLimit:700});assert.deepEqual(limits(h),[2,0,100]);
 ha.apply();assert.deepEqual(limits(h),[2,0,700]);
 ha.write({outputLimit:800});assert.deepEqual(limits(h),[2,0,800]);
}));
test('an in-progress write cannot hide a previously expired mismatch',()=>atTime(tick=>{
 const h=harness(),ha=lagging(h);ha.write({outputLimit:400});tick(15000);
 const [m,error]=h.plan({outputLimit:500});assert.equal(error,null);
 assert.deepEqual(limits(h),[2,0,100]);h.invoke('failure',m);
}));
test('a mode-only change reports both limits reset by the physical sequence',()=>atTime(()=>{
 const h=harness(),ha=lagging(h);ha.write({acMode:1});
 assert.deepEqual(limits(h),[1,0,0]);
}));
test('a changed entity mapping cannot reuse another device control overlay',()=>atTime(()=>{
 const h=harness(),ha=lagging(h);ha.write({outputLimit:400});
 const old=h.cfg.entities.output;h.cfg.entities.output='number.other_output';
 h.s[h.cfg.entities.output]={...h.s[old],state:'77'};
 assert.deepEqual(limits(h),[2,0,77]);
}));
test('an HA failure discards both earlier optimistic settings and current hold',()=>atTime(()=>{
 const h=harness(),ha=lagging(h);ha.write({outputLimit:400});
 const [m]=h.plan({outputLimit:500});h.invoke('failure',m);
 assert.deepEqual(limits(h),[2,0,100]);
}));
test('fault severity is forwarded without inventing a binary device failure',()=>{
 for(const severity of [0,1,2,99]) {
  const h=harness();h.set('fault',severity);const p=h.get().payload.properties;
  assert.equal(p.faultLevel,severity);assert.equal('is_error' in p,false);
 }
});
