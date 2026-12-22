/**
 * Gera o acervo do site (src/infra/acervo/dados) a partir do F1DB
 * (https://github.com/f1db/f1db, licença CC BY 4.0) e das listas da Jolpica,
 * que dão os ids usados nos endereços das páginas.
 *
 * Uso: node scripts/importar-f1db.mjs <f1db.db> <pasta com drivers.json, constructors.json e circuits.json>
 *
 * As listas da Jolpica são os vetores Drivers, Constructors e Circuits de
 * /drivers.json, /constructors.json e /circuits.json, com todas as páginas juntas.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { paisDaNacionalidade } from '../src/infra/f1/nacionalidades.ts';

const [, , caminhoDoBanco, pastaDaJolpica] = process.argv;

if (!caminhoDoBanco || !pastaDaJolpica) {
    throw new Error('Uso: node scripts/importar-f1db.mjs <f1db.db> <pasta das listas da Jolpica>');
}

const banco = new DatabaseSync(caminhoDoBanco, { readOnly: true });
const sql = (texto, ...valores) => banco.prepare(texto).all(...valores);
const lista = (nome) => JSON.parse(readFileSync(`${pastaDaJolpica}/${nome}.json`, 'utf8'));
const destino = fileURLToPath(new URL('../src/infra/acervo/dados/', import.meta.url));

const NAO_LARGOU = "('DNS','DNQ','DNPQ','DNP','EX')";
const TAMANHO_DO_RANKING = 10;

/** Um item por linha: o arquivo fica pequeno e a mudança de cada item aparece no diff. */
function gravar(nome, itens) {
    const linhas = Array.isArray(itens)
        ? `[\n${itens.map((item) => JSON.stringify(item)).join(',\n')}\n]\n`
        : `${JSON.stringify(itens)}\n`;
    writeFileSync(`${destino}${nome}.json`, linhas);
}

function comparavel(texto) {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z]/g, '');
}

function artigo(url) {
    const encontrado = url?.match(/^https?:\/\/en\.wikipedia\.org\/wiki\/(.+)$/)?.[1];

    return encontrado ? decodeURIComponent(encontrado).replaceAll('_', ' ') : null;
}

function agrupar(itens, chave) {
    return Map.groupBy(itens, chave);
}

// ---------------------------------------------------------------- corridas

const paises = new Map(
    sql('select id, alpha2_code from country').map((p) => [p.id, p.alpha2_code]),
);
const corridas = sql(`
  select r.id, r.year ano, r.round rodada, g.full_name gp, r.circuit_id circuito,
         r.circuit_layout_id tracado, r.direction sentido, r.course_length comprimento, r.turns curvas
  from race r join grand_prix g on g.id = r.grand_prix_id
  where exists (select 1 from race_data d where d.race_id = r.id and d.type = 'RACE_RESULT')
  order by r.id`);
const corridaPorId = new Map(corridas.map((corrida, ordem) => [corrida.id, { ...corrida, ordem }]));
const resultados = sql(`
  select race_id corrida, driver_id piloto, constructor_id equipe, engine_manufacturer_id motor,
         position_number posicao, position_text texto, race_pole_position pole,
         race_fastest_lap volta, race_grand_slam grandChelem
  from race_data where type = 'RACE_RESULT' order by race_id, position_display_order`);
const largou = (linha) => !NAO_LARGOU.includes(`'${linha.texto}'`);

// ---------------------------------------------------------------- ids

const pilotosDoF1db = sql('select * from driver');
const pilotoDaJolpica = new Map();
const f1dbDoPiloto = new Map();

for (const piloto of lista('drivers')) {
    const nome = `${piloto.givenName} ${piloto.familyName}`;
    const candidatos = pilotosDoF1db.filter((candidato) => {
        const mesmoSobrenome =
            comparavel(candidato.last_name) === comparavel(piloto.familyName) ||
            comparavel(candidato.name) === comparavel(nome) ||
            comparavel(candidato.full_name).includes(comparavel(piloto.familyName));

        return mesmoSobrenome && candidato.date_of_birth === piloto.dateOfBirth;
    });
    const achado =
        candidatos[0] ??
        pilotosDoF1db.find((candidato) => comparavel(candidato.name) === comparavel(nome));

    if (achado) {
        pilotoDaJolpica.set(achado.id, { id: piloto.driverId, nome });
        f1dbDoPiloto.set(piloto.driverId, achado);
    }
}

