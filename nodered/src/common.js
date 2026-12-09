function fail(code, text) { const e = new Error(text); e.code = code; throw e; }
function answer(msg, code, payload) {
    msg.statusCode = code;
    msg.headers = {'Content-Type':'application/json','Cache-Control':'no-store'};
    msg.payload = payload;
    return msg;
}
function snapshot() {
    const ha = global.get('homeassistant');
    const s = ha?.homeAssistant?.states;
    if (!s) fail(503, 'HA cache unavailable: enable global context store in the HA server configuration');
    return s;
}
function read(s, id, required = true) {
    const e = s[id];
    if (!id || !e || e.state == null || ['','unknown','unavailable','none'].includes(String(e.state).toLowerCase())) {
        if (required) fail(503, 'Entity unavailable: ' + id);
        return undefined;
    }
    return String(e.state);
}
function num(s, id, required = true) {
    const v = read(s,id,required);
    if (v === undefined) return undefined;
    if (!v.trim() || !Number.isFinite(Number(v))) fail(503, 'Invalid numeric reading: ' + id);
    return Number(v);
}
function config(msg) {
    const c = msg.cfg;
    if (!c?.serial || (c.serial.includes('YOUR_HYPER') || c.serial.includes('VUL_HIER'))) fail(503, 'Set the Hyper2000 serial number in Configuration');
    for (const key of ['maxCharge','maxDischarge']) {
        if (!Number.isInteger(c[key]) || c[key] < 0 || c[key] > 1200) fail(503, key + ' must be between 0 and 1200 W');
    }
    return c;
}
function limits(c,s,v) {
    const charge = num(s,c.entities.chargeCap,false);
    const discharge = num(s,c.entities.dischargeCap,false);
    if ((charge !== undefined && charge < 0) || (discharge !== undefined && discharge < 0)) fail(503, 'Negative device power limit');
    return {
        input: Math.floor(Math.min(c.maxCharge, charge ?? 1200)),
        output: Math.floor(Math.min(c.maxDischarge, discharge ?? 1200, v.outputCap ?? 1200))
    };
}
function virtual(c) {
    const v = flow.get('hyper2000_virtual');
    return v?.serial === c.serial ? v : {serial:c.serial, smartMode:1, outputCap:1200};
}
