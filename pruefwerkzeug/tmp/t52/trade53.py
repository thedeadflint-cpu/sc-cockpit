"""Trading-Reiter gegen das Test-Spiel: vom Plan über Kauf, Teilverkauf und Bug bis zur Finanzübersicht.
Aufruf: trade53.py klassik|leitstand   (die MFD-Ansicht gibt es seit 5.9.1 nicht mehr; der Leitstand benutzt die Fenster der klassischen Ansicht; vorher FRISCH=1 MOCK=1 up52.sh; handel.json und uex-cache.json legt das Skript selbst an, siehe start())"""
import asyncio, sys, json, time, os, datetime, subprocess, signal
from playwright.async_api import async_playwright
ART = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("klassik", "leitstand") else sys.exit(__doc__); LOG = "/tmp/fakesc4/StarCitizen/LIVE/Game.log"; Q = "11111111-2222-3333-4444-555555555555"
def ctl(d): open('/tmp/mock_ctl.json','w').write(json.dumps(d)); time.sleep(.5)
def cache():
    n=int(time.time()*1000); Z=lambda i,o,s,**k: dict(id=i,id_orbit=o,id_star_system=s,is_available_live=1,**k)
    P=lambda w,t,**k: dict(id_commodity=w,id_terminal=t,date_modified=n//1000-7200,commodity_name={1:"Quartz",3:"Gold"}[w],**k)
    json.dump({"V":2,"PreiseT":n,"StammT":n,"WegeT":n,"Waren":[dict(id=1,uuid=Q,name="Quartz"),dict(id=3,name="Gold")],
     "Terminals":[Z(10,100,1,name="Admin - Port Tressler",space_station_name="Port Tressler",star_system_name="Stanton",planet_name="microTech"),Z(11,101,1,name="TDD - Lorville",city_name="Lorville",star_system_name="Stanton",planet_name="Hurston"),Z(12,200,2,name="Levski",city_name="Levski",star_system_name="Nyx",planet_name="Delamar")],
     "Wege":[dict(id_orbit_origin=100,id_orbit_destination=101,distance=30),dict(id_orbit_origin=100,id_orbit_destination=200,distance=90)],
     "Preise":[P(1,10,price_buy=1000,scu_buy=30,status_buy=5),P(1,11,price_sell=1500,scu_sell=500,status_sell=2),P(1,12,price_sell=1800,scu_sell=10,status_sell=3),P(3,10,price_buy=5000,scu_buy=0,status_buy=1),P(3,11,price_sell=6000,scu_sell=0,status_sell=7)]}, open("/tmp/sc5run/uex-cache.json","w"))
def zeile(s): open(LOG,"a").write("<"+datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")+"> [Notice] "+s+"\n")
def kauf(scu,p): zeile(f"<CEntityComponentCommodityUIProvider::SendCommodityBuyRequest> Sending SShopCommodityBuyRequest - playerId[2] shopId[8] shopName[SCShop_X] kioskId[83] price[{p}.000000] shopPricePerCentiSCU[10.0] resourceGUID[{Q}] autoLoading[1] quantity[{scu*100}.000000 cSCU] Cargo Box Data: boxSize[8.000000] | unitAmount[15] [Shops][UI]")
def verkauf(scu,p): zeile(f"<CEntityComponentCommodityUIProvider::SendCommoditySellRequest> Sending SShopCommoditySellRequest - playerId[2] shopId[9] shopName[SCShop_Y] kioskId[84] amount[{p}.000000] resourceGUID[{Q}] autoLoading[1] quantity[{scu}] transactionMode[ResourceContainer] Cargo Box Data:  [boxSize[8] | unitAmount[15]] [Shops][UI]")
def start():
    import shutil; B='/tmp/Game.log.basis'  # Protokoll ohne Handel, beim ersten Lauf gesichert
    shutil.copy(*((B,LOG) if os.path.exists(B) else (LOG,B)))
    pid=open('/tmp/sc5.pid').read().strip()
    try: os.kill(int(pid),signal.SIGTERM); time.sleep(1.2)
    except ProcessLookupError: pass
    for f in ("handel.json","profile.json"):
        if os.path.exists("/tmp/sc5run/"+f): os.remove("/tmp/sc5run/"+f)
    cache(); p=subprocess.Popen(["/tmp/sc5bin/sc-cockpit","-ordner","/tmp/sc5run","-kein-fenster"],stdout=open("/tmp/sc5run/out.txt","w"),stderr=subprocess.STDOUT,start_new_session=True); open('/tmp/sc5.pid','w').write(str(p.pid)); time.sleep(1.5)
ok=bad=0
def check(n,c,i=""):
    global ok,bad
    if c: ok+=1
    else: bad+=1
    print(("  ok     " if c else "  FEHLER ")+n+("" if c else "  "+str(i)[:400]),flush=True)
async def main():
    ctl({"foot":False,"landed":False,"cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black","loc":["Stanton","microTech","Port Tressler"],"bal":1000000}); start()
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-proxy-server"]); errs=[]
        g=await b.new_page(viewport={"width":1080,"height":1920}); g.set_default_timeout(6000); g.on("pageerror",lambda e:errs.append(str(e)[:300]))
        async def auf():
            await g.goto("http://127.0.0.1:8942/"+("?mfd" if ART=="mfd" else ART)); await g.wait_for_timeout(2500)
            await g.evaluate("ST.pin='TRADING';setMode('TRADING')" if ART=="mfd" else "document.querySelector('.mt[data-v=trade]').click()")
        await auf()
        async def warte(js,t=40):
            e=time.time()+t
            while time.time()<e:
                try:
                    if await g.evaluate(js): return True
                except Exception as x: errs.append(str(x)[:100])
                await g.wait_for_timeout(300)
            return False
        text=lambda i: g.evaluate("(i)=>"+("MFDS[i].el.textContent" if ART=="mfd" else "document.getElementById(['trpB','trlB','trfB'][i]).textContent"),i)
        async def tipp(i,sel): await g.evaluate("([i,s])=>{const r="+("MFDS[i].el" if ART=="mfd" else "document.getElementById(['trpB','trlB','trfB'][i])")+".querySelector(s); if(!r) throw new Error('fehlt '+s); }",[i,sel]); await (await g.evaluate_handle("([i,s])=>"+("MFDS[i].el" if ART=="mfd" else "document.getElementById(['trpB','trlB','trfB'][i])")+".querySelector(s)",[i,sel])).as_element().click()
        z=lambda m,k: m if ART=="mfd" else k
        dlg=lambda s: g.locator("#hdlg "+s)
        check("Schiff vorgewählt, Route da", await warte("HD.r&&HD.r.routen.length==1&&HD.schiff()=='DRAK_Cutlass_Black'"), await g.evaluate("JSON.stringify(HD.r)"))
        t=await text(0); check("Route: Einkauf, Verkauf, Investition, Gewinn", all(x in t for x in ["Quartz","Lorville","1.000","1.500","30.000","+15.000","Port Tressler"]), t)
        await tipp(0,z('[data-f="zeile"]','[data-tr="route"]')); check("Dialog offen", await dlg("[data-t=ok]").is_visible())
        await g.screenshot(path=f"/tmp/bild/d_{ART}_route.png")
        await dlg("[data-t=ok]").click(); check("Plan gespeichert", await warte("HD.z.vorgaenge.length==1&&HD.z.vorgaenge[0].status=='geplant'&&!document.getElementById('hdlg').open"))
        kauf(30,30000); ctl({"bal":970000}); check("Kauf füllt den Plan", await warte("HD.z.vorgaenge.length==1&&HD.z.vorgaenge[0].status=='offen'&&HD.z.vorgaenge[0].kosten==30000"), await g.evaluate("JSON.stringify(HD.z.vorgaenge)"))
        check("gebundenes Kapital, Netto 0", await warte("HD.z.summe.geb==30000&&HD.z.summe.netto==0&&HD.z.stand==970000",15), await g.evaluate("JSON.stringify([HD.z.summe,HD.z.stand,HD.z.buchungen])"))
        check("Verkaufsorte für die Fracht an Bord", await warte("HD.r.fracht.length==1&&HD.r.fracht[0].ziele[0].nach=='Lorville'"), await g.evaluate("JSON.stringify(HD.r.fracht)"))
        ctl({"loc":["Stanton","Hurston","Lorville"]}); await g.wait_for_timeout(1500); verkauf(20,31000); ctl({"bal":1001000})
        check("Teilverkauf", await warte("HD.z.vorgaenge[0].status=='teilweise'&&HD.z.vorgaenge[0].rest==10&&HD.z.vorgaenge[0].gewinn==11000"), await g.evaluate("JSON.stringify(HD.z.vorgaenge)"))
        t=await text(1); check("Log zeigt Ort, Erlös, Status", "Lorville" in t and "Teilweise verkauft" in t and "+11.000" in t, t)
        await tipp(1,z('[data-f="bug"]','[data-tr="bug"]')); await g.screenshot(path=f"/tmp/bild/d_{ART}_bug.png"); await dlg("[data-t=ok]").click()
        check("Bug-Knopf bucht aus", await warte("HD.z.vorgaenge[0].rest==0&&HD.z.vorgaenge[0].verlust==10000&&HD.z.vorgaenge[0].gewinn==1000&&HD.z.summe.netto==1000"), await g.evaluate("JSON.stringify([HD.z.vorgaenge,HD.z.summe])"))
        ctl({"bal":998500}); check("unbekannte Ausgabe", await warte("HD.z.buchungen[0].kat=='sonst'&&HD.z.summe.unklar==1&&HD.z.buchungen[0].betrag==-2500"), await g.evaluate("JSON.stringify(HD.z.buchungen)"))
        check("zwei Handelsbuchungen", await g.evaluate("HD.z.buchungen.length==3&&HD.z.buchungen.filter(x=>x.kat=='handel').length==2"))
        await tipp(2,z('[data-f="zeile"]','[data-tr="buch"]')); await dlg("[name=kat]").select_option("reparatur"); await dlg("[name=zweck]").fill("Rumpf <b>"); await dlg("[data-t=ok]").click()
        check("Kategorie zugeordnet", await warte("HD.z.buchungen[0].kat=='reparatur'&&HD.z.buchungen[0].zweck=='Rumpf <b>'")); t=await text(2); check("Finanzen zeigt Kontostand, Netto, Text sicher", all(x in t for x in ["998.500","−1.500","Rumpf <b>"]), t)
        await g.screenshot(path=f"/tmp/bild/e_{ART}.png")
        await g.evaluate("HD.auswertung()"); await g.screenshot(path=f"/tmp/bild/d_{ART}_auswertung.png"); check("Auswertung", "Reparatur und Treibstoff" in await dlg(".hb").inner_text()); await dlg("[data-zu]").click()
        await g.evaluate("HD.kauf()"); await dlg("[name=ware]").fill("Gold"); await dlg("[name=scu]").fill("2,5"); await dlg("[name=preis]").fill("12.500"); await dlg("[data-t=ok]").click()
        check("Einkauf von Hand", await warte("HD.z.vorgaenge.some(v=>v.ware=='Gold'&&v.scu==2.5&&v.kosten==12500)"), await g.evaluate("JSON.stringify(HD.z.vorgaenge)"))
        await g.evaluate("HD.verkauf(HD.z.vorgaenge.find(v=>v.ware=='Gold'))"); await dlg("[name=scu]").fill("9"); await dlg("[name=erloes]").fill("1"); await dlg("[data-t=ok]").click(); await g.wait_for_timeout(500)
        check("zu viel verkauft wird abgelehnt", await dlg(".he").inner_text()=="So viel Fracht ist nicht mehr offen.", await dlg(".he").inner_text()); await dlg("[name=erloes]").fill("abc"); await dlg("[data-t=ok]").click(); check("Text statt Zahl", "nur Zahlen" in await dlg(".he").inner_text()); await dlg("[data-zu]").click()
        ctl({"loc":["Stanton","microTech","Port Tressler"]}); await g.wait_for_timeout(1500)
        await g.evaluate("HD.filter()"); await g.screenshot(path=f"/tmp/bild/d_{ART}_filter.png"); await dlg("[name=budget]").fill("5.000"); await dlg("[name=lager]").check(); await dlg("[name=bedarf]").check(); await dlg("[name=sort]").select_option("rendite"); await dlg("[data-t=ok]").click()
        check("Filter: Budget und Bestand egal", await warte("HD.r.routen.length>=1&&HD.r.routen[0].nach=='Levski'&&HD.r.routen[0].scu==5&&HD.r.routen[0].grenze=='geld'",10), await g.evaluate("JSON.stringify(HD.r.routen)"))
        await g.wait_for_timeout(800); await g.goto("about:blank"); await auf(); check("Filter überlebt Neuladen", await warte("HD.f.budget==5000&&HD.f.sort=='rendite'",5))
        m=open("/tmp/mock3.pid").read().strip(); os.kill(int(m),signal.SIGTERM); await g.wait_for_timeout(7000)
        t=await text(1); check("läuft ohne Spiel weiter", "Quartz" in t, t); await g.screenshot(path=f"/tmp/bild/o_{ART}.png")
        await g.evaluate("HD.vorgang(HD.z.vorgaenge.find(v=>v.ware=='Gold'))"); await dlg("[data-t=weg]").click(); check("Löschen fragt nach", await g.evaluate("HD.z.vorgaenge.some(v=>v.ware=='Gold')") and "Wirklich" in await dlg("[data-t=weg]").inner_text()); await dlg("[data-t=weg]").click(); check("gelöscht", await warte("!HD.z.vorgaenge.some(v=>v.ware=='Gold')",8))
        check("keine Skriptfehler", not errs, errs); await b.close()
    print(f"{ok} ok, {bad} Fehler")
asyncio.run(main())