/** Ids da Jolpica que não viram o do F1DB só trocando `_` por `-`. */
const EQUIPES_COM_OUTRO_ID = {
    alfa: ['alfa-romeo'],
    ats: ['ats-wheels'],
    butterworth: ['aston-butterworth'],
    derrington: ['derrington-francis'],
    lago: ['talbot-lago'],
    lambo: ['modena'],
    leyton: ['leyton-house'],
    team_lotus: ['lotus'],
    mf1: ['midland'],
    moda: ['andrea-moda'],
    simca: ['simca-gordini'],
    tomaso: ['de-tomaso'],
    vhristensen: ['christensen'],
    sauber: ['sauber', 'kick-sauber'],
    rb: ['rb', 'racing-bulls'],
};
/** A Jolpica separa algumas equipes antigas pelo motor (Cooper-Climax, Lotus-Ford). */
const MOTORES = {
    ford: ['ford', 'cosworth'],
    pw: ['pratt-whitney'],
    seren: ['serenissima'],
};
const equipesDoF1db = new Map(sql('select * from constructor').map((e) => [e.id, e]));

function origemDaEquipe(id) {
    const direto = EQUIPES_COM_OUTRO_ID[id] ?? [id.replaceAll('_', '-')];

    if (direto.every((candidato) => equipesDoF1db.has(candidato))) {
        return { equipes: direto, motores: null };
    }

    const corte = id.indexOf('-');
    const base = id.slice(0, corte).replaceAll('_', '-');
    const motor = id.slice(corte + 1).replaceAll('_', '-');

    return corte > 0 && equipesDoF1db.has(base)
        ? { equipes: [base], motores: MOTORES[motor] ?? [motor] }
        : null;
}

const equipesDaJolpica = lista('constructors').map((equipe) => ({
    id: equipe.constructorId,
    nome: equipe.name.replaceAll('&amp;', '&'),
    pais: paisDaNacionalidade(equipe.nationality),
    wikipedia: artigo(equipe.url),
    origem: origemDaEquipe(equipe.constructorId),
}));

/** O id e o nome da Jolpica para uma equipe do F1DB; as com motor no id valem primeiro. */
function equipeNaJolpica(equipe, motor) {
    const doMotor = equipesDaJolpica.find(
        (e) => e.origem?.equipes.includes(equipe) && e.origem.motores?.includes(motor),
    );

    return (
        doMotor ??
        equipesDaJolpica.find((e) => e.origem?.equipes.includes(equipe) && !e.origem.motores) ??
        null
    );
}

const CIRCUITOS_COM_OUTRO_ID = {
    americas: 'austin',
    sochi: 'sirius',
    lemans: 'bugatti',
    albert_park: 'melbourne',
    boavista: 'porto',
    charade: 'clermont-ferrand',
    essarts: 'rouen',
    galvez: 'buenos-aires',
    george: 'east-london',
    losail: 'lusail',
    ricard: 'paul-ricard',
    rodriguez: 'mexico-city',
    spa: 'spa-francorchamps',
    red_bull_ring: 'spielberg',
    tremblant: 'mont-tremblant',
    vegas: 'las-vegas',
    las_vegas: 'caesars-palace',
    villeneuve: 'montreal',
    okayama: 'aida',
};
const circuitosDoF1db = new Map(sql('select * from circuit').map((c) => [c.id, c]));

function f1dbDoCircuito(circuito) {
    const id =
        CIRCUITOS_COM_OUTRO_ID[circuito.circuitId] ?? circuito.circuitId.replaceAll('_', '-');

    return circuitosDoF1db.get(id) ?? null;
}

// ---------------------------------------------------------------- pilotos

const porPiloto = agrupar(resultados, (linha) => linha.piloto);
const inscricoes = agrupar(
    sql(`select year ano, entrant_id inscrito, constructor_id equipe, driver_id piloto, rounds
       from season_entrant_driver where test_driver = 0 and rounds is not null`),
    (linha) => `${linha.ano}|${linha.inscrito}|${linha.equipe}`,
);
const juntos = new Map();

