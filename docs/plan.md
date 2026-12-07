# Plano de desenvolvimento — Em Dia

> Documento inicial de engenharia baseado na demonstração disponível em `https://previa-denise.up.railway.app/#/painel`.
> A inspeção do painel identificou uma aplicação de controle de obrigações fiscais, com dados demonstrativos. Telas além do painel, fluxos de edição e regras internas devem ser validados com o responsável pelo produto antes de serem considerados requisitos fechados.

## 1. Objetivo

Desenvolver uma aplicação web para acompanhar obrigações fiscais/contábeis por unidade, competência, responsável e prazo. O sistema deve permitir que cada colaborador visualize suas entregas, atualize o andamento e que a coordenação acompanhe atrasos, previsões e conclusão geral.

## 2. Escopo identificado na referência

### Painel “Minhas entregas”
Elementos observados:
- Identificação do usuário/perfil ativo (ex.: coordenadora e auxiliares).
- Competência mensal e indicação do dia atual.
- Indicadores de pendências, concluídas e atrasadas.
- Lista de entregas agrupadas por vencimento/obrigação.
- Cartões contendo unidade, tipo de obrigação, competência, prazo, previsão e status.
- Acesso a entregas concluídas.
- Navegação para configurações.
- Botão/atalho para tutorial.

### Obrigações exibidas na demonstração
Exemplos encontrados no painel:
- Fechamento de entrada.
- Fechamento de saída.
- DAM.
- ISSQN.
- SPED Fiscal.
- Imposto ICMS.

### Status observados ou necessários
- Não iniciado.
- Em andamento.
- Concluído.
- Atrasado (condição calculada a partir do prazo e da conclusão; não deve ser tratado necessariamente como status manual).

### Dados demonstrativos
A tela indicava 192 entregas, 87 concluídas, 105 pendentes e 4 atrasadas. Esses números são apenas dados da demonstração, não valores fixos do sistema.

## 3. Perfis e permissões propostos

| Perfil | Permissões |
|---|---|
| Administrador | Acesso à área administrativa; gerenciar usuários, perfis, permissões, filiais, obrigações, regras e todas as entregas; consultar auditoria e configurações gerais |
| Coordenador | Visualizar unidades/equipes autorizadas, distribuir responsáveis, acompanhar e editar entregas conforme permissões concedidas |
| Auxiliar | Visualizar entregas atribuídas e atualizar status/previsão; sem acesso administrativo, salvo concessões explícitas |

Aplicar autorização no backend em todas as rotas protegidas. Esconder um botão no React não substitui validação de permissão na API.

## 4. Requisitos funcionais

### MVP — primeira versão
1. Autenticação e encerramento de sessão.
2. Cadastro e manutenção de usuários e perfis.
3. Cadastro de unidades/lojas.
4. Cadastro de tipos de obrigação.
5. Criação de entregas por unidade, obrigação e competência.
6. Definição de responsável, prazo e previsão de conclusão.
7. Painel “Minhas entregas”.
8. Filtros por competência, unidade, obrigação, responsável e status.
9. Atualização do status da entrega.
10. Indicadores de total, concluídas, pendentes e atrasadas.
11. Visão de entregas concluídas.
12. Histórico de alterações (quem alterou, o que alterou e quando).

### Próximas versões
- Painel gerencial com visão consolidada por equipe/unidade.
- Calendário de vencimentos.
- Notificações de prazos próximos e atrasados (e-mail ou integração definida).
- Anexos/comprovantes por entrega.
- Exportação CSV/XLSX e relatórios.
- Regras recorrentes para gerar entregas de cada competência.
- Registro de comentários e justificativas.
- Auditoria e trilha de alterações mais detalhada.

## 5. Regras de negócio iniciais

