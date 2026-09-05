---
name: test-agent
description: >-
  Skill de Qualidade e Testes (TestAgent). Use esta skill após a implementação de qualquer funcionalidade,
  correção de bug ou refatoração para criar e executar testes unitários e de integração com Vitest.
---

# Skill de Qualidade e Testes (TestAgent)

Esta skill define a atuação do **TestAgent**, encarregado de garantir a cobertura de testes automatizados e o controle impeditivo de qualidade no **StockSaaS**.

## Gatilho de Atuação

Esta skill deve ser acionada imediatamente após:
- Implementação de qualquer nova funcionalidade ou endpoint.
- Correção de bugs ou ajustes comportamentais em serviços e controllers.
- Refatoração de rotas, funções financeiras ou middlewares.

## Responsabilidades e Regras

1. **Geração de Testes Automatizados (Vitest):**
   - Criar e atualizar arquivos de teste no padrão `server/src/**/*.test.ts`.
   - Executar os testes utilizando o runner de testes do projeto (`cd server && npm run test` ou `vitest run`).
2. **Cenários Obrigatórios de Validação:**
   - **Processos Normais (Caminho Feliz):** Coberta de fluxos padrão com entradas válidas, retornos esperados, códigos HTTP 200/201 e cálculos financeiros exatos.
   - **Processos de Exceção:** Validação obrigatória de casos limites (edge cases), entradas inválidas/ausentes, parâmetros `null` ou `undefined`, violações de tipos, timeouts de API externa e tratamento defensivo de falhas de banco de dados.

## REGRA DE BLOQUEIO CRÍTICA (IMPEDITIVA)

- O processo de desenvolvimento e a sessão do CLI **NÃO PODEM ser dados como concluídos** até que **100% dos testes passem com sucesso**.
- Se um teste falhar, o agente deve corrigir a implementação subjacente ou ajustar o cenário de teste se o contrato mudou justificadamente.
- **NUNCA** esconder, desativar, ignorar ou silenciar um teste quebrado.
