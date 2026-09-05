---
applyTo: "server/**"
---

# Diretrizes Específicas do Backend (`server/`)

## Arquitetura & Camadas

- Manter separação clara entre Rotas (`src/routes/`), Controllers (`src/controllers/`), Services (`src/services/`) e Utilities (`src/utils/`).
- Toda interação com o banco de dados MySQL deve utilizar o Prisma ORM (`@prisma/client`) via `src/lib/prisma.ts`.
- Trabalhar com IDs no formato UUID em tabelas de movimentações e dividendos.

## Regras Financeiras & Cálculos

- Regras de cálculo de Renda Variável (preço médio, P/L realizado e não realizado) e Renda Fixa (IR regressivo, rendimento líquido, CDI derivado de Selic - 0,10 p.p., IPCA multiplicativo) ficam isoladas em `src/utils/` e `src/services/`.
- Renda Variável e Renda Fixa nunca devem ter seus totais de lucro/perda cruzados.

## Testes & Validação Local

- Novos utilitários e serviços de cálculo financeiro devem ter testes unitários correspondentes em Vitest (`*.test.ts`).
- Executar `npm run test` dentro de `/server` para rodar os testes unitários via Vitest.
- Executar `npm run build` dentro de `/server` para validar a compilação do TypeScript (`tsc`).
