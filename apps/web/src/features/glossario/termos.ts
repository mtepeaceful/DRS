import type { IdDaBandeira } from '../../shared/lib/bandeirasDaPista';

export type Categoria = 'fim-de-semana' | 'estrategia' | 'carro' | 'bandeiras' | 'regras';

export const CATEGORIAS: Record<Categoria, string> = {
  'fim-de-semana': 'Fim de semana',
  estrategia: 'Estratégia e pneus',
  carro: 'Carro',
  bandeiras: 'Bandeiras e segurança',
  regras: 'Regras e campeonato',
};

export interface Termo {
  id: string;
  nome: string;
  tambem?: string;
  categoria: Categoria;
  definicao: string;
  relacionados: string[];
  /** O desenho da bandeira (ou placa) mostrado ao lado do nome. */
  bandeira?: IdDaBandeira;
  noSite?: { texto: string; para: string };
}

export const TERMOS: Termo[] = [
  {
    id: 'treino-livre',
    nome: 'Treino livre',
    categoria: 'fim-de-semana',
    definicao:
      'Sessões sem valer pontos em que as equipes acertam o carro, testam pneus e simulam corrida. Num fim de semana normal são três; com sprint, só um.',
    relacionados: ['classificacao', 'sprint'],
  },
  {
    id: 'classificacao',
    nome: 'Classificação',
    tambem: 'Q1, Q2 e Q3',
    categoria: 'fim-de-semana',
    definicao:
      'Sessão que define o grid de largada. É dividida em três partes: os mais lentos do Q1 e do Q2 são eliminados, e os dez que chegam ao Q3 disputam a pole position.',
    relacionados: ['pole-position', 'grid-de-largada'],
    noSite: { texto: 'Veja a classificação de cada GP no calendário', para: '/calendario' },
  },
  {
    id: 'pole-position',
    nome: 'Pole position',
    categoria: 'fim-de-semana',
    definicao:
      'A primeira posição do grid, conquistada por quem faz a volta mais rápida no Q3. Vale prestígio, mas não vale pontos.',
    relacionados: ['classificacao', 'grand-chelem'],
  },
  {
    id: 'grid-de-largada',
    nome: 'Grid de largada',
    categoria: 'fim-de-semana',
    definicao:
      'A formação dos carros antes da largada, em fila dupla, na ordem definida pela classificação e pelas punições.',
    relacionados: ['classificacao', 'penalidade-de-grid', 'largada-do-pit-lane'],
  },
  {
    id: 'volta-de-apresentacao',
    nome: 'Volta de apresentação',
    categoria: 'fim-de-semana',
    definicao:
      'Volta lenta antes da largada, para aquecer pneus e freios. Ao fim dela os carros param no grid e esperam as luzes vermelhas se apagarem.',
    relacionados: ['grid-de-largada'],
  },
  {
    id: 'sprint',
    nome: 'Sprint',
    categoria: 'fim-de-semana',
    definicao:
      'Corrida curta, de cerca de 100 km, disputada no sábado em alguns fins de semana. Tem classificação própria e dá pontos aos oito primeiros, de 8 a 1.',
    relacionados: ['pontuacao', 'classificacao'],
    noSite: { texto: 'Resultado das sprints no calendário', para: '/calendario' },
  },
  {
    id: 'podio',
    nome: 'Pódio',
    categoria: 'fim-de-semana',
    definicao:
      'Os três primeiros colocados de uma corrida, que sobem ao pódio para receber os troféus.',
    relacionados: ['pontuacao'],
  },
  {
    id: 'volta-mais-rapida',
    nome: 'Volta mais rápida',
    tambem: 'VR',
    categoria: 'fim-de-semana',
    definicao:
      'A volta de menor tempo de toda a corrida. Entre 2019 e 2024 valia um ponto extra para quem terminasse entre os dez primeiros; desde 2025 é só um registro.',
    relacionados: ['pontuacao', 'grand-chelem'],
  },
  {
    id: 'grand-chelem',
    nome: 'Grand Chelem',
    categoria: 'fim-de-semana',
    definicao:
      'Fim de semana perfeito: pole position, vitória, volta mais rápida e liderança em todas as voltas da corrida.',
    relacionados: ['pole-position', 'volta-mais-rapida'],
  },
  {
    id: 'parc-ferme',
    nome: 'Parc fermé',
    categoria: 'fim-de-semana',
    definicao:
      'Regime em que o carro não pode ser modificado. Começa na classificação e vai até a corrida, para que ninguém monte um carro só para a volta rápida.',
    relacionados: ['classificacao', 'largada-do-pit-lane'],
  },
  {
    id: 'largada-do-pit-lane',
    nome: 'Largada do pit lane',
    categoria: 'fim-de-semana',
    definicao:
      'Quando o carro sai dos boxes em vez do grid, depois que todos passaram. Acontece, por exemplo, quando a equipe mexe no carro durante o parc fermé.',
    relacionados: ['parc-ferme', 'grid-de-largada'],
  },
  {
    id: 'retardatario',
    nome: 'Retardatário',
    tambem: 'Volta atrás',
    categoria: 'fim-de-semana',
    definicao:
      'Piloto que levou volta do líder. Na classificação final aparece com "+1 volta", "+2 voltas" e assim por diante, em vez do tempo.',
    relacionados: ['bandeira-azul', 'nao-classificado'],
  },
  {
    id: 'nao-classificado',
    nome: 'Não classificado',
    tambem: 'NC',
    categoria: 'fim-de-semana',
    definicao:
      'Piloto que não completou ao menos 90% da distância do vencedor, em geral por abandono. Fica fora da classificação oficial da corrida.',
    relacionados: ['retardatario'],
  },
  {
    id: 'pit-stop',
    nome: 'Pit stop',
    categoria: 'estrategia',
    definicao:
      'Parada nos boxes para trocar pneus ou consertar o carro. As melhores equipes trocam os quatro pneus em pouco mais de dois segundos.',
    relacionados: ['undercut', 'overcut', 'stint', 'safety-car'],
  },
  {
    id: 'stint',
    nome: 'Stint',
    categoria: 'estrategia',
    definicao: 'Trecho da corrida entre dois pit stops, feito com o mesmo jogo de pneus.',
    relacionados: ['pit-stop', 'compostos'],
  },
  {
    id: 'undercut',
    nome: 'Undercut',
    categoria: 'estrategia',
    definicao:
      'Parar antes do rival para aproveitar os pneus novos, que são mais rápidos, e voltar à frente dele quando ele também parar.',
    relacionados: ['overcut', 'pit-stop'],
  },
  {
    id: 'overcut',
    nome: 'Overcut',
    categoria: 'estrategia',
    definicao:
      'O contrário do undercut: seguir com a pista livre enquanto o rival para, e ganhar a posição na sua própria parada.',
    relacionados: ['undercut', 'pit-stop'],
  },
  {
    id: 'compostos',
    nome: 'Compostos de pneus',
    tambem: 'Macio, médio e duro',
    categoria: 'estrategia',
    definicao:
      'Os pneus de pista seca têm borrachas diferentes: o macio é mais rápido e gasta antes, o duro dura mais e é mais lento. Na corrida seca, cada piloto precisa usar ao menos dois compostos.',
    relacionados: ['pneus-de-chuva', 'degradacao', 'stint'],
  },
  {
    id: 'pneus-de-chuva',
    nome: 'Pneus intermediários e de chuva',
    categoria: 'estrategia',
    definicao:
      'Pneus com sulcos para pista molhada. O intermediário serve para pista úmida; o de chuva, para muita água, porque escoa bem mais.',
    relacionados: ['compostos', 'bandeira-listrada'],
  },
  {
    id: 'degradacao',
    nome: 'Degradação',
    categoria: 'estrategia',
    definicao:
      'A perda de desempenho do pneu conforme ele se desgasta e esquenta. Define quantas voltas um jogo de pneus aguenta e, com isso, a estratégia.',
    relacionados: ['compostos', 'stint'],
  },
  {
    id: 'drs',
    nome: 'DRS',
    tambem: 'Drag Reduction System',
    categoria: 'carro',
    definicao:
      'Sistema que abria o flap da asa traseira em retas determinadas para reduzir o arrasto e facilitar ultrapassagens. Só podia ser usado por quem estava a menos de um segundo do carro da frente. Existiu de 2011 a 2025; em 2026 deu lugar à aerodinâmica ativa. É também o trocadilho do nome deste site, o Data Retrieval System.',
    relacionados: ['aerodinamica-ativa', 'vacuo', 'ar-sujo'],
    noSite: { texto: 'Abra e feche o DRS na garagem 3D de qualquer piloto', para: '/pilotos' },
  },
  {
    id: 'duelo-de-drs',
    nome: 'Duelo de DRS',
    categoria: 'estrategia',
    definicao:
      'A homenagem deste site ao DRS nas corridas da garagem. Quem passa pela detecção a menos de 1 s do carro da frente (a partir da volta 3, sem bandeira, sem chuva e fora das 2 voltas depois de uma relargada) pode abrir a asa na zona da reta: quanto mais cedo dentro da zona, mais ganha. O ataque escolhe dentro ou fora; quem defende escolhe também, e acertar o lado segura melhor. Na F1 de verdade, o DRS saiu em 2026: hoje há aerodinâmica ativa e o modo de ultrapassagem com energia elétrica extra.',
    relacionados: ['drs', 'aerodinamica-ativa', 'modo-de-ultrapassagem'],
    noSite: { texto: 'Abra o DRS numa corrida da garagem', para: '/corrida' },
  },
  {
    id: 'aerodinamica-ativa',
    nome: 'Aerodinâmica ativa',
    categoria: 'carro',
    definicao:
      'Asas dianteira e traseira que mudam de posição durante a volta: mais pressão nas curvas e menos arrasto nas retas. Chegou em 2026 junto com um modo de ultrapassagem que libera energia elétrica extra para quem está perto do carro da frente.',
    relacionados: ['drs', 'downforce', 'ers'],
  },
  {
    id: 'downforce',
    nome: 'Downforce',
    tambem: 'Pressão aerodinâmica',
    categoria: 'carro',
    definicao:
      'Força que o ar faz empurrando o carro contra o chão. Mais downforce permite fazer curvas mais rápido, mas costuma vir com mais arrasto nas retas.',
    relacionados: ['efeito-solo', 'aerodinamica-ativa'],
  },
  {
    id: 'efeito-solo',
    nome: 'Efeito solo',
    categoria: 'carro',
    definicao:
      'Downforce gerado pelo assoalho do carro, que acelera o ar por baixo dele. Foi marca da Lotus nos anos 70, proibido depois, e voltou em 2022.',
    relacionados: ['downforce', 'porpoising'],
  },
  {
    id: 'porpoising',
    nome: 'Porpoising',
    categoria: 'carro',
    definicao:
      'Quicar do carro em alta velocidade, quando o efeito solo puxa o assoalho para baixo, perde força perto do chão e solta de novo, em ciclo.',
    relacionados: ['efeito-solo'],
  },
  {
    id: 'vacuo',
    nome: 'Vácuo',
    tambem: 'Slipstream',
    categoria: 'carro',
    definicao:
      'Andar logo atrás de outro carro na reta, onde há menos resistência do ar, para ganhar velocidade e tentar a ultrapassagem.',
    relacionados: ['ar-sujo', 'drs'],
  },
  {
    id: 'ar-sujo',
    nome: 'Ar sujo',
    categoria: 'carro',
    definicao:
      'O ar turbulento deixado por um carro. Nas curvas, ele tira downforce de quem vem atrás e dificulta seguir de perto.',
    relacionados: ['vacuo', 'downforce'],
  },
  {
    id: 'halo',
    nome: 'Halo',
    categoria: 'carro',
    definicao:
      'Arco de titânio sobre o cockpit que protege a cabeça do piloto. Obrigatório desde 2018, já salvou pilotos em acidentes graves.',
    relacionados: ['safety-car'],
    noSite: { texto: 'Veja o halo no carro explicado', para: '/carro?peca=halo' },
  },
  {
    id: 'unidade-de-potencia',
    nome: 'Unidade de potência',
    categoria: 'carro',
    definicao:
      'O conjunto que move o carro: motor a combustão V6 turbo e o sistema híbrido que recupera e devolve energia elétrica.',
    relacionados: ['ers', 'penalidade-de-grid'],
  },
  {
    id: 'ers',
    nome: 'ERS',
    tambem: 'Sistema de recuperação de energia',
    categoria: 'carro',
    definicao:
      'Parte híbrida da unidade de potência: recupera energia nas frenagens, guarda numa bateria e devolve como potência extra.',
    relacionados: ['unidade-de-potencia', 'aerodinamica-ativa'],
  },
  {
    id: 'modo-de-ultrapassagem',
    nome: 'Modo de ultrapassagem',
    tambem: 'Overtake mode',
    categoria: 'carro',
    definicao:
      'O substituto do DRS a partir de 2026. Quem passa a menos de um segundo do carro da frente no ponto de detecção ganha energia elétrica extra para usar na volta seguinte e tentar a ultrapassagem.',
    relacionados: ['aerodinamica-ativa', 'ers', 'drs'],
  },
  {
    id: 'modo-de-curva-e-de-reta',
    nome: 'Modo de curva e modo de reta',
    tambem: 'Z-mode e X-mode',
    categoria: 'carro',
    definicao:
      'As duas posições das asas na aerodinâmica ativa de 2026. No modo de curva os flaps ficam fechados e o carro gruda no chão; no modo de reta eles abrem como uma persiana e o arrasto cai. Todos os carros usam, não só quem ataca.',
    relacionados: ['aerodinamica-ativa', 'downforce', 'drs'],
  },
  {
    id: 'pushrod-e-pullrod',
    nome: 'Pushrod e pullrod',
    categoria: 'carro',
    definicao:
      'Os dois jeitos de ligar a roda às molas da suspensão. No pushrod a barra sai de baixo da roda e empurra; no pullrod sai de cima e puxa. A escolha muda a altura das peças e o caminho do ar. Em 2026 quase todos usam pushrod na frente.',
    relacionados: ['downforce'],
  },
  {
    id: 'mousehole',
    nome: 'Mousehole',
    tambem: 'Toca do rato',
    categoria: 'carro',
    definicao:
      'Um furo na parede lateral do difusor que deixa entrar ar de fora para manter o fluxo colado por baixo do carro. Virou padrão nos carros de 2026.',
    relacionados: ['efeito-solo', 'downforce'],
  },
  {
    id: 'prancha',
    nome: 'Prancha',
    tambem: 'Plank',
    categoria: 'carro',
    definicao:
      'Tábua presa embaixo do assoalho que se desgasta quando o carro raspa no chão. É medida depois da corrida, e se estiver fina demais o piloto é desclassificado.',
    relacionados: ['efeito-solo', 'parc-ferme'],
  },
  {
    id: 'lastro',
    nome: 'Lastro',
    categoria: 'carro',
    definicao:
      'Peso extra preso em pontos escolhidos do carro para chegar ao peso mínimo, que em 2026 é de 768 kg. Quem fica abaixo do limite usa o lastro para equilibrar o carro; quem fica acima perde tempo, cerca de 0,3 s por volta a cada 10 kg.',
    relacionados: ['parc-ferme'],
  },
  {
    id: 'bandeira-verde',
    nome: 'Bandeira verde',
    categoria: 'bandeiras',
    bandeira: 'verde',
    definicao:
      'Pista livre. Aparece logo depois do trecho que estava com amarela, no começo das sessões e da volta de apresentação, e em toda a pista quando a corrida volta depois de um safety car ou de um VSC.',
    relacionados: ['bandeira-amarela', 'relargada'],
  },
  {
    id: 'bandeira-amarela',
    nome: 'Bandeira amarela',
    tambem: 'Amarela dupla',
    categoria: 'bandeiras',
    bandeira: 'amarela',
    definicao:
      'Perigo à frente, como um carro parado ou destroços. Com uma amarela, o piloto reduz e não pode ultrapassar naquele trecho. Com duas (amarela dupla), reduz bem mais e fica pronto para parar; na classificação, a volta quase sempre fica perdida. Vale só para o trecho sinalizado, pela bandeira dos fiscais ou pelos painéis de luz.',
    relacionados: ['bandeira-verde', 'safety-car', 'bandeira-vermelha'],
  },
  {
    id: 'bandeira-listrada',
    nome: 'Bandeira amarela e vermelha',
    tambem: 'Listrada',
    categoria: 'bandeiras',
    bandeira: 'listrada',
    definicao:
      'Amarela com listras vermelhas: pista escorregadia à frente, por óleo, água ou detritos. Não proíbe ultrapassar, mas pede cuidado na freada e na aceleração.',
    relacionados: ['bandeira-amarela', 'pneus-de-chuva'],
  },
  {
    id: 'bandeira-branca',
    nome: 'Bandeira branca',
    categoria: 'bandeiras',
    bandeira: 'branca',
    definicao:
      'Veículo lento no trecho à frente: um carro de serviço, uma ambulância ou um carro de corrida com problema voltando devagar aos boxes. Na F1 ela não indica a última volta, como em outras categorias.',
    relacionados: ['bandeira-amarela'],
  },
  {
    id: 'safety-car',
    nome: 'Safety car',
    categoria: 'bandeiras',
    bandeira: 'sc',
    definicao:
      'Carro de segurança que entra na pista depois de um acidente ou perigo. Os pilotos andam em fila atrás dele, sem ultrapassar, e as distâncias somem: quem tinha vantagem perde. Com o pelotão devagar, o pit stop custa bem menos tempo, e muitos aproveitam. Quando o carro de segurança apaga as luzes, ele sai naquela volta e vem a relargada.',
    relacionados: ['safety-car-virtual', 'relargada', 'pit-stop', 'bandeira-vermelha'],
  },
  {
    id: 'safety-car-virtual',
    nome: 'Safety car virtual',
    tambem: 'VSC',
    categoria: 'bandeiras',
    bandeira: 'vsc',
    definicao:
      'Neutralização sem o carro de segurança na pista: todos andam bem mais devagar, respeitando um tempo mínimo mostrado no volante, e por isso as distâncias entre eles se mantêm. Não pode ultrapassar, e o pit stop custa menos tempo. Quando aparece "VSC ending", a bandeira verde volta em poucos segundos.',
    relacionados: ['safety-car', 'pit-stop'],
  },
  {
    id: 'bandeira-vermelha',
    nome: 'Bandeira vermelha',
    categoria: 'bandeiras',
    bandeira: 'vermelha',
    definicao:
      'Sessão interrompida, por acidente grave, barreira danificada ou condições perigosas, como chuva forte. Todos reduzem e voltam devagar ao pit lane. Na corrida, as equipes podem trocar os pneus e consertar os carros durante a pausa, e a relargada segue a ordem de antes da interrupção.',
    relacionados: ['relargada', 'bandeira-amarela', 'safety-car'],
  },
  {
    id: 'relargada',
    nome: 'Relargada',
    tambem: 'Restart',
    categoria: 'bandeiras',
    definicao:
      'A volta da corrida depois de uma neutralização. Depois do safety car ela é lançada: o líder dita o ritmo e escolhe onde acelerar, e só se pode ultrapassar depois da linha de chegada. Depois da bandeira vermelha ela costuma ser parada, com os carros no grid, como na largada.',
    relacionados: ['safety-car', 'bandeira-vermelha', 'grid-de-largada'],
  },
  {
    id: 'bandeira-azul',
    nome: 'Bandeira azul',
    categoria: 'bandeiras',
    bandeira: 'azul',
    definicao:
      'Na corrida, avisa a um retardatário que um carro com uma volta a mais vem logo atrás: ele precisa deixar passar na primeira chance, ou é punido. No treino e na classificação, avisa que um carro mais rápido em volta lançada se aproxima.',
    relacionados: ['retardatario'],
  },
  {
    id: 'bandeira-preta-e-laranja',
    nome: 'Bandeira preta com disco laranja',
    categoria: 'bandeiras',
    bandeira: 'preta-laranja',
    definicao:
      'Mostrada com o número de um carro: ele tem um problema mecânico que pode ser perigoso para ele ou para os outros, como uma asa solta, e precisa ir aos boxes consertar.',
    relacionados: ['pit-stop', 'bandeira-preta'],
  },
  {
    id: 'bandeira-preta-e-branca',
    nome: 'Bandeira preta e branca',
    categoria: 'bandeiras',
    bandeira: 'preta-branca',
    definicao:
      'Dividida na diagonal e mostrada com o número de um carro: advertência por conduta antidesportiva, como sair dos limites de pista várias vezes. Se o piloto repetir, vem punição.',
    relacionados: ['limites-de-pista', 'bandeira-preta'],
  },
  {
    id: 'bandeira-preta',
    nome: 'Bandeira preta',
    categoria: 'bandeiras',
    bandeira: 'preta',
    definicao:
      'Mostrada com o número de um carro: o piloto está desclassificado e precisa voltar aos boxes e sair da prova. É raríssima na F1.',
    relacionados: ['bandeira-preta-e-branca', 'bandeira-preta-e-laranja'],
  },
  {
    id: 'bandeira-quadriculada',
    nome: 'Bandeira quadriculada',
    categoria: 'bandeiras',
    bandeira: 'quadriculada',
    definicao:
      'Fim da sessão ou da corrida. O primeiro a recebê-la na corrida é o vencedor; depois dela vêm a volta de desaceleração e o parc fermé.',
    relacionados: ['podio', 'parc-ferme'],
  },
  {
    id: 'pontuacao',
    nome: 'Pontuação',
    categoria: 'regras',
    definicao:
      'Na corrida, os dez primeiros pontuam: 25, 18, 15, 12, 10, 8, 6, 4, 2 e 1. Na sprint, os oito primeiros, de 8 a 1. Quem soma mais pontos no ano é campeão.',
    relacionados: ['campeonato-de-construtores', 'sprint', 'volta-mais-rapida'],
    noSite: { texto: 'Classificação do campeonato atual', para: '/classificacao' },
  },
  {
    id: 'campeonato-de-construtores',
    nome: 'Campeonato de construtores',
    categoria: 'regras',
    definicao:
      'Disputa entre as equipes, que somam os pontos dos seus dois pilotos. Existe desde 1958 e define a divisão do dinheiro do campeonato.',
    relacionados: ['pontuacao', 'teto-de-gastos'],
    noSite: { texto: 'Campeões de cada ano na história da F1', para: '/historia' },
  },
  {
    id: 'penalidade-de-grid',
    nome: 'Penalidade de grid',
    categoria: 'regras',
    definicao:
      'Punição que faz o piloto largar posições atrás da conquistada na classificação, por exemplo por trocar peças da unidade de potência além do limite da temporada.',
    relacionados: ['grid-de-largada', 'unidade-de-potencia'],
  },
  {
    id: 'limites-de-pista',
    nome: 'Limites de pista',
    tambem: 'Track limits',
    categoria: 'regras',
    definicao:
      'As linhas brancas que marcam a pista. Sair delas por completo invalida a volta na classificação e, se repetido na corrida, gera punição.',
    relacionados: ['classificacao', 'bandeira-preta-e-branca'],
  },
  {
    id: 'teto-de-gastos',
    nome: 'Teto de gastos',
    tambem: 'Cost cap',
    categoria: 'regras',
    definicao:
      'Limite anual de quanto cada equipe pode gastar para desenvolver e correr com os carros, em vigor desde 2021 para aproximar as grandes das pequenas.',
    relacionados: ['campeonato-de-construtores'],
  },
  {
    id: 'ecu',
    nome: 'ECU',
    tambem: 'Central eletrônica',
    categoria: 'carro',
    definicao:
      'O computador central do carro. É igual para todas as equipes por ordem da FIA e comanda motor, câmbio e parte elétrica. Também junta as leituras dos sensores.',
    relacionados: ['telemetria', 'unidade-de-potencia'],
    noSite: { texto: 'Siga os dados do carro até a sua tela', para: '/carro?ver=dados&parada=ecu' },
  },
  {
    id: 'telemetria',
    nome: 'Telemetria',
    categoria: 'carro',
    definicao:
      'Os dados que o carro manda para a equipe enquanto anda, como velocidade, freio, marcha e temperaturas. É mão única: a equipe lê, mas não pode mudar o carro à distância.',
    relacionados: ['ecu', 'pit-wall'],
    noSite: { texto: 'Veja o caminho da telemetria', para: '/carro?ver=dados&parada=antena' },
  },
  {
    id: 'transponder',
    nome: 'Transponder',
    categoria: 'carro',
    definicao:
      'Emissor que identifica o carro quando ele passa pelos laços enterrados na pista. Cada carro leva dois, e deles saem os tempos de volta e os intervalos.',
    relacionados: ['classificacao', 'volta-mais-rapida'],
    noSite: { texto: 'Veja onde ele fica no carro', para: '/carro?ver=dados&parada=transponders' },
  },
  {
    id: 'super-clipping',
    nome: 'Super clipping',
    categoria: 'carro',
    definicao:
      'Quando o motor a combustão carrega a bateria mesmo com o piloto de pé embaixo. O carro perde velocidade no fim da reta, mas guarda energia para usar depois.',
    relacionados: ['ers', 'lift-and-coast'],
    noSite: { texto: 'Veja o que muda na bateria em 2027', para: '/regras-de-2027' },
  },
  {
    id: 'pit-wall',
    nome: 'Pit wall',
    tambem: 'Mureta dos boxes',
    categoria: 'estrategia',
    definicao:
      'A bancada na beira da pista onde o chefe e os estrategistas acompanham a corrida e decidem quando parar.',
    relacionados: ['pit-stop', 'undercut', 'telemetria'],
    noSite: { texto: 'Veja o que chega até ela', para: '/carro?ver=dados&parada=pit-wall' },
  },
  {
    id: 'lift-and-coast',
    nome: 'Lift and coast',
    tambem: 'Tirar o pé e deixar rolar',
    categoria: 'estrategia',
    definicao:
      'Soltar o acelerador antes do ponto de freada e deixar o carro rolar. Gasta menos combustível e poupa os freios, em troca de um pouco de tempo.',
    relacionados: ['super-clipping', 'ers'],
  },
  {
    id: 'controle-de-prova',
    nome: 'Direção de prova',
    tambem: 'Race control, controle de prova',
    categoria: 'regras',
    definicao:
      'A sala da FIA que comanda a corrida: aciona bandeiras e safety car e manda os incidentes aos comissários, que decidem as punições.',
    relacionados: ['safety-car', 'limites-de-pista'],
    noSite: {
      texto: 'Veja como ela fala com os carros',
      para: '/carro?ver=dados&parada=direcao-de-prova',
    },
  },
];