1. Uma entrega pertence a uma unidade, a um tipo de obrigação e a uma competência.
2. Uma entrega pode ter um responsável principal; permitir múltiplos responsáveis somente se isso for confirmado como requisito.
3. O prazo é a data limite para conclusão.
4. A previsão de conclusão é opcional e pode ser atualizada pelo responsável autorizado.
5. Uma entrega é **atrasada** quando não está concluída e a data atual ultrapassou o prazo.
6. Uma entrega concluída deixa de ser considerada pendente ou atrasada.
7. “Pendente” deve ser calculado como entrega não concluída; a interface pode separar “Não iniciado” e “Em andamento”.
8. Indicadores devem respeitar os filtros aplicados e as permissões do usuário.
9. A competência (mês/ano) é diferente da data de vencimento. Armazenar ambas separadamente.
10. Guardar data/hora e usuário em toda alteração relevante.
11. Evitar duplicidade: definir uma chave lógica para unidade + tipo de obrigação + competência. Se houver mais de uma entrega do mesmo tipo na mesma competência, acrescentar identificador/etapa.
12. Datas devem ser tratadas consistentemente no backend, considerando o fuso `America/Manaus` na apresentação e nas regras de prazo.

## 6. Stack sugerida

### Frontend
- React + Vite
- TypeScript
- React Router
- TanStack Query para cache e requisições
- React Hook Form + Zod para formulários e validação
- Biblioteca visual: escolher uma (ex.: Material UI, Ant Design ou shadcn/ui) e manter consistência
- Recharts para gráficos, caso os painéis gerenciais sejam implementados

### Backend
- Node.js + TypeScript
- NestJS (recomendado para estrutura modular) ou Express com organização por camadas
- API REST
- Prisma ORM
- PostgreSQL
- Autenticação com sessão/JWT em cookie `HttpOnly`, `Secure` em produção e política `SameSite` adequada
- Swagger/OpenAPI para documentação da API

### Infraestrutura
- Docker e Docker Compose para desenvolvimento.
- PostgreSQL em serviço persistente.
- Variáveis de ambiente fora do Git.
- Migrações versionadas.
- Logs estruturados e tratamento centralizado de erros.
- Deploy separado de frontend e API, ou configuração de proxy reverso.
- Backup automatizado do banco e procedimento testado de restauração.

> Se preferir Express, mantenha a mesma separação de módulos, serviços, repositórios e validação. Não misture regras de negócio diretamente nos componentes React ou nos controllers.

## 7. Arquitetura proposta

Arquitetura em três partes:

1. **React:** interface, navegação, formulários e estado de apresentação.
2. **API Node.js:** autenticação, autorização, validação, regras de negócio e acesso aos dados.
3. **PostgreSQL:** persistência relacional.

Fluxo típico:
`React → API REST → serviço/regra de negócio → Prisma → PostgreSQL`

A API deve ser a fonte da verdade para status atrasado, permissões e indicadores.

## 8. Estrutura inicial do projeto

Monorepo sugerido:

```text
em-dia/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   │   ├── auth/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── entregas/
│   │   │   │   ├── unidades/
│   │   │   │   ├── obrigacoes/
│   │   │   │   └── usuarios/
│   │   │   ├── hooks/
│   │   │   ├── lib/
│   │   │   ├── routes/
│   │   │   └── types/
│   │   └── package.json
│   └── api/
│       ├── src/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── users/
│       │   │   ├── units/
│       │   │   ├── obligation-types/
│       │   │   ├── deliveries/
│       │   │   └── dashboard/
│       │   ├── common/
│       │   ├── database/
│       │   └── main.ts
│       ├── prisma/
│       └── package.json
├── docker-compose.yml
├── .env.example
└── README.md
```

## 9. Modelagem inicial do banco

### `users`
- `id` UUID PK
- `name`
- `email` UNIQUE
- `password_hash`
- `role` (ADMIN, COORDINATOR, ASSISTANT)
- `active`
- `created_at`, `updated_at`

### `units` (filiais)
- `id` UUID PK
- `name`
- `code` UNIQUE (código da filial)
- `company_name` ou `company_id` (caso exista mais de uma empresa)
- `group_name` nullable (grupo/marca, se aplicável)
- `address` nullable
- `active`
- `created_at`, `updated_at`

### `user_units`
Vínculo N:N entre usuários e filiais autorizadas.
- `user_id` FK → `users`
- `unit_id` FK → `units`
- `created_at`
- PK composta (`user_id`, `unit_id`)

### `roles`
- `id` UUID PK
- `name` UNIQUE (ADMIN, COORDINATOR, ASSISTANT ou perfil personalizado)
- `description`
- `created_at`, `updated_at`

### `permissions`
- `id` UUID PK
- `key` UNIQUE (ex.: `users.create`, `units.update`, `deliveries.assign`)
- `module` (users, units, obligations, deliveries, reports, settings)
- `description`

