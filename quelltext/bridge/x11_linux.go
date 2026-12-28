package main

// Fenster und Monitore über das X-Protokoll. Das gilt auch unter Wayland, solange XWayland läuft:
// das Dashboard-Fenster wird dafür als X-Fenster geöffnet, denn Wayland selbst lässt Programme
// keine Fenster platzieren. Ohne X bleibt alles beim Browser.

import (
	"encoding/binary"
	"io"
	"log"
	"sort"
	"strings"
	"sync"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/randr"
	"github.com/jezek/xgb/xproto"
)

const fensterKlasse = "sc-cockpit"

var xs struct {
	sync.Mutex
	c     *xgb.Conn
	atoms map[string]xproto.Atom
}

func init() { xgb.Logger = log.New(io.Discard, "", 0) }

// mitX führt f mit einer offenen Verbindung aus. Bricht sie ab, wird sie beim nächsten Mal neu aufgebaut.
func mitX(f func(c *xgb.Conn, root xproto.Window) error) bool {
	xs.Lock()
	defer xs.Unlock()
	if xs.c == nil {
		c, err := xgb.NewConn()
		if err != nil {
			return false
		}
		xs.c, xs.atoms = c, map[string]xproto.Atom{}
		if randr.Init(c) != nil {
			c.Close()
			xs.c = nil
			return false
		}
	}
	setup := xproto.Setup(xs.c)
	if setup == nil || len(setup.Roots) == 0 {
		return false
	}
	if err := f(xs.c, setup.DefaultScreen(xs.c).Root); err != nil {
		if _, vomServer := err.(xgb.Error); !vomServer { // Verbindung weg; ein Fehler wie „Fenster gibt es nicht“ ist harmlos
			xs.c.Close()
			xs.c = nil
		}
		return false
	}
	return true
}

func atom(c *xgb.Conn, name string) xproto.Atom {
	if a, ok := xs.atoms[name]; ok {
		return a
	}
	r, err := xproto.InternAtom(c, false, uint16(len(name)), name).Reply()
	if err != nil {
		return 0
	}
	xs.atoms[name] = r.Atom
	return r.Atom
}

func prop(c *xgb.Conn, w xproto.Window, name string) []byte {
	r, err := xproto.GetProperty(c, false, w, atom(c, name), xproto.GetPropertyTypeAny, 0, 1<<16).Reply()
	if err != nil {
		return nil
	}
	return r.Value
}

func prop32(c *xgb.Conn, w xproto.Window, name string) []uint32 {
	b := prop(c, w, name)
	out := make([]uint32, 0, len(b)/4)
	for ; len(b) >= 4; b = b[4:] {
		out = append(out, binary.LittleEndian.Uint32(b))
	}
	return out
}

// sende richtet eine Bitte an den Fenstermanager (EWMH).
func sende(c *xgb.Conn, root, w xproto.Window, art string, d ...uint32) error {
	d = append(d, 0, 0, 0, 0, 0)
	ev := xproto.ClientMessageEvent{Format: 32, Window: w, Type: atom(c, art), Data: xproto.ClientMessageDataUnionData32New(d[:5])}
	return xproto.SendEventChecked(c, false, root, xproto.EventMaskSubstructureRedirect|xproto.EventMaskSubstructureNotify, string(ev.Bytes())).Check()
}

func monitors() []monitor {
	var out []monitor
	mitX(func(c *xgb.Conn, root xproto.Window) error {
		r, err := randr.GetMonitors(c, root, true).Reply()
		if err != nil {
			return err
		}
		for i, m := range r.Monitors {
			q := winRect{int32(m.X), int32(m.Y), int32(m.X) + int32(m.Width), int32(m.Y) + int32(m.Height)}
			out = append(out, monitor{handle: uintptr(i + 1), r: q, work: q, primary: m.Primary, scale: 1})
		}
		return nil
	})
	haupt := false
	for _, m := range out {
		haupt = haupt || m.primary
	}
	if !haupt && len(out) > 0 { // manche Desktops melden unter XWayland keinen Hauptmonitor
		out[0].primary = true
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].r.Left != out[j].r.Left {
			return out[i].r.Left < out[j].r.Left
		}
		return out[i].r.Top < out[j].r.Top
	})
	return out
}

// fenster beschreibt das Dashboard-Fenster.
type fenster struct {
	id                   xproto.Window
	r                    winRect
	voll, max, versteckt bool
}

