import pickle, json, random, pandas as pd, numpy as np
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import train_test_split
random.seed(7)
CAT,FEST,cl,lin=pickle.load(open('sim/sim.pkl','rb'))
df=pd.DataFrame(lin)
# --- K-Means ---
k=pd.read_csv('km/clientes_kmeans.csv'); seg=pd.read_csv('km/clientes_segmentados.csv')
F=['recencia','frecuencia','gasto_total','servicios_distintos']
sc=StandardScaler().fit(k[F]); km=KMeans(n_clusters=4,n_init=10,random_state=42).fit(sc.transform(k[F]))
mapa=dict(zip(seg.grupo,seg.segmento)); assert (km.labels_==seg.grupo.values).all()
# --- Logística ---
r=pd.read_csv('m34/recompra.csv'); e=r.dropna(subset=['volvio_60d']); X=e[['rec_a','frec_a','gasto_a','serv_a','trat_a']]; y=e.volvio_60d.astype(int)
Xtr,Xte,ytr,yte=train_test_split(X,y,test_size=.3,stratify=y,random_state=42)
pl=make_pipeline(StandardScaler(),LogisticRegression(class_weight='balanced',max_iter=1000)).fit(Xtr,ytr)
s2,lg=pl.steps[0][1],pl.steps[1][1]
# --- Demanda ---
at=df[df.Estado=='Atendida']; citas_m=at.groupby(at['Fecha'].astype(str).str[:7])['ID cita'].nunique()
m=citas_m[citas_m.index<='2026-10']; mm=pd.DataFrame({'mes':m.index,'citas':m.values}); mn=mm.mes.str[5:].astype(int)
mm['t']=range(1,len(mm)+1); mm['dic']=(mn==12).astype(int); mm['fiesta']=mn.isin([5,7]).astype(int)
lr=LinearRegression().fit(mm[['t','dic','fiesta']],mm.citas)
modelo={'kmeans':{'variables':F,'media':sc.mean_.round(4).tolist(),'escala':sc.scale_.round(4).tolist(),
  'centroides':km.cluster_centers_.round(4).tolist(),'segmentos':[mapa[i] for i in range(4)],'fecha_ref':'2026-11-25','silueta':0.36},
 'recompra':{'variables':['recencia','frecuencia','gasto_total','servicios_distintos','tratamiento_activo'],'media':s2.mean_.round(4).tolist(),'escala':s2.scale_.round(4).tolist(),
  'coef':lg.coef_[0].round(4).tolist(),'intercepto':round(float(lg.intercept_[0]),4),'cortes':[0.3,0.6],'metricas':{'accuracy':0.75,'precision':0.55,'recall':0.91,'f1':0.69,'auc':0.84}},
 'demanda':{'intercepto':round(lr.intercept_,2),'t':round(lr.coef_[0],3),'diciembre':round(lr.coef_[1],2),'fiesta':round(lr.coef_[2],2),'mes_t1':'2025-01','r2':0.59,'mae':6.3}}
print(modelo['demanda'], modelo['kmeans']['segmentos'])
json.dump(modelo,open('app/datos/modelo.json','w'),ensure_ascii=False)
# --- Semilla ---
NF=['María','Rosa','Carmen','Lucía','Ana','Julia','Rocío','Milagros','Sofía','Valeria','Camila','Diana','Patricia','Gloria','Elena','Teresa','Flor','Pilar','Andrea','Fiorella','Karina','Yesenia','Marisol','Jessica','Nataly','Ximena','Brenda','Luz','Norma','Silvia']
NM=['José','Luis','Carlos','Juan','Jorge','Miguel','Víctor','Pedro','Raúl','César','Manuel','Jesús','Alberto','Hugo','Diego','Renzo','Bruno','Ángel','Óscar','Fernando']
AP=['Quispe','Flores','Rojas','García','Huamán','Torres','Ramos','Mendoza','Chávez','Vargas','Castillo','Díaz','Salazar','Herrera','Yataco','Tasayco','Cárdenas','Napán','Huaranga','Pachas','Avalos','Matías','Romero','Ccori','Bendezú','Arias','Soto','Campos','Medina','Peña']
EDAD={'Adolescente':(13,17)}
clientes=[]; usados=set()
for cid,c in cl.items():
    if cid not in set(df.Cliente): continue
    sexo='Femenino' if c['sexo']=='F' else 'Masculino'
    g=c['edad']; lo,hi=(13,17) if 'Adolesc' in g else (18,29) if '18-29' in g else (60,82) if '60+' in g else (18,59) if '18-59' in g else (30,59)
    edad=random.randint(lo,hi); nac=f"{2026-edad}-{random.randint(1,12):02d}-{random.randint(1,28):02d}"
    while True:
        cel='9'+''.join(random.choice('0123456789') for _ in range(8))
        if cel not in usados: usados.add(cel); break
    clientes.append({'id':cid,'nombre':random.choice(NF if sexo=='Femenino' else NM),'apellidos':random.choice(AP)+' '+random.choice(AP),'celular':cel,
      'sexo':sexo,'grupo_edad':g,'nacimiento':nac,'distrito':random.choices(['San Vicente de Cañete','Imperial','Nuevo Imperial','San Luis','Cerro Azul','Quilmaná'],[55,20,8,8,4,5])[0],
      'acepta_whatsapp':random.random()<.9,'creado':str(c['primera'])})