### `role_permissions`
- `role_id` FK → `roles`
- `permission_id` FK → `permissions`
- PK composta (`role_id`, `permission_id`)

### `user_roles` (opcional, se um usuário puder ter mais de um perfil)
- `user_id` FK → `users`
- `role_id` FK → `roles`
- PK composta (`user_id`, `role_id`)

### `obligation_types`
- `id` UUID PK
- `name` (DAM, ISSQN, SPED Fiscal etc.)
- `description`
- `active`
- `created_at`, `updated_at`

### `deliveries`
- `id` UUID PK
- `unit_id` FK → `units`
- `obligation_type_id` FK → `obligation_types`
- `assignee_id` FK → `users`, nullable se ainda não atribuída
- `competence_month` SMALLINT
- `competence_year` SMALLINT
- `due_date` DATE
- `forecast_date` DATE nullable
- `status` (NOT_STARTED, IN_PROGRESS, COMPLETED)
- `completed_at` TIMESTAMP nullable
- `notes` TEXT nullable
- `created_by` FK → `users`
- `created_at`, `updated_at`

### `delivery_history`
- `id` UUID PK
- `delivery_id` FK → `deliveries`
- `changed_by` FK → `users`
- `field_name`
- `old_value` TEXT nullable
- `new_value` TEXT nullable
- `created_at`

### `audit_logs`
Registro geral de ações relevantes, especialmente operações administrativas.
- `id` UUID PK
- `user_id` FK → `users`
- `action` (CREATE, UPDATE, DELETE, LOGIN, PERMISSION_CHANGE etc.)
- `resource_type` (USER, UNIT, ROLE, PERMISSION, DELIVERY etc.)
- `resource_id` nullable
- `details` JSONB nullable (sem armazenar senhas, tokens ou segredos)
- `ip_address` nullable, conforme política de privacidade
- `created_at`

### Relacionamentos
- Usuário 1:N entregas atribuídas.
- Unidade 1:N entregas.
- Tipo de obrigação 1:N entregas.
- Entrega 1:N histórico.

Índices recomendados:
- `deliveries(assignee_id, due_date)`
- `deliveries(competence_year, competence_month)`
- `deliveries(unit_id, due_date)`
- `deliveries(status, due_date)`

Validar a regra de unicidade da entrega com o negócio antes de criar uma constraint definitiva.

## 10. API REST inicial

Prefixo: `/api/v1`

| Método | Rota | Finalidade |
|---|---|---|
| POST | `/auth/login` | Autenticar |
| POST | `/auth/logout` | Encerrar sessão |
| GET | `/auth/me` | Usuário logado |
| GET/POST | `/admin/users` | Listar/criar usuários (administrador) |
| GET/PATCH | `/admin/users/:id` | Consultar/editar usuário |
| PATCH | `/admin/users/:id/status` | Ativar/desativar usuário |
| PUT | `/admin/users/:id/units` | Definir filiais autorizadas |
| GET/POST | `/admin/units` | Listar/criar filiais |
| GET/PATCH/DELETE | `/admin/units/:id` | Consultar/editar/inativar filial |
| GET/POST | `/admin/roles` | Listar/criar perfis |
| GET/PATCH | `/admin/roles/:id` | Consultar/editar perfil |
| PUT | `/admin/roles/:id/permissions` | Definir permissões do perfil |
| GET | `/admin/permissions` | Listar catálogo de permissões |
| GET | `/admin/audit-logs` | Consultar auditoria |
| GET/POST | `/units` | Listar/criar unidades (atalho legado, se necessário) |
| GET/PATCH | `/units/:id` | Consultar/editar unidade |
| GET/POST | `/obligation-types` | Listar/criar tipos |
| GET/PATCH | `/obligation-types/:id` | Consultar/editar tipo |
| GET/POST | `/deliveries` | Listar/criar entregas |
| GET/PATCH | `/deliveries/:id` | Consultar/atualizar entrega |
| GET | `/deliveries/:id/history` | Histórico da entrega |
| GET | `/dashboard/my-deliveries` | Entregas do usuário |
| GET | `/dashboard/summary` | Indicadores consolidados |
| GET | `/dashboard/calendar` | Vencimentos por período |

