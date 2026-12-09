try {
    const c = config(msg), s = snapshot(), v = virtual(c), cap = limits(c,s,v), e = c.entities;
    const soc = num(s,e.soc);
    if (soc < 0 || soc > 100) fail(503, 'SOC outside 0..100%');
    const mode = read(s,e.mode);
    if (!['input','output'].includes(mode)) fail(503, 'Unknown AC mode: ' + mode);
    const p = {
        electricLevel:soc, acMode:mode === 'input' ? 1 : 2,
        inputLimit:num(s,e.input), outputLimit:num(s,e.output),
        minSoc:num(s,e.minSoc) * 10, socSet:num(s,e.maxSoc) * 10,
        gridInputPower:num(s,e.gridIn), outputHomePower:num(s,e.gridOut),
        outputPackPower:num(s,e.batteryIn), packInputPower:num(s,e.batteryOut),
        chargeMaxLimit:cap.input, inverseMaxPower:cap.output,
        smartMode:v.smartMode, dataReady:1, writeRsp:0
    };
    for (const key of ['gridInputPower','outputHomePower','outputPackPower','packInputPower']) {
        if (p[key] < 0) fail(503, 'Directional power reading must be non-negative: ' + key);
    }
    const solar = num(s,e.solar,false), t = num(s,e.temperature,false), volts = num(s,e.voltage,false), fault = num(s,e.fault,false);
    if (solar !== undefined) { p.solarInputPower=solar; p.pvStatus=solar > 0 ? 1 : 0; }
    if (t !== undefined) p.hyperTmp=Math.round(t*10+2731);
    if (volts !== undefined) p.BatVolt=Math.round(volts*100);
    if (fault !== undefined) { p.faultLevel=fault; p.is_error=fault > 0 ? 1 : 0; }
    if (!Array.isArray(c.packs) || c.packs.length > 6) fail(503,'Configure no more than six expansion packs');
    const serials = new Set();
    const packData = c.packs.map(b => {
        if (!b.serial || serials.has(b.serial)) fail(503,'Missing or duplicate pack serial number');
        serials.add(b.serial);
        const level=num(s,b.prefix+'_soc_level');
        if (level < 0 || level > 100) fail(503,'Invalid pack SOC');
        const out={sn:b.serial,packType:b.packType ?? 70,socLevel:level};
        for (const [field,suffix] of [['power','power'],['state','state'],['maxTemp','max_temp'],['totalVol','total_vol'],['minVol','min_vol'],['maxVol','max_vol']]) {
            let val=read(s,b.prefix+'_'+suffix,false);
            if (val === undefined) continue;
            if (field==='state') {
                val=({'standby':0,'charging':1,'discharging':2})[val.toLowerCase()] ?? Number(val);
                if (![0,1,2].includes(val)) continue;
            } else {
                val=num(s,b.prefix+'_'+suffix);
                if (field==='maxTemp') val=Math.round(val*10+2731);
                if (['totalVol','minVol','maxVol'].includes(field)) {
                    const unit=s[b.prefix+'_'+suffix]?.attributes?.unit_of_measurement;
                    if (unit === 'V') val=Math.round(val*100);
                    else if (unit === 'mV') val=Math.round(val/10);
                    else fail(503,'Check the voltage unit of '+b.prefix+'_'+suffix);
                }
            }
            out[field]=val;
        }
        return out;
    });
    const n=num(s,e.packCount,false);
    p.packNum=packData.length || n || 0;
    const timestamp=Math.floor(Date.now()/1000);
    return answer(msg,200,{sn:c.serial,version:2,product:'solarFlow2400AC',productKey:'BC8B7F',timestamp,properties:p,packData});
} catch (e) { return answer(msg,e.code || 500,{error:e.message}); }
