# PB Agenda

Sistema de agendamento online para serviços de higienização de estofados, desenvolvido como desafio técnico Full Stack.

A plataforma permite que clientes consultem serviços disponíveis,
cadastrem seus dados, solicitem agendamentos e iniciem pagamentos
via Pix em ambiente de testes.

## Tecnologias

### Backend

- Node.js
- TypeScript
- Express 5
- TypeORM
- PostgreSQL
- Zod

### Frontend

- React 19
- Vite
- TypeScript
- Tailwind CSS 4

### Infraestrutura e testes

- Docker
- Docker Compose
- Jest
- Supertest
- SWC

### Integração de pagamento

- Juntos Se Faz — ambiente Staging

## Arquitetura e estrutura do projeto

O projeto utiliza um monorepo gerenciado com pnpm Workspaces, separando a aplicação backend da aplicação frontend.

```text
pb-agenda/
├── api/
│   ├── src/
│   │   ├── config/
│   │   ├── database/
│   │   │   ├── data-source.ts
│   │   │   └── migrations/
│   │   ├── integrations/
│   │   │   └── gateways/
│   │   │       └── juntos-se-faz/
│   │   ├── modules/
│   │   │   ├── appointments/
│   │   │   ├── customers/
│   │   │   ├── payments/
│   │   │   └── services/
│   │   ├── shared/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── test/
│   │   ├── database/
│   │   ├── integrations/
│   │   │   └── gateways/
│   │   │       └── juntos-se-faz/
│   │   └── modules/
│   │       ├── appointments/
│   │       ├── customers/
│   │       ├── payments/
│   │       └── services/
│   ├── jest.config.js
│   ├── package.json
│   ├── tsconfig.json
│   └── tsconfig.test.json
├── web/
│   ├── public/
│   │   ├── images/
│   │   └── logo-pb.png
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── appointments/
│   │   │   ├── customers/
│   │   │   └── services/
│   │   ├── services/
│   │   ├── types/
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── README.md
```

### Responsabilidades

- **Controllers:** recebem as requisições HTTP e retornam as respostas.
- **Services:** concentram as regras de negócio.
- **Entities:** representam as entidades persistidas no banco de dados.
- **Repositories:** realizam o acesso e a persistência dos dados através do TypeORM.
- **Schemas:** validam os dados de entrada utilizando Zod.
- **Integrations:** isolam a comunicação com serviços externos, como o gateway de pagamentos.
- **Frontend services:** isolam a comunicação entre a interface e a API.
- **Frontend components:** organizam os elementos reutilizáveis da interface.
- **Frontend types:** centralizam as tipagens utilizadas pela aplicação React.

## Pré-requisitos

- Node.js
- pnpm
- Docker
- Docker Compose

## Configuração do ambiente

Clone o repositório:

```bash
git clone https://github.com/Buenopablo/pb-agenda.git
cd pb-agenda
```

Instale as dependências:

```bash
pnpm install
```

Crie os arquivos locais de ambiente a partir dos exemplos:

```bash
cp api/.env.example api/.env
cp web/.env.example web/.env
```

O `.env` da API contém as configurações do PostgreSQL e da gateway. Preencha
`JUNTOS_SE_FAZ_TOKEN` com o token de Staging para habilitar a criação e consulta
de pagamentos. O frontend usa `VITE_API_URL` para localizar a API.

Em desenvolvimento local, a API permite a origem `http://localhost:5173` por
padrão. Para produção, configure `CORS_ORIGIN` no ambiente da API com a origem
completa do frontend, incluindo protocolo (por exemplo,
`https://agenda.exemplo.com`). Essa origem é adicional à origem local. Configure
`VITE_API_URL` no ambiente de build do frontend com a URL base pública da API.

**Atenção:** nunca publique tokens ou credenciais reais no repositório.

## Banco de dados

O PostgreSQL é executado através do Docker Compose.

Inicie o banco e aplique o schema e o catálogo inicial:

```bash
docker compose up -d --wait
pnpm --filter api db:migrate
pnpm --filter api db:seed
```

`db:migrate` aplica somente migrations pendentes. Pode ser executado novamente
sem reaplicar migrations já registradas. `db:seed` insere os serviços iniciais
aprovados quando ainda não existem e preserva os dados de serviços existentes.
Os dois comandos são explícitos; iniciar a API não altera o schema nem popula
o catálogo.

Verifique o container do PostgreSQL:

```bash
docker compose ps
```

A configuração padrão utiliza:

| Configuração | Valor     |
| ------------ | --------- |
| Host         | localhost |
| Porta        | 5434      |
| Database     | pb_agenda |
| Usuário      | pb_agenda |

As tabelas são gerenciadas através das migrations do TypeORM, mantendo
`synchronize` desabilitado. O Compose cria o banco quando inicializa um volume
novo; em instalações com volume existente, os dados persistem entre reinícios.
Não remova o volume para aplicar migrations.