for (const [chave, linhas] of inscricoes) {
    const ano = Number(chave.split('|')[0]);

    for (const eu of linhas) {
        const minhas = new Set(eu.rounds.split(';'));

        for (const outro of linhas) {
            if (outro.piloto === eu.piloto) continue;
            const corridasJuntos = outro.rounds.split(';').filter((r) => minhas.has(r)).length;
            if (corridasJuntos === 0) continue;
            const meus = juntos.get(eu.piloto) ?? new Map();
            const antes = meus.get(outro.piloto) ?? { corridas: 0, anos: new Set() };
            antes.corridas += corridasJuntos;
            antes.anos.add(ano);
            meus.set(outro.piloto, antes);
            juntos.set(eu.piloto, meus);
        }
    }
}

const parentes = agrupar(
    sql('select * from driver_family_relationship order by driver_id, position_display_order'),
    (linha) => linha.driver_id,
);
const pilotosDoDia = agrupar(
    sql(`select race_id corrida, driver_id piloto, driver_of_the_day_percentage votos
       from race_data where type = 'DRIVER_OF_THE_DAY_RESULT' and position_display_order = 1
       order by race_id desc`),
    (linha) => linha.piloto,
);

function pessoa(id) {
    const daJolpica = pilotoDaJolpica.get(id);

    return daJolpica ?? { id: null, nome: pilotosDoF1db.find((p) => p.id === id).name };
}

function contar(linhas, criterio) {
    return new Set(linhas.filter(criterio).map((linha) => linha.corrida)).size;
}

const semPar = { pilotos: [], equipes: [], circuitos: [] };

const pilotos = lista('drivers').map((piloto) => {
    const nome = `${piloto.givenName} ${piloto.familyName}`;
    const origem = f1dbDoPiloto.get(piloto.driverId);
    const base = {
        id: piloto.driverId,
        nome,
        pais: paisDaNacionalidade(piloto.nationality),
        nascimento: piloto.dateOfBirth ?? null,
        wikipedia: artigo(piloto.url),
    };

    if (!origem) {
        semPar.pilotos.push(piloto.driverId);

        return { ...base, carreira: null };
    }

    const linhas = (porPiloto.get(origem.id) ?? []).filter(largou);
    const equipes = new Map();

    for (const linha of linhas) {
        const equipe = equipeNaJolpica(linha.equipe, linha.motor);
        if (equipe) equipes.set(equipe.id, { id: equipe.id, nome: equipe.nome });
    }

    return {
        ...base,
        carreira: {
            temporadas: [...new Set(linhas.map((l) => corridaPorId.get(l.corrida).ano))],
            corridas: origem.total_race_starts,
            vitorias: origem.total_race_wins,
            podios: origem.total_podiums,
            poles: origem.total_pole_positions,
            equipes: [...equipes.values()],
        },
        voltasRapidas: origem.total_fastest_laps,
        grandChelem: origem.total_grand_slams,
        falecimento: origem.date_of_death,
        pilotoDoDia: (pilotosDoDia.get(origem.id) ?? []).map(({ corrida, votos }) => {
            const { ano, rodada, gp } = corridaPorId.get(corrida);

            return { ano, rodada, gp, votos };
        }),
        parentes: (parentes.get(origem.id) ?? []).map((linha) => ({
            ...pessoa(linha.other_driver_id),
            tipo: linha.type,
        })),
        companheiros: [...(juntos.get(origem.id) ?? new Map())]
            .map(([id, { corridas: quantas, anos }]) => ({
                ...pessoa(id),
                corridas: quantas,
                anos: [...anos].sort((a, b) => a - b),
            }))
            .sort((a, b) => b.corridas - a.corridas || a.nome.localeCompare(b.nome))
            .slice(0, TAMANHO_DO_RANKING),
    };
});

// ---------------------------------------------------------------- equipes

const chassis = sql(`
  select s.year ano, s.constructor_id equipe, s.engine_manufacturer_id motor, c.full_name nome
  from season_entrant_chassis s join chassis c on c.id = s.chassis_id`);
const motores = sql(`
  select s.year ano, s.constructor_id equipe, s.engine_manufacturer_id motor, e.full_name nome
  from season_entrant_engine s join engine e on e.id = s.engine_id`);
const cronologia = agrupar(
    sql(`select * from constructor_chronology order by constructor_id, position_display_order`),
    (linha) => linha.constructor_id,
);

