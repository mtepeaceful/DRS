import { and, count, desc, eq, gte, isNull, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { NovaTroca, TrocaRepository } from '../../application/ports/troca-repository.js';
import {
  type AvisoDeReparo,
  gravarCarteira,
  type Transacao,
  travarCarteira,
} from './carteira-repository-drizzle.js';
import type { Database } from './client.js';
import { trocasDeCartas, usuarios } from './schema.js';

function deQuemE(usuarioId: string) {
  return or(eq(trocasDeCartas.deId, usuarioId), eq(trocasDeCartas.paraId, usuarioId));
}

async function contarFeitas(db: Database | Transacao, usuarioId: string, desde: Date) {
  const [linha] = await db
    .select({ quantas: count() })
    .from(trocasDeCartas)
    .where(and(deQuemE(usuarioId), gte(trocasDeCartas.feitaEm, desde)));

  return linha?.quantas ?? 0;
}

export class TrocaRepositoryDrizzle implements TrocaRepository {
  constructor(
    private readonly db: Database,
    private readonly avisarReparo: AvisoDeReparo = () => {},
  ) {}

  async pessoa(apelido: string) {
    const [linha] = await this.db
      .select({ id: usuarios.id, apelido: usuarios.displayUsername, nome: usuarios.username })
      .from(usuarios)
      .where(and(eq(usuarios.username, apelido.toLowerCase()), eq(usuarios.emailVerified, true)));

    return linha ? { id: linha.id, apelido: linha.apelido ?? linha.nome ?? apelido } : null;
  }

  async abertas(usuarioId: string) {
    const de = alias(usuarios, 'de');
    const para = alias(usuarios, 'para');
    const linhas = await this.db
      .select({
        troca: trocasDeCartas,
        de: { apelido: de.displayUsername, nome: de.username },
        para: { apelido: para.displayUsername, nome: para.username },
      })
      .from(trocasDeCartas)
      .innerJoin(de, eq(trocasDeCartas.deId, de.id))
      .innerJoin(para, eq(trocasDeCartas.paraId, para.id))
      .where(and(deQuemE(usuarioId), isNull(trocasDeCartas.feitaEm)))
      .orderBy(desc(trocasDeCartas.criadaEm));

    return linhas.map(({ troca, de: quemDa, para: quemRecebe }) => ({
      id: troca.id,
      deId: troca.deId,
      paraId: troca.paraId,
      da: troca.da,
      quer: troca.quer,
      de: quemDa.apelido ?? quemDa.nome ?? '',
      para: quemRecebe.apelido ?? quemRecebe.nome ?? '',
    }));
  }

  feitas(usuarioId: string, desde: Date) {
    return contarFeitas(this.db, usuarioId, desde);
  }

  async criar(troca: NovaTroca) {
    await this.db.insert(trocasDeCartas).values(troca);
  }

  async apagar(id: string) {
    await this.db
      .delete(trocasDeCartas)
      .where(and(eq(trocasDeCartas.id, id), isNull(trocasDeCartas.feitaEm)));
  }

  async fechar(id: string, desde: Date, mudar: Parameters<TrocaRepository['fechar']>[2]) {
    const reparos: Parameters<AvisoDeReparo>[0][] = [];
    const minha = await this.db.transaction(async (tx) => {
      // Trava o convite: dois toques em "aceitar" não trocam duas vezes.
      const [troca] = await tx
        .select()
        .from(trocasDeCartas)
        .where(and(eq(trocasDeCartas.id, id), isNull(trocasDeCartas.feitaEm)))
        .for('update');
      if (!troca) return null;

      // Sempre na mesma ordem: duas trocas cruzadas não travam uma à outra.
      const travadas = new Map<string, Awaited<ReturnType<typeof travarCarteira>>>();
      for (const usuarioId of [troca.deId, troca.paraId].sort()) {
        const travada = await travarCarteira(tx, usuarioId);
        travadas.set(usuarioId, travada);
        if (travada && travada.defeitos.length > 0) {
          reparos.push({ usuarioId, defeitos: travada.defeitos });
        }
      }
      const de = travadas.get(troca.deId);
      const para = travadas.get(troca.paraId);
      if (!de || !para) return null;

      const nova = mudar(troca, {
        de: de.carteira,
        para: para.carteira,
        feitasDe: await contarFeitas(tx, troca.deId, desde),
        feitasPara: await contarFeitas(tx, troca.paraId, desde),
      });

      await gravarCarteira(tx, troca.deId, nova.de);
      await gravarCarteira(tx, troca.paraId, nova.para);
      await tx.update(trocasDeCartas).set({ feitaEm: new Date() }).where(eq(trocasDeCartas.id, id));

      return nova.para;
    });

    for (const reparo of reparos) this.avisarReparo(reparo);

    return minha;
  }
}
