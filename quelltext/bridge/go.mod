module sccockpit

go 1.24

require (
	fyne.io/systray v1.12.2
	github.com/godbus/dbus/v5 v5.1.0
	github.com/jezek/xgb v1.3.1
	github.com/skip2/go-qrcode v0.0.0-20200617195104-da1b6568686e
	golang.org/x/sys v0.15.0
)

replace fyne.io/systray => github.com/fyne-io/systray v1.12.2

replace golang.org/x/sys => github.com/golang/sys v0.30.0
