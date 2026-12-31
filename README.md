# PB Agenda

Sistema de agendamento online para serviços de higienização de estofados, desenvolvido como desafio técnico Full Stack.

A plataforma permite que clientes consultem serviços disponíveis,
cadastrem seus dados, solicitem agendamentos e contem com uma
estrutura de integração para pagamentos via Pix.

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
│   │   │   ├── migrations/
│   │   │   └── data-source.ts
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
│   └── test/
│       ├── database/
│       ├── integrations/
│       └── modules/
├── web/
│   ├── public/
│   │   ├── images/
│   │   └── logo-pb.png
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   └── services/
│   │   │       └── service-card.tsx
│   │   ├── services/
│   │   │   └── service-api.ts
│   │   ├── types/
│   │   │   └── service.ts
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   └── package.json
├── docker-compose.yml
├── pnpm-workspace.yaml
├── package.json
├── pnpm-lock.yaml
├── .env.example
├── .gitignore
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

Configure as variáveis de ambiente utilizando os arquivos `.env.example` como referência.

Crie os arquivos `.env` necessários para a API e para o frontend.

**Atenção:** nunca publique tokens ou credenciais reais no repositório.

## Banco de dados

O PostgreSQL é executado através do Docker Compose.

Inicie o banco:

```bash
docker compose up -d
```

Verifique os containers:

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

As tabelas são gerenciadas através das migrations do TypeORM, mantendo `synchronize` desabilitado.

## Desenvolvimento

### Backend

Inicie a API a partir da raiz do monorepo:

```bash
pnpm dev:api
```

A API utiliza a porta configurada pela variável `PORT`, com valor padrão documentado no arquivo `.env.example`.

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
- Validação de antecedência mínima de 3 horas para agendamentos no mesmo dia.
- Formulário de endereço obrigatório para atendimento.
- Criação de agendamentos integrada à API.
- Exibição da confirmação do agendamento com data, horário, status e protocolo.
- Possibilidade de iniciar um novo agendamento sem recarregar a página.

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
- Os horários são disponibilizados em intervalos de 30 minutos.
- A duração do agendamento depende do serviço selecionado.
- Agendamentos com status `pending` ou `confirmed` bloqueiam horários.
- Agendamentos cancelados ou concluídos não bloqueiam horários.
- A API valida conflitos antes de criar um agendamento.

Para consultar os horários disponíveis:

`GET /appointments/availability?date=2027-01-11&serviceId=UUID`

Parâmetros:

| Parâmetro   | Descrição                             |
| ----------- | ------------------------------------- |
| `date`      | Data desejada no formato `YYYY-MM-DD` |
| `serviceId` | Identificador UUID do serviço         |

A resposta retorna uma lista de datas e horários disponíveis em formato ISO 8601.

Na criação de um agendamento, a API valida a data, o horário de funcionamento e a existência de conflitos.

Possíveis respostas:

- `400`: dados ou horário inválidos.
- `404`: cliente ou serviço não encontrado.
- `409`: horário indisponível por conflito com outro agendamento.

## Integração de pagamento

A integração utiliza a API da Juntos Se Faz através do ambiente Staging disponibilizado para testes.

Atualmente, a aplicação permite:

- Criar cobranças Pix.
- Consultar pagamentos.
- Consultar o status de uma cobrança no gateway.
- Sincronizar o status do pagamento com o banco de dados local.

As transações nesse ambiente são simuladas e não representam pagamentos reais.

**Limitação identificada:** durante os testes manuais, a operação de aprovação retornou o status `approved`, mas uma consulta posterior ao mesmo pagamento retornou `pending`.

Essa inconsistência foi identificada no ambiente Staging e também foi reproduzida em um teste automatizado para documentar o comportamento atual da integração.

O serviço atualmente persiste o status retornado pelo gateway, inclusive quando ocorre essa regressão.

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

Configure as variáveis específicas no `.env`:

```env
TEST_DATABASE_HOST=localhost
TEST_DATABASE_PORT=5434
TEST_DATABASE_USER=pb_agenda
TEST_DATABASE_PASSWORD=pb_agenda_dev
TEST_DATABASE_NAME=pb_agenda_test
```

O ambiente de testes possui uma proteção que impede a execução da suíte de integração caso o nome do banco não seja `pb_agenda_test`.

As migrations são executadas durante a inicialização dos testes. Os registros são limpos entre os cenários, sem recriar a estrutura das tabelas.

### Resultado atual

- 8 suítes de testes aprovadas.
- 76 testes aprovados.
- Testes de integração com PostgreSQL aprovados.
- Testes de disponibilidade e conflitos de agendamentos.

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
- [x] Testes do endpoint GET /health.
- [x] Testes automatizados do módulo de serviços.
- [x] Testes automatizados do módulo de clientes.
- [x] Testes automatizados do módulo de agendamentos.
- [x] Testes automatizados do módulo de pagamentos.
- [x] Testes do cliente de integração Juntos Se Faz.
- [x] Testes de integração com PostgreSQL.
- [x] Testes de persistência e sincronização de pagamentos.
- [x] Testes de disponibilidade de horários.
- [x] Testes de conflitos entre agendamentos.

### Frontend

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
- [x] Validação das regras de disponibilidade.
- [x] Criação de agendamentos integrada à API.
- [x] Exibição da confirmação do agendamento.
- [x] Reinicialização do fluxo para um novo agendamento.
- [ ] Integração do checkout com pagamento Pix.
- [ ] Acompanhamento do pagamento na interface.

### Documentação

- [ ] Documentação Swagger / OpenAPI.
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
