package main

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

// spiel legt einen Kanalordner mit Passphrase und Game.log an.
func spiel(t *testing.T, dir, pass string) {
	t.Helper()
	p := filepath.Join(dir, "USER", "Client", "0", "Profiles", "default")
	if err := os.MkdirAll(p, 0o755); err != nil {
		t.Fatal(err)
	}
	os.WriteFile(filepath.Join(p, "attributes.xml"), []byte(`<Attributes><Attr name="GameTelemetryPassphrase" value="`+pass+`"/></Attributes>`), 0o644)
	os.WriteFile(filepath.Join(dir, "Game.log"), []byte("x\n"), 0o644)
}

func umgebung(t *testing.T) string {
	t.Helper()
	home := t.TempDir()
	for _, k := range []string{"XDG_CONFIG_HOME", "XDG_DATA_HOME", "WINEPREFIX", "APPDATA", "SC_COCKPIT_SC"} {
		t.Setenv(k, "")
	}
	t.Setenv("HOME", home)
	chanCache.Lock()
	chanCache.dirs, chanCache.at = nil, time.Time{}
	chanCache.Unlock()
	return home
}

const rsi = "drive_c/Program Files/Roberts Space Industries/StarCitizen"

func TestSpielordnerLinux(t *testing.T) {
	faelle := map[string]func(home string) (ordner, custom string){
		"LUG-Helfer, Standard": func(h string) (string, string) { return h + "/Games/star-citizen/" + rsi, "" },
		"LUG-Helfer, eigener Ort": func(h string) (string, string) {
			os.MkdirAll(h+"/.config/starcitizen-lug", 0o755)
			os.WriteFile(h+"/.config/starcitizen-lug/winedir.conf", []byte(h+"/platte/mein sc\n"), 0o644)
			return h + "/platte/mein sc/" + rsi, ""
		},
		"LUG-Helfer, nur Spielordner": func(h string) (string, string) {
			os.MkdirAll(h+"/.config/starcitizen-lug", 0o755)
			os.WriteFile(h+"/.config/starcitizen-lug/gamedir.conf", []byte(h+"/x/StarCitizen\n"), 0o644)
			return h + "/x/StarCitizen", ""
		},
		"WINEPREFIX":   func(h string) (string, string) { os.Setenv("WINEPREFIX", h+"/wp"); return h + "/wp/" + rsi, "" },
		"Wine-Vorgabe": func(h string) (string, string) { return h + "/.wine/" + rsi, "" },
		"Steam": func(h string) (string, string) {
			return h + "/.local/share/Steam/steamapps/compatdata/123/pfx/" + rsi, ""
		},
		"Steam als Flatpak": func(h string) (string, string) {
			return h + "/.var/app/com.valvesoftware.Steam/.local/share/Steam/steamapps/compatdata/9/pfx/" + rsi, ""
		},
		"Bottles": func(h string) (string, string) {
			return h + "/.var/app/com.usebottles.bottles/data/bottles/bottles/sc/" + rsi, ""
		},
		"Laufwerk D: des Prefixes": func(h string) (string, string) {
			os.MkdirAll(h+"/Games/sc/drive_c", 0o755)
			os.MkdirAll(h+"/Games/sc/dosdevices", 0o755)
			os.MkdirAll(h+"/ssd", 0o755)
			os.Symlink(h+"/ssd", h+"/Games/sc/dosdevices/d:")
			return h + "/ssd/Games/StarCitizen", ""
		},
		"Protokoll des Launchers": func(h string) (string, string) {
			l := h + "/Games/sc/drive_c/users/ich/AppData/Roaming/rsilauncher/logs"
			os.MkdirAll(l, 0o755)
			os.WriteFile(l+"/log.log", []byte(`{"m":"Launching from (C:\\Eigenes\\RSI\\StarCitizen\\LIVE)"}`), 0o644)
			return h + "/Games/sc/drive_c/Eigenes/RSI/StarCitizen", ""
		},
		"eingetragen mit Tilde":      func(h string) (string, string) { return h + "/ganz/woanders", "~/ganz/woanders" },
		"Prefix statt Spielordner":   func(h string) (string, string) { return h + "/irgendwo/" + rsi, h + "/irgendwo" },
		"Kanalordner direkt gewählt": func(h string) (string, string) { return h + "/direkt", h + "/direkt/LIVE" },
	}
	for name, f := range faelle {
		t.Run(name, func(t *testing.T) {
			home := umgebung(t)
			dir, custom := f(home)
			spiel(t, dir+"/LIVE", "geheim-eins")
			if got := profilePassphrases(custom, ""); !slices.Equal(got, []string{"geheim-eins"}) {
				t.Errorf("Passphrase: %v", got)
			}
			if got := channelNames(custom); !slices.Equal(got, []string{"LIVE"}) {
				t.Errorf("Kanäle: %v", got)
			}
		})
	}
}

