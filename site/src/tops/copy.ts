import type { Lang } from '../i18n';
import type { SoundId } from './sounds.generated.ts';

/** The words of the three tops, in the two languages being shown to choose from. */
const pt = {
  cta: 'Baixar para Windows',
  packs: 'Ver os 32 pacotes',
  about: 'O Chimer troca os sons do seu Windows 10 ou 11 pelos de outra época: 95, 98, XP, Vista ou 7. É de graça, e seus sons voltam quando você quiser.',
  pause: 'Parar a cena',
  resume: 'Mexer a cena',
  silent: 'Nesse Windows isto era mudo',
  building: { title: 'Um Windows em cada andar.', hint: 'Toque nas coisas dos quartos.' },
  sounds: {
    start: 'Abertura (o 11 não toca mais)', bin: 'Lixeira vazia', error: 'Erro', warn: 'Aviso', notify: 'Notificação',
    usb: 'Pen drive', permission: 'Pedido de permissão', battery: 'Bateria no fim', minimize: 'Minimizar',
  } as Record<SoundId, string>,
};

const en: typeof pt = {
  cta: 'Download for Windows',
  packs: 'See the 32 packs',
  about: 'Chimer swaps the sounds of your Windows 10 or 11 for the ones of another time: 95, 98, XP, Vista or 7. It is free, and your own sounds come back whenever you want.',
  pause: 'Stop the scene',
  resume: 'Start the scene',
  silent: 'This Windows did it in silence',
  building: { title: 'A Windows on every floor.', hint: 'Touch the things in the rooms.' },
  sounds: {
    start: 'Opening (11 no longer plays it)', bin: 'Empty bin', error: 'Error', warn: 'Warning', notify: 'Notification',
    usb: 'USB drive', permission: 'Asking permission', battery: 'Battery running out', minimize: 'Minimize',
  },
};

export type TopCopy = typeof pt;
export const topCopy = (lang: Lang): TopCopy => (lang === 'pt' ? pt : en);
