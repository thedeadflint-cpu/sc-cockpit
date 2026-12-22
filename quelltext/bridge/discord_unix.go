//go:build !windows

package main

import (
	"errors"
	"io"
	"net"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
)

// discordRohr öffnet die Schnittstelle der Discord-App. Als Flatpak oder Snap legt Discord sie in einen eigenen Ordner.
func discordRohr() (io.ReadWriteCloser, error) {
	for _, k := range []string{"XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP", ""} {
		dir := "/tmp"
		if k != "" {
			dir = os.Getenv(k)
		}
		if dir == "" {
			continue
		}
		for _, sub := range []string{"", "app/com.discordapp.Discord", "snap.discord"} {
			for i := 0; i < 10; i++ {
				p := filepath.Join(dir, sub, "discord-ipc-"+strconv.Itoa(i))
				st, err := os.Lstat(p)
				if err != nil || st.Mode()&os.ModeSocket == 0 {
					continue
				}
				// /tmp steht allen offen: die Anmeldung nur an ein Programm desselben Nutzers geben
				if s, ok := st.Sys().(*syscall.Stat_t); !ok || int(s.Uid) != os.Getuid() {
					continue
				}
				if c, err := net.DialTimeout("unix", p, 2*time.Second); err == nil {
					return c, nil
				}
			}
		}
	}
	return nil, errors.New("Discord läuft nicht")
}

// spielPID sucht Star Citizen unter den laufenden Programmen (unter Wine heißt der Prozess wie die exe).
func spielPID() int {
	l, _ := filepath.Glob("/proc/[0-9]*/comm")
	for _, p := range l {
		if b, err := os.ReadFile(p); err == nil && strings.EqualFold(strings.TrimSpace(string(b)), "StarCitizen.exe") {
			n, _ := strconv.Atoi(filepath.Base(filepath.Dir(p)))
			return n
		}
	}
	return 0
}