func TestVerknuepfungenNichtDoppelt(t *testing.T) {
	home := umgebung(t)
	spiel(t, home+"/.local/share/Steam/steamapps/compatdata/1/pfx/"+rsi+"/LIVE", "p")
	os.MkdirAll(home+"/.steam", 0o755)
	os.Symlink(home+"/.local/share/Steam", home+"/.steam/steam")
	os.MkdirAll(home+"/.config/starcitizen-lug", 0o755)
	os.WriteFile(home+"/.config/starcitizen-lug/gamedir.conf", []byte(home+"/.steam/steam/steamapps/compatdata/1/pfx/"+rsi), 0o644)
	if got := channelNames(""); !slices.Equal(got, []string{"LIVE"}) {
		t.Errorf("Kanäle: %v", got)
	}
}

func TestPlatten(t *testing.T) {
	in := "/dev/a / ext4 rw 0 0\n/dev/b /mnt/Meine\\040Spiele ext4 rw 0 0\nnas:/x /mnt/nas nfs4 rw 0 0\n//nas/y /mnt/smb cifs rw 0 0\n/dev/c /run/media/ich/SSD btrfs rw 0 0\n/dev/d /boot/efi vfat rw 0 0\n/dev/e /var/home btrfs rw 0 0\n/dev/f /var/log ext4 rw 0 0\nproc /proc proc rw 0 0\n"
	if got, want := platten(in), []string{"/mnt/Meine Spiele", "/run/media/ich/SSD", "/var/home"}; !slices.Equal(got, want) {
		t.Errorf("%q, erwartet %q", got, want)
	}
}

func TestExecWert(t *testing.T) {
	if got := execWert("/home/ich/SC Cockpit 100%/$x/sc-cockpit"); got != `"/home/ich/SC Cockpit 100%%/\\$x/sc-cockpit"` {
		t.Error(got)
	}
}

func TestBeendenNurLokal(t *testing.T) {
	a := testApp(t, true)
	alt := beendeSelbst
	defer func() { beendeSelbst = alt }()
	n := make(chan bool, 4)
	beendeSelbst = func() { n <- true }
	js := map[string]string{"Content-Type": "application/json"}
	for _, c := range []struct {
		remote string
		hdr    map[string]string
		code   int
	}{{"192.168.1.50:5", js, 404}, {"127.0.0.1:5", nil, 400}, {"127.0.0.1:5", map[string]string{"Content-Type": "application/json", "Origin": "http://boese.example"}, 400}} {
		if rec := call(a, "POST", "/api/beenden", c.remote, "127.0.0.1:8942", hdr(c.hdr), "{}"); rec.Code != c.code {
			t.Errorf("%s %v: %d statt %d (%s)", c.remote, c.hdr, rec.Code, c.code, strings.TrimSpace(rec.Body.String()))
		}
	}
	select {
	case <-n:
		t.Fatal("unerlaubt beendet")
	case <-time.After(400 * time.Millisecond):
	}
	if rec := call(a, "POST", "/api/beenden", "127.0.0.1:5", "127.0.0.1:8942", js, "{}"); rec.Code != 200 {
		t.Fatal(rec.Code)
	}
	select {
	case <-n:
	case <-time.After(2 * time.Second):
		t.Fatal("nicht beendet")
	}
}

// hdr ergänzt den Schlüssel: auch damit darf ein anderes Gerät das Programm nicht beenden.
func hdr(h map[string]string) map[string]string {
	out := map[string]string{"Cookie": "sck=geheim123"}
	for k, v := range h {
		out[k] = v
	}
	return out
}
