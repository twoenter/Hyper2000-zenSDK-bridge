// Part of the sequence may have run: report the physical settings again.
flow.set('hyper2000_commanded',undefined);
flow.set('hyper2000_held',undefined);
flow.set('hyper2000_busy',false);
msg.statusCode=502;
msg.headers={'Content-Type':'application/json','Cache-Control':'no-store'};
msg.payload={error:'HA action failed; check the actual Hyper state and Node-RED log. Some operations may already have completed.'};
return msg;
