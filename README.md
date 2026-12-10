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
- Link para observabilidade/Grafana disponível somente no menu de gestão interna do SUPERUSER.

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

Datas de viagem retornadas como `YYYY-MM-DD` são tratadas como datas locais de calendário, preservando o dia em fusos como America/Fortaleza. Os horários dos eventos de progresso continuam sendo tratados como timestamps.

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

### Testes unitários e de integração

Use Node.js 20.19+ ou 22.12+ e instale as dependências com `npm ci`.

```bash
npm test
npm run test:integration
npm run test:coverage
npm run test:coverage:combined
```

O Vitest seleciona apenas `src/**/*.test.{ts,tsx}`. `npm test` exclui os arquivos `*.integration.test.tsx`; `test:integration` executa esses arquivos separadamente. Esses testes usam dependências e respostas HTTP controladas, sem exigir o backend. O Playwright possui execução própria e não é carregado pelo Vitest.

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

As suítes Playwright são separadas por configuração:

| Comando | Arquivos | Ambiente |
| --- | --- | --- |
| `npm run test:e2e` | `e2e/*.spec.ts` | Painel, backend e banco de testes reais; preparação por SQL/API. |
| `npm run test:e2e:mock` | `e2e/*.e2e.ts` | Navegador com HTTP controlado, para paginação e menu do painel em viewport estreita. Não testa o aplicativo mobile. |
| `npm run test:e2e:real` | `e2e/*.real.ts` | Conta ADMIN de teste existente, usando `E2E_API_URL`, `E2E_LOGIN_EMAIL`, `E2E_LOGIN_PASSWORD` e `E2E_PREFECTURE_ID`. |

O último comando usa a porta 3101 e exige pelo menos seis rotas distintas na prefeitura de teste para verificar a ida e a volta entre páginas. Com menos registros, o cenário falha por preparação insuficiente. A suíte com HTTP controlado também usa a porta 3101 e não deve ser executada ao mesmo tempo que ela. As fontes externas são substituídas por fontes locais apenas nos servidores de teste. Todas as configurações rejeitam `test.only` no CI.

`npm run test:coverage:e2e` combina a cobertura Vitest com a coleta do navegador e do servidor Next.js da suíte com HTTP controlado. Não representa cobertura dos cenários com backend real. O resultado fica em `coverage/e2e/consolidated.json`.

### Testes de mutação com StrykerJS

```bash
npm run test:mutation
```

O StrykerJS reutiliza os testes unitários do Vitest para avaliar alterações temporárias no código. O recorte em `stryker.config.json` inclui `src/service/**/*.ts` e `src/lib/**/*.ts`, excluindo os próprios testes. Assim, cobre serviços HTTP, sessão, tratamento de erros, schemas e utilitários. Componentes, hooks e contextos não são mutados nesse recorte. A configuração `vitest.mutation.config.ts` seleciona os testes de serviços e utilitários, evitando repetir testes de componentes sem relação com o recorte. A suíte completa continua disponível em `npm test`.

Os testes de integração e os E2E ficam fora dessa execução. Não é necessário iniciar o backend ou Docker. Os arquivos de produção permanecem intactos; a instrumentação ocorre em `.stryker-tmp`, e os arquivos `.env*` não são copiados para esse ambiente.

Resultados:

- `coverage/mutation/index.html`: relatório navegável por arquivo e mutação.
- `coverage/mutation/mutations.json`: resultados estruturados.

`Killed` significa que os testes detectaram a alteração; `Survived`, que ela não foi percebida; `NoCoverage`, que o trecho não foi executado. Mutantes sobreviventes devem ser analisados, inclusive quanto à equivalência. O comando exige pontuação mínima de 90% (`thresholds.break`); abaixo desse valor, retorna falha. Os mutantes estáticos, incluindo a construção dos schemas, permanecem na execução padrão. Uma investigação com `--ignoreStatic` exclui esses mutantes e deve ser identificada como execução parcial.

Para investigar somente um arquivo, substitua o recorte na chamada:

```bash
npm run test:mutation -- --mutate src/service/HttpErrorService.ts
```

## Estrutura e contribuição

- [Como contribuir](./docs/CONTRIBUTING.md)
- [Estrutura do projeto](./docs/PROJECT_STRUCTURE.md)
- [Como executar](./docs/RUNNING.md)