Filtros sugeridos para `GET /deliveries`:
`?month=12&year=2026&unitId=...&assigneeId=...&status=IN_PROGRESS&obligationTypeId=...`

Paginar listagens e validar os filtros no backend. Não aceitar `assigneeId` enviado pelo frontend como autorização: conferir sempre o usuário autenticado e seu perfil.

## 11. Telas e componentes React

### Telas
1. Login.
2. Minhas entregas.
3. Entregas concluídas.
4. Detalhe/edição de entrega.
5. Painel gerencial.
6. Área administrativa (dashboard com resumo de cadastros e acessos).
7. Gestão de usuários (criar, editar, ativar/desativar, redefinir acesso e vincular filiais).
8. Gestão de perfis e permissões (matriz de permissões por módulo/ação).
9. Gestão de filiais (cadastro, edição, código, empresa/grupo e situação).
10. Gestão de tipos de obrigação e regras de prazo/recorrência.
11. Auditoria (filtros por usuário, ação, módulo e período).
12. Configurações gerais.

### Componentes reutilizáveis
- `AppLayout` (menu, cabeçalho e conteúdo).
- `SummaryCard` (total, concluídas, pendentes, atrasadas).
- `CompetenceSelector`.
- `DeliveryCard` / `DeliveryTable`.
- `StatusBadge`.
- `DeliveryFilters`.
- `UpdateDeliveryDialog`.
- `EmptyState`, `LoadingState` e `ErrorState`.
- `ProtectedRoute` (controle visual; autorização real continua no backend).
- `PermissionGuard` / `Can` para exibir ações conforme permissões do usuário.
- `AdminLayout` com menu administrativo separado.
- `UserForm`, `RolePermissionMatrix`, `UnitForm` e `AuditLogTable`.

## 12. Interface e experiência

Manter como referência o padrão funcional observado:
- Painel objetivo e orientado a tarefas.
- Indicadores no topo.
- Entregas agrupadas por data de vencimento.
- Status visual claro e consistente.
- Destaque para atrasos e prazos próximos sem depender apenas de cores.
- Filtros acessíveis em desktop e celular.
- Layout responsivo.
- Estados de carregamento, lista vazia e falha de conexão.
- Confirmação antes de ações destrutivas.

Não copiar dados pessoais ou dados de demonstração como dados reais. Utilizar dados fictícios próprios no ambiente de desenvolvimento.

## 13. Área administrativa — requisitos detalhados

A área administrativa deve ter rota/layout próprio (por exemplo, `/admin`) e ser acessível somente a usuários com as permissões correspondentes. O menu administrativo não deve aparecer para quem não tiver acesso.

### Gestão de usuários
- Criar usuário com nome, e-mail/login, perfil, situação e filiais autorizadas.
- Editar dados e vínculos de filiais.
- Ativar/desativar sem apagar o histórico relacionado.
- Permitir redefinição segura de senha/convite de acesso.
- Impedir que um administrador remova o último usuário com permissão administrativa.

### Gestão de permissões
Adotar RBAC (controle baseado em perfis) com permissões granulares por módulo e ação. Exemplos:
- `users.view`, `users.create`, `users.update`, `users.deactivate`
- `roles.view`, `roles.manage`
- `units.view`, `units.create`, `units.update`, `units.deactivate`
- `obligations.manage`
- `deliveries.view_all`, `deliveries.create`, `deliveries.update`, `deliveries.assign`, `deliveries.delete`
- `reports.view`, `settings.manage`, `audit.view`

Além do perfil, aplicar escopo de filial: um coordenador pode ter permissão para visualizar entregas, mas somente nas filiais vinculadas a ele. Validar perfil, permissão e escopo em cada endpoint.

### Gestão de filiais
- Cadastrar código único e nome da filial.
- Associar empresa/grupo ou marca, se aplicável.
- Manter endereço e situação ativa/inativa, se necessários.
- Vincular usuários às filiais autorizadas.
- Não excluir fisicamente filial que já possua entregas; permitir inativação.

### Auditoria administrativa
Registrar criação/edição/inativação de usuários e filiais, alterações de perfil/permissões, atribuições e mudanças críticas em entregas. A consulta deve ser restrita e não pode expor credenciais ou tokens.

## 14. Segurança e qualidade

