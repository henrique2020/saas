# Instruções para GitHub Copilot CLI & Agentes IA

Regras operacionais persistentes para trabalho previsível, seguro e eficiente neste repositório.

## 1. Escopo & Tomada de Decisão

- **Compreensão Prévia:** Entenda a solicitação completa e o impacto arquitetural antes de alterar código.
- **Dúvidas & Ambiguidades:** Levante dúvidas explicitamente quando diferentes interpretações afetarem regras de negócio, persistência (Prisma/MySQL), contratos HTTP/REST, segurança ou compatibilidade. Não pergunte sobre detalhes triviais que possam ser inferidos do projeto.
- **Foco Estreito:** Não altere arquivos fora do escopo da solicitação. Evite refatorações oportunistas ou reformatar arquivos inteiros.
- **Menor Mudança Correta:** Prefira sempre a alteração mais simples e cirúrgica que resolva o problema com segurança.

## 2. Investigação & Contexto

- **Busca Direcionada:** Identifique primeiro os arquivos diretamente envolvidos, o fluxo de dados afetado e os testes correspondentes. Evite varreduras amplas no repositório.
- **Diretórios Ignorados:** NUNCA examine o conteúdo de `node_modules`, `dist`, `logs` ou caches, salvo solicitação explícita.
- **Documentação de Referência:** Consulte `docs/01-funcionamento-resumido.md` até `docs/06-build-dev-producao.md` e `AGENTS.md` para entender padrões existentes.

## 3. Segurança & Proteção de Dados

- **Arquivos Bloqueados:** NUNCA leia ou modifique `server/.env`, `server/.env.*`, `server/.env.local` ou qualquer arquivo contendo segredos/chaves de API (`JWT_SECRET`, `ALPHA_VANTAGE_KEY`, etc.).
- **Dumps de Banco de Dados:** Trate `bkp.sql` e `stock_saas.sql` como dados sensíveis. Evite lê-los ou expor hashes/credenciais contidas neles.
- **Prevenção de Vazamento:** NUNCA imprima tokens, senhas, chaves de API ou segredos em saídas de log, comentários ou documentos.

## 4. Padrões de Código & Mudanças

- **Convenções Frontend (`/client`):** React 19 funcional com Hooks, TypeScript estrito, Tailwind CSS v4 para estilização, Lucide React para ícones, componentes responsivos.
- **Convenções Backend (`/server`):** Node.js + Express 5, TypeScript (CommonJS target), Prisma ORM 7 para persistência, rotas em `src/routes/`, tratadores em `src/controllers/`, lógica em `src/services/` e `src/utils/`.
- **Tratamento de Erros:** Retornar status HTTP semânticos (400, 401, 403, 404, 500) com corpo JSON padronizado `{ "error": "Mensagem de erro" }`.

## 5. Registro Obrigatório de Alterações

- Toda alteração funcional ou de configuração realizada deve ser registrada em `docs/changes/YYYY-MM.md`.
- Formato do registro: Data (com nº sequencial da alteração no dia), arquivos modificados, descrição das mudanças e justificativa/motivo agrupados por contexto.
- NUNCA apague registros de alterações anteriores.

## 6. Fluxo Determinístico de Validação

Antes de concluir qualquer tarefa de código, execute os seguintes passos de validação na ordem:

1. **Validação Direta:** Executar testes ou checagens relacionadas ao código modificado.
2. **Lint (Frontend):** `cd client && npm run lint`
3. **Type-check (Frontend & Backend):**
   - `cd client && npx tsc -b`
   - `cd server && npx tsc`
4. **Testes Unitários (Backend):** `cd server && npm run test`
5. **Script de Validação Geral:** `bash scripts/validate.sh` (ou `powershell ./scripts/validate.ps1`)

Não altere testes existentes apenas para forçar uma aprovação. Se um teste falhar, investigue se a mudança causou a regressão e reporte claramente.

## 7. Atualização de Documentação

- Sempre que alterar rotas, contratos de API, variáveis de ambiente ou regras de negócio, verifique e atualize a documentação em `docs/` (ex.: `docs/05-rotas-e-middlewares.md`).

## 8. Diretrizes de Git & Encerramento

- **Comandos de Leitura Permitidos:** `git status`, `git diff`, `git diff --stat`, `git log`.
- **Comandos Proibidos (Sem Autorização Explícita):** `git commit`, `git push`, `git reset --hard`, `git clean`, `force push`, `rebase`.
- **Padrão de Commit:** As sugestões e mensagens de commit DEVEM ser bilíngues (Inglês e Português) seguindo o padrão Conventional Commits (ex.: `feat: ... | feat: ...` com título e descrição detalhada bilíngue).
- **Checklist ao Finalizar a Tarefa:**
  1. Apresentar `git status` e resumo das alterações de arquivos.
  2. Informar os testes e validações executados (e o resultado).
  3. Informar testes não executados e o motivo.
  4. Apontar riscos ou pendências identificadas.
  5. Sugerir uma mensagem de commit formatada em inglês e português.
  6. Solicitar confirmação do usuário para prosseguir com o commit.
