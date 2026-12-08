import { z } from 'zod';

const base = z.object({
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3333),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ORIGENS_PERMITIDAS: z
    .string()
    .default('')
    .transform((lista) =>
      lista
        .split(',')
        .map((origem) => origem.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url({ protocol: /^https?$/ }))),
  /** Assina os cookies da conta e os links dos emails. */
  SEGREDO_DA_CONTA: z.string().min(32, { error: 'Use um segredo com pelo menos 32 caracteres.' }),
  /** Endereço do site: a conta é atendida em /api/conta do mesmo domínio. */
  URL_DO_SITE: z.url({ protocol: /^https?$/ }).default('http://localhost:5173'),
  TAREFAS_EM_SEGUNDO_PLANO: z.stringbool().default(true),
  /** Temporada do calendário: `current` (segue a Jolpica) ou um ano fixo, como 2027. */
  TEMPORADA: z
    .string()
    .regex(/^(current|\d{4})$/, { error: 'Use "current" ou um ano, como 2027.' })
    .default('current'),
});

const armazenamento = z.discriminatedUnion('ARMAZENAMENTO', [
  z.object({
    ARMAZENAMENTO: z.literal('postgres'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  }),
  z.object({
    ARMAZENAMENTO: z.literal('memoria'),
  }),
]);

const envSchema = z.intersection(
  base,
  z.preprocess((valor) => ({ ARMAZENAMENTO: 'postgres', ...(valor as object) }), armazenamento),
);

export type Env = z.infer<typeof envSchema>;
export type ConfiguracaoDeArmazenamento = z.infer<typeof armazenamento>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return envSchema.parse(source);
}