- Hash de senha com Argon2id ou bcrypt com configuração segura.
- Autorização por perfil e propriedade do recurso no backend.
- Validação de entrada com DTOs/Zod/class-validator.
- Rate limit em login e rotas sensíveis.
- Proteção contra SQL injection via ORM e consultas parametrizadas.
- CORS restrito aos domínios necessários.
- Segredos apenas em variáveis de ambiente.
- HTTPS em produção.
- Auditoria de alterações de prazo, responsável e status.
- Testes unitários das regras de atraso e indicadores.
- Testes de integração dos endpoints e permissões.
- Testes E2E dos fluxos principais.

## 15. Plano de execução

### Fase 1 — Fundação
- [ ] Criar repositório e monorepo.
- [ ] Configurar TypeScript, lint e formatação.
- [ ] Subir PostgreSQL com Docker Compose.
- [ ] Configurar Prisma e primeira migração.
- [ ] Implementar tratamento global de erros e documentação Swagger.

### Fase 2 — Autenticação e cadastros
- [ ] Login/logout e identificação do usuário.
- [ ] Perfis e autorização.
- [ ] CRUD de usuários.
- [ ] CRUD de unidades.
- [ ] CRUD de tipos de obrigação.
- [ ] Área administrativa e CRUD de filiais.
- [ ] Gestão de perfis, permissões e vínculo usuário-filial.
- [ ] Auditoria das operações administrativas.

### Fase 3 — Entregas
- [ ] CRUD de entregas.
- [ ] Atribuição de responsável.
- [ ] Atualização de status e previsão.
- [ ] Cálculo de atraso no backend.
- [ ] Histórico de alterações.
- [ ] Filtros e paginação.

### Fase 4 — Painel
- [ ] Implementar layout principal.
- [ ] Implementar “Minhas entregas”.
- [ ] Criar cartões de indicadores.
- [ ] Agrupar entregas por vencimento.
- [ ] Implementar concluídas e detalhes.
- [ ] Implementar visão da coordenação.

### Fase 5 — Qualidade e publicação
- [ ] Testes unitários e de integração.
- [ ] Testes dos perfis e permissões.
- [ ] Testes responsivos.
- [ ] Configurar ambiente de produção.
- [ ] Configurar domínio, HTTPS, logs e backup.
- [ ] Validar restauração de backup.

## 16. Critérios de aceite do MVP

- Usuário consegue entrar e visualizar apenas o que sua permissão e seu escopo de filiais permitem.
- Administrador consegue gerenciar usuários, permissões, filiais e tipos de obrigação pela área administrativa.
- Alterações administrativas ficam registradas em auditoria.
- Auxiliar visualiza suas entregas atribuídas.
- Coordenador consegue acompanhar entregas da equipe.
- Entrega pode ser criada, atribuída e atualizada.
- Atraso é calculado corretamente com base no prazo e no status.
- Indicadores correspondem aos registros retornados pelos filtros.
- Alterações importantes ficam registradas no histórico.
- Interface funciona em desktop e celular.
- API documentada e testes principais aprovados.

## 17. Decisões pendentes para validar antes de fechar o escopo

1. O sistema será exclusivo para uma empresa ou terá suporte a várias empresas?
2. Cada entrega terá apenas um responsável ou uma equipe?
3. Quais obrigações e unidades serão cadastradas inicialmente?
4. As entregas serão geradas automaticamente a cada competência?
5. Haverá anexos obrigatórios para marcar uma entrega como concluída?
6. Quem pode alterar prazos, responsáveis e previsões?
7. Quais notificações são necessárias e por qual canal?
8. A aplicação precisa importar dados de planilhas ou integrar com algum ERP?
9. Existem telas além do painel que precisam ser reproduzidas? A inspeção inicial cobriu principalmente “Minhas entregas”.

## 18. Primeiro passo recomendado

Começar pela fundação do backend e banco de dados, mas implementar cedo um fluxo vertical completo:

1. Criar usuário e unidade.
2. Criar tipo de obrigação.
3. Criar uma entrega para uma competência.
4. Atribuir a entrega a um auxiliar.
5. Exibir a entrega em “Minhas entregas”.
6. Atualizar para “Em andamento” e depois “Concluído”.
7. Confirmar que os indicadores e o histórico refletem as alterações.

Esse fluxo valida a arquitetura e as regras centrais antes de expandir para relatórios, notificações e automações.
