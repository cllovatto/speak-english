import { MISSIONS, MISSION_COUNT, WEEK_COUNT, missionLabel } from './missions.ts';

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export const t = {
  appTitle: 'English Speaking Challenge',
  kicker: "ANDRÉ'S ENGLISH MISSION",
  headline: 'My Daily Speaking Challenge',
  subtitle: `${MISSION_COUNT} missions · ${WEEK_COUNT} weeks · 1 audio a day`,

  login: {
    title: 'Quem está aí?',
    intro: 'Digite seu PIN para entrar.',
    pin: 'PIN',
    submit: 'Entrar',
    wrong: 'PIN incorreto. Tente de novo.',
    tooMany: 'Muitas tentativas. Espere um minuto e tente de novo.',
    offline: 'Não foi possível falar com o servidor. Verifique a internet.',
  },
  logout: 'Sair',
  teacherBadge: 'Modo teacher',

  howTo: {
    title: 'Como funciona?',
    intro: 'Grave um áudio de 30 a 60 segundos por dia, de segunda a sexta-feira, e envie para sua teacher.',
    steps: [
      'Escolha o desafio do dia e use as perguntas para organizar suas ideias.',
      'Você pode usar IA, com orientação de um responsável, para pesquisar, criar um texto simples e praticar a pronúncia. Entenda tudo o que vai falar.',
      'Escreva ou cole seu texto em inglês no campo do desafio. Use esse espaço para ler, treinar e gravar com calma e atenção.',
      'Grave o áudio aqui mesmo e escute. Se achar que pode melhorar, grave de novo.',
      'Envie para sua teacher. O próximo desafio abre assim que o áudio é enviado!',
    ],
    aiTitle: 'Como pedir ajuda à IA',
    aiPrompts: [
      '“Crie um pequeno texto em inglês A1/A2 com as minhas ideias.”',
      '“Me ajude a treinar a pronúncia deste texto em inglês americano.”',
      '“Faça perguntas simples sobre esse assunto para eu praticar.”',
    ],
  },

  progress: {
    score: (sent: number, pct: number) => `${sent}/${MISSION_COUNT} missions · ${pct}%`,
    keepGoing: (left: number) => `Keep going! ${plural(left, 'mission', 'missions')} to go.`,
    allDone: '🏆 All missions completed! Congratulations!',
    awaiting: (n: number) =>
      n === 0
        ? 'Tudo revisado. Nenhum áudio esperando feedback.'
        : `${plural(n, 'áudio esperando', 'áudios esperando')} feedback.`,
    newFeedback: (n: number) => `${plural(n, 'feedback novo', 'feedbacks novos')} da teacher!`,
  },
  live: {
    submitted: (mission: number) =>
      `🎙️ Novo áudio no desafio ${missionLabel(mission)}: ${MISSIONS[mission]?.title ?? ''}`,
    feedback: (mission: number) =>
      `💬 A teacher respondeu o desafio ${missionLabel(mission)}: ${MISSIONS[mission]?.title ?? ''}`,
    go: 'Ver desafio',
    close: '✕',
    closeLabel: 'Fechar aviso',
  },
  game: {
    title: 'Zorrossauro Attack',
    play: '🏆 Play',
    playLabel: 'Play the bonus game',
    leave: 'ESC to leave game',
    leaveTouch: 'Tap ✕ to leave game',
    close: '✕',
    closeLabel: 'Leave game',
    mute: 'Mute sound',
    soundOn: '🔊',
    soundOff: '🔇',
    wave: (n: number) => `Wave ${n}`,
    hint: 'Move the mouse to fly · click to shoot',
    hintTouch: 'Drag to fly · your ship fires by itself',
    warning: 'Warning!!',
    warningRest: 'Final Boss Zorrossauro on the way!!',
    gameOver: 'Game over',
    playAgain: 'Play again',
    thanks: 'Thanks for playing!',
    theEnd: 'The End',
  },
  next: 'Próximo desafio',
  nextTeacher: 'Próximo a revisar',
  filterPending: 'Mostrar apenas pendentes',
  filterAll: 'Mostrar todos',

  week: (week: number, sent: number, size: number) => `Week ${week + 1} · ${sent}/${size}${sent === size ? ' 🏆' : ''}`,

  mission: {
    locked: (mission: number) => `🔒 Envie o desafio ${missionLabel(mission - 1)} para desbloquear`,
    open: 'Para fazer',
    sent: 'Enviado · aguardando feedback',
    reviewed: 'Enviado · feedback recebido',
    newBadge: 'Novo!',
    model: 'MODEL PARAGRAPH',
    draftLabel: 'MY TEXT — Meu texto em inglês',
    draftPlaceholder: 'Escreva ou cole aqui seu texto em inglês para praticar e gravar.',
    draftEmpty: 'O aluno ainda não escreveu um texto.',
    saving: 'Salvando…',
    saved: 'Texto salvo ✓',
    saveFailed: 'Não foi possível salvar. Guarde uma cópia do texto.',
  },

  recorder: {
    title: 'Meu áudio',
    start: 'Gravar',
    stop: 'Parar',
    retake: 'Gravar de novo',
    send: 'Enviar para a teacher',
    saveReply: 'Salvar áudio de resposta',
    replySaved: 'Áudio de resposta salvo ✓',
    resend: 'Enviar nova versão',
    sending: 'Enviando…',
    sent: 'Áudio enviado para a teacher! ✓',
    recording: 'Gravando',
    limit: (seconds: number) => `máx. ${Math.round(seconds / 60)} min`,
    frozen: 'A teacher já deu feedback, então este áudio ficou guardado como está.',
    denied: 'O microfone foi bloqueado. Libere o acesso ao microfone nas configurações do navegador.',
    unsupported: 'Este navegador não consegue gravar áudio. Tente o Chrome ou o Safari atualizados.',
    failed: 'Não foi possível enviar. Tente de novo.',
    noAudio: 'O aluno ainda não enviou o áudio.',
    studentAudio: 'Áudio do aluno',
  },

  player: {
    play: 'Ouvir',
    pause: 'Pausar',
  },

  feedback: {
    title: 'Feedback da teacher',
    placeholder: 'Escreva um comentário para o aluno.',
    audioTitle: 'Resposta em áudio (opcional)',
    removeAudio: 'Remover áudio',
    save: 'Salvar feedback',
    saving: 'Salvando…',
    saved: 'Feedback salvo ✓',
    failed: 'Não foi possível salvar o feedback. Tente de novo.',
    waiting: 'Sua teacher ainda vai ouvir seu áudio.',
    needsSubmission: 'O feedback fica disponível depois que o aluno enviar o áudio.',
  },

  footer: 'One day, one audio, one step forward! 🚀',
  footerNote: 'Seus textos, áudios e feedbacks ficam guardados com segurança no servidor.',
  loadFailed: 'Não foi possível carregar seu progresso. Tente de novo em instantes.',
  retry: 'Tentar de novo',
  sessionExpired: 'Sua sessão terminou. Entre de novo.',
  seconds: (ms: number) => {
    const s = Math.max(0, Math.round(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  },
} as const;
