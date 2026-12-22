package main

// Wo Star Citizen unter Linux liegt: in einem Wine-Prefix (LUG-Helfer, Lutris, Steam, Bottles, Heroic)
// oder auf einer eingehängten Platte.

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// Dateisysteme echter Platten. Netzlaufwerke bleiben außen vor: sind sie nicht erreichbar, hängt jeder Zugriff.
var plattenFS = map[string]bool{"ext2": true, "ext3": true, "ext4": true, "btrfs": true, "xfs": true, "f2fs": true, "zfs": true, "bcachefs": true,
	"ntfs": true, "ntfs3": true, "fuseblk": true, "exfat": true, "vfat": true}

var mountEscape = strings.NewReplacer(`\040`, " ", `\011`, "\t", `\012`, "\n", `\134`, `\`)

// platten liest aus dem Inhalt von /proc/self/mounts, wo Platten eingehängt sind (ohne Systembereiche).
func platten(mounts string) []string {
	var out []string
	for _, line := range strings.Split(mounts, "\n") {
		f := strings.Fields(line)
		if len(f) < 3 || !plattenFS[f[2]] {
			continue
		}
		p := mountEscape.Replace(f[1])
		switch top := strings.SplitN(strings.TrimPrefix(p, "/"), "/", 2)[0]; {
		case p == "/", top == "boot", top == "efi", top == "etc", top == "usr", top == "nix", top == "snap", top == "sysroot", top == "proc", top == "sys", top == "dev":
			continue
		case top == "var" && !strings.HasPrefix(p, "/var/home"), top == "run" && !strings.HasPrefix(p, "/run/media"):
			continue
		}
		out = append(out, p)
	}
	return out
}

func confDir() string {
	if d := os.Getenv("XDG_CONFIG_HOME"); filepath.IsAbs(d) {
		return d
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".config")
}

func dataDir() string {
	if d := os.Getenv("XDG_DATA_HOME"); filepath.IsAbs(d) {
		return d
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".local", "share")
}

// lugConf liest einen Pfad, den sich der LUG-Helfer gemerkt hat.
func lugConf(name string) string {
	b, err := os.ReadFile(filepath.Join(confDir(), "starcitizen-lug", name))
	if err != nil || len(b) > 4096 {
		return ""
	}
	return strings.TrimSpace(string(b))
}

func heim(p string) string {
	p = strings.TrimSpace(p)
	if home, err := os.UserHomeDir(); err == nil && (p == "~" || strings.HasPrefix(p, "~/")) {
		return filepath.Join(home, p[1:])
	}
	return p
}

func eingehaengt() []string {
	b, _ := os.ReadFile("/proc/self/mounts")
	return platten(string(b))
}

// prefixe nennt alle Wine-Prefixe an den üblichen Stellen, jeden nur einmal.
func prefixe() []string {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil
	}
	pats := []string{os.Getenv("WINEPREFIX"), lugConf("winedir.conf"), filepath.Join(home, ".wine"),
		filepath.Join(home, "Games", "*"), filepath.Join(home, "Games", "Heroic", "Prefixes", "*"), filepath.Join(home, "Games", "Heroic", "Prefixes", "*", "*"),
		filepath.Join(dataDir(), "bottles", "bottles", "*"), filepath.Join(home, ".var/app/com.usebottles.bottles/data/bottles/bottles/*")}
	for _, steam := range []string{filepath.Join(dataDir(), "Steam"), filepath.Join(home, ".steam/steam"), filepath.Join(home, ".var/app/com.valvesoftware.Steam/.local/share/Steam")} {
		pats = append(pats, filepath.Join(steam, "steamapps/compatdata/*/pfx"))
	}
	for _, m := range eingehaengt() {
		pats = append(pats, filepath.Join(m, "*"), filepath.Join(m, "Games", "*"), filepath.Join(m, "SteamLibrary/steamapps/compatdata/*/pfx"), filepath.Join(m, "steamapps/compatdata/*/pfx"))
	}
	seen := map[string]bool{}
	var out []string
	for _, p := range pats {
		if p == "" {
			continue
		}
		dirs, _ := filepath.Glob(filepath.Join(p, "drive_c"))
		if st, err := os.Stat(filepath.Join(p, "drive_c")); err == nil && st.IsDir() { // auch Pfade mit Sonderzeichen wie [ ]
			dirs = append(dirs, filepath.Join(p, "drive_c"))
		}
		for _, d := range dirs {
			real, err := filepath.EvalSymlinks(d)
			if err == nil && !seen[real] {
				seen[real] = true
				out = append(out, filepath.Dir(d))
			}
		}
	}
	return out
}

// driveRoots nennt die Orte, unter denen die Windows-Ordner des Spiels liegen können.
func driveRoots() []string {
	seen := map[string]bool{}
	var out []string
	add := func(p string) {
		if real, err := filepath.EvalSymlinks(p); err == nil && !seen[real] {
			seen[real] = true
			out = append(out, p)
		}
	}
	for _, p := range prefixe() {
		add(filepath.Join(p, "drive_c"))
		links, _ := os.ReadDir(filepath.Join(p, "dosdevices")) // weitere Laufwerke des Prefixes (d:, e: …)
		for _, l := range links {
			if n := strings.ToLower(l.Name()); len(n) == 2 && n[1] == ':' && n != "c:" && n != "z:" {
				if fern(filepath.Join(p, "dosdevices", l.Name())) {
					continue
				}
				add(filepath.Join(p, "dosdevices", l.Name()))
			}
		}
	}
	add("/")
	if home, err := os.UserHomeDir(); err == nil {
		add(home)
	}
	for _, m := range eingehaengt() {
		add(m)
	}
	return out
}

// fern meldet, ob eine Verknüpfung auf ein Netzlaufwerk zeigt. Geprüft wird nur der Text, ohne das Ziel anzufassen.
func fern(link string) bool {
	ziel, err := os.Readlink(link)
	if err != nil {
		return false
	}
	if !filepath.IsAbs(ziel) {
		ziel = filepath.Join(filepath.Dir(link), ziel)
	}
	b, _ := os.ReadFile("/proc/self/mounts")
	best, netz := 0, false
	for _, line := range strings.Split(string(b), "\n") {
		f := strings.Fields(line)
		if len(f) < 3 {
			continue
		}
		m := mountEscape.Replace(f[1])
		if len(m) >= best && (ziel == m || m == "/" || strings.HasPrefix(ziel, m+"/")) {
			t := f[2]
			best, netz = len(m), strings.HasPrefix(t, "nfs") || t == "cifs" || t == "smb3" || t == "fuse.sshfs" || t == "autofs"
		}
	}
	return netz
}

var rxWinPfad = regexp.MustCompile(`(?i)^([a-z]):\\(.+)$`)

// imPrefix rechnet einen Windows-Pfad in den Linux-Pfad innerhalb eines Prefixes um. Leer, wenn es ihn nicht gibt.
func imPrefix(prefix, win string) string {
	m := rxWinPfad.FindStringSubmatch(win)
	if m == nil {
		return ""
	}
	base := filepath.Join(prefix, "dosdevices", strings.ToLower(m[1])+":")
	if fern(base) {
		return ""
	}
	if _, err := os.Stat(base); err != nil {
		if !strings.EqualFold(m[1], "c") {
			return ""
		}
		base = filepath.Join(prefix, "drive_c")
	}
	return ciPath(base, strings.Split(m[2], `\`)...)
}

// extraRoots nennt Spielordner, die sich nicht aus den üblichen Stellen ergeben: den eingetragenen Prefix,
// den Ordner aus dem LUG-Helfer und die Ordner aus dem Protokoll des Launchers.
func extraRoots(custom string) []string {
	var out []string
	if c := heim(custom); c != "" {
		out = append(out, c)
		if ciPath(c, "drive_c") != "" { // statt des Spielordners den Prefix eingetragen
			for _, rel := range relRoots {
				if p := ciPath(filepath.Join(c, "drive_c"), strings.Split(rel, "/")...); p != "" {
					out = append(out, p)
				}
			}
		}
	}
	if g := lugConf("gamedir.conf"); filepath.IsAbs(g) {
		out = append(out, g)
	}
	for _, p := range prefixe() {
		logs, _ := filepath.Glob(filepath.Join(p, "drive_c", "users", "*", "AppData", "Roaming", "rsilauncher", "logs", "log.log"))
		for _, l := range logs {
			for _, w := range launcherPfade(l) {
				if q := imPrefix(p, w); q != "" {
					out = append(out, q)
				}
			}
		}
	}
	return out
}
