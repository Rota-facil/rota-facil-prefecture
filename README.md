# Rota Fácil Prefeitura

Painel administrativo do Rota Fácil para gestão e acompanhamento do transporte escolar municipal.

![Capa do Rota Fácil](./public/docs/Cover.jpg)

## Funcionalidades

- Home com métricas operacionais, mapa de viagens ativas e notificações no sino do header.
- Gestão de estudantes, motoristas, veículos, instituições, pontos de embarque, rotas e viagens.
- Criação manual de viagens de hoje a partir de uma rota e de um veículos já associado.
- Visualização do progresso da viagem em mapa e modal detalhado.
- Consulta dos feedbacks e notas recebidos por estudantes e motoristas.
- Auditoria com filtros.
- Análise preditiva de rotas e mapa de calor.
- Relatórios PDF de faltas e viagens canceladas.
- Link para observabilidade/Grafana no menu de sistemas.

## Stack

Next.js `16.2.7`, React `19.2.4`, TypeScript, Tailwind CSS v4, Biome, Base UI/shadcn, React Hook Form, Zod, Sonner, date-fns e bibliotecas de ícones.

## Rotas

Rotas autenticadas: `/home`, `/students`, `/drivers`, `/institutions`, `/board-points`, `/vehicles`, `/routes`, `/trips`, `/predictive-analysis`, `/heat-map`, `/audit` e `/report`.

A rota `/` redireciona para `/home`. Login fica em `/login` e o callback Google em `/oauth2/callback`.

## Integração

As chamadas HTTP ficam em `src/service` e usam a URL do backend configurada em `NEXT_PUBLIC_WEB_BASE_URL`. Para o `rota.facil.monolito` local, use `http://localhost:8080`. O token é enviado como `Authorization: Bearer ...`.

Variáveis públicas:

- `NEXT_PUBLIC_WEB_BASE_URL`
- `NEXT_PUBLIC_GOOGLE_LOGIN_PREFECTURE_URL`
- `NEXT_PUBLIC_GRAFANA_URL`

Não coloque segredos em variáveis `NEXT_PUBLIC_*`.

## Como rodar

```bash
cd rota-facil-prefecture
npm install
npm run dev
```

O servidor de desenvolvimento usa `http://localhost:3001`.

## Validação

```bash
npm run lint
npm run typecheck
npm run build
```

O atalho `npm run check` executa lint e typecheck; `npm run check:ci` também executa o build.

### Testes E2E

Suba o `rota.facil.monolito` em `http://localhost:8080`, com `WEB_BASE_URL=http://localhost:3001`, um banco PostgreSQL/PostGIS e um bucket MinIO dedicados a testes. As migrations do monólito devem estar aplicadas. O Playwright cria prefeituras e contas fictícias a cada execução e deixa os dados no ambiente de teste. Os testes de relatório usam o `pdftotext` do Poppler para ler o conteúdo baixado.

O Playwright inicia o painel em `http://localhost:3001`. Para usar outras portas, defina `E2E_WEB_PORT` e `E2E_API_URL` e configure `WEB_BASE_URL` no monólito com a origem correspondente. Se o painel já estiver rodando, confira se `NEXT_PUBLIC_WEB_BASE_URL` aponta para o mesmo monólito de testes.

```bash
npx playwright install chromium
read -rsp 'URL PostgreSQL do banco de teste do monólito: ' E2E_DATABASE_URL
printf '\n'
export E2E_DATABASE_URL
npm run test:e2e -- --headed
```

Use uma URL no formato `postgresql://usuario:senha@localhost:5432/banco_de_teste`. Para rodar em modo headless, use `npm run test:e2e`. Para acompanhar um arquivo passo a passo, rode `npm run test:e2e -- e2e/trips.spec.ts --debug`.

Os cenários cobrem login e persistência de sessão, isolamento das listas de alunos e viagens, criação de viagem manual, cadastro de rota com geração recorrente, avaliação de comprovante de matrícula e CNH, e exportação dos relatórios de presença diária e viagens canceladas.

Para rodar apenas o login com uma conta de teste existente, defina `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` e `E2E_PREFECTURE_NAME` e execute `npm run test:e2e -- e2e/login.spec.ts --headed`.

## Estrutura e contribuição

- [Como contribuir](./docs/CONTRIBUTING.md)
- [Estrutura do projeto](./docs/PROJECT_STRUCTURE.md)
- [Como executar](./docs/RUNNING.md)
