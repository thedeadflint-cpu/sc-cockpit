package main
// Ersatz fuer den Infobereich des Desktops: nimmt das Symbol an, listet das Menue, klickt. Befehle auf stdin: menu | tap | klick TEXT
import ("bufio";"fmt";"os";"strings";"time";"github.com/godbus/dbus/v5")
type W struct{ ch chan string }
func (w W) RegisterStatusNotifierItem(p string, s dbus.Sender) *dbus.Error { w.ch <- string(s); return nil }
type L struct{ ID int32; P map[string]dbus.Variant; C []dbus.Variant }
func main(){
 c,err:=dbus.SessionBus(); if err!=nil{panic(err)}
 w:=W{make(chan string,4)}; c.Export(w,"/StatusNotifierWatcher","org.kde.StatusNotifierWatcher"); c.RequestName("org.kde.StatusNotifierWatcher",0)
 fmt.Println("bereit"); s:=<-w.ch; time.Sleep(700*time.Millisecond); fmt.Println("Symbol angemeldet")
 it:=c.Object(s,"/StatusNotifierItem"); m:=c.Object(s,"/StatusNotifierItem/menu"); go func(){for n:=range w.ch{ it=c.Object(n,"/StatusNotifierItem"); m=c.Object(n,"/StatusNotifierItem/menu"); fmt.Println("Symbol neu angemeldet")}}()
 for _,p:=range []string{"Title","ItemIsMenu","ToolTip"}{ v,e:=it.GetProperty("org.kde.StatusNotifierItem."+p); fmt.Println(p,v,e)}
 if v,e:=it.GetProperty("org.kde.StatusNotifierItem.IconPixmap");e==nil{fmt.Println("Icon",len(fmt.Sprint(v))>1000)}
 menu:=func()map[string]int32{ var rev uint32; var l L; if e:=m.Call("com.canonical.dbusmenu.GetLayout",0,int32(0),int32(-1),[]string{}).Store(&rev,&l);e!=nil{fmt.Println("ERR",e)}
  o:=map[string]int32{}; for _,x:=range l.C{ a:=x.Value().([]interface{}); pr:=a[1].(map[string]dbus.Variant); if t,ok:=pr["label"];ok{ o[t.Value().(string)]=a[0].(int32); fmt.Println(" -",t.Value(),pr["toggle-state"])}}; return o}
 sc:=bufio.NewScanner(os.Stdin); for sc.Scan(){ t:=sc.Text(); switch{ case t=="menu":menu(); case t=="tap": fmt.Println("tap",it.Call("org.kde.StatusNotifierItem.Activate",0,int32(0),int32(0)).Err)
  case strings.HasPrefix(t,"klick "): id,ok:=menu()[t[6:]]; fmt.Println("klick",t[6:],ok, m.Call("com.canonical.dbusmenu.Event",0,id,"clicked",dbus.MakeVariant(""),uint32(0)).Err)}}
}
