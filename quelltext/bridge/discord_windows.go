package main

import (
	"errors"
	"io"
	"runtime"
	"strconv"
	"strings"
	"unsafe"

	"golang.org/x/sys/windows"
)

// rohr ist eine benannte Pipe im überlappten Betrieb. Im einfachen Betrieb würde ein wartendes Lesen jedes Schreiben
// blockieren, und ein wartendes Lesen ließe sich nicht abbrechen.
type rohr struct {
	h    windows.Handle
	halt windows.Handle // gesetzt, sobald geschlossen wird
	frei chan struct{}  // je laufendem Aufruf ein Platz (einer liest, einer schreibt)
}

func discordRohr() (io.ReadWriteCloser, error) {
	for i := 0; i < 10; i++ {
		name, _ := windows.UTF16PtrFromString(`\\.\pipe\discord-ipc-` + strconv.Itoa(i))
		// SECURITY_IDENTIFICATION: das Gegenüber darf sehen, wer wir sind, aber nicht in unserem Namen handeln
		h, err := windows.CreateFile(name, windows.GENERIC_READ|windows.GENERIC_WRITE, 0, nil, windows.OPEN_EXISTING,
			windows.FILE_FLAG_OVERLAPPED|windows.SECURITY_SQOS_PRESENT|windows.SECURITY_IDENTIFICATION, 0)
		if err != nil {
			continue
		}
		halt, err := windows.CreateEvent(nil, 1, 0, nil)
		if err != nil {
			windows.CloseHandle(h)
			return nil, err
		}
		r := &rohr{h: h, halt: halt, frei: make(chan struct{}, 2)}
		r.frei <- struct{}{}
		r.frei <- struct{}{}
		return r, nil
	}
	return nil, errors.New("Discord läuft nicht")
}

func (r *rohr) lauf(p []byte, f func(windows.Handle, []byte, *uint32, *windows.Overlapped) error) (int, error) {
	if _, ok := <-r.frei; !ok {
		return 0, io.ErrClosedPipe
	}
	defer func() { r.frei <- struct{}{} }()
	if s, _ := windows.WaitForSingleObject(r.halt, 0); s == windows.WAIT_OBJECT_0 {
		return 0, io.ErrClosedPipe
	}
	ev, err := windows.CreateEvent(nil, 1, 0, nil)
	if err != nil {
		return 0, err
	}
	defer windows.CloseHandle(ev)
	ov := &windows.Overlapped{HEvent: ev}
	err = f(r.h, p, nil, ov)
	if err != nil && err != windows.ERROR_IO_PENDING && err != windows.ERROR_MORE_DATA {
		return 0, err
	}
	if s, _ := windows.WaitForMultipleObjects([]windows.Handle{ev, r.halt}, false, windows.INFINITE); s != windows.WAIT_OBJECT_0 {
		windows.CancelIoEx(r.h, ov)
	}
	var n uint32
	err = windows.GetOverlappedResult(r.h, ov, &n, true) // wartet, bis Windows den Puffer nicht mehr anfasst
	runtime.KeepAlive(p)
	runtime.KeepAlive(ov)
	if err == windows.ERROR_MORE_DATA {
		err = nil
	}
	return int(n), err
}

func (r *rohr) Read(p []byte) (int, error) {
	if len(p) == 0 {
		return 0, nil
	}
	n, err := r.lauf(p, windows.ReadFile)
	if err == nil && n == 0 {
		err = io.EOF
	}
	return n, err
}

func (r *rohr) Write(p []byte) (int, error) {
	n, err := r.lauf(p, windows.WriteFile)
	if err == nil && n < len(p) {
		err = io.ErrShortWrite
	}
	return n, err
}

// Close bricht laufende Aufrufe ab und gibt die Pipe erst frei, wenn beide zurück sind. Nur einmal aufrufen.
func (r *rohr) Close() error {
	windows.SetEvent(r.halt)
	go func() {
		<-r.frei
		<-r.frei
		close(r.frei)
		windows.CloseHandle(r.h)
		windows.CloseHandle(r.halt)
	}()
	return nil
}

func spielPID() int {
	s, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return 0
	}
	defer windows.CloseHandle(s)
	e := windows.ProcessEntry32{Size: uint32(unsafe.Sizeof(windows.ProcessEntry32{}))}
	for err = windows.Process32First(s, &e); err == nil; err = windows.Process32Next(s, &e) {
		if strings.EqualFold(windows.UTF16ToString(e.ExeFile[:]), "StarCitizen.exe") {
			return int(e.ProcessID)
		}
	}
	return 0
}
