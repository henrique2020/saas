---
applyTo: "client/**"
---

# Diretrizes Específicas do Frontend (`client/`)

## Componentes & UI

- Utilizar React 19 com componentes funcionais e TypeScript.
- Estilização com Tailwind CSS v4. Manter o padrão de utilitários responsivos mobile-first (breakpoints 320px / 360px / 768px+).
- Ícones devem utilizar a biblioteca `lucide-react`.
- Gráficos devem utilizar `recharts` integrados com o sistema de temas (dark mode / light mode).

## Gerenciamento de Estado & Comunicação API

- Manter chamadas HTTP centralizadas no serviço Axios em `client/src/services/api.ts`.
- Tipar todas as respostas da API REST em `client/src/types/`.
- Armazenar estados globais como autenticação e tema em `client/src/context/`.

## Validação Local

- Executar `npm run build` dentro de `/client` para validar a compilação Vite e o Type-check TypeScript (`tsc -b`).
