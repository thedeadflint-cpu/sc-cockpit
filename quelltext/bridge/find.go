package main

// Star-Citizen-Ordner und Telemetrie-Passphrase finden. Die Passphrase steht im Profil des
// Spiels (attributes.xml); das ist nicht offiziell dokumentiert und kann sich ändern.

import (
	"html"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

var relRoots = []string{
	`Program Files/Roberts Space Industries/StarCitizen`,
	`Roberts Space Industries/StarCitizen`,
	`Games/Roberts Space Industries/StarCitizen`,
	`Games/StarCitizen`,
	`Spiele/Roberts Space Industries/StarCitizen`,
	`StarCitizen`,
}

var (
	rxAttr     = regexp.MustCompile(`(?is)<Attr\b[^>]*\bname\s*=\s*"GameTelemetryPassphrase"[^>]*>`)
	rxValue    = regexp.MustCompile(`(?i)\bvalue\s*=\s*"([^"]*)"`)
	rxLauncher = regexp.MustCompile(`(?i)[A-Z]:\\[^"<>|?*\r\n()]{0,180}?\\StarCitizen\b`)
)

// ciPath sucht einen Pfad ohne Rücksicht auf Groß- und Kleinschreibung. Leer, wenn es ihn nicht gibt.
func ciPath(dir string, parts ...string) string {
	for _, part := range parts {
		next := filepath.Join(dir, part)
		if _, err := os.Stat(next); err != nil {
			next = ""
			if entries, err := os.ReadDir(dir); err == nil {
				for _, e := range entries {
					if strings.EqualFold(e.Name(), part) {
						next = filepath.Join(dir, e.Name())
						break
					}
				}
			}
			if next == "" {
				return ""
			}
		}
		dir = next
	}
	return dir
}

func isChannel(dir string) bool {
	return ciPath(dir, "user") != "" || ciPath(dir, "Data.p4k") != "" || ciPath(dir, "Game.log") != ""
}

func launcherRoots() []string {
	base := os.Getenv("APPDATA")
	if base == "" {
		return nil
	}
	var out []string
	for _, rel := range []string{`rsilauncher/logs/log.log`, `rsilauncher/log.log`} {
		out = append(out, launcherPfade(filepath.Join(base, filepath.FromSlash(rel)))...)
	}
	return out
}

// launcherPfade sucht im Protokoll des RSI-Launchers nach Spielordnern (Windows-Pfade, jeder nur einmal).
func launcherPfade(file string) []string {
	b, err := os.ReadFile(file)
	if err != nil {
		return nil
	}
	if len(b) > 2<<20 {
		b = b[len(b)-2<<20:]
	}
	var out []string
	seen := map[string]bool{}
	for _, m := range rxLauncher.FindAllString(strings.ReplaceAll(string(b), `\\`, `\`), -1) {
		if !seen[m] {
			seen[m] = true
			out = append(out, m)
		}
	}
	return out
}

var chanCache struct {
	sync.Mutex
	at   time.Time
	key  string
	dirs []string
}

// channelDirs liefert alle gefundenen Kanal-Ordner (LIVE, PTU …).
func channelDirs(custom string) []string {
	chanCache.Lock()
	defer chanCache.Unlock()
	if chanCache.key == custom && time.Since(chanCache.at) < 30*time.Second && len(chanCache.dirs) > 0 {
		return chanCache.dirs
	}
	var roots []string
	for _, c := range []string{custom, os.Getenv("SC_COCKPIT_SC")} {
		if c = strings.TrimSpace(c); c != "" {
			roots = append(roots, c)
		}
	}
	for _, drive := range driveRoots() {
		for _, rel := range relRoots {
			roots = append(roots, filepath.Join(drive, filepath.FromSlash(rel)))
		}
	}
	roots = append(roots, launcherRoots()...)
	roots = append(roots, extraRoots(custom)...)
	seen := map[string]bool{}
	var out []string
	add := func(dir string) {
		key := strings.ToLower(filepath.Clean(dir))
		if runtime.GOOS == "linux" { // dort führen oft mehrere Verknüpfungen zum selben Ordner
			if real, err := filepath.EvalSymlinks(dir); err == nil {
				key = real
			}
		}
		if !seen[key] {
			seen[key] = true
			out = append(out, dir)
		}
	}
	for _, root := range roots {
		st, err := os.Stat(root)
		if err != nil || !st.IsDir() {
			continue
		}
		if isChannel(root) {
			add(root)
			continue
		}
		entries, _ := os.ReadDir(root)
		for _, e := range entries {
			if sub := filepath.Join(root, e.Name()); e.IsDir() && isChannel(sub) {
				add(sub)
			}
		}
	}
	chanCache.at, chanCache.key, chanCache.dirs = time.Now(), custom, out
	return out
}

func modTime(path string) time.Time {
	if path == "" {
		return time.Time{}
	}
	if st, err := os.Stat(path); err == nil {
		return st.ModTime()
	}
	return time.Time{}
}

// profilePassphrases liest die Passphrase aus den Profilen, zuletzt gespielter Kanal zuerst.
func profilePassphrases(custom, prefer string) []string {
	type hit struct {
		pass string
		at   time.Time
		pref bool
	}
	var hits []hit
	for _, ch := range channelDirs(custom) {
		file := ciPath(ch, "user", "client", "0", "Profiles", "default", "attributes.xml")
		if file == "" {
			continue
		}
		b, err := os.ReadFile(file)
		if err != nil || len(b) > 8<<20 {
			continue
		}
		tag := rxAttr.Find(b)
		if tag == nil {
			continue
		}
		m := rxValue.FindSubmatch(tag)
		if m == nil {
			continue
		}
		at := modTime(file)
		if t := modTime(ciPath(ch, "Game.log")); t.After(at) {
			at = t
		}
		hits = append(hits, hit{html.UnescapeString(string(m[1])), at, prefer != "" && strings.EqualFold(filepath.Base(ch), prefer)})
	}
	sort.SliceStable(hits, func(i, j int) bool {
		if hits[i].pref != hits[j].pref {
			return hits[i].pref
		}
		return hits[i].at.After(hits[j].at)
	})
	out := make([]string, 0, len(hits))
	for _, h := range hits {
		out = append(out, h.pass)
	}
	return out
}

func channelNames(custom string) []string {
	var out []string
	for _, ch := range channelDirs(custom) {
		out = append(out, filepath.Base(ch))
	}
	return out
}