const equipes = equipesDaJolpica.map(({ origem, ...equipe }) => {
    if (!origem) {
        semPar.equipes.push(equipe.id);

        return { ...equipe, numeros: null };
    }

    const minha = (linha) =>
        origem.equipes.includes(linha.equipe) &&
        (origem.motores === null || origem.motores.includes(linha.motor));
    const daEquipe = resultados.filter(minha);
    const linhas = daEquipe.filter(largou);
    const carros = new Map();
    const anoDoCarro = (ano) => {
        if (!carros.has(ano)) carros.set(ano, { ano, chassis: new Set(), motores: new Set() });

        return carros.get(ano);
    };

    for (const linha of chassis.filter(minha)) anoDoCarro(linha.ano).chassis.add(linha.nome);
    for (const linha of motores.filter(minha)) anoDoCarro(linha.ano).motores.add(linha.nome);

    const linhagem = (cronologia.get(origem.equipes.at(-1)) ?? []).map((etapa) => {
        const outra = equipeNaJolpica(etapa.other_constructor_id, null);

        return {
            id: outra?.id ?? null,
            nome: equipesDoF1db.get(etapa.other_constructor_id).name,
            de: etapa.year_from,
            ate: etapa.year_to,
        };
    });

    return {
        ...equipe,
        numeros: {
            temporadas: [...new Set(linhas.map((l) => corridaPorId.get(l.corrida).ano))],
            corridas: contar(linhas, () => true),
            vitorias: contar(linhas, (l) => l.posicao === 1),
            podios: linhas.filter((l) => l.posicao !== null && l.posicao <= 3).length,
            poles: contar(daEquipe, (l) => l.pole === 1),
        },
        voltasRapidas: contar(linhas, (l) => l.volta === 1),
        carros: [...carros.values()]
            .sort((a, b) => b.ano - a.ano)
            .map(({ ano, ...carro }) => ({
                ano,
                chassis: [...carro.chassis].sort(),
                motores: [...carro.motores].sort(),
            })),
        linhagem: linhagem.length > 1 ? linhagem : [],
    };
});

// ---------------------------------------------------------------- circuitos

const vencedores = agrupar(
    resultados.filter((linha) => linha.posicao === 1),
    (linha) => linha.corrida,
);
const circuitos = lista('circuits').map((circuito) => {
    const origem = f1dbDoCircuito(circuito);
    const base = {
        id: circuito.circuitId,
        nome: circuito.circuitName,
        cidade: circuito.Location.locality,
        pais: circuito.Location.country,
        latitude: Number(circuito.Location.lat),
        longitude: Number(circuito.Location.long),
        wikipedia: artigo(circuito.url),
    };

    if (!origem) {
        semPar.circuitos.push(circuito.circuitId);

        return { ...base, pista: null, vencedores: [] };
    }

    const daqui = corridas.filter((corrida) => corrida.circuito === origem.id);
    const tracados = [...agrupar(daqui, (corrida) => corrida.tracado).values()].map((grupo) => ({
        comprimento: grupo.at(-1).comprimento,
        curvas: grupo.at(-1).curvas,
        corridas: grupo.length,
        anos: [...new Set(grupo.map((corrida) => corrida.ano))],
    }));

    return {
        ...base,
        pista: {
            tipo: origem.type,
            sentido: origem.direction,
            comprimento: origem.length,
            curvas: origem.turns,
            tracados: tracados.sort((a, b) => b.anos.at(-1) - a.anos.at(-1)),
        },
        vencedores: daqui.flatMap((corrida) =>
            (vencedores.get(corrida.id) ?? []).slice(0, 1).map((linha) => ({
                ano: corrida.ano,
                rodada: corrida.rodada,
                gp: corrida.gp,
                piloto: pessoa(linha.piloto).nome,
                equipe:
                    equipeNaJolpica(linha.equipe, linha.motor)?.nome ??
                    equipesDoF1db.get(linha.equipe).name,
            })),
        ),
    };
});

// ---------------------------------------------------------------- recordes

const nomesDosMotores = new Map(
    sql('select id, name, country_id from engine_manufacturer').map((m) => [m.id, m]),
);

