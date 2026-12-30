# PB Agenda

Sistema de agendamento online para serviços de higienização de estofados, desenvolvido como desafio técnico Full Stack.

O projeto permite que clientes consultem serviços, solicitem agendamentos e realizem pagamentos via Pix.

## Tecnologias

### Backend

- Node.js
- TypeScript
- Express
- TypeORM
- PostgreSQL
- Zod

### Frontend

- React
- Vite
- TypeScript
- Tailwind CSS

### Infraestrutura e testes

- Docker
- Docker Compose
- Jest
- Supertest
- Swagger / OpenAPI

### Integração de pagamento

- Juntos Se Faz — ambiente Staging

## Estrutura do projeto

```text
pb-agenda/
├── api/
│   └── src/
├── web/
├── docker-compose.yml
├── pnpm-workspace.yaml
├── package.json
├── pnpm-lock.yaml
├── .env.example
├── .gitignore
└── README.md
```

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

Configure as variáveis de ambiente utilizando o arquivo `.env.example` como referência.

**Atenção:** nunca publique tokens ou credenciais reais no repositório.

## Banco de dados

O PostgreSQL é executado através do Docker Compose.

Para iniciar o banco:

```bash
docker compose up -d
```

Para verificar os containers:

```bash
docker compose ps
```

## Desenvolvimento

Iniciar a API:

```bash
pnpm dev:api
```

A API disponibiliza inicialmente o endpoint:

```http
GET /health
```

## Status do desenvolvimento

### Backend

- [x] Estrutura inicial do monorepo
- [x] Configuração do Express com TypeScript
- [x] Endpoint de verificação de saúde da API
- [x] Configuração do PostgreSQL com Docker
- [x] Configuração do TypeORM
- [x] Criação e execução de migrations
- [x] Módulo de serviços (GET, GET por ID e POST)
- [x] Módulo de clientes (GET, GET por ID e POST)
- [x] Módulo de agendamentos (GET, GET por ID e POST)
- [x] Integração com gateway Juntos Se Faz (Pix)
- [x] Criação e consulta de pagamentos
- [x] Sincronização de status dos pagamentos

### Testes

- [x] Configuração do Jest
- [x] Configuração do Supertest
- [x] Teste automatizado do endpoint GET /health
- [x] Testes automatizados do módulo de serviços
- [x] Testes automatizados do módulo de clientes
- [x] Testes automatizados do módulo de agendamentos
- [x] Testes automatizados do módulo de pagamentos
- [ ] Testes da integração de pagamentos

### Frontend

- [ ] Interface de listagem de serviços
- [ ] Formulário de agendamento
- [ ] Fluxo de checkout
- [ ] Acompanhamento do pagamento
- [ ] Interface responsiva

### Documentação

- [ ] Documentação Swagger / OpenAPI
- [ ] Revisão do README
- [ ] Revisão do arquivo .env.example

## Integração de pagamento

A integração utiliza a API da Juntos Se Faz, através do ambiente Staging disponibilizado para testes.

Atualmente, a aplicação permite:

- Criar cobranças Pix.
- Consultar pagamentos.
- Consultar o status de uma cobrança no gateway.
- Sincronizar o status do pagamento com o banco de dados local.

As transações nesse ambiente são simuladas e não representam pagamentos reais.

**Limitação identificada:** durante os testes manuais, a operação de aprovação retornou o status `approved`, mas uma consulta posterior ao mesmo pagamento retornou `pending`. Essa inconsistência foi identificada no ambiente Staging e será considerada nos testes da integração.

## Licença

Projeto desenvolvido para fins de avaliação técnica.
