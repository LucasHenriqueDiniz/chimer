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
        ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --put-back-sounds' $0
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend
