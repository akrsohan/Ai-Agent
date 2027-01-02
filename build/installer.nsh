; Clear only the Haptic account session on a real uninstall.
; electron-builder also runs the old uninstaller during upgrades, so preserve the
; session whenever the installer marks the operation as an update.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    Delete "$APPDATA\haptic\haptic-auth-session.json"
  ${endIf}
!macroend
