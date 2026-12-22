package main

// Eigener, kleiner Protobuf-Leser: liest die .proto-Dateien der Star-Citizen-SDK zur Laufzeit
// und dekodiert Nachrichten ohne erzeugten Code. So genügt es nach einem Spiel-Patch, die
// .proto-Dateien auszutauschen.

import (
	"encoding/binary"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
	"unicode"
)

type pField struct {
	Name, JSON, Type string
	Num              int
	Repeated, Opt    bool
	Msg              *pMessage
	Enum             *pEnum
}

type pMessage struct {
	Full   string
	Fields map[int]*pField
	Order  []*pField
}

type pEnum struct {
	Full  string
	Names map[int64]string
}

type Schema struct {
	Msgs  map[string]*pMessage
	Enums map[string]*pEnum
}

func NewSchema() *Schema { return &Schema{Msgs: map[string]*pMessage{}, Enums: map[string]*pEnum{}} }

// f32 gibt float32-Werte kurz aus (0.82 statt 0.8199999928474426).
type f32 float32

func (f f32) MarshalJSON() ([]byte, error) {
	v := float64(f)
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return []byte("null"), nil
	}
	return strconv.AppendFloat(nil, v, 'g', -1, 32), nil
}

func tokenize(src string) []string {
	var out []string
	r := []rune(src)
	for i := 0; i < len(r); {
		c := r[i]
		switch {
		case unicode.IsSpace(c):
			i++
		case c == '/' && i+1 < len(r) && r[i+1] == '/':
			for i < len(r) && r[i] != '\n' {
				i++
			}
		case c == '/' && i+1 < len(r) && r[i+1] == '*':
			i += 2
			for i+1 < len(r) && !(r[i] == '*' && r[i+1] == '/') {
				i++
			}
			i += 2
		case c == '"' || c == '\'':
			j := i + 1
			for j < len(r) && r[j] != c {
				if r[j] == '\\' {
					j++
				}
				j++
			}
			out = append(out, string(r[i:min(j+1, len(r))]))
			i = j + 1
		case unicode.IsLetter(c) || c == '_' || unicode.IsDigit(c) || c == '-' || c == '.':
			j := i
			for j < len(r) && (unicode.IsLetter(r[j]) || unicode.IsDigit(r[j]) || r[j] == '_' || r[j] == '.' || r[j] == '-') {
				j++
			}
			out = append(out, string(r[i:j]))
			i = j
		default:
			out = append(out, string(c))
			i++
		}
	}
	return out
}

type protoParser struct {
	t       []string
	i       int
	s       *Schema
	pending []*pField // Felder mit noch nicht aufgelöstem Typ
	scopes  map[*pField]string
}

func (p *protoParser) peek() string {
	if p.i < len(p.t) {
		return p.t[p.i]
	}
	return ""
}
func (p *protoParser) next() string { v := p.peek(); p.i++; return v }
func (p *protoParser) skipStmt() {
	depth := 0
	for p.i < len(p.t) {
		v := p.next()
		if v == "{" {
			depth++
		} else if v == "}" {
			depth--
			if depth <= 0 {
				return
			}
		} else if v == ";" && depth == 0 {
			return
		}
	}
}

// AddFile liest eine .proto-Datei ein. Typen werden erst in Resolve verknüpft.
func (s *Schema) AddFile(src string) (*protoParser, error) {
	p := &protoParser{t: tokenize(src), s: s, scopes: map[*pField]string{}}
	pkg := ""
	for p.i < len(p.t) {
		switch v := p.next(); v {
		case "package":
			pkg = p.next()
			p.next()
		case "message":
			if err := p.message(pkg); err != nil {
				return nil, err
			}
		case "enum":
			p.enum(pkg)
		case ";":
		default: // syntax, import, option, service …
			p.i--
			p.skipStmt()
		}
	}
	return p, nil
}

func (p *protoParser) enum(scope string) {
	name := p.next()
	e := &pEnum{Full: scope + "." + name, Names: map[int64]string{}}
	p.s.Enums[e.Full] = e
	p.next() // {
	for p.i < len(p.t) && p.peek() != "}" {
		id := p.next()
		if id == "option" || id == "reserved" {
			p.i--
			p.skipStmt()
			continue
		}
		if p.peek() != "=" {
			continue
		}
		p.next()
		n, _ := strconv.ParseInt(p.next(), 0, 64)
		e.Names[n] = id
		for p.i < len(p.t) && p.peek() != ";" {
			p.next()
		}
		p.next()
	}
	p.next() // }
}

