# Implementation Plan: Movimientos e ingresos

**Branch**: `007-movements` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-movements/spec.md`

## Summary

Gastos e ingresos de dinero propio con saldo disponible, resumen del mes, lista por día con filtro
por etiqueta, etiquetas por tipo (del sistema e iniciales), pagos de extractos y recurrentes que
descuentan del saldo y la navegación nueva (inicio con movimientos, pestaña Tarjetas, botón central
con hoja). Diseño en `docs/design-system.md` → "Movimientos e ingresos (spec 007)".

Cambio a la spec hecho en este plan: renombrar y eliminar etiquetas se hace en **Perfil →
Etiquetas** (FR-010b); mantener presionado un chip es un atajo opcional con
`accessibilityActions`.

- **Dominio**: `packages/domain/src/movements.ts` con `balanceOf`, `monthTotalsOf` (sin
  "Ajuste"), `groupMovementsByDay`, `formatSignedCop`, `tagNameKey`, `movementMonthBounds` y
  `validateMovementDate`, probadas con los criterios de la spec antes de implementarlas.
- **Base de datos**: una migración `movements`:
  - enums `movement_type` y `tag_system_key`;
  - `tags` (`UNIQUE (user_id, type, name_key)` y `(user_id, type, system_key)`);
  - `movements` (monto `BIGINT > 0`, fecha `DATE`, `tag_id` con `RESTRICT`, `statement_id` y
    `recurring_occurrence_id` `UNIQUE` con a lo sumo uno no nulo, índice `(user_id, date DESC,
    created_at DESC)` e índice `(tag_id)`);
  - `users.tags_seeded_at`.

  Sin saldo guardado: se agrega con `SUM` (R1). Los ajustes son movimientos con la etiqueta
  `adjustment` y su dirección es el tipo (R2).
- **Etiquetas iniciales y del sistema**: se crean de forma perezosa e idempotente (`INSERT … ON
  CONFLICT DO NOTHING` + `tags_seeded_at`) la primera vez que el usuario las necesita (R3).
- **API**:
  - `MovementsModule`: `GET /movements?month&tagId`, `POST /movements` (con `id` opcional para
    reintentos, R8), `GET/PATCH/DELETE /movements/:id` (409 `MOVEMENT_HAS_ORIGIN` con origen).
  - `TagsModule`: `GET/POST /tags`, `PATCH/DELETE /tags/:id` (409 `TAG_IN_USE`, `TAG_SYSTEM`,
    `TAG_NAME_TAKEN`).
  - Pagos: `POST /statements/:id/payment` y `POST /occurrences/:id/payment` aceptan
    `deductFromBalance` (`false` si no llega, por compatibilidad con los builds instalados; la app
    nueva siempre lo envía) y crean el gasto en la misma transacción; deshacer lo
    borra en la misma transacción (R6).
  - `GET /summary` agrega `balance`, `hasMovements` y `month`; conserva `cards` y `recurring` para
    los builds instalados (R9).
- **App**: inicio nuevo, pestaña Tarjetas con lo que salió del inicio, botón central con
  ActionSheet (`formSheet`), formulario único de movimiento con SegmentedControl, AmountInput y
  TagPicker, Perfil → Etiquetas, e interruptor "Descontar de mi saldo" en las hojas de pago. Toda
  mutación invalida `['summary']` y `['movements']`. Sin cambios nativos (R11).

## Technical Context

**Language/Version**: TypeScript 6 (strict) sobre Node.js 24; Expo SDK 58 (React Native 0.88,
Hermes).

**Primary Dependencies**: ninguna nueva. Se usan NestJS 12, Prisma 7.10.1, zod, expo-router,
TanStack Query, Zustand (`front-card-store`), `expo-linear-gradient` y `@expo/vector-icons`, ya
instalados.

**Storage**: PostgreSQL 17. Migración `movements` detallada en [data-model.md](./data-model.md),
con CHECKs a mano en el SQL.

**Testing**:
- **Dominio**: Vitest, cobertura ≥ 95%. Criterio de la spec (saldo 5.170.000; 3.500.000 / 330.000 /
  +3.170.000), ajustes de suma y resta, saldo negativo, cero sin signo, "Hoy" / "Ayer" y cambio de
  mes y año, orden dentro del día, claves de nombre con tildes y mayúsculas, fecha futura.
- **API**: Jest e2e contra PostgreSQL real:
  - `movements.e2e-spec.ts`: CRUD, validaciones, reintento con `id`, resumen y filtro;
  - `tags.e2e-spec.ts`: creación perezosa e idempotente, nombre repetido, `TAG_IN_USE`,
    `TAG_SYSTEM`, `TAG_NAME_TAKEN`;
  - `movement-payments.e2e-spec.ts`: gasto al pagar extracto y ocurrencia, `deductFromBalance:
    false`, pago sin cuerpo (o solo con `amount`) que no crea gasto, pagar dos veces y en paralelo (un solo gasto), deshacer, `MOVEMENT_HAS_ORIGIN`;
  - `movements-isolation.e2e-spec.ts`: dos usuarios en movimientos, etiquetas y orígenes;
  - `summary.e2e-spec.ts` y `delete-account.e2e-spec.ts` ampliadas.
- **App**: a mano con [quickstart.md](./quickstart.md) B4, en los development builds 0.1.0.

**Target Platform**: API en contenedor Linux (`node:24-alpine`). App iOS y Android; los cambios son
solo JS, por lo que pueden llegar por OTA al runtime 0.1.0.

**Project Type**: monorepo móvil + API.

**Performance Goals**: el saldo y el resumen se actualizan en menos de 1 s tras guardar (SC-004):
una mutación y dos lecturas con índice. `GET /movements` hace un número fijo de consultas
(movimientos del mes, dos agregaciones, límites y chips) sin importar cuántos haya.

**Constraints**:
- A lo sumo un gasto por pago: lo garantiza la clave única de la base además de la lógica (R6).
- Pago y gasto en la misma transacción; nunca un gasto huérfano.
- "Hoy" en la zona del usuario con `ledger.todayFor` (sin fechas futuras).
- `/summary` compatible hacia atrás mientras producción tenga builds anteriores.

**Scale/Scope**:
- **API**: 2 tablas, 1 columna, 1 migración, 9 endpoints nuevos, 3 ampliados, 4 códigos de error.
- **Dominio**: 7 funciones puras.
- **App**: 5 rutas nuevas (`register-sheet`, `movement/new`, `movement/[id]`, `tags/index`,
  `tags/[id]/rename`), inicio y Tarjetas rehechos, 2 hojas de pago ampliadas, 9 componentes
  nuevos (BalanceCard, MonthSwitcher, StatTile compacto, TagFilterChips, MovementRow, DayGroup,
  SegmentedControl, AmountInput, TagPicker) y TagsScreen.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo se cumple en esta spec | Estado |
| --- | --- | --- |
| I. Dominio puro | Saldo, totales del mes sin ajustes, agrupación por día y sus textos, montos con signo, clave de nombre, límites de mes y fecha válida en `packages/domain/src/movements.ts`, sin reloj ni I/O ("hoy" entra como parámetro). El API solo suma en SQL y pasa las sumas al dominio; la app agrupa con la misma función. | ✅ |
| II. Pruebas primero | Pruebas del dominio con el criterio de la spec y los bordes antes de implementar. E2e de cada endpoint nuevo y ampliado contra PostgreSQL real, incluidas idempotencia y carreras del pago. | ✅ |
| III. Aislamiento | `movements` y `tags` llevan `user_id` del token; toda consulta filtra por él; ids ajenos → 404; una etiqueta ajena en un movimiento → 400 VALIDATION_ERROR; el `id` de reintento de otro usuario → 404; los pagos ya validan la propiedad del extracto y la ocurrencia. `movements-isolation.e2e-spec.ts` con dos usuarios. | ✅ |
| IV. Dinero y fechas | Montos `BIGINT` con CHECK > 0; fechas `DATE` en la zona del usuario; sin flotantes; no hay intereses nuevos. | ✅ |
| V. Seguridad | Rutas con el guard global y la contraseña temporal; sin secretos nuevos. | ✅ |
| VI. Simplicidad | Solo lo de la spec: sin saldo guardado, sin tabla de idempotencia, sin paginación, sin dependencias nuevas; color, orden y fusión de etiquetas, búsqueda y programados quedan en v2. | ✅ |
| VII. Configuración por entorno | Sin variables nuevas; misma imagen en staging y producción. | ✅ |
| VIII. Convenciones | Tablas, columnas, enums (`income`, `expense`, `adjustment`…), rutas y códigos en inglés; textos en español. | ✅ |
| IX. Sistema de diseño | Componentes documentados en `docs/design-system.md` (incluida TagsScreen, agregada en este plan) con tokens existentes más `balanceGradient`, `amountLarge` y `amountCompact`; signo siempre con color (regla 7); áreas de 44 (`hitSlop` en chips); contrastes medidos. | ✅ |

**Resultado (pre-Phase 0)**: PASA, sin excepciones.
**Re-evaluación (post-Phase 1)**: PASA. El contrato
([contracts/movements.openapi.yaml](./contracts/movements.openapi.yaml)) no recibe ids de usuario;
el modelo guarda montos en `BIGINT` y fechas en `DATE`; la unicidad del gasto por pago y de los
nombres está en claves de la base.

## Project Structure

### Documentation (this feature)

```text
specs/007-movements/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── movements.openapi.yaml   # /movements, /tags, pagos con deductFromBalance, /summary ampliado
│   └── screens.md               # rutas, datos, textos de error y caché
├── checklists/requirements.md
└── tasks.md                     # /speckit-tasks
```

### Source Code (repository root)

```text
packages/domain/src/
├── movements.ts                 # balanceOf, monthTotalsOf, groupMovementsByDay, formatSignedCop, tagNameKey, movementMonthBounds, validateMovementDate
├── movements.test.ts
└── index.ts                     # + export