## Desenvolvimento

### Backend

Inicie a API a partir da raiz do monorepo:

```bash
pnpm dev:api
```

A API utiliza a porta configurada pela variável `PORT`, com valor padrão
documentado no arquivo `.env.example`. Antes da primeira inicialização, execute
`pnpm --filter api db:migrate` e `pnpm --filter api db:seed`, conforme a seção
Banco de dados.

### Frontend

O frontend foi desenvolvido utilizando React, TypeScript, Vite e Tailwind CSS.

Para iniciar a aplicação:

```bash
pnpm dev:web
```

Configure a URL da API no arquivo `web/.env`:

```env
VITE_API_URL=http://localhost:3000
```

A aplicação frontend utiliza essa variável para realizar as requisições HTTP ao backend.

### Funcionalidades implementadas no frontend

- Página inicial com identidade visual da PB Higienização de Estofados.
- Cabeçalho com logo e navegação para a seção de serviços.
- Apresentação da empresa e chamada para agendamento.
- Listagem dinâmica dos serviços disponíveis através da API.
- Cards de serviços com nome, descrição, preço e duração.
- Imagens ilustrativas para os serviços de higienização de sofá e colchão.
- Estados de carregamento, erro e lista vazia.
- Layout responsivo para diferentes tamanhos de tela.
- Seleção de serviço através dos cards.
- Exibição do resumo do serviço selecionado, incluindo nome, descrição, preço e duração.
- Possibilidade de alterar o serviço selecionado antes de prosseguir.
- Formulário de cadastro de clientes integrado à API.
- Validação dos campos obrigatórios.
- Tratamento de erros de validação e e-mail já cadastrado.
- Exibição da confirmação após o cadastro do cliente.
- Consulta de disponibilidade de horários integrada à API.
- Seleção de data e horário para o agendamento.
- Bloqueio de agendamentos aos domingos.
- Validação no backend de antecedência mínima de 3 horas para agendamentos.
- Formulário de endereço obrigatório para atendimento.
- Criação de agendamentos integrada à API.
- Exibição da confirmação do agendamento com data, horário, status e protocolo.
- Possibilidade de iniciar um novo agendamento sem recarregar a página, reutilizando em memória os dados do cliente já cadastrado na sessão.
- Recuperação de uma tentativa de criação de pagamento usando o mesmo agendamento.
- Exibição e tratamento dos estados de pagamento `creating`, `unknown`, `pending`, `approved`, `declined`, `cancelled` e `failed`.
- Validação em tempo de execução das respostas recebidas da API.

A comunicação com a API é realizada utilizando a API nativa fetch do JavaScript.

### Endpoints principais

| Método | Endpoint                     | Descrição                                                 |
| ------ | ---------------------------- | --------------------------------------------------------- |
| GET    | `/health`                    | Verifica a disponibilidade da API                         |
| GET    | `/services`                  | Lista serviços                                            |
| GET    | `/services/:id`              | Consulta um serviço                                       |
| POST   | `/services`                  | Cadastra um serviço                                       |
| GET    | `/customers`                 | Lista clientes                                            |
| GET    | `/customers/:id`             | Consulta um cliente                                       |
| POST   | `/customers`                 | Cadastra um cliente                                       |
| GET    | `/appointments`              | Lista agendamentos                                        |
| GET    | `/appointments/:id`          | Consulta um agendamento                                   |
| POST   | `/appointments`              | Cria um agendamento                                       |
| GET    | `/appointments/availability` | Consulta horários disponíveis para um serviço em uma data |
| POST   | `/payments`                  | Cria uma cobrança Pix                                     |
| GET    | `/payments/:id`              | Consulta um pagamento                                     |
| POST   | `/payments/:id/status`       | Sincroniza o status com o gateway                         |

### Disponibilidade de agendamentos

A API disponibiliza horários para agendamento considerando a duração de cada serviço.

Regras aplicadas:

- Atendimento de segunda-feira a sábado.
- Horário de funcionamento das 08h às 18h.
- Domingo não possui disponibilidade.
- A API exige pelo menos 3 horas de antecedência para criar um agendamento e rejeita horários no passado.
- Os horários são disponibilizados em intervalos de 30 minutos.
- A criação exige horários alinhados ao grid, com segundos e milissegundos zerados.
- A duração do agendamento depende do serviço selecionado.
- Agendamentos com status `pending` ou `confirmed` bloqueiam horários.
- Agendamentos cancelados ou concluídos não bloqueiam horários.
- Agendamentos `pending` sem Payment são cancelados após 10 minutos; qualquer Payment associado impede essa expiração automática.
- A API valida conflitos antes de criar um agendamento.

