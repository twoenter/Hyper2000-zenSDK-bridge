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
const FEEDBACK_MS = 15000; // longest time an accepted command is shown without confirmation
// Show the accepted command from this response on, until the Hyper confirms it or it expires.
if (msg.pendingCommand) {
    const previous=flow.get('hyper2000_commanded');
    const until=previous?.key===msg.pendingCommand.key ? previous.until : Date.now()+FEEDBACK_MS;
    flow.set('hyper2000_commanded',{...msg.pendingCommand,until});
}
flow.set('hyper2000_held',undefined);
flow.set('hyper2000_busy',false);
msg.statusCode=200;
msg.headers={'Content-Type':'application/json','Cache-Control':'no-store'};
msg.payload={sn:msg.proxySerial,properties:{writeRsp:0}};
if (msg.powerClamped) msg.payload.proxy={powerLimited:true};
return [null,msg];