func camel(name string) string {
	var b strings.Builder
	up := false
	for _, c := range name {
		if c == '_' {
			up = true
			continue
		}
		if up {
			b.WriteRune(unicode.ToUpper(c))
			up = false
		} else {
			b.WriteRune(c)
		}
	}
	return b.String()
}

func (p *protoParser) message(scope string) error {
	name := p.next()
	m := &pMessage{Full: scope + "." + name, Fields: map[int]*pField{}}
	p.s.Msgs[m.Full] = m
	if p.next() != "{" {
		return fmt.Errorf("proto: { erwartet nach message %s", name)
	}
	for p.i < len(p.t) && p.peek() != "}" {
		v := p.next()
		switch v {
		case "message":
			if err := p.message(m.Full); err != nil {
				return err
			}
		case "enum":
			p.enum(m.Full)
		case "option", "reserved", "extensions", "map":
			p.i--
			p.skipStmt()
		case "oneof":
			p.next() // Name
			p.next() // {
			for p.i < len(p.t) && p.peek() != "}" {
				p.field(m, p.next(), false, true)
			}
			p.next()
		case ";":
		case "repeated":
			p.field(m, p.next(), true, false)
		case "optional":
			p.field(m, p.next(), false, true)
		default:
			p.field(m, v, false, false)
		}
	}
	p.next()
	return nil
}

func (p *protoParser) field(m *pMessage, typ string, rep, opt bool) {
	name := p.next()
	if p.next() != "=" {
		p.i--
		p.skipStmt()
		return
	}
	n, _ := strconv.Atoi(p.next())
	for p.i < len(p.t) && p.peek() != ";" {
		p.next()
	}
	p.next()
	f := &pField{Name: name, JSON: camel(name), Type: typ, Num: n, Repeated: rep, Opt: opt}
	m.Fields[n] = f
	m.Order = append(m.Order, f)
	p.pending = append(p.pending, f)
	p.scopes[f] = m.Full
}

var scalarTypes = map[string]bool{"double": true, "float": true, "int32": true, "int64": true, "uint32": true, "uint64": true, "sint32": true, "sint64": true,
	"fixed32": true, "fixed64": true, "sfixed32": true, "sfixed64": true, "bool": true, "string": true, "bytes": true}

// Resolve verknüpft Feldtypen mit Nachrichten und Enums (von innen nach außen gesucht).
func (s *Schema) Resolve(parsers ...*protoParser) error {
	for _, p := range parsers {
		for _, f := range p.pending {
			if scalarTypes[f.Type] {
				continue
			}
			typ := strings.TrimPrefix(f.Type, ".")
			scope := p.scopes[f]
			for {
				full := typ
				if scope != "" {
					full = scope + "." + typ
				}
				if m, ok := s.Msgs[full]; ok {
					f.Msg = m
					break
				}
				if e, ok := s.Enums[full]; ok {
					f.Enum = e
					break
				}
				if scope == "" {
					return fmt.Errorf("proto: Typ %s nicht gefunden", f.Type)
				}
				if i := strings.LastIndex(scope, "."); i >= 0 {
					scope = scope[:i]
				} else {
					scope = ""
				}
			}
		}
	}
	return nil
}

var errTrunc = errors.New("protobuf: Nachricht abgeschnitten")

func readVarint(b []byte) (uint64, int) {
	v, n := binary.Uvarint(b)
	if n <= 0 {
		return 0, 0
	}
	return v, n
}

func (f *pField) scalar(wt int, b []byte) (any, int, error) {
	switch wt {
	case 0:
		v, n := readVarint(b)
		if n == 0 {
			return nil, 0, errTrunc
		}
		switch {
		case f.Enum != nil:
			if name, ok := f.Enum.Names[int64(v)]; ok {
				return name, n, nil
			}
			return int64(v), n, nil
		case f.Type == "bool":
			return v != 0, n, nil
		case f.Type == "sint32" || f.Type == "sint64":
			return int64(v>>1) ^ -int64(v&1), n, nil
		case f.Type == "int32":
			return int64(int32(v)), n, nil
		case f.Type == "int64":
			return int64(v), n, nil
		default:
			return v, n, nil
		}
	case 1:
		if len(b) < 8 {
			return nil, 0, errTrunc
		}
		u := binary.LittleEndian.Uint64(b)
		if f.Type == "double" {
			x := math.Float64frombits(u)
			if math.IsNaN(x) || math.IsInf(x, 0) || x > 1e300 || x < -1e300 {
				return nil, 8, nil
			}
			return x, 8, nil
		}
		if f.Type == "sfixed64" {
			return int64(u), 8, nil
		}
		return u, 8, nil
	case 5:
		if len(b) < 4 {
			return nil, 0, errTrunc
		}
		u := binary.LittleEndian.Uint32(b)
		if f.Type == "float" {
			x := math.Float32frombits(u)
			// Das Spiel schreibt für „kein Wert“ teils die größte Gleitkommazahl (3,4e38), etwa als Radarhöhe im freien Raum.
			if x != x || x > 1e37 || x < -1e37 {
				return nil, 4, nil
			}
			return f32(x), 4, nil
		}
		if f.Type == "sfixed32" {
			return int64(int32(u)), 4, nil
		}
		return uint64(u), 4, nil
	}
	return nil, 0, fmt.Errorf("protobuf: Wire-Typ %d unerwartet für %s", wt, f.Name)
}

