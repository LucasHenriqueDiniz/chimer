import type { Lang } from '../../i18n';
import type { EraId } from '../sounds.generated.ts';

interface EraWords {
  /** What is written in the notepad, in the error and in the balloon. */
  note: string;
  error: string;
  bubble: string;
}

const pt = {
  title: ['Seu Windows com som de', '.'],
  hint: 'Gire o botão dos anos. Depois mexa no computador.',
  dial: 'Escolha o ano',
  start: 'Iniciar', bin: 'Lixeira', file: 'nao_abra.exe', news: 'Avisos', stick: 'Encaixar o pen drive', pull: 'Tirar o pen drive',
  notepad: 'Recado', minimize: 'Minimizar', open: 'Abrir o recado', ok: 'OK', errorTitle: 'Erro', ask: 'O recado quer abrir um arquivo chamado “não abra”. Tem certeza?', yes: 'Abrir mesmo assim', no: 'Melhor não',
  booting: 'Ligando', wrong: ['Do outro lado', 'Do outro lado de novo', 'Agora vai'],
  eras: {
    95: { note: 'Comprar disquete. O trabalho não coube em 11.', error: 'O programa executou uma operação ilegal. Ninguém foi preso.', bubble: '1 mensagem nova. Chegou em 4 minutos.' },
    98: { note: 'NÃO TIRE O TELEFONE DO GANCHO. Estou baixando uma música desde ontem.', error: 'A tela azul foi cancelada por falta de tinta.', bubble: 'Você recebeu uma corrente. Mande para 15 amigos.' },
    xp: { note: 'Fique ausente e volte 9 vezes, para ela ver que entrei.', error: 'Erro: a operação foi concluída com êxito.', bubble: 'Alguém chamou a sua atenção.' },
    vista: { note: 'Comprar mais memória. Comprar mais memória.', error: 'Tem certeza de que quer ver este erro?', bubble: 'A nota do seu computador é 1,0.' },
    7: { note: 'Não mexer em nada. Está funcionando.', error: 'Uma solução foi encontrada: ligar para o sobrinho.', bubble: 'O antívirus venceu. De novo.' },
    10: { note: 'Atualizando. Não desligue. 99%.', error: 'Algo deu errado. É tudo o que sabemos.', bubble: 'Vamos reiniciar no meio da sua reunião.' },
  } as Record<EraId, EraWords>,
};

const en: typeof pt = {
  title: ['Your Windows, sounding like', '.'],
  hint: 'Turn the knob to a year. Then play with the computer.',
  dial: 'Choose the year',
  start: 'Start', bin: 'Bin', file: 'do_not_open.exe', news: 'News', stick: 'Plug in the USB drive', pull: 'Take out the USB drive',
  notepad: 'Note', minimize: 'Minimize', open: 'Open the note', ok: 'OK', errorTitle: 'Error', ask: 'The note wants to open a file called “do not open”. Are you sure?', yes: 'Open it anyway', no: 'Better not',
  booting: 'Turning on', wrong: ['Other way up', 'Other way up again', 'There it goes'],
  eras: {
    95: { note: 'Buy floppy disks. The essay did not fit on 11.', error: 'The program performed an illegal operation. Nobody was arrested.', bubble: '1 new message. It took 4 minutes.' },
    98: { note: 'DO NOT PICK UP THE PHONE. I have been downloading a song since yesterday.', error: 'The blue screen was cancelled. We ran out of ink.', bubble: 'You got a chain letter. Send it to 15 friends.' },
    xp: { note: 'Go away and come back 9 times, so she sees I am online.', error: 'Error: the operation completed successfully.', bubble: 'Someone sent you a nudge.' },
    vista: { note: 'Buy more memory. Buy more memory.', error: 'Are you sure you want to see this error?', bubble: 'Your computer scores 1.0.' },
    7: { note: 'Do not touch anything. It works.', error: 'A solution was found: call your nephew.', bubble: 'The antivirus expired. Again.' },
    10: { note: 'Updating. Do not turn off. 99%.', error: 'Something went wrong. That is all we know.', bubble: 'We will restart in the middle of your meeting.' },
  },
};

export type MachineWords = typeof pt;
export const machineWords = (lang: Lang): MachineWords => (lang === 'pt' ? pt : en);
