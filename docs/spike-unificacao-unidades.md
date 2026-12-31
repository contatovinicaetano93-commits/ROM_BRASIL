# Spike: unificação Brasil + Iguatemi (unidade pela sessão)

Prova de conceito. Flag `ROM_UNIFIED_UNITS` desligada por padrão: os deploys atuais de uma unidade não mudam.

## Mecanismo

1. Login grava `homeUnit` (e `flowRole`) na sessão v3.
2. `resolveUnitContext` lê a sessão. Query `unit`/`unidade`, header `x-rom-unit` e cookie `rom_unit_scope` só valem para backoffice.
3. Rotas migradas chamam `withUnitScope`, que abre um ALS. `getSql()` / `getIntranetSql()` escolhem o banco da unidade ativa.
4. Cache em memória (`cachedFetch`, `ttlGetOrSet`) ganha prefixo `u=<unidade>:` quando o ALS está ativo.

Backoffice (escolhe Brasil, Iguatemi ou Todas): `admin`, `financeiro`, `estoque`, `mkt`, RH (`flow_role=admin_rh` ou módulos folha/currículos).

Gestor de unidade (`staff` + módulo `dashboard`) e linha de frente / profissional: só a unidade de casa. Pedido adulterado → 403.

## Inventário — ROM_PANEL / config por unidade

### Migrado neste spike (lê o contexto da sessão quando a flag está ligada)

| Ponto | Como ficou |
|---|---|
| `src/lib/db.ts` `getSql` / `getIntranetSql` | Com flag + ALS, URL da unidade ativa (`UNIT_*` / `NEON_*` / `DATABASE_URL` local) |
| `GET/POST /api/contacts` | `withUnitScope` |
| `GET/PATCH /api/contacts/[id]` | `withUnitScope` |
| `GET /api/schedule` | `withUnitScope` |
| `GET /api/estoque/kpis` | `withUnitScope` + cache por unidade |
| `GET /api/unit-context` + `POST` seletor | Novo |
| `GET /api/unit-context/consolidated` | Contagem de contatos BR + IG; falha vira `null` |
| Login / sessão / logout | Busca colaborador nos dois bancos; cookie de unidade |
| Header `UnitScopeSelector` | Só backoffice, só com flag |

### Restante (ainda lê o deploy / `ROM_PANEL` / env da instância)

**Núcleo de painel**

- `src/lib/brand.ts` — `getRomPanelId`, marca, `AVEC_UNIT_ID` fallback 40613/99801
- `src/lib/deployment.ts` — validação ROM_PANEL vs host
- `src/app/layout.tsx`, login, top nav — marca `NEXT_PUBLIC_ROM_PANEL` (cliente)
- `src/lib/health.ts`, `setup-checklist.ts`

**Avec / sync / webhooks (continuam 1 token + 1 salão por deploy)**

- `src/lib/avec/client.ts`, `sync.ts`, `sync-p2.ts`, `sync-stock.ts`, `refresh-token.ts`, `revenue-backfill.ts`
- `src/app/api/avec/refresh-token/route.ts`
- Webhooks WhatsApp / Telegram / Avec

**Folha, roster, Flow, empresas**

- Todas as rotas `/api/folha/*` (`getRomPanelId`)
- `src/lib/director-report/professionals.ts` (roster BR vs IG)
- `src/lib/employees.ts` `companiesForPanel`
- `src/lib/flow/store.ts`, `from-session.ts`
- `src/lib/ativacoes/store.ts` + peer (já lê o banco irmão, mas a unidade local ainda é o deploy)
- `src/lib/folha/zig-consumo.ts` (`ZIG_PLACE_ID_*`)
- `src/lib/salon/intelligence.ts` (`SALON_DAILY_GOAL`)
- Omie (2 CNPJs por unidade)

**Rotas de dados ainda no `DATABASE_URL` do deploy**

Quase todas as ~60 rotas: KPIs, financeiro, folha, intranet/CMS, flow, checks, currículos, ativações (escrita local), dashboard, hoje, pipeline, meu faturamento, etc. Lista de `getSql()` no código: finance, stock (exceto `/kpis`), contacts libs (só as rotas acima entram no ALS), salon/*, avec sync, employees (exceto login unificado), cms, flow, folha/store.

**Scripts / CI / deploy**

- `scripts/run-migrations.mjs`, `check-brasil-db-host.mjs`, scripts de folha
- `.env.example`, `deploy/*.env`, CI (`ROM_PANEL=brasil`)

Enquanto a flag estiver ligada, rota **não** migrada continua no banco do deploy. Não ligar a flag em produção antes de migrar o restante.

## O que este spike não fez

- Merge do repositório Iguatemi
- Unificar usuários de verdade (só login que procura nos dois bancos)
- Sync Avec / webhooks / crons multi-unidade
- Coluna `unit` nos bancos (continua 1 Neon por unidade)