// dashFenster sucht das App-Fenster des Dashboards: eigene Fensterklasse und genau der Titel „SC Cockpit“.
// Normale Browserfenster haben eine andere Klasse und werden nie angefasst.
func dashFenster() (fenster, bool) {
	var out fenster
	mitX(func(c *xgb.Conn, root xproto.Window) error {
		for _, id := range prop32(c, root, "_NET_CLIENT_LIST") {
			w := xproto.Window(id)
			if !strings.Contains(strings.ToLower(string(prop(c, w, "WM_CLASS"))), fensterKlasse) || string(prop(c, w, "_NET_WM_NAME")) != "SC Cockpit" {
				continue
			}
			g, err := xproto.GetGeometry(c, xproto.Drawable(w)).Reply()
			if err != nil {
				continue
			}
			t, err := xproto.TranslateCoordinates(c, w, root, 0, 0).Reply()
			if err != nil {
				continue
			}
			f := fenster{id: w, r: winRect{int32(t.DstX), int32(t.DstY), int32(t.DstX) + int32(g.Width), int32(t.DstY) + int32(g.Height)}}
			hoch, breit := false, false
			for _, s := range prop32(c, w, "_NET_WM_STATE") {
				switch xproto.Atom(s) {
				case atom(c, "_NET_WM_STATE_FULLSCREEN"):
					f.voll = true
				case atom(c, "_NET_WM_STATE_HIDDEN"):
					f.versteckt = true
				case atom(c, "_NET_WM_STATE_MAXIMIZED_VERT"):
					hoch = true
				case atom(c, "_NET_WM_STATE_MAXIMIZED_HORZ"):
					breit = true
				}
			}
			f.max = hoch && breit
			out = f
			return nil
		}
		return nil
	})
	return out, out.id != 0
}

func vollbild(w xproto.Window, an bool) {
	mitX(func(c *xgb.Conn, root xproto.Window) error {
		v := uint32(0)
		if an {
			v = 1
		}
		return sende(c, root, w, "_NET_WM_STATE", v, uint32(atom(c, "_NET_WM_STATE_FULLSCREEN")), 0, 2)
	})
}

func maximiere(w xproto.Window) {
	mitX(func(c *xgb.Conn, root xproto.Window) error {
		return sende(c, root, w, "_NET_WM_STATE", 1, uint32(atom(c, "_NET_WM_STATE_MAXIMIZED_VERT")), uint32(atom(c, "_NET_WM_STATE_MAXIMIZED_HORZ")), 2)
	})
}

// setzeLage rückt den Inhalt des Fensters auf x, y (statische Schwerkraft: die Fensterleiste zählt nicht mit).
func setzeLage(w xproto.Window, x, y, b, h int) {
	mitX(func(c *xgb.Conn, root xproto.Window) error {
		return sende(c, root, w, "_NET_MOVERESIZE_WINDOW", 10|0xf<<8|2<<12, uint32(int32(x)), uint32(int32(y)), uint32(b), uint32(h))
	})
}

func nachVorn(w xproto.Window) {
	mitX(func(c *xgb.Conn, root xproto.Window) error { return sende(c, root, w, "_NET_ACTIVE_WINDOW", 2) })
}

func schliesse(w xproto.Window) {
	mitX(func(c *xgb.Conn, root xproto.Window) error { return sende(c, root, w, "_NET_CLOSE_WINDOW", 0, 2) })
}

// vordergrund sagt fürs Messprotokoll, welches Fenster vorn ist: das Spiel ("spiel"), das eigene App-Fenster ("cockpit") oder
// etwas anderes ("anderes"). Leer, wenn der Fenstermanager es nicht meldet oder kein X läuft. Das Spiel erkennt man an der
// Prozessnummer oder, wenn es in einem eigenen Namensraum läuft und die Nummern nicht passen, an der Fensterklasse, die Wine
// nach der exe benennt. Was sonst vorn ist, wird weder gemerkt noch aufgeschrieben.
func vordergrund() string {
	art := ""
	spiel := spielPIDKurz()
	mitX(func(c *xgb.Conn, root xproto.Window) error {
		l := prop32(c, root, "_NET_ACTIVE_WINDOW")
		if len(l) == 0 {
			return nil
		}
		art = "anderes"
		if l[0] == 0 { // kein Fenster hat den Fokus, oder eines, das X nicht kennt (Wayland)
			return nil
		}
		w := xproto.Window(l[0])
		klasse := strings.ToLower(string(prop(c, w, "WM_CLASS")))
		if p := prop32(c, w, "_NET_WM_PID"); (spiel != 0 && len(p) > 0 && int(p[0]) == spiel) || strings.Contains(klasse, "starcitizen.exe") {
			art = "spiel"
		} else if strings.Contains(klasse, fensterKlasse) && string(prop(c, w, "_NET_WM_NAME")) == "SC Cockpit" {
			art = "cockpit"
		}
		return nil
	})
	return art
}
