package main

import (
	"encoding/binary"
	"fmt"
	"os"
	"os/exec"
	"testing"
	"time"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/xproto"
)

// Welches Fenster vorn ist, an einem X-Server ohne Bildschirm (Xvfb). Fehlt Xvfb, entfällt der Test.
func TestVordergrundLinux(t *testing.T) {
	xvfb, err := exec.LookPath("Xvfb")
	if err != nil {
		t.Skip("Xvfb fehlt")
	}
	nr := fmt.Sprintf(":%d", 200+os.Getpid()%700)
	cmd := exec.Command(xvfb, nr, "-screen", "0", "800x600x24", "-nolisten", "tcp")
	if err := cmd.Start(); err != nil {
		t.Skip("Xvfb startet nicht: ", err)
	}
	defer func() { cmd.Process.Kill(); cmd.Wait() }()
	t.Setenv("DISPLAY", nr)
	zu := func() {
		xs.Lock()
		if xs.c != nil {
			xs.c.Close()
			xs.c = nil
		}
		xs.Unlock()
	}
	zu()
	defer zu()
	var c *xgb.Conn
	for i := 0; i < 50 && c == nil; i++ {
		time.Sleep(100 * time.Millisecond)
		c, _ = xgb.NewConn()
	}
	if c == nil {
		t.Skip("keine Verbindung zu Xvfb")
	}
	defer c.Close()
	root := xproto.Setup(c).DefaultScreen(c).Root
	at := func(name string) xproto.Atom {
		r, err := xproto.InternAtom(c, false, uint16(len(name)), name).Reply()
		if err != nil {
			t.Fatal(err)
		}
		return r.Atom
	}
	setze32 := func(w xproto.Window, name string, typ xproto.Atom, v uint32) {
		b := make([]byte, 4)
		binary.LittleEndian.PutUint32(b, v)
		if err := xproto.ChangePropertyChecked(c, xproto.PropModeReplace, w, at(name), typ, 32, 1, b).Check(); err != nil {
			t.Fatal(err)
		}
	}
	setzeText := func(w xproto.Window, name string, typ xproto.Atom, s string) {
		if err := xproto.ChangePropertyChecked(c, xproto.PropModeReplace, w, at(name), typ, 8, uint32(len(s)), []byte(s)).Check(); err != nil {
			t.Fatal(err)
		}
	}
	fenster := func(klasse, titel string, pid uint32) xproto.Window {
		w, _ := xproto.NewWindowId(c)
		if err := xproto.CreateWindowChecked(c, 0, w, root, 0, 0, 100, 100, 0, xproto.WindowClassInputOutput, 0, 0, nil).Check(); err != nil {
			t.Fatal(err)
		}
		setzeText(w, "WM_CLASS", xproto.AtomString, klasse+"\x00"+klasse+"\x00")
		setzeText(w, "_NET_WM_NAME", at("UTF8_STRING"), titel)
		if pid != 0 {
			setze32(w, "_NET_WM_PID", xproto.AtomCardinal, pid)
		}
		return w
	}
	spielNr.Lock()
	spielNr.pid, spielNr.zeit = 4711, time.Now().Add(time.Hour) // steht fest: Hier läuft kein Spiel
	spielNr.Unlock()
	defer func() {
		spielNr.Lock()
		spielNr.pid, spielNr.zeit = 0, time.Time{}
		spielNr.Unlock()
	}()

	pruefe(t, "Fenstermanager meldet nichts", vordergrund(), "")
	setze32(root, "_NET_ACTIVE_WINDOW", xproto.AtomWindow, 0)
	pruefe(t, "kein Fenster vorn", vordergrund(), "anderes")
	for _, f := range []struct {
		was, klasse, titel string
		pid                uint32
		soll               string
	}{
		{"Spiel nach Prozessnummer", "irgendwas", "Star Citizen", 4711, "spiel"},
		{"Spiel nach Fensterklasse (andere Nummer im eigenen Namensraum)", "starcitizen.exe", "Star Citizen", 12, "spiel"},
		{"eigenes App-Fenster", fensterKlasse, "SC Cockpit", 99, "cockpit"},
		{"Browserfenster mit dem Cockpit als Reiter", "chromium", "SC Cockpit - Chromium", 98, "anderes"},
		{"anderes Programm", "discord", "Discord", 97, "anderes"},
		{"Fenster ohne Prozessnummer", "xterm", "xterm", 0, "anderes"},
	} {
		w := fenster(f.klasse, f.titel, f.pid)
		setze32(root, "_NET_ACTIVE_WINDOW", xproto.AtomWindow, uint32(w))
		pruefe(t, f.was, vordergrund(), f.soll)
	}
	setze32(root, "_NET_ACTIVE_WINDOW", xproto.AtomWindow, 0x7fffff) // ein Fenster, das es nicht mehr gibt
	pruefe(t, "Fenster ist schon wieder weg", vordergrund(), "anderes")
}
