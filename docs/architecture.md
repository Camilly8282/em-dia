# Arquitetura MVC

## Backend (`apps/api/src`)
| Camada | Pasta | Responsabilidade |
|---|---|---|
| Model | `models/` | Regras de negócio, entidades e acesso a dados (Prisma). Ex.: `delivery-status.model.ts`. |
| View | `views/` | Presenters: definem o JSON devolvido (campos, formatos). Não consultam dados. |
| Controller | `controllers/` | Rotas HTTP, validação de entrada e autorização; chamam a Model e devolvem a View. |

Regra: controller sem regra de negócio; model sem conhecimento de HTTP; view sem acesso a banco.

## Frontend (`apps/web/src`)
| Camada | Pasta | Responsabilidade |
|---|---|---|
| Model | `models/` | Tipos, chamadas à API (`http.ts`) e regras de domínio. |
| Controller | `controllers/` | Hooks (`use*Controller`) que usam a Model e entregam estado pronto à View. |
| View | `views/` | Componentes React de apresentação e `views/pages/`. Sem fetch direto. |

Fluxo: `View → Controller (hook) → Model → API → Model(back) → View(back)`.
