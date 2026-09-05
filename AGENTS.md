# StockSaaS - Mapa Técnico Compacto para Agentes

SaaS para acompanhamento de carteira de investimentos (Renda Variável e Renda Fixa) com dashboards de patrimônio, lucro/perda, proventos e sincronização automática de cotações.

## Stack Tecnológica

- **Frontend (`/client`):** React 19, Vite 8, TypeScript 6, Tailwind CSS v4, Recharts, React Router DOM v7, Axios.
- **Backend (`/server`):** Node.js, Express 5, TypeScript 6, Prisma 7 (MariaDB/MySQL), Vitest 3, Axios, Node-cron, bcryptjs, jsonwebtoken.
- **Banco de Dados:** MySQL (`stock_saas`).
- **APIs de Mercado:** Alpha Vantage (primária) + Yahoo Finance (fallback).

## Arquitetura & Estrutura de Diretórios

```
saas/
├── client/                 # Frontend SPA (React 19 + Vite)
│   └── src/
│       ├── components/     # Componentes de UI e modais
│       ├── pages/          # Páginas da aplicação e admin
│       ├── services/       # Cliente HTTP (api.ts) e chamadas REST
│       ├── hooks/          # Custom hooks React
│       ├── context/        # Contextos globais (Auth, Theme)
│       └── types/          # Definições de tipos TypeScript
├── server/                 # Backend REST API (Express 5 + Prisma 7)
│   ├── prisma/             # Schema do banco (schema.prisma)
│   └── src/
│       ├── controllers/    # Controladores das rotas REST
│       ├── routes/         # Definição de endpoints HTTP
│       ├── services/       # Regras de negócio da aplicação
│       ├── jobs/           # CRONs automáticos (preços e dividendos)
│       ├── middleware/     # Auth, Admin, Log, Rate-limiter
│       └── utils/          # Funções utilitárias e de cálculo financeiro
├── docs/                   # Documentação detalhada do projeto
└── scripts/                # Scripts de validação e automação
```

## Pontos de Entrada & Regras Principais

- **Entrada Frontend:** `client/src/main.tsx` -> `client/src/App.tsx`
- **Entrada Backend:** `server/src/index.ts`
- **Persistência / Schema:** `server/prisma/schema.prisma`
- **Regras de Negócio Financeiras:** `server/src/services/` e `server/src/utils/`
- **Testes Unitários:** `server/src/**/*.test.ts` (Vitest)

## Comandos Principais

| Ação | Comando |
| --- | --- |
| **Instalar Dependências** | `cd client && npm install` e `cd server && npm install` |
| **Desenvolvimento Frontend** | `cd client && npm run dev` (porta 5173) |
| **Desenvolvimento Backend** | `cd server && npm run dev` (porta 3000) |
| **Build Frontend** | `cd client && npm run build` (`tsc -b && vite build`) |
| **Build Backend** | `cd server && npm run build` (`tsc`) |
| **Lint Frontend** | `cd client && npm run lint` (`eslint .`) |
| **Testes Backend** | `cd server && npm run test` (`vitest run`) |
| **Prisma Client Generate** | `cd server && npx prisma generate` |
| **Prisma Push Database** | `cd server && npx prisma db push` |
| **Validação Completa** | `bash scripts/validate.sh` ou `powershell ./scripts/validate.ps1` |

## Convenções de Git, Commit & Changelog

- **Registro Obrigatório de Alterações:** Toda alteração relevante de código ou configuração DEVE ser registrada em `docs/changes/YYYY-MM.md` (com data/seq, arquivos afetados, descrição e motivo).
- **Mensagens de Commit Bilíngues:** Toda mensagem de commit gerada ou sugerida pelo agente DEVE ser bilíngue (Inglês e Português) no padrão Conventional Commits (ex.: `feat: ... | ...` com corpo e título detalhado em `EN:` e `PT-BR:`).
- **Inspeção Prévia:** Somente sugerir mensagens com base nas alterações efetivamente verificadas em `git status` e `git diff` (ou `git diff --cached`).
- **Permissão:** Nunca executar `git commit` sem autorização explícita.

## Skills & Papéis de Agentes (Ecossistema Multi-Agentes)

Este projeto é operado por um sistema de 3 skills autônomas (provenientes do `cli-config.md` e registradas em `.agents/skills/`). Qualquer atuação deve respeitar rigorosamente suas diretrizes e critérios de aceitação:

### 1. Skill de Documentação (DocAgent) — [.agents/skills/doc-agent/SKILL.md](file:///E:/git/saas/.agents/skills/doc-agent/SKILL.md)
- **Gatilho de Atuação:** Sempre que houver diffs gerados, modificação de lógica ou criação de novos módulos.
- **Responsabilidades:**
  - Ler as alterações de código realizadas.
  - Atualizar automaticamente a documentação técnica (arquivos `.md`, README) e comentários em linha.
  - Garantir padronização de docstrings (ex: JSDoc / TSDoc).
  - Incluir exemplos práticos de uso nas documentações para novas funções.
- **Restrição:** Sem permissão para alterar a lógica de negócio, apenas documentação e comentários.

### 2. Skill de Qualidade e Testes (TestAgent) — [.agents/skills/test-agent/SKILL.md](file:///E:/git/saas/.agents/skills/test-agent/SKILL.md)
- **Gatilho de Atuação:** Após a implementação de qualquer funcionalidade, correção de bug ou refatoração.
- **Responsabilidades:**
  - Avaliar escopos do projeto e gerar testes automatizados unitários e de integração (Vitest).
  - Criar cenários obrigatórios de validação para **Processos Normais** (caminho feliz) e **Processos de Exceção** (erros, limites, nulos).
- **REGRA DE BLOQUEIO (CRÍTICA):** O desenvolvimento/sessão NÃO PODEM ser dados como concluídos até que 100% dos testes passem com sucesso. Nunca esconder ou silenciar um teste quebrado.

### 3. Skill de Code Review e Pull Request (ReviewAgent) — [.agents/skills/review-agent/SKILL.md](file:///E:/git/saas/.agents/skills/review-agent/SKILL.md)
- **Gatilho de Atuação:** Solicitações de revisão e criação de PRs.
- **Responsabilidades:**
  - Inspecionar código buscando redução de tempo de execução, generalização e Clean Code.
  - Minimizar diffs desnecessários e preservar compatibilidade.
  - Exigir liberação do bloqueio do TestAgent (100% de testes passando) antes de aprovar PRs.

## Áreas a Evitar / Bloquear

- **Bloquear (Secrets):** `server/.env`, `server/.env.*`, `server/.env.local`
- **Evitar Normalmente (Artefatos/Build):** `client/dist`, `server/dist`, `node_modules`, `server/logs`
- **Evitar Dumps (Dados Sensíveis):** `bkp.sql`, `stock_saas.sql`