Para consultar os horários disponíveis:

`GET /appointments/availability?date=2027-01-11&serviceId=UUID`

Parâmetros:

| Parâmetro   | Descrição                             |
| ----------- | ------------------------------------- |
| `date`      | Data desejada no formato `YYYY-MM-DD` |
| `serviceId` | Identificador UUID do serviço         |

A resposta retorna uma lista de datas e horários disponíveis em formato ISO 8601.

Na criação de um agendamento, a API valida a data, a antecedência mínima, o alinhamento do horário, o horário de funcionamento e a existência de conflitos.

A rotina de expiração executa uma única verificação e pode ser chamada manualmente ou por um agendador externo:

```bash
pnpm --filter api appointments:expire
```

Possíveis respostas:

- `400`: dados ou horário inválidos.
- `404`: cliente ou serviço não encontrado.
- `409`: horário indisponível por conflito com outro agendamento.

## Integração de pagamento

A integração utiliza a API da Juntos Se Faz por meio do ambiente Staging disponibilizado para testes.

A aplicação permite:

- Criar cobranças Pix.
- Consultar pagamentos.
- Solicitar a sincronização do status com o gateway.
- Persistir as transações e seus estados no PostgreSQL.
- Preservar localmente o status `approved`, evitando que uma consulta posterior faça o pagamento retornar para `pending`.
- Recusar a criação de pagamento para agendamentos cancelados ou concluídos (`409`).
- Preservar estados terminais de pagamento contra regressão para `pending`.
- Não reabrir agendamentos cancelados ou concluídos durante a sincronização.

### Modelagem dos estados de pagamento

O schema do Payment suporta os estados internos `creating`, `unknown`,
`pending`, `approved`, `declined`, `cancelled` e `failed`. A coluna nullable
`gateway_status` guarda somente um status validado recebido da gateway:
`pending`, `approved`, `declined`, `cancelled` ou `failed`. O ID remoto da
gateway também pode ser nulo enquanto existe apenas uma intenção local.

A migration adiciona esses campos sem remover registros e preenche
`gateway_status` dos pagamentos existentes quando o status atual é compatível.
A intenção local é persistida antes da chamada remota, e os estados de Payment
e Appointment são sincronizados em transação.

Se a gateway informar uma aprovação depois de o Payment ter sido marcado como
recusado, cancelado ou falho, o Payment passa a `approved`, mas o Appointment
permanece fechado e a API registra um aviso para revisão manual. A sincronização
não reabre horários que já foram liberados.

As transações nesse ambiente são simuladas e não representam pagamentos reais.

### Limitação do ambiente Staging

Durante os testes, o endpoint de aprovação retornou `approved`, mas uma consulta posterior ao mesmo pagamento retornou `pending`.

Conforme o comportamento descrito na documentação do gateway, o ambiente Staging não mantém persistência das operações. Por isso, a consulta posterior não permite validar de forma confiável a aprovação realizada anteriormente.

Essa limitação foi considerada na implementação e nos testes automatizados. A integração permanece isolada no backend, sem exposição de credenciais privadas no frontend.

## Testes automatizados

O backend utiliza Jest e Supertest.

A suíte contempla:

- Testes unitários dos serviços.
- Testes das rotas HTTP.
- Testes da integração com o cliente Juntos Se Faz utilizando mocks.
- Testes de integração com PostgreSQL utilizando migrations reais.

### Executar os testes

```bash
pnpm --filter api test
```

Executar em modo de observação:

```bash
pnpm --filter api test:watch
```

Executar com cobertura:

```bash
pnpm --filter api test:coverage
```

### Banco de dados de testes

Os testes de integração utilizam um banco separado chamado `pb_agenda_test`.

Configure as variáveis específicas em `api/.env`, criado a partir de
`api/.env.example`:

```env
TEST_DATABASE_HOST=localhost
TEST_DATABASE_PORT=5434
TEST_DATABASE_USER=pb_agenda
TEST_DATABASE_PASSWORD=pb_agenda_dev
TEST_DATABASE_NAME=pb_agenda_test
```

O `api/.env` mantém `DATABASE_NAME=pb_agenda` para a aplicação e direciona as
variáveis `TEST_DATABASE_*` para o banco separado `pb_agenda_test`. O Docker
Compose configura o banco principal `pb_agenda`; o banco de testes precisa
existir separadamente no PostgreSQL.

O ambiente de testes possui uma proteção que impede a execução da suíte de integração caso o nome do banco não seja `pb_agenda_test`.

As migrations são executadas durante a inicialização dos testes. Os registros são limpos entre os cenários, sem recriar a estrutura das tabelas.

### Resultado atual

- 14 suítes de testes aprovadas.
- 191 testes aprovados.
- Testes de integração com PostgreSQL aprovados.
- Testes de disponibilidade e conflitos de agendamentos.

