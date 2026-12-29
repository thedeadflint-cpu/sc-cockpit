"""Startet das nachgebaute Spiel und SC Cockpit in einem eigenen Ordner mit freien Ports.

Nichts hängt an festen Pfaden oder Ports, mehrere Läufe können nebeneinander laufen. Beendet werden nur die
Programme, die hier gestartet wurden."""
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.error, urllib.request
from pathlib import Path

WURZEL = Path(__file__).resolve().parents[2]  # Hauptordner des Repositorys
PRUEF = WURZEL / "pruefwerkzeug"
SPIEL = PRUEF / "home/claude/testing/mock_game3.py"
PROTO = PRUEF / "home/claude/sc-cockpit/proto"
AKTIONEN = PRUEF / "home/claude/untrusted/repos/Sokren_sc-telemetry-deck/schema/actions.json"
SPIELORDNER = PRUEF / "tmp/fakesc4/StarCitizen"
PASSPHRASE = "pilot-vanguard-missile"  # gehört zum nachgebauten Spiel
SPIELER = "Basti_Test"                 # so heißt die Figur im nachgebauten Spiel
# Profil mit der gewohnten Fassung von Kampf und Turret: so, wie es der Schalter „Reduzierte Kampfansicht“ beim Ausschalten schreibt
GEWOHNT = {"gefecht": {"an": 0}}

_DIREKT = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # nie über einen Proxy


def freier_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def warte(bedingung, sekunden, was):
    """Wartet, bis bedingung() etwas Wahres liefert, und gibt es zurück."""
    ende = time.time() + sekunden
    while True:
        try:
            wert = bedingung()
            if wert:
                return wert
        except (OSError, ValueError):
            pass
        if time.time() > ende:
            raise TimeoutError(was)
        time.sleep(0.1)


class Stand:
    """Ein Spiel und ein SC Cockpit, die nur einander kennen."""

    def __init__(self, programm=None, sprache="de", behalten=False, profil=None):
        """profil: Einstellungen, mit denen alle drei Profile beginnen, sonst sind sie leer wie nach einer neuen Installation.
        GEWOHNT schaltet die reduzierte Kampfansicht ab (seit 5.19.0 ab Werk an): für Werkzeuge, die in Kampf oder Turret
        die gewohnte Fassung prüfen."""
        self.behalten = behalten
        self.ordner = Path(tempfile.mkdtemp(prefix="scc-stabil-"))
        self.app = self.ordner / "app"
        self.app.mkdir()
        shutil.copytree(SPIELORDNER, self.ordner / "sc" / "StarCitizen")
        self.port, self.spiel_port = freier_port(), freier_port()
        self.adresse = f"http://127.0.0.1:{self.port}"
        self._steuer = self.ordner / "spiel.json"
        self._spiel = self._programm = None
        self.binaer = self.app / "sc-cockpit"
        if programm:
            shutil.copy2(programm, self.binaer)
        else:  # aus dem Quelltext daneben bauen
            subprocess.run(["go", "build", "-o", str(self.binaer), "."], cwd=WURZEL / "quelltext" / "bridge", check=True)
        (self.app / "sc-cockpit.json").write_text(json.dumps({
            "port": self.port, "spiel_port": self.spiel_port, "sc_ordner": str(self.ordner / "sc" / "StarCitizen"),
            "oeffnen": "nein", "sprache": sprache, "update_suche": False,
            # seit 5.15.0: Die Einrichtung gilt als abgeschlossen, und die Game.log wird wie bisher mitgelesen (ab Werk ist sie aus)
            "eingerichtet": 1, "gamelog": True}), encoding="utf-8")
        if profil:
            (self.app / "profile.json").write_text(json.dumps({"v": 1, "pc": 1, "netz": 2, "profile": [{"daten": profil}] * 3}), encoding="utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.ende()

    # ---------------------------------------------------------------- Spiel
    def spiel_start(self):
        env = dict(os.environ, MOCK_PORT=str(self.spiel_port), MOCK_CTL=str(self._steuer))
        self._spiel = subprocess.Popen([sys.executable, str(SPIEL), str(PROTO), PASSPHRASE, str(AKTIONEN), "1"], env=env,
                                       stdout=open(self.ordner / "spiel.log", "ab"), stderr=subprocess.STDOUT)

        def offen():
            if self._spiel.poll() is not None:
                raise RuntimeError("Das Test-Spiel ist nicht gestartet, siehe " + str(self.ordner / "spiel.log"))
            socket.create_connection(("127.0.0.1", self.spiel_port), 0.5).close()
            return True
        warte(offen, 20, "Das Test-Spiel öffnet seinen Port nicht")

    def spiel_ende(self):
        """Beendet das Spiel hart, wie ein Absturz."""
        if self._spiel and self._spiel.poll() is None:
            self._spiel.kill()
            self._spiel.wait()
        self._spiel = None

    def spiel(self, **zustand):
        """Stellt das Spiel um. Schlüssel wie in pruefwerkzeug/LIESMICH.md, dazu stall, ganz, gs."""
        neu = self._steuer.with_suffix(".neu")
        neu.write_text(json.dumps(zustand), encoding="utf-8")
        os.replace(neu, self._steuer)
        warte(lambda: not self._steuer.exists(), 5, "Das Test-Spiel liest seine Steuerdatei nicht")

    # ---------------------------------------------------------------- Programm
    def programm_start(self):
        self._programm = subprocess.Popen([str(self.binaer), "-ordner", str(self.app), "-kein-fenster"],
                                          stdout=open(self.ordner / "programm.log", "ab"), stderr=subprocess.STDOUT)

        def bereit():
            if self._programm.poll() is not None:
                raise RuntimeError("SC Cockpit ist nicht gestartet, siehe " + str(self.ordner / "programm.log"))
            return self.get("/api/info").get("app") == "sc-cockpit"
        warte(bereit, 20, "SC Cockpit antwortet nicht")

    def programm_ende(self):
        """Beendet das Programm ordentlich, damit es seine Dateien schreibt."""
        if self._programm and self._programm.poll() is None:
            try:
                self.post("/api/beenden", {})
            except (OSError, ValueError):
                pass
            try:
                self._programm.wait(10)
            except subprocess.TimeoutExpired:  # hängt: erst bitten, dann beenden
                self._programm.terminate()
                try:
                    self._programm.wait(5)
                except subprocess.TimeoutExpired:
                    self._programm.kill()
                    self._programm.wait()
        self._programm = None

    def get(self, pfad, roh=False):
        antwort = _DIREKT.open(self.adresse + pfad, timeout=10).read()
        return antwort.decode("utf-8") if roh else json.loads(antwort)

    def post(self, pfad, daten):
        anfrage = urllib.request.Request(self.adresse + pfad, json.dumps(daten).encode("utf-8"), {"Content-Type": "application/json"})
        return json.loads(_DIREKT.open(anfrage, timeout=10).read())

    def gibt_es(self, pfad):
        """Ob das Programm diese Adresse kennt."""
        try:
            _DIREKT.open(self.adresse + pfad, timeout=10).close()
            return True
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return False
            raise

    def ende(self):
        self.programm_ende()
        self.spiel_ende()
        if not self.behalten:
            shutil.rmtree(self.ordner, ignore_errors=True)
