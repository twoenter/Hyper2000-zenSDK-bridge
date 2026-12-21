"""Generate the single importable Node-RED flow. Python stdlib only."""
from pathlib import Path
import json
R=Path(__file__).resolve().parent
P='hyper_zen_'
T=P+'tab'
def node(key,typ,x,y,**kwargs):return dict(id=P+key,type=typ,z=T,x=x,y=y,**kwargs)
def fn(key,title,x,y,source,outputs,wires):
 return node(key,'function',x,y,name=title,func=source,outputs=outputs,timeout=0,noerr=0,initialize='',finalize='',libs=[],wires=[[P+i for i in branch] for branch in wires])
def src(name):return (R/'src'/name).read_text()
common=src('common.js')
server=dict(id=P+'ha',type='server',name='Home Assistant',version=6,addon=True,rejectUnauthorizedCerts=True,ha_boolean=['y','yes','true','on','home','open'],connectionDelay=True,cacheJson=True,heartbeat=False,heartbeatInterval='30',enableGlobalContextStore=True)
ns=[dict(id=T,type='tab',label='Hyper2000 → zenSDK',disabled=False,info='Flow version 0.4.0. Direct Zendure-HA proxy. Edit the Configuration node. See nodered/README.md for installation and HTTP routing.',env=[]),
 node('get','http in',130,80,name='GET /properties/report',url='/properties/report',method='get',upload=False,swaggerDoc='',wires=[[P+'config']]),
 node('post','http in',130,180,name='POST /properties/write',url='/properties/write',method='post',upload=False,swaggerDoc='',wires=[[P+'config']]),
 fn('config','Configuration — edit here',390,130,src('config.js'),1,[['route']]),
 node('route','switch',640,130,name='GET / POST',property='req.method',propertyType='msg',rules=[dict(t='eq',v='GET',vt='str'),dict(t='eq',v='POST',vt='str')],checkall='false',repair=False,outputs=2,wires=[[P+'report'],[P+'write']]),
 fn('report','Build SolarFlow report from Hyper entities',900,70,common+'\n'+src('report.js'),1,[['response']]),
 fn('write','Validate and translate write request',880,200,common+'\n'+src('write.js'),2,[['next'],['response']]),
 fn('next','Next HA action / complete',1130,200,src('next.js'),2,[['action'],['response']]),
 node('action','api-call-service',1140,320,name='Control existing Hyper entity',server=P+'ha',version=7,debugenabled=False,action='number.set_value',floorId=[],areaId=[],deviceId=[],entityId=[],labelId=[],data='{}',dataType='json',mergeContext='',mustacheAltTags=False,outputProperties=[],queue='none',blockInputOverrides=False,domain='number',service='set_value',wires=[[P+'next']]),
 node('catch','catch',850,430,name='HA action error',scope=[P+'action'],uncaught=False,wires=[[P+'failure']]),
 fn('failure','Return HTTP error',1130,430,src('failure.js'),1,[['response']]),
 node('response','http response',1440,130,name='zenSDK JSON response',statusCode='',headers={},wires=[]),
 server]
(R/'hyper2000-zensdk-flow.json').write_text(json.dumps(ns,indent=2,ensure_ascii=False)+'\n')
if __name__=='__main__':print('Built hyper2000-zensdk-flow.json')
