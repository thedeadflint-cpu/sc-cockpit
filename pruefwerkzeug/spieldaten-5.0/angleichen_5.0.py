"""5.0-Tabellen: Original-Generator + Angleichung an die Rechenweise des bisherigen Datensatzes."""
import json,itertools,sys,re
# Aufruf: python angleichen_5.0.py <Rohdaten> <Tabellen>
# <Rohdaten>/{wiki4103,az4103,az50}/ mit ships.json und ship-items.json aus den drei Git-Staenden (siehe LIESMICH.md)
# <Tabellen>/{wiki4103,az4103,az50}/ mit den Ausgaben von daten_bauen.py; Ergebnis: <Tabellen>/final_schiffe.json
R=sys.argv[1]+"/";T=sys.argv[2]+"/"
S={k:{s["ClassName"].lower():s for s in json.load(open(f"{R}{k}/ships.json"))} for k in("wiki4103","az4103","az50")}
I={k:{(i.get("stdItem")or{}).get("ClassName","").lower():i["stdItem"] for i in json.load(open(f"{R}{k}/ship-items.json")) if i.get("stdItem")} for k in("wiki4103","az4103","az50")}
def val(k,c):
    w=I[k].get(c.lower(),{}).get("Weapon")or{}; d=w.get("Damage")
    if d: return float(d.get("DpsTotal") or d.get("Burst") or 0),float(d.get("AlphaTotal")or 0),"d"
    m=w.get("Modes")or[]
    return max([float(x.get("Dps")or 0) for x in m]or[0]),max([float(x.get("Alpha")or 0) for x in m]or[0]),"beam"
def guns(s):
    out={}
    def rec(ps,top):
        for p in ps or[]:
            h=top or (p.get("HardpointName"),p.get("Type")or"")
            if (p.get("Type")or"").startswith("WeaponGun"): out.setdefault(h,[]).append(p["ClassName"])
            rec(p.get("Loadout"),h)
    rec(s.get("Loadout"),None); return out
P=lambda s,f:float((s.get("Weaponry")or{}).get(f)or 0)
tot=lambda k,cl,beam:tuple(sum(val(k,c)[i] for c in cl if beam or val(k,c)[2]=="d") for i in(0,1))
rules={}
for c,s in S["wiki4103"].items():
    a=S["az4103"][c]; dd,da=P(a,"PilotDps")-P(s,"PilotDps"),P(a,"PilotAlpha")-P(s,"PilotAlpha")
    if abs(dd)<=1 and abs(da)<=1: continue
    g=guns(a); beams=[x for h in g for x in g[h] if val("az4103",x)[2]=="beam"]
    # Beamwaffen zaehlt nur die neue Methode
    bd=sum(val("az4103",x)[0] for h in g if not h[1].startswith("TurretBase") for x in g[h] if val("az4103",x)[2]=="beam")
    found=[]
    hs=[h for h in g if not h[1].startswith("TurretBase") and tot("az4103",g[h],False)[0]>0]
    # gleichwertige Ports zusammenfassen und nur Anzahlen durchgehen; bei gleichen Werten ist die Portwahl fuer die Summe egal
    grp={}
    for h in hs: grp.setdefault((tot("az4103",g[h],False),tuple(sorted(g[h]))),[]).append(h)
    grp=list(grp.items())
    for use in((0,bd) if bd else (0,)):
        for cnt in itertools.product(*[range(len(v)+1) for _,v in grp]):
            d=sum(n*k[0][0] for n,(k,_) in zip(cnt,grp)); al=sum(n*k[0][1] for n,(k,_) in zip(cnt,grp))
            if abs(d-use-dd)<1.5 and abs(al-da)<1.5: found.append((tuple(h for n,(_,v) in zip(cnt,grp) for h in v[:n]),bool(use)))
        if found: break
    if c=="vncl_mauler": # Beam steht im alten Loadout nicht als WeaponGun; der Datensatz zaehlt genau diese Waffe
        assert not found and abs(dd+val("az4103","VNCL_Gen2_TachyonBeam_S10")[0])<1.5 and da==0; found=[((),"mauler")]
    rules[c]=found
amb={c:len(f) for c,f in rules.items() if len(f)!=1}
print("Schiffe mit Methodenunterschied",len(rules),"| nicht eindeutig/ohne Loesung:",amb)
for c in amb: print("   ",c,[(tuple(h[0] for h in s),b) for s,b in rules[c]][:4])
base={"aegs_tiburon_collector_military":"aegs_tiburon","anvl_auxilia":"*","grin_mfc":"grin_mtc","rsi_ursa_rover_survey":"rsi_ursa_rover","misc_starfarer_boarded_001":"misc_starfarer","misc_starfarer_boarded_002":"misc_starfarer","misc_starlite_collector_industrial":"misc_starlite"}
def adj(k,c,rule):
    s=S[k][c]; g=guns(s); sub,beam=rule
    names={h[0] for h in sub}; miss=names-{h[0] for h in g}
    d,a=tot(k,[x for h in g if h[0] in names for x in g[h]],False)
    if beam=="mauler": return val(k,"VNCL_Gen2_TachyonBeam_S10")[0],P(s,"PilotAlpha"),miss
    b=sum(val(k,x)[0] for h in g if beam=="alle" or not h[1].startswith("TurretBase") for x in g[h] if val(k,x)[2]=="beam") if beam else 0
    return P(s,"PilotDps")-d+b, P(s,"PilotAlpha")-a, miss
rnd=lambda v:int(round(max(v,0)))
# Gegenprobe an 4.10.3
W=json.load(open(T+"wiki4103/schiffe.json"))["d"]; n=0
for c,f in rules.items():
    d,a,m=adj("az4103",c,f[0]); n+=abs(d-W[c]["dps"])<=2 and abs(a-W[c]["alpha"])<=2
print("Gegenprobe 4.10.3: Regel trifft Original bei",n,"von",len(rules))
D=json.load(open(T+"az50/schiffe.json")); d5=D["d"]; log=[]
for c in d5:
    f=rules.get(c)
    if c in base: f=[((("hardpoint_turret","") ,),False)] if base[c]=="*" else rules[base[c]]
    if f:
        d,a,m=adj("az50",c,f[0]); 
        if m: print("FEHLENDER PORT",c,m)
        log.append((c,d5[c]["dps"],rnd(d),d5[c]["alpha"],rnd(a))); d5[c]["dps"],d5[c]["alpha"]=rnd(d),rnd(a)
print("DPS angeglichen:",len(log)); print([l for l in log if l[0] in("aegs_tiburon","anvl_arrow","anvl_auxilia","grin_mfc","vncl_mauler","misc_starfarer_boarded_001","anvl_hornet_f7a_mk2")])
gi=I["az50"]["cnou_nomad_cargogrid_main"]["InventoryContainer"]["SCU"]; print("Nomad-Raster 5.0",gi); d5["cnou_nomad_teach"]["cargo"]=int(gi)
for f in("scm","boost","max","pyr"):
    assert T and json.load(open(T+"az4103/schiffe.json"))["d"]["rsi_scorpius_stealth"][f]==d5["rsi_scorpius_stealth"][f]
    d5["rsi_scorpius_stealth"][f]=W["rsi_scorpius_stealth"][f]
print("MPUV", {k:(W["argo_mpuv"][k],d5["argo_mpuv"][k]) for k in("scm","boost","max","pyr","mass")})
json.dump(D,open(T+"final_schiffe.json","w"),ensure_ascii=False,separators=(",",":"))
json.dump(log,open(T+"log.json","w"))
