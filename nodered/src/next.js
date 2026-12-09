if (msg.operations.length) {
    msg.ha=msg.operations.shift();
    // Only the prevalidated plan is sent to HA; never forward the HTTP body.
    msg.payload={
        action: msg.ha.action,
        target: {entity_id: [msg.ha.entity_id]},
        data: {...msg.ha.data}
    };
    return [msg,null];
}
flow.set('hyper2000_virtual',msg.pendingVirtual);
flow.set('hyper2000_busy',false);
msg.statusCode=200;
msg.headers={'Content-Type':'application/json','Cache-Control':'no-store'};
msg.payload={sn:msg.proxySerial,properties:{writeRsp:0}};
if (msg.powerClamped) msg.payload.proxy={powerLimited:true};
return [null,msg];