apps/api/
├── prisma/schema.prisma         # + MovementType, TagSystemKey, Tag, Movement; User.tagsSeededAt; relaciones en Statement y RecurringOccurrence
├── prisma/migrations/<ts>_movements/migration.sql   # + CHECKs a mano
├── src/app.module.ts            # + MovementsModule, TagsModule
├── src/common/errors.ts         # + TAG_IN_USE, TAG_SYSTEM, TAG_NAME_TAKEN, MOVEMENT_HAS_ORIGIN
├── src/tags/
│   ├── tags.module.ts
│   ├── tags.controller.ts       # GET/POST /tags, PATCH/DELETE /tags/:id
│   ├── tags.service.ts          # ensureDefaults, ensureSystemTag, inUse, bloqueo FOR UPDATE
│   ├── tags.schemas.ts
│   └── tag.mapper.ts
├── src/movements/
│   ├── movements.module.ts
│   ├── movements.controller.ts  # GET /movements, POST, GET/PATCH/DELETE /movements/:id
│   ├── movements.service.ts     # CRUD, totales (SUM agrupado → dominio), límites, chips, createFromPayment/deleteForOrigin
│   ├── movements.schemas.ts
│   └── movement.mapper.ts
├── src/statements/              # pay(userId, id, { deductFromBalance }) / unpay → MovementsService en la tx
├── src/recurring/               # payOccurrence / unpay igual; payOccurrenceSchema + deductFromBalance
├── src/summary/summary.service.ts   # + balance, hasMovements, month
└── test/
    ├── movements.e2e-spec.ts
    ├── tags.e2e-spec.ts
    ├── movement-payments.e2e-spec.ts
    ├── movements-isolation.e2e-spec.ts
    ├── summary.e2e-spec.ts       # ampliada
    └── delete-account.e2e-spec.ts   # ampliada

