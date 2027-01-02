; Remove only the Haptic account session on uninstall.
; Workspace state, projects, chats, provider keys and settings are intentionally preserved.
!macro customUnInstall
  Delete "$APPDATA\haptic\haptic-auth-session.json"
!macroend
