; Runs before anything is removed. The registry points at sound files that live
; in this app's data folder, so uninstalling with a pack applied used to leave a
; scheme nobody could undo, or a silent PC if the data was deleted too.
!macro NSIS_HOOK_PREUNINSTALL
  ${If} $UpdateMode <> 1
    ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --uses-sounds' $0
    ${If} $0 = 10
      ; An update by hand also goes through this uninstaller, and then losing
      ; the applied pack would be a surprise, so it asks. It does not ask when
      ; the sound files are about to be deleted: there is only one good answer.
      StrCpy $1 1
      ${If} $DeleteAppDataCheckboxState <> 1
      ${AndIf} $PassiveMode <> 1
        MessageBox MB_YESNO|MB_ICONQUESTION "Bring back the sounds you had before ${PRODUCTNAME}?$\n$\nChoose No only if you are updating ${PRODUCTNAME} and want to keep the current sounds." /SD IDYES IDYES +2
        StrCpy $1 0
      ${EndIf}
      ${If} $1 = 1
        ClearErrors
        ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --put-back-sounds' $0
        ${If} ${Errors}
        ${OrIf} $0 <> 0
          ; Some sounds are still Chimer's, so the files they play and the
          ; backups that could fix it must outlive the program.
          StrCpy $DeleteAppDataCheckboxState 0
          MessageBox MB_OK|MB_ICONEXCLAMATION "Some sounds could not be put back, so ${PRODUCTNAME}'s sound files and backups were kept.$\n$\nInstall ${PRODUCTNAME} again to retry, or choose a sound scheme in the Windows Sound settings." /SD IDOK
        ${EndIf}
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend

; Up to 0.5.0 a developer check that writes to the sound scheme was installed
; too. An update only replaces files it knows about, so it has to be told.
!macro NSIS_HOOK_POSTINSTALL
  Delete "$INSTDIR\probe.exe"
  ${If} ${Silent} ; with a window, .onGUIEnd does it
    !insertmacro LOOK_AT_ICONS_AGAIN
  ${EndIf}
!macroend

; Windows remembers the icon a file had and went on showing the old one on the
; desktop after an update, restarts included, until something said
; SHCNE_ASSOCCHANGED. It only works on what is already on the screen, so it waits
; for the shortcut to get there; SHCNF_FLUSH then waits for the answer. On Windows
; 11 an icon pinned to the taskbar still only changes at the next sign-in.
!macro LOOK_AT_ICONS_AGAIN
  Sleep 3000
  System::Call "shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)"
!macroend

; With a window, the desktop shortcut is only made as the last page closes.
Function .onGUIEnd
  !insertmacro LOOK_AT_ICONS_AGAIN
FunctionEnd