citas=[]
for cid,g in df.groupby('ID cita',sort=False):
    f=g.iloc[0]
    citas.append([cid,str(f.Fecha),str(f['Hora inicio'])[:5],f.Cliente,f.Estado,f['Tipo de visita'],f['Ocasión'],f['Promoción'] or '',
       [[s['Código servicio'],int(s['Precio lista (S/)']),int(s['Descuento (S/)']),int(s['Monto pagado (S/)'])] for _,s in g.iterrows()], f['Reprogramada desde'] or ''])
inv=json.load(open('inv/inv.json'))
inventario=[{'codigo':str(a),'producto':b,'categoria':c,'precio':d,'stock':e,'minimo':f2,'estado':g} for a,b,c,d,e,f2,g in inv]
json.dump({'generado':'2026-11-25','clientes':clientes,'citas':citas,'inventario':inventario},open('app/datos/semilla.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(clientes),len(citas),len(inventario))
# --- Citas programadas (próximos días) y solicitudes pendientes de demostración ---
import datetime as dt
d=json.load(open('app/datos/semilla.json'))
ult={}
for c in d['citas']:
    if c[4]=='Atendida': ult.setdefault(c[3],[]).append(c)
activos=[k for k,v in ult.items() if v[-1][1]>='2026-08-01']
random.shuffle(activos); n=2965; prog=[]
dia=dt.date(2026,11,27); i=0
while dia<=dt.date(2026,12,5):
    if dia.weekday()!=6:
        horas=sorted(random.sample(['10:30','11:30','14:00','15:00','16:00','16:30','17:30','18:00','19:00','19:30','20:00'],random.randint(5,8)))
        for h in horas:
            cid=activos[i%len(activos)]; i+=1; base=ult[cid][-1]
            servs=[[s[0],s[1],0,s[1]] for s in base[8]]
            prog.append([f'CT{n:05d}',str(dia),h,cid,'Programada',base[5] if base[5]!='Nueva' else 'Recurrente','Normal','',servs,'']); n+=1
    dia+=dt.timedelta(days=1)
d['citas']+=prog
cmap={c['id']:c for c in d['clientes']}
sol=[]
for j,(cid,cod,f,h) in enumerate([(activos[-1],'MAQ-04','2026-12-12','16:00'),(activos[-2],'POD-01','2026-12-01','18:00'),(activos[-3],'MAN-02','2026-12-03','17:00')]):
    c=cmap[cid]; sol.append({'id':f'S{j+1:04d}','nombre':c['nombre'],'celular':c['celular'],'servicio':cod,'fecha':f,'hora':h,'nota':'','promocion':'','estado':'Pendiente','creado':'2026-11-26T19:%02d:00'%(10+j*7)})
sol.append({'id':'S0004','nombre':'Daniela','celular':'912345678','servicio':'FAC-02','fecha':'2026-12-02','hora':'15:00','nota':'Primera vez','promocion':'Bienvenida: 10 % en tu primera cita','estado':'Pendiente','creado':'2026-11-27T09:05:00'})
d['solicitudes']=sol
json.dump(d,open('app/datos/semilla.json','w'),ensure_ascii=False,separators=(',',':'))
print('programadas',len(prog),'solicitudes',len(sol))
