package main

// Puffer je Anzeige. Messwerte veralten sofort: davon wird immer nur das neueste Paket aufgehoben. Alles andere
// (Status, Aktionsliste, Ausrüstung, Ereignisse, Profile) geht nicht verloren, auch wenn eine Anzeige länger hängt.

import (
	"context"
	"net"
	"time"
)

type nachricht struct {
	art string
	b   []byte
}

type client struct { // geschützt durch Hub.mu
	neu      chan struct{} // meldet, dass etwas wartet
	wichtig  []nachricht
	bild     []byte // neuestes Datenpaket
	ersetzt  uint64 // Pakete, die ein neueres überholt hat
	interval time.Duration
	last     time.Time
	ip       string
}

const maxWartend = 128 // Ereignisse und Profilmeldungen, die eine hängende Anzeige höchstens nachholt

func newClient(interval time.Duration, ip string) *client {
	return &client{neu: make(chan struct{}, 1), interval: interval, ip: ip}
}

func (c *client) wecken() {
	select {
	case c.neu <- struct{}{}:
	default:
	}
}

// lege reiht eine Nachricht ein. Zustände ersetzen ihren Vorgänger, Ereignisse und Profilmeldungen sammeln sich.
func (c *client) lege(art string, b []byte) {
	if art == "f" {
		if c.bild != nil {
			c.ersetzt++
		}
		c.bild = b
		c.wecken()
		return
	}
	if art != "e" && art != "p" {
		for i, n := range c.wichtig {
			if n.art == art {
				c.wichtig = append(c.wichtig[:i:i], c.wichtig[i+1:]...)
				break
			}
		}
	}
	c.wichtig = append(c.wichtig, nachricht{art, b})
	if len(c.wichtig) > maxWartend { // das älteste Ereignis opfern, nie einen Zustand
		for i, n := range c.wichtig {
			if n.art == "e" || n.art == "p" {
				c.wichtig = append(c.wichtig[:i:i], c.wichtig[i+1:]...)
				break
			}
		}
	}
	c.wecken()
}

// nimm holt alles Wartende ab, das Datenpaket zuletzt.
func (h *Hub) nimm(c *client) [][]byte {
	h.mu.Lock()
	defer h.mu.Unlock()
	out := make([][]byte, 0, len(c.wichtig)+1)
	for _, n := range c.wichtig {
		out = append(out, n.b)
	}
	if c.bild != nil {
		out = append(out, c.bild)
	}
	c.wichtig, c.bild = nil, nil
	return out
}

// kleinerSendepuffer begrenzt, wie viele alte Pakete sich im System stauen, wenn eine Anzeige nicht mitkommt.
func kleinerSendepuffer(ctx context.Context, c net.Conn) context.Context {
	if t, ok := c.(*net.TCPConn); ok {
		t.SetWriteBuffer(64 << 10)
	}
	return ctx
}
