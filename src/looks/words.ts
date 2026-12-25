import type { Lang } from "../i18n";

/** Short words for the two looks. Only Portuguese and English while they are being chosen. */
const pt = {
  now: "No seu Windows agora", own: "Seus sons", ownHint: "Os de antes do Chimer", changed: "com trocas suas",
  packs: "Pacotes", saved: "Guardados", settings: "Ajustes", search: "Procurar um pacote", none: "Nenhum pacote com esse nome.",
  families: { system: "Windows", win7: "Temas do Windows 7", vista: "Temas do Vista", plus: "Plus!", mine: "Seus" },
  make: "Montar o seu", sounds: "sons", listen: "Ouvir", back: "Voltar", put: "Colocar no Windows", putting: "Colocando", inUse: "Já está no Windows",
  press: "Toque num quadrado para ouvir.", change: "Trocar o som", mute: "Deixar mudo", system: "Som do Windows", file: "Usar um arquivo meu",
  fromPack: "Som do pacote", fromOther: "Som do {name}", fromFile: "Arquivo seu", isMute: "Mudo", isSystem: "Fica o som do Windows", silentThen: "O {name} fazia isto em silêncio", unheard: "O Windows 10 e o 11 não tocam mais este",
  pick: "Escolha outro som para: {event}", pickEmpty: "Nenhum outro pacote tem este som.", close: "Fechar",
  done: "{name} está no seu Windows.", kept: "Os sons de antes ficaram guardados.", undo: "Desfazer", undone: "Os sons de antes voltaram.", failed: "Não deu certo. Seus sons não mudaram.",
  giveBack: "Voltar aos meus sons", savedTitle: "Sons guardados", savedText: "Cada troca guarda os sons de antes. Escolha para onde voltar.", bring: "Trazer de volta", first: "O começo", before: "Antes de {name}", restoring: "Voltando",
  theme: "Cor", light: "Clara", dark: "Escura", auto: "Igual ao Windows", language: "Idioma", updates: "Avisar quando sair versão nova", on: "Sim", off: "Não", tour: "Ver o passo a passo", support: "Apoiar o projeto", about: "Chimer {version}, de graça e de código aberto. Os sons são da Microsoft.", loading: "Buscando os pacotes", retry: "Tentar de novo", loadError: "Não consegui buscar os pacotes.",
  use: "Usar no meu Windows", mix: "Trocar sons", mixDone: "Pronto", mixHint: "Toque no que quer trocar.", playHint: "Esta é a sua área de trabalho com estes sons. Mexa nela.", next: "Próximo pacote", previous: "Pacote anterior", reset: "Desfazer trocas",
  events: { SystemAsterisk: "Informação", SystemExclamation: "Aviso", SystemHand: "Erro", SystemQuestion: "Pergunta", ".Default": "Som geral", MenuCommand: "Menu", "Notification.Default": "Notificação", "Notification.IM": "Mensagem", "Notification.Mail": "E-mail", "Notification.Reminder": "Lembrete", "Notification.SMS": "SMS", DeviceConnect: "Ligar USB", DeviceDisconnect: "Tirar USB", DeviceFail: "USB falhou", LowBatteryAlarm: "Bateria baixa", CriticalBatteryAlarm: "Bateria no fim", Navigating: "Abrir pasta", EmptyRecycleBin: "Lixeira", BlockedPopup: "Pop-up", Open: "Abrir", Close: "Fechar", Minimize: "Minimizar", Maximize: "Maximizar", RestoreUp: "Encolher", RestoreDown: "Reabrir", WindowsLogon: "Entrar", WindowsLogoff: "Sair", WindowsUAC: "Permissão" } as Record<string, string>,
  desk: { file: "Arquivo", photos: "Fotos", game: "Jogo", toast: ["Atualização pronta", "Oi, sumido", "Nota da escola", "Tomar água", "Seu código é 4821"], error: "Deu erro", warn: "Disco cheio", info: "Tudo certo", ask: "Salvar antes?" },
};
const en: typeof pt = {
  now: "In your Windows now", own: "Your sounds", ownHint: "The ones from before Chimer", changed: "with your changes",
  packs: "Packs", saved: "Saved", settings: "Settings", search: "Find a pack", none: "No pack with that name.",
  families: { system: "Windows", win7: "Windows 7 themes", vista: "Vista themes", plus: "Plus!", mine: "Yours" },
  make: "Make your own", sounds: "sounds", listen: "Listen", back: "Back", put: "Put it in Windows", putting: "Putting it in", inUse: "Already in Windows",
  press: "Press a square to hear it.", change: "Change the sound", mute: "Mute it", system: "Windows sound", file: "Use my own file",
  fromPack: "Pack sound", fromOther: "Sound from {name}", fromFile: "Your file", isMute: "Muted", isSystem: "Keeps the Windows sound", silentThen: "{name} did this in silence", unheard: "Windows 10 and 11 no longer play this one",
  pick: "Choose another sound for: {event}", pickEmpty: "No other pack has this sound.", close: "Close",
  done: "{name} is in your Windows.", kept: "The sounds from before were saved.", undo: "Undo", undone: "The sounds from before are back.", failed: "That did not work. Your sounds did not change.",
  giveBack: "Back to my sounds", savedTitle: "Saved sounds", savedText: "Every change saves the sounds from before. Choose where to go back to.", bring: "Bring back", first: "The beginning", before: "Before {name}", restoring: "Going back",
  theme: "Colour", light: "Light", dark: "Dark", auto: "Same as Windows", language: "Language", updates: "Tell me about new versions", on: "Yes", off: "No", tour: "Show me how", support: "Support the project", about: "Chimer {version}, free and open source. The sounds are Microsoft's.", loading: "Fetching the packs", retry: "Try again", loadError: "The packs could not be fetched.",
  use: "Use in my Windows", mix: "Change sounds", mixDone: "Done", mixHint: "Press what you want to change.", playHint: "This is your desktop with these sounds. Play with it.", next: "Next pack", previous: "Previous pack", reset: "Undo changes",
  events: { SystemAsterisk: "Information", SystemExclamation: "Warning", SystemHand: "Error", SystemQuestion: "Question", ".Default": "General", MenuCommand: "Menu", "Notification.Default": "Notification", "Notification.IM": "Message", "Notification.Mail": "Email", "Notification.Reminder": "Reminder", "Notification.SMS": "SMS", DeviceConnect: "USB in", DeviceDisconnect: "USB out", DeviceFail: "USB failed", LowBatteryAlarm: "Low battery", CriticalBatteryAlarm: "Battery dying", Navigating: "Open folder", EmptyRecycleBin: "Bin", BlockedPopup: "Pop-up", Open: "Open", Close: "Close", Minimize: "Minimise", Maximize: "Maximise", RestoreUp: "Shrink", RestoreDown: "Reopen", WindowsLogon: "Sign in", WindowsLogoff: "Sign out", WindowsUAC: "Permission" },
  desk: { file: "File", photos: "Photos", game: "Game", toast: ["Update ready", "Hey, stranger", "School grades", "Drink water", "Your code is 4821"], error: "It broke", warn: "Disk full", info: "All good", ask: "Save first?" },
};
export type LookWords = typeof pt;
export const lookWords = (lang: Lang): LookWords => (lang === "pt" ? pt : en);
export const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
