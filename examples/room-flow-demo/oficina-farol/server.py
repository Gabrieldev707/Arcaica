"""Oficina Farol: local MCP stdio example, Python standard library only."""
import json,math,os,sys,time
from pathlib import Path

# MCP uses UTF-8 independently of the Windows console code page.
sys.stdin.reconfigure(encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")

def record(event,**data):
 path=os.environ.get('ARCADIA_DEMO_LOG')
 if path:
  with Path(path).open('a',encoding='utf-8')as stream:stream.write(json.dumps({'event':event,**data},ensure_ascii=False)+'\n')

tools=[
 {'name':'analisar_amostra','description':'Calcula quantidade, soma e média de até 100 números.','inputSchema':{'type':'object','properties':{'valores':{'type':'array','items':{'type':'number'},'minItems':1,'maxItems':100}},'required':['valores'],'additionalProperties':False}},
 {'name':'falha_controlada','description':'Devolve um erro de demonstração, sem alterar arquivos.','inputSchema':{'type':'object','properties':{},'additionalProperties':False}},
 {'name':'aguardar','description':'Espera até 20 segundos para testar acompanhamento e cancelamento.','inputSchema':{'type':'object','properties':{'segundos':{'type':'number','minimum':0,'maximum':20}},'required':['segundos'],'additionalProperties':False}},
]
record('start',pid=os.getpid())
for line in sys.stdin:
 if len(line)>65536:break
 try:
  message=json.loads(line)
  if 'id'not in message:continue
  method=message.get('method');identifier=message['id']
  if method=='initialize':result={'protocolVersion':message.get('params',{}).get('protocolVersion','2024-11-05'),'capabilities':{'tools':{}},'serverInfo':{'name':'oficina-farol','version':'1.0.0'}}
  elif method=='tools/list':result={'tools':tools}
  elif method=='tools/call':
   name=message['params']['name'];args=message['params'].get('arguments',{});record('call',tool=name)
   try:
    if not isinstance(args,dict):raise ValueError('A entrada deve ser um objeto.')
    if name=='analisar_amostra':
     values=args.get('valores');
     if set(args)!={'valores'}or not isinstance(values,list)or not 1<=len(values)<=100 or any(isinstance(v,bool)or not isinstance(v,(int,float))or not math.isfinite(v)or abs(v)>1e12 for v in values):raise ValueError('Informe de 1 a 100 números finitos com magnitude até 1e12 em valores.')
     total=sum(values);output={'quantidade':len(values),'soma':total,'media':total/len(values),'minimo':min(values),'maximo':max(values)}
    elif name=='aguardar':
     seconds=args.get('segundos')
     if set(args)!={'segundos'}or isinstance(seconds,bool)or not isinstance(seconds,(int,float))or not math.isfinite(seconds)or not 0<=seconds<=20:raise ValueError('segundos deve estar entre 0 e 20.')
     time.sleep(seconds);output={'aguardouSegundos':seconds}
    elif name=='falha_controlada':raise ValueError('Falha controlada da Oficina Farol.')
    else:raise ValueError('Ferramenta desconhecida.')
    result={'content':[{'type':'text','text':json.dumps(output,ensure_ascii=False,allow_nan=False)}],'isError':False};record('result',tool=name)
   except (ValueError,TypeError,OverflowError)as error:result={'content':[{'type':'text','text':str(error)}],'isError':True};record('error',tool=name)
  else:
   print(json.dumps({'jsonrpc':'2.0','id':identifier,'error':{'code':-32601,'message':'Método desconhecido'}}),flush=True);continue
  print(json.dumps({'jsonrpc':'2.0','id':identifier,'result':result},ensure_ascii=False,allow_nan=False),flush=True)
 except (ValueError,TypeError,KeyError):
  print(json.dumps({'jsonrpc':'2.0','id':None,'error':{'code':-32600,'message':'Pedido inválido'}}),flush=True)