### Documentação da API

A documentação interativa da API foi implementada utilizando Swagger UI e OpenAPI 3.0.

Com a API em execução, acesse:

http://localhost:3000/api-docs

A documentação contempla os endpoints de Health, Services, Customers,
Appointments e Payments, incluindo parâmetros, dados de entrada e respostas HTTP.

## Build

Para compilar o backend:

```bash
pnpm --filter api build
```

Para validar e gerar o build do frontend:

```bash
pnpm --filter web build
```

## Status do desenvolvimento

### Backend

- [x] Estrutura inicial do monorepo.
- [x] Configuração do Express com TypeScript.
- [x] Endpoint de verificação de saúde da API.
- [x] Configuração do PostgreSQL com Docker.
- [x] Configuração do TypeORM.
- [x] Criação e execução de migrations.
- [x] Módulo de serviços.
- [x] Módulo de clientes.
- [x] Módulo de agendamentos.
- [x] Integração com gateway Juntos Se Faz (Pix).
- [x] Criação e consulta de pagamentos.
- [x] Consulta de horários disponíveis por serviço e data.
- [x] Validação de horário de funcionamento.
- [x] Prevenção de conflitos entre agendamentos.
- [x] Sincronização de status dos pagamentos.

### Testes

- [x] Configuração do Jest.
- [x] Configuração do Supertest.
- [x] Testes automatizados do endpoint `GET /health`.
- [x] Testes unitários do módulo de serviços.
- [x] Testes unitários do módulo de clientes.
- [x] Testes unitários do módulo de agendamentos.
- [x] Testes unitários do módulo de pagamentos.
- [x] Testes do cliente de integração com a Juntos Se Faz.
- [x] Testes de integração com PostgreSQL.
- [x] Testes de persistência e sincronização de pagamentos.
- [x] Testes de disponibilidade de horários.
- [x] Testes de conflitos entre agendamentos.

### Resultado da execução

- **Suítes:** 14 aprovadas.
- **Testes:** 191 aprovados.
- **Falhas:** 0.

### Frontend

- [x] Configuração inicial do React com TypeScript e Vite.
- [x] Configuração do Tailwind CSS.
- [x] Identidade visual e estrutura da página inicial.
- [x] Integração com a API para listagem de serviços.
- [x] Cards com informações de serviços, preços e duração.
- [x] Imagens ilustrativas para sofá e colchão.
- [x] Layout responsivo.
- [x] Seleção de serviço.
- [x] Formulário de dados do cliente.
- [x] Validação dos campos obrigatórios.
- [x] Endereço obrigatório para atendimento.
- [x] Integração com a API para cadastro de clientes.
- [x] Tratamento de erros no cadastro.
- [x] Consulta de disponibilidade de horários.
- [x] Seleção de data e horário.
- [x] Aplicação das regras de disponibilidade de horários.
- [x] Criação de agendamentos integrada à API.
- [x] Exibição da confirmação do agendamento.
- [x] Reinicialização do fluxo para um novo agendamento.
- [x] Integração do checkout com pagamento Pix.
- [x] Exibição do valor e status do pagamento.
- [x] Exibição do código Pix copia e cola.
- [x] Funcionalidade para copiar o código Pix.
- [x] Solicitação de atualização do status do pagamento.
- [x] Tratamento dos estados de pagamento.

### Documentação

- [x] Documentação Swagger / OpenAPI.
- [x] Documentação inicial do backend.
- [x] Documentação inicial do frontend.
- [x] Revisão inicial do arquivo `.env.example`.

## Uso de Inteligência Artificial

Durante o desenvolvimento do projeto, foram utilizadas ferramentas de Inteligência Artificial como apoio ao processo de desenvolvimento, principalmente o ChatGPT.

A ferramenta foi utilizada para:

- Apoiar a análise de requisitos e o planejamento das etapas de desenvolvimento.
- Auxiliar na organização da arquitetura e na separação de responsabilidades entre os módulos.
- Esclarecer dúvidas sobre TypeScript, Express, TypeORM, PostgreSQL e integração com APIs externas.
- Apoiar a implementação e revisão de testes automatizados com Jest e Supertest.
- Auxiliar na análise de erros e problemas encontrados durante o desenvolvimento.
- Revisar a documentação e melhorar a organização do README.
- Apoiar a criação de elementos visuais ilustrativos para o frontend.

As sugestões fornecidas pela ferramenta foram analisadas e adaptadas conforme as necessidades do projeto. As implementações foram executadas, testadas e validadas durante o desenvolvimento.

A utilização da Inteligência Artificial ocorreu como ferramenta de apoio, mantendo a responsabilidade pelas decisões técnicas, implementação e validação do projeto.

## Licença

Projeto desenvolvido para fins de avaliação técnica.
