module sccockpit

go 1.24

require (
	fyne.io/systray v1.12.2
	github.com/skip2/go-qrcode v0.0.0-20200617195104-da1b6568686e
	golang.org/x/sys v0.15.0
)

require github.com/godbus/dbus/v5 v5.1.0 // indirect

replace fyne.io/systray => github.com/fyne-io/systray v1.12.2

replace golang.org/x/sys => github.com/golang/sys v0.30.0