func wireOf(typ string) int {
	switch typ {
	case "double", "fixed64", "sfixed64":
		return 1
	case "float", "fixed32", "sfixed32":
		return 5
	}
	return 0
}

// Decode wandelt eine Nachricht in eine JSON-taugliche Map (Feldnamen in camelCase,
// Enums als Namen). Felder ohne Präsenz bekommen ihren Nullwert, optionale bleiben weg.
func (m *pMessage) Decode(b []byte) (map[string]any, error) {
	out := make(map[string]any, len(m.Order))
	for len(b) > 0 {
		tag, n := readVarint(b)
		if n == 0 {
			return nil, errTrunc
		}
		b = b[n:]
		num, wt := int(tag>>3), int(tag&7)
		f := m.Fields[num]
		if wt == 2 {
			l, n := readVarint(b)
			if n == 0 || uint64(len(b)-n) < l {
				return nil, errTrunc
			}
			chunk := b[n : n+int(l)]
			b = b[n+int(l):]
			if f == nil {
				continue
			}
			var val any
			switch {
			case f.Msg != nil:
				sub, err := f.Msg.Decode(chunk)
				if err != nil {
					return nil, err
				}
				val = sub
			case f.Type == "string":
				val = strings.ToValidUTF8(string(chunk), "?")
			case f.Type == "bytes":
				val = chunk
			default: // gepackte Zahlen
				list, _ := out[f.JSON].([]any)
				w := wireOf(f.Type)
				for len(chunk) > 0 {
					v, n, err := f.scalar(w, chunk)
					if err != nil {
						return nil, err
					}
					list = append(list, v)
					chunk = chunk[n:]
				}
				out[f.JSON] = list
				continue
			}
			if f.Repeated {
				list, _ := out[f.JSON].([]any)
				out[f.JSON] = append(list, val)
			} else {
				out[f.JSON] = val
			}
			continue
		}
		if f == nil || wt == 3 || wt == 4 { // unbekanntes Feld überspringen
			switch wt {
			case 0:
				_, n := readVarint(b)
				if n == 0 {
					return nil, errTrunc
				}
				b = b[n:]
			case 1:
				if len(b) < 8 {
					return nil, errTrunc
				}
				b = b[8:]
			case 5:
				if len(b) < 4 {
					return nil, errTrunc
				}
				b = b[4:]
			default:
				return nil, fmt.Errorf("protobuf: Wire-Typ %d nicht unterstützt", wt)
			}
			continue
		}
		v, n, err := f.scalar(wt, b)
		if err != nil {
			return nil, err
		}
		b = b[n:]
		if f.Repeated {
			list, _ := out[f.JSON].([]any)
			out[f.JSON] = append(list, v)
		} else {
			out[f.JSON] = v
		}
	}
	for _, f := range m.Order {
		if _, ok := out[f.JSON]; ok {
			continue
		}
		switch {
		case f.Repeated:
			out[f.JSON] = []any{}
		case f.Opt || f.Msg != nil:
		case f.Enum != nil:
			if name, ok := f.Enum.Names[0]; ok {
				out[f.JSON] = name
			} else {
				out[f.JSON] = 0
			}
		case f.Type == "string":
			out[f.JSON] = ""
		case f.Type == "bool":
			out[f.JSON] = false
		case f.Type == "bytes":
		default:
			out[f.JSON] = 0
		}
	}
	return out, nil
}

// kleine Helfer zum Schreiben der wenigen Anfragen
func pbString(num int, s string) []byte {
	b := binary.AppendUvarint(nil, uint64(num<<3|2))
	b = binary.AppendUvarint(b, uint64(len(s)))
	return append(b, s...)
}
func pbVarint(num int, v uint64) []byte {
	return binary.AppendUvarint(binary.AppendUvarint(nil, uint64(num<<3)), v)
}
