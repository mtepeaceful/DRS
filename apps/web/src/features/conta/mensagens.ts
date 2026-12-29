import { APELIDO, SENHA } from '@drs/contracts';
import { useTextos } from '../../shared/i18n/idioma';
import { ErroDaConta } from './api';

const TEXTOS = {
  pt: {
    INVALID_EMAIL_OR_PASSWORD: 'Email ou senha incorretos.',
    INVALID_PASSWORD: 'Senha incorreta.',
    USER_ALREADY_EXISTS: 'Já existe uma conta com esse email. Entre ou troque a senha.',
    USERNAME_IS_ALREADY_TAKEN: 'Esse apelido já tem dono. Tente outro.',
    INVALID_USERNAME:
      'Esse apelido não pode ser usado. Use só letras, números e _ e escolha outro.',
    USERNAME_TOO_SHORT: `O apelido precisa de pelo menos ${APELIDO.minimo} caracteres.`,
    USERNAME_TOO_LONG: `Use no máximo ${APELIDO.maximo} caracteres no apelido.`,
    PASSWORD_TOO_SHORT: `A senha precisa de pelo menos ${SENHA.minimo} caracteres.`,
    PASSWORD_TOO_LONG: `Use no máximo ${SENHA.maximo} caracteres na senha.`,
    INVALID_EMAIL: 'Digite um email válido.',
    INVALID_TOKEN: 'Esse link expirou ou já foi usado. Peça outro.',
    TOKEN_EXPIRED: 'Esse link expirou. Peça outro.',
    INVALID_USER:
      'Esse link é de outra conta. Saia desta conta e abra o link de novo, ou peça um link para esta.',
    USER_NOT_FOUND: 'A conta desse link não existe mais.',
    CARRO_FORA_DA_REGRA:
      'Esse carro usa peças que a equipe não pode usar ou passa do teto de gastos.',
    NAO_AUTENTICADO: 'Entre de novo na sua conta para continuar.',
    GOD_MODE_DESLIGADO:
      'Esse carro foi montado no god mode, que está desligado. Ligue a chave para guardar.',
    SEM_TROFEU: 'Você não tem troféu. Eles saem no evento da semana.',
    NAO_TEM_O_TOKEN: 'Você ainda não tem esse piloto.',
    EVENTO_AINDA_NAO: 'Falta correr mais para pegar este prêmio.',
    TROCA_CONSIGO: 'Escolha o apelido de um amigo.',
    PERFIL_NAO_ENCONTRADO: 'Ninguém usa esse apelido.',
    CONVITES_DEMAIS: 'Espere a resposta de um convite antes de mandar outro.',
    LIMITE_DE_TROCAS: 'Um de vocês já fez as trocas de hoje. Amanhã tem mais!',
    TROCA_NAO_SERVE: 'Essa troca não dá mais certo. Escolha outra peça.',
    TROCA_FECHADA: 'Esse convite já foi respondido.',
    CREDITOS_INSUFICIENTES: 'Créditos insuficientes. Corra para ganhar mais.',
    JA_TEM_A_PECA: 'Você já tem essa peça.',
    NAO_TEM_A_PECA: 'Você não tem essa peça.',
    NIVEL_MAXIMO: 'Essa peça já está no nível máximo.',
    PECA_EM_USO: 'Um carro guardado usa essa peça. Troque a peça no carro antes de vender.',
    PECA_NAO_COMPRADA:
      'Esse carro usa uma peça que você ainda não comprou. Compre na lista de peças.',
    VISUAL_NAO_GANHO:
      'Esse carro usa uma pintura ou um adesivo que você ainda não ganhou. Eles saem nos baús.',
    BASE_NAO_LIBERADA: 'Esse carro usa uma equipe de base que você ainda não liberou (aba Base).',
    PASSA_DO_TETO: 'Com as evoluções das peças, esse carro passa do teto de gastos.',
    EVOLUCAO_PASSA_DO_TETO:
      'Com essa evolução, um carro guardado passa do teto de gastos. Troque uma peça nele antes de evoluir.',
    SEM_GOD_MODE: 'Esta conta não tem god mode.',
    INVENTARIO_CHEIO: 'Inventário cheio. Venda peças em Peças e baús para abrir espaço.',
    SEM_BAU: 'Você não tem baú fechado. Corra para ganhar mais.',
    FALTAM_CARTAS: 'Faltam cartas dessa peça. Elas saem nos baús e na loja do dia.',
    JA_RESGATOU_HOJE: 'O prêmio de hoje já é seu. Volte amanhã!',
    BAU_AINDA_NAO: 'Esse baú ainda não está pronto.',
    FALTA_CONTRATO: 'Cumpra as 3 missões de hoje para abrir este baú.',
    JA_TEM_BAU_ABRINDO: 'Já tem um baú abrindo. Espere ele ficar pronto.',
    OFERTA_EXPIRADA: 'A loja do dia mudou. Veja as ofertas novas.',
    OFERTA_ESGOTADA: 'Essa oferta acabou.',
    RARIDADE_QUE_NAO_TEM: 'Você ainda não tem essa raridade da peça.',
    RARIDADE_PASSA_DO_TETO:
      'Com essa raridade, um carro guardado passa do teto de gastos. Troque uma peça nele antes.',
    SO_NO_GOD_MODE: 'Baús de teste só com o god mode ligado.',
    TROCA_NO_GOD_MODE: 'Desligue o god mode para trocar cartas com amigos.',
    RANK_BAIXO:
      'Esse carro ainda não corre no seu rank. Exponha no perfil e suba de liga para pilotar!',
    OUTRA_CATEGORIA: 'Todos na sala precisam de carros da mesma categoria.',
    VAGA_VAZIA: 'Guarde um carro nessa vaga antes de correr.',
    LIMITE_DO_DIA: 'Você já correu bastante hoje. Volte amanhã.',
    SEM_TENTATIVAS: 'Você já usou as 3 tentativas desta semana. Volte na segunda-feira.',
    SEM_CARREIRA: 'Comece uma carreira antes de largar.',
    CARREIRA_EM_ANDAMENTO: 'Você já tem uma carreira em andamento. Termine ou recomece.',
    CORRIDA_ENCERRADA: 'Essa corrida já terminou ou foi cancelada. Largue de novo.',
    CIRCUITO_DESCONHECIDO: 'Essa pista não existe.',
    EQUIPE_DESCONHECIDA: 'Essa equipe não existe.',
    SEM_CARRO_EXPOSTO: 'Esse perfil ainda não tem um carro para correr contra o seu.',
    DESAFIO_PROPRIO: 'Mande o link para um amigo: você não pode correr contra você mesmo.',
    DESAFIO_EXPIRADO: 'Esse link de desafio não existe ou já expirou.',
    MUITAS_TENTATIVAS: 'Muitas tentativas seguidas. Espere um minuto e tente de novo.',
    SEM_CONEXAO: 'Não deu para falar com o servidor. Confira a conexão e tente de novo.',
    ERRO_INESPERADO: 'Algo deu errado. Tente de novo em instantes.',
  },
  en: {
    INVALID_EMAIL_OR_PASSWORD: 'Wrong email or password.',
    INVALID_PASSWORD: 'Wrong password.',
    USER_ALREADY_EXISTS:
      'There is already an account with this email. Sign in or reset the password.',
    USERNAME_IS_ALREADY_TAKEN: 'That username is taken. Try another one.',
    INVALID_USERNAME:
      'This username cannot be used. Use only letters, numbers and _ and pick another one.',
    USERNAME_TOO_SHORT: `The username needs at least ${APELIDO.minimo} characters.`,
    USERNAME_TOO_LONG: `Use at most ${APELIDO.maximo} characters in the username.`,
    PASSWORD_TOO_SHORT: `The password needs at least ${SENHA.minimo} characters.`,
    PASSWORD_TOO_LONG: `Use at most ${SENHA.maximo} characters in the password.`,
    INVALID_EMAIL: 'Enter a valid email.',
    INVALID_TOKEN: 'This link has expired or was already used. Ask for a new one.',
    TOKEN_EXPIRED: 'This link has expired. Ask for a new one.',
    INVALID_USER:
      'This link belongs to another account. Sign out and open the link again, or ask for a link for this account.',
    USER_NOT_FOUND: 'The account of this link no longer exists.',
    CARRO_FORA_DA_REGRA: 'This car uses parts the team cannot use or goes over the cost cap.',
    NAO_AUTENTICADO: 'Sign in to your account again to continue.',
    GOD_MODE_DESLIGADO: 'This car was built in god mode, which is off. Turn it on to keep it.',
    SEM_TROFEU: 'You have no trophies. They come from the weekly event.',
    NAO_TEM_O_TOKEN: 'You do not have this driver yet.',
    EVENTO_AINDA_NAO: 'Race a bit more to claim this prize.',
    TROCA_CONSIGO: 'Pick a friend’s username.',
    PERFIL_NAO_ENCONTRADO: 'Nobody uses this username.',
    CONVITES_DEMAIS: 'Wait for an answer before sending another invite.',
    LIMITE_DE_TROCAS: 'One of you has used all trades today. More tomorrow!',
    TROCA_NAO_SERVE: 'This trade no longer works. Pick another part.',
    TROCA_FECHADA: 'This invite was already answered.',
    CREDITOS_INSUFICIENTES: 'Not enough credits. Race to earn more.',
    JA_TEM_A_PECA: 'You already own this part.',
    NAO_TEM_A_PECA: 'You do not own this part.',
    NIVEL_MAXIMO: 'This part is already at the top level.',
    PECA_EM_USO: 'A kept car uses this part. Swap it on the car before selling.',
    PECA_NAO_COMPRADA: 'This car uses a part you have not bought yet. Buy it in the parts list.',
    VISUAL_NAO_GANHO:
      'This car uses a livery or a sticker you have not won yet. They come out of crates.',
    BASE_NAO_LIBERADA: 'This car uses a base team you have not unlocked yet (Base tab).',
    PASSA_DO_TETO: 'With the part upgrades, this car goes over the cost cap.',
    EVOLUCAO_PASSA_DO_TETO:
      'With this upgrade, a kept car goes over the cost cap. Swap a part on it before upgrading.',
    INVENTARIO_CHEIO: 'Inventory full. Sell parts in Parts and crates to make room.',
    SEM_BAU: 'You have no closed crate. Race to earn more.',
    FALTAM_CARTAS: 'You need more cards of this part. Crates and the daily shop have them.',
    JA_RESGATOU_HOJE: 'Today’s prize is already yours. Come back tomorrow!',
    BAU_AINDA_NAO: 'This crate is not ready yet.',
    FALTA_CONTRATO: 'Complete today’s 3 missions to open this crate.',
    JA_TEM_BAU_ABRINDO: 'A crate is already opening. Wait until it is ready.',
    OFERTA_EXPIRADA: 'The daily shop has changed. See the new offers.',
    OFERTA_ESGOTADA: 'This offer is sold out.',
    RARIDADE_QUE_NAO_TEM: 'You do not own this rarity of the part yet.',
    RARIDADE_PASSA_DO_TETO:
      'With this rarity, a kept car goes over the cost cap. Swap a part on it first.',
    SO_NO_GOD_MODE: 'Test crates only with god mode on.',
    TROCA_NO_GOD_MODE: 'Turn god mode off to trade cards with friends.',
    SEM_TENTATIVAS: 'You have used your 3 tries this week. Come back on Monday.',
    SEM_CARREIRA: 'Start a career before racing.',
    CARREIRA_EM_ANDAMENTO: 'You already have a career going. Finish it or start over.',
    SEM_GOD_MODE: 'This account has no god mode.',
    RANK_BAIXO: 'This car is above your rank. Show it on your profile and move up to drive it!',
    OUTRA_CATEGORIA: 'Everyone in the room needs a car of the same category.',
    VAGA_VAZIA: 'Keep a car in this slot before racing.',
    LIMITE_DO_DIA: 'You have raced a lot today. Come back tomorrow.',
    CORRIDA_ENCERRADA: 'This race has already finished or was cancelled. Start again.',
    CIRCUITO_DESCONHECIDO: 'This track does not exist.',
    EQUIPE_DESCONHECIDA: 'This team does not exist.',
    SEM_CARRO_EXPOSTO: 'This profile has no car to race against yours yet.',
    DESAFIO_PROPRIO: 'Send the link to a friend: you cannot race against yourself.',
    DESAFIO_EXPIRADO: 'This challenge link does not exist or has expired.',
    MUITAS_TENTATIVAS: 'Too many attempts in a row. Wait a minute and try again.',
    SEM_CONEXAO: 'Could not reach the server. Check your connection and try again.',
    ERRO_INESPERADO: 'Something went wrong. Try again in a moment.',
  },
};

type Codigo = keyof (typeof TEXTOS)['pt'];

/** Mensagem da conta no idioma do site, a partir do código que a API devolve. */
export function useMensagemDaConta() {
  const t = useTextos(TEXTOS);

  return (erro: unknown) => {
    const codigo = erro instanceof ErroDaConta ? erro.codigo : 'ERRO_INESPERADO';
    const normalizado = codigo.startsWith('USER_ALREADY_EXISTS') ? 'USER_ALREADY_EXISTS' : codigo;

    return t[normalizado as Codigo] ?? t.ERRO_INESPERADO;
  };
}