apps/mobile/src/
├── api/movements.ts, api/tags.ts    # clientes y claves de caché
├── api/statements.ts, api/recurring.ts   # + deductFromBalance
├── features/movement-schema.ts      # validación del formulario (zod)
├── features/movement-cache.ts       # invalidateMovements(['summary'], ['movements']); invalidateTags
├── theme/                           # + balanceGradient, amountLarge, amountCompact
├── components/
│   ├── BalanceCard.tsx, MonthSwitcher.tsx, TagFilterChips.tsx, MovementRow.tsx, MovementDayGroup.tsx
│   ├── SegmentedControl.tsx, AmountInput.tsx, TagPicker.tsx, MovementForm.tsx, TagRow.tsx
│   ├── StatTile.tsx                 # + variante compacta
│   ├── TabBar.tsx                   # botón central "Registrar" → register-sheet
│   └── PayOccurrenceForm.tsx        # + interruptor "Descontar de mi saldo"
└── app/(app)/
    ├── (tabs)/home.tsx              # inicio nuevo
    ├── (tabs)/cards.tsx             # carrusel + CycleSummary + Deuda total + acciones + Archivadas
    ├── (tabs)/register.tsx          # → register-sheet
    ├── register-sheet.tsx           # ActionSheet
    ├── movement/new.tsx, movement/[id].tsx
    ├── tags/index.tsx, tags/[id]/rename.tsx
    ├── statement/[id].tsx           # confirmación con interruptor
    └── _layout.tsx                  # + rutas formSheet

docs/
├── design-system.md             # + TagsScreen (hecho en este plan)
└── mvp-spec.md                  # al cerrar: HU-09, HU-10, tablas tags/movements, rutas nuevas
```

**Structure Decision**: el monorepo existente (`packages/domain`, `apps/api`, `apps/mobile`). Dos
módulos nuevos en el API (`tags`, `movements`); `StatementsModule` y `RecurringModule` importan
`MovementsModule` para crear y borrar el gasto dentro de su transacción (el servicio recibe el
`tx`). Se implementa por tramos: dominio → API con e2e → app.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
