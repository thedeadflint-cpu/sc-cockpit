package main

import (
	"io"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

// Die Pipe muss lesen und schreiben zugleich können, und Schließen muss ein wartendes Lesen beenden.
func TestDiscordRohr(t *testing.T) {
	name, _ := windows.UTF16PtrFromString(`\\.\pipe\discord-ipc-7`)
	h, err := windows.CreateNamedPipe(name, windows.PIPE_ACCESS_DUPLEX, windows.PIPE_TYPE_BYTE, 1, 65536, 65536, 0, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer windows.CloseHandle(h)
	rw, err := discordRohr()
	if err != nil {
		t.Fatal(err)
	}
	gelesen := make(chan string, 1)
	ende := make(chan error, 1)
	go func() {
		b := make([]byte, 5)
		if _, err := io.ReadFull(rw, b); err != nil {
			t.Error(err)
		}
		gelesen <- string(b)
		_, err := rw.Read(b) // bleibt stehen, bis geschlossen wird
		ende <- err
	}()
	time.Sleep(200 * time.Millisecond)
	geschrieben := make(chan error, 1)
	go func() { _, err := rw.Write([]byte("hallo")); geschrieben <- err }()
	select {
	case err := <-geschrieben:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("Schreiben hängt, solange gelesen wird")
	}
	b := make([]byte, 5)
	var n uint32
	if err := windows.ReadFile(h, b, &n, nil); err != nil || string(b[:n]) != "hallo" {
		t.Fatalf("%q %v", b[:n], err)
	}
	windows.WriteFile(h, []byte("we"), &n, nil)
	windows.WriteFile(h, []byte("lt!"), &n, nil)
	select {
	case s := <-gelesen:
		if s != "welt!" {
			t.Fatalf("%q", s)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("Lesen hängt")
	}
	time.Sleep(200 * time.Millisecond)
	rw.Close()
	select {
	case err := <-ende:
		if err == nil {
			t.Fatal("Lesen nach dem Schließen ohne Fehler")
		}
	case <-time.After(5 * time.Second):
		t.Fatal("Schließen beendet das Lesen nicht")
	}
	if _, err := rw.Write([]byte("x")); err == nil {
		t.Fatal("Schreiben nach dem Schließen ohne Fehler")
	}
}

func TestSpielPID(t *testing.T) {
	if p := spielPID(); p != 0 {
		t.Logf("Star Citizen läuft: %d", p)
	}
}