/** Quem o recorde cita: o id abre a página do site; motores não têm página. */
const DONOS = {
    pilotos: {
        chave: (linha) => linha.piloto,
        apresentar: (id) => ({
            ...pessoa(id),
            pais: paises.get(pilotosDoF1db.find((p) => p.id === id).nationality_country_id) ?? null,
        }),
    },
    equipes: {
        chave: (linha) => linha.equipe,
        apresentar: (id) => ({
            id: equipeNaJolpica(id, null)?.id ?? null,
            nome: equipesDoF1db.get(id).name,
            pais: paises.get(equipesDoF1db.get(id).country_id) ?? null,
        }),
    },
    motores: {
        chave: (linha) => linha.motor,
        apresentar: (id) => ({
            id: null,
            nome: nomesDosMotores.get(id).name,
            pais: paises.get(nomesDosMotores.get(id).country_id) ?? null,
        }),
    },
};

const venceu = (linha) => linha.posicao === 1;
const CATEGORIAS = {
    vitorias: venceu,
    poles: (linha) => linha.pole === 1,
    voltasRapidas: (linha) => linha.volta === 1,
    podios: (linha) => linha.posicao !== null && linha.posicao <= 3,
    grandChelem: (linha) => linha.grandChelem === 1,
};

function ordenar(itens, apresentar) {
    return itens
        .filter(({ valor }) => valor > 0)
        .map(({ id, ...resto }) => ({ ...apresentar(id), ...resto }))
        .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome))
        .slice(0, TAMANHO_DO_RANKING);
}

function maiorSequencia(linhas, criterio) {
    let atual = [];
    let maior = [];

    for (const [corrida, doDia] of agrupar(linhas, (linha) => linha.corrida)) {
        atual = doDia.some(criterio) ? [...atual, corrida] : [];
        if (atual.length > maior.length) maior = atual;
    }

    const etapa = (id) => ({ ano: corridaPorId.get(id).ano, gp: corridaPorId.get(id).gp });

    return maior.length > 1
        ? { valor: maior.length, de: etapa(maior[0]), ate: etapa(maior.at(-1)) }
        : { valor: 0 };
}

function recordesDe(linhas) {
    return Object.fromEntries(
        Object.entries(DONOS).map(([dono, { chave, apresentar }]) => {
            const grupos = [...agrupar(linhas, chave)].filter(([id]) => id);
            const contagens = Object.entries(CATEGORIAS).map(([categoria, criterio]) => [
                categoria,
                ordenar(
                    grupos.map(([id, doGrupo]) => ({
                        id,
                        valor:
                            dono !== 'pilotos' && categoria === 'podios'
                                ? doGrupo.filter(criterio).length
                                : contar(doGrupo, criterio),
                    })),
                    apresentar,
                ),
            ]);
            const sequencias = [
                ['vitoriasSeguidas', CATEGORIAS.vitorias],
                ['polesSeguidas', CATEGORIAS.poles],
            ].map(([categoria, criterio]) => [
                categoria,
                ordenar(
                    grupos.map(([id, doGrupo]) => ({ id, ...maiorSequencia(doGrupo, criterio) })),
                    apresentar,
                ),
            ]);

            return [dono, Object.fromEntries([...contagens, ...sequencias])];
        }),
    );
}

// Quem fez a pole e não largou (Schumacher, França 1996) continua com a pole.
const queLargaram = resultados.filter((linha) => largou(linha) || linha.pole === 1);
const decada = (linha) => Math.floor(corridaPorId.get(linha.corrida).ano / 10) * 10;
const ultima = corridas.at(-1);
const recordes = {
    ate: { ano: ultima.ano, gp: ultima.gp },
    periodos: [
        { decada: null, ...recordesDe(queLargaram) },
        ...[...agrupar(queLargaram, decada)]
            .sort(([a], [b]) => b - a)
            .map(([inicio, linhas]) => ({ decada: inicio, ...recordesDe(linhas) })),
    ],
};

gravar('pilotos', pilotos);
gravar('equipes', equipes);
gravar('circuitos', circuitos);
gravar('recordes', recordes);

process.stdout.write(
    `Sem par no F1DB: ${JSON.stringify(semPar)}\n` +
        `${pilotos.length} pilotos, ${equipes.length} equipes, ${circuitos.length} circuitos\n`,
);
