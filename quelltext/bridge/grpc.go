package main

// Schlanker gRPC-Client nur mit der Go-Standardbibliothek: HTTP/2 ohne TLS (h2c),
// Nachrichten mit 5 Byte Vorspann, Status in den Trailern.

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

const svcPath = "/sc.game.telemetry.v1.GameTelemetryService/"

type grpcErr struct {
	Code int
	Msg  string
}

func (e *grpcErr) Error() string { return fmt.Sprintf("gRPC-Status %d: %s", e.Code, e.Msg) }

const (
	codeUnimplemented   = 12
	codeUnavailable     = 14
	codeResourceExhaust = 8
	codeUnauthenticated = 16
)

type gameClient struct {
	base string
	hc   *http.Client
}

func newGameClient(host string, port int) *gameClient {
	tr := &http.Transport{
		DialContext:        (&net.Dialer{Timeout: 3 * time.Second}).DialContext,
		DisableCompression: true,
		Proxy:              nil,
	}
	tr.Protocols = new(http.Protocols)
	tr.Protocols.SetUnencryptedHTTP2(true) // h2c mit Vorwissen, wie gRPC es spricht
	return &gameClient{base: "http://" + net.JoinHostPort(host, strconv.Itoa(port)), hc: &http.Client{Transport: tr}}
}

func frameMsg(payload []byte) []byte {
	b := make([]byte, 5, 5+len(payload))
	binary.BigEndian.PutUint32(b[1:], uint32(len(payload)))
	return append(b, payload...)
}

func statusFrom(h http.Header) error {
	s := h.Get("Grpc-Status")
	if s == "" || s == "0" {
		return nil
	}
	code, _ := strconv.Atoi(s)
	msg, _ := url.PathUnescape(h.Get("Grpc-Message"))
	return &grpcErr{Code: code, Msg: msg}
}

func (c *gameClient) call(ctx context.Context, method, pass string, req []byte) (*http.Response, error) {
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, c.base+svcPath+method, bytes.NewReader(frameMsg(req)))
	if err != nil {
		return nil, err
	}
	r.Header.Set("Content-Type", "application/grpc")
	r.Header.Set("Te", "trailers")
	r.Header.Set("User-Agent", "sc-cockpit/"+version)
	if pass != "" {
		r.Header.Set("Authorization", "Bearer "+pass)
	}
	resp, err := c.hc.Do(r)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode != 200 {
		resp.Body.Close()
		return nil, fmt.Errorf("HTTP %d vom Spiel", resp.StatusCode)
	}
	if err := statusFrom(resp.Header); err != nil { // Fehler ohne Nachrichten ("trailers only")
		resp.Body.Close()
		return nil, err
	}
	if !strings.HasPrefix(resp.Header.Get("Content-Type"), "application/grpc") {
		resp.Body.Close()
		return nil, errors.New("Antwort ist kein gRPC (falscher Port?)")
	}
	return resp, nil
}

func readMsg(r io.Reader, buf []byte) ([]byte, error) {
	var head [5]byte
	if _, err := io.ReadFull(r, head[:]); err != nil {
		return nil, err
	}
	if head[0] != 0 {
		return nil, errors.New("komprimierte gRPC-Nachricht nicht unterstützt")
	}
	n := int(binary.BigEndian.Uint32(head[1:]))
	if n > 8<<20 {
		return nil, errors.New("gRPC-Nachricht zu groß")
	}
	if cap(buf) < n {
		buf = make([]byte, n)
	}
	buf = buf[:n]
	_, err := io.ReadFull(r, buf)
	return buf, err
}

// Unary schickt eine Anfrage und liefert die eine Antwort.
func (c *gameClient) Unary(ctx context.Context, method, pass string, req []byte) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	resp, err := c.call(ctx, method, pass, req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	msg, err := readMsg(resp.Body, nil)
	if err != nil && !errors.Is(err, io.EOF) {
		return nil, err
	}
	io.Copy(io.Discard, resp.Body)
	if st := statusFrom(resp.Trailer); st != nil {
		return nil, st
	}
	return msg, nil
}

// Stream ruft onMsg für jede Nachricht des Datenstroms auf. Kommt länger als stall nichts,
// bricht der Aufruf ab, damit neu verbunden wird.
func (c *gameClient) Stream(ctx context.Context, method, pass string, req []byte, stall time.Duration, onMsg func([]byte)) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	watchdog := time.AfterFunc(stall, cancel)
	defer watchdog.Stop()
	resp, err := c.call(ctx, method, pass, req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	var buf []byte
	for {
		msg, err := readMsg(resp.Body, buf)
		if err != nil {
			if st := statusFrom(resp.Trailer); st != nil {
				return st
			}
			if errors.Is(err, io.EOF) {
				return io.EOF
			}
			if ctx.Err() != nil {
				return errors.New("keine Daten mehr vom Spiel")
			}
			return err
		}
		buf = msg[:0]
		watchdog.Reset(stall)
		onMsg(msg)
	}
}
