try {
    const c=config(msg), s=snapshot(), e=c.entities;
    if (!c.control) fail(409,'Proxy is in read-only mode');
    if (flow.get('hyper2000_busy')) fail(429,'A previous write request is still in progress');
    let body=msg.payload;
    if (typeof body==='string') { try { body=JSON.parse(body); } catch (_) { fail(400,'Invalid JSON'); } }
    if (!body || typeof body!=='object' || Array.isArray(body) || body.sn !== c.serial) fail(400,'Invalid or missing serial number');
    const p=body.properties;
    if (!p || typeof p!=='object' || Array.isArray(p) || !Object.keys(p).length) fail(400,'A non-empty properties object is required');
    for (const [key,val] of Object.entries(p)) {
        if (!['acMode','inputLimit','outputLimit','minSoc','socSet','smartMode','inverseMaxPower'].includes(key)) fail(422,'Unsupported property: '+key);
        if (typeof val!=='number' || !Number.isFinite(val) || !Number.isInteger(val)) fail(400,'An integer JSON number is required: '+key);
    }
    if ('acMode' in p && ![1,2].includes(p.acMode)) fail(422,'acMode must be 1 or 2');
    if ('smartMode' in p && ![0,1].includes(p.smartMode)) fail(422,'smartMode must be 0 or 1');
    for (const key of ['inputLimit','outputLimit','inverseMaxPower']) if (key in p && (p[key]<0 || p[key]>2400)) fail(422,key+' outside 0..2400');
    if ('minSoc' in p && (p.minSoc<50 || p.minSoc>500 || p.minSoc%10)) fail(422,'minSoc must be 50..500 (5..50%)');
    if ('socSet' in p && (p.socSet<700 || p.socSet>1000 || p.socSet%10)) fail(422,'socSet must be 700..1000 (70..100%)');
    const v={...virtual(c)};
    if ('smartMode' in p) v.smartMode=p.smartMode;
    if ('inverseMaxPower' in p) v.outputCap=Math.min(c.maxDischarge,p.inverseMaxPower);
    const cap=limits(c,s,v);
    const current=read(s,e.mode);
    if (!['input','output'].includes(current)) fail(503,'Unknown physical AC mode');
    const mode='acMode' in p ? (p.acMode===1 ? 'input' : 'output') : current;
    const operations=[];
    function op(id,value,modeOp=false) {
        const source=s[id]; read(s,id);
        if (modeOp) {
            if (!id.startsWith('select.') || !(source.attributes?.options || []).includes(value)) fail(503,'Invalid AC selection: '+id);
            operations.push({action:'select.select_option',entity_id:id,data:{option:value}});
        } else {
            if (!id.startsWith('number.')) fail(503,'Not a number entity: '+id);
            const a=source.attributes || {};
            if ((Number.isFinite(a.min) && value<a.min) || (Number.isFinite(a.max) && value>a.max)) fail(422,'Outside HA entity bounds: '+id);
            if (Number.isFinite(a.step) && a.step>0 && Number.isFinite(a.min) && Math.abs((value-a.min)/a.step-Math.round((value-a.min)/a.step))>1e-6) fail(422,'Value does not match the entity step size: '+id);
            operations.push({action:'number.set_value',entity_id:id,data:{value}});
        }
    }
    // Validate the entire plan before the first HA action runs.
    if ('minSoc' in p) op(e.minSoc,p.minSoc/10);
    if ('socSet' in p) op(e.maxSoc,p.socSet/10);
    const inValue='inputLimit' in p ? Math.min(p.inputLimit,cap.input) : undefined;
    const outValue='outputLimit' in p ? Math.min(p.outputLimit,cap.output) : undefined;
    if ('acMode' in p && mode!==current) {
        op(e.input,0); op(e.output,0); op(e.mode,mode,true);
    }
    // Limits are independent settings; acMode determines which direction is active.
    if (inValue!==undefined) op(e.input,inValue);
    if (outValue!==undefined) op(e.output,outValue);
    if ('inverseMaxPower' in p && outValue===undefined) {
        const actual=num(s,e.output);
        if (actual>cap.output) op(e.output,cap.output);
    }
    // Mode-only writes are valid even if the relay is already in that position.
    if ('acMode' in p && mode===current && operations.length===0) op(e.mode,mode,true);
    const before=reportedSettings(c,s), after={...before};
    let changesPower=false;
    for (const {entity_id,data} of operations) {
        if (entity_id===e.mode) after.mode=data.option;
        else if (entity_id===e.input) after.input=data.value;
        else if (entity_id===e.output) after.output=data.value;
        else continue;
        changesPower=true;
    }
    msg.pendingCommand=changesPower ? {serial:c.serial,key:controlKey(c),settings:after} : undefined;
    msg.operations=operations;
    msg.pendingVirtual=v;
    msg.proxySerial=c.serial;
    msg.powerClamped=(inValue!==undefined && inValue!==p.inputLimit) || (outValue!==undefined && outValue!==p.outputLimit);
    // Only the dispatcher can turn this validated plan into a service call.
    const previous=flow.get('hyper2000_commanded');
    // Keep one deadline across successive unconfirmed commands, even after expiry.
    const deadline=previous?.key===controlKey(c) ? previous.until : Date.now()+HOLD_MS;
    flow.set('hyper2000_held',{key:controlKey(c),settings:before,until:Math.min(Date.now()+HOLD_MS,deadline)});
    flow.set('hyper2000_busy',true);
    return [msg,null];
} catch (e) { return [null,answer(msg,e.code || 500,{error:e.message})]; }
