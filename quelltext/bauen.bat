@echo off
rem Baut SC-Cockpit.exe aus dem Quelltext.
rem Voraussetzung: Go 1.24 oder neuer (https://go.dev/dl/) und Git fuer die Abhaengigkeiten.
rem Beide Oberflaechen liegen schon fertig in bridge\assets\ui (index.html = MFD, klassik.html = Klassik).
rem Nach Aenderungen in ui\src, ui\klassik, ui\gemeinsam.js oder am Woerterbuch ui\i18n\en.json zuerst:
rem   python ui\build.py
cd /d "%~dp0bridge"
go build -trimpath -ldflags "-H=windowsgui -s -w" -o "%~dp0SC-Cockpit.exe" .
if errorlevel 1 (
  echo.
  echo Bau fehlgeschlagen. Falls Abhaengigkeiten nicht geladen werden: in bridge\go.mod die beiden
  echo Zeilen mit "replace" loeschen, dann "go mod tidy" ausfuehren und erneut bauen.
  pause
  exit /b 1
)
echo Fertig: %~dp0SC-Cockpit.exe
pause
