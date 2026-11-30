---

description: "Task list for spec 007 — Movimientos e ingresos"
---

# Tasks: Movimientos e ingresos

**Input**: Design documents from `/specs/007-movements/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: SÍ. Las piden la constitución (principio II: dominio y API con pruebas primero, e2e
contra PostgreSQL real; principio III: aislamiento) y el usuario (criterios de la spec, aislamiento
en movimientos y etiquetas, idempotencia del gasto al pagar, pago sin cuerpo sin gasto y 409
`TAG_IN_USE`). En cada fase las pruebas se escriben antes y deben fallar primero. La app se valida a
mano (quickstart.md B4).

**Organization**: por historia de usuario. Se implementa por tramos (CLAUDE.md): primero todo el
dominio y el API de todas las historias (con sus e2e), después la app. Las tareas de app de cada
historia llevan la marca "(tramo app)".

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1…US8 de spec.md)

## Path Conventions

Monorepo: `packages/domain/`, `apps/api/`, `apps/mobile/`. Las e2e nuevas usan los helpers de
`apps/api/test/helpers.ts` (usuario registrado, reloj mutable para fijar "hoy" en 2026-11-29
America/Bogota).

---

## Phase 1: Setup

- [X] T001 Agregar los códigos `TAG_IN_USE`, `TAG_SYSTEM`, `TAG_NAME_TAKEN` y `MOVEMENT_HAS_ORIGIN` (409) a `apps/api/src/common/errors.ts` (con sus fábricas en `AppErrors`); los códigos de campo `FUTURE`, `TYPE_MISMATCH` y `NOT_FOUND` van en `errors[]` de VALIDATION_ERROR (400)
- [ ] T002 [P] Agregar los tokens `balanceGradient`, `amountLarge` y `amountCompact` a `apps/mobile/src/theme/` según docs/design-system.md

---

## Phase 2: Foundational (bloquea todas las historias)

**Dominio (pruebas primero, R1, R2, R4, R10, R12)**

- [X] T003 Escribir `packages/domain/src/movements.test.ts`: `balanceOf` y `monthTotalsOf` con el criterio de la spec (ajuste +2.000.000, salario 3.500.000, gasolina 80.000, mercado 250.000 → saldo 5.170.000; 3.500.000 / 330.000 / +3.170.000), ajuste de resta, saldo negativo, mes sin movimientos; `groupMovementsByDay` (orden por fecha desc y `createdAt` desc, "Hoy · 29 nov", "Ayer · 28 nov", "27 nov", cambio de mes y de año); `formatSignedCop` ("+$3.500.000", "−$250.000" con U+2212, "$0"); `tagNameKey("  Mascótas ") === "mascotas"` y `tagNameKey("Comida   rápida") === "comida rapida"` (espacios internos repetidos se reducen a uno); `movementMonthBounds` (sin movimientos → mes actual en ambos); `validateMovementDate` (hoy ok, mañana rechazada)
- [X] T004 Implementar `packages/domain/src/movements.ts` (funciones de data-model.md → "Dominio") y exportarlo en `packages/domain/src/index.ts`; `pnpm --filter @corte/domain test:cov` ≥ 95%

**Base de datos**

- [X] T005 Agregar a `apps/api/prisma/schema.prisma` los enums `MovementType` y `TagSystemKey`, los modelos `Tag` y `Movement` y `User.tagsSeededAt`, con las relaciones inversas en `Statement` y `RecurringOccurrence`: data-model.md → Tag.id, Tag.user_id, Tag.type, Tag.name, Tag.name_key, Tag.system_key; Movement.id, Movement.user_id, Movement.type, Movement.amount, Movement.concept, Movement.date, Movement.tag_id, Movement.statement_id, Movement.recurring_occurrence_id, Movement.created_at; users.tags_seeded_at
- [X] T006 Crear la migración `apps/api/prisma/migrations/<ts>_movements/migration.sql` y agregar a mano los CHECK de data-model.md → Tag.name (largo), Tag.system_key (tipos permitidos), Movement.amount (rango), Movement.concept (largo) y `num_nonnulls(statement_id, recurring_occurrence_id) <= 1`; `UNIQUE` de Tag (`user_id, type, name_key` y `user_id, type, system_key`) y de Movement.statement_id y Movement.recurring_occurrence_id; FKs (Movement.tag_id `RESTRICT`, orígenes `NO ACTION`); índices `(user_id, date DESC, created_at DESC)` y `(tag_id)`

**Etiquetas iniciales y del sistema (R3)**

- [X] T007 Crear `apps/api/src/tags/tags.module.ts` y `apps/api/src/tags/tags.service.ts` con `ensureDefaults(tx, userId)` (`INSERT … ON CONFLICT DO NOTHING` de las etiquetas de data-model.md → "Etiquetas que crea ensureDefaults", con data-model.md → Tag.user_id y Tag.type, y `users.tags_seeded_at`; no hace nada si ya tiene fecha) y `ensureSystemTag(tx, userId, type, systemKey)` (busca por `system_key`, nunca por nombre); registrar el módulo en `apps/api/src/app.module.ts`
- [X] T008 Crear `apps/api/src/movements/movements.module.ts` y el esqueleto de `apps/api/src/movements/movements.service.ts` con `createFromPayment(tx, userId, origin, { concept, amount, date, systemKey })` y `deleteForOrigin(tx, origin)`, que usan los pagos (US6); registrar en `app.module.ts` y exportar el servicio

**Checkpoint**: dominio verde, migración aplicada en local y en la base de pruebas.

---

## Phase 3: User Story 1 — Registrar un gasto o un ingreso (P1) 🎯 MVP

**Goal**: crear movimientos con valor, concepto, fecha y etiqueta del tipo, y etiquetas propias desde "+ Nueva".
**Independent Test**: registrar el gasto "Mercado de la semana" $250.000 (Mercado) y el ingreso "Salario" $3.500.000 (Salario) y verlos en el mes con su signo.

### Tests (primero)

- [X] T009 [P] [US1] `apps/api/test/movements.e2e-spec.ts` (creación): 201 con el `Movement` del contrato; validaciones 400 (valor 0, >9.999.999.999, concepto vacío o >60, sin `tagId`, fecha de mañana → `FUTURE`, etiqueta de otro tipo → `TYPE_MISMATCH`); reintento con el mismo `id` → 200 y un solo movimiento; las etiquetas se crean en la primera llamada
- [X] T010 [P] [US1] `apps/api/test/tags.e2e-spec.ts` (lectura y creación): `GET /tags` devuelve 14 etiquetas y repetirlo no crea más; `POST /tags` 201, mismo nombre con otras mayúsculas o tildes → 200 con el mismo id; nombre vacío o >20 → 400 (data-model.md → Tag.name)

### API

- [X] T011 [P] [US1] `apps/api/src/tags/tags.schemas.ts` y `apps/api/src/tags/tag.mapper.ts` (contrato `Tag`, con `system` e `inUse`)
- [X] T012 [US1] `GET /tags` y `POST /tags` en `apps/api/src/tags/tags.controller.ts` y `tags.service.ts`: `ensureDefaults`, `inUse` con `EXISTS` por etiqueta, crear con `name_key = tagNameKey(name)` y devolver la existente si choca (data-model.md → Tag.name, Tag.name_key)
- [X] T013 [P] [US1] `apps/api/src/movements/movements.schemas.ts` (zod de `MovementInput`; data-model.md → Movement.amount, Movement.concept, Movement.date, Movement.tag_id) y `apps/api/src/movements/movement.mapper.ts` (contrato `Movement` con `tag` y `origin`)
- [X] T014 [US1] `POST /movements` en `apps/api/src/movements/movements.controller.ts` y `movements.service.ts`: `ensureDefaults`, fecha validada con `validateMovementDate` y `ledger.todayFor`, etiqueta propia y del mismo tipo, `id` opcional idempotente (data-model.md → Movement.id: propio → 200; ajeno → 404); `user_id` y `type` según data-model.md → Movement.user_id, Movement.type (R8, R12)

### App (tramo app)

- [ ] T015 [P] [US1] Textos en español de los códigos nuevos en el mapa de errores de la app (`apps/mobile/src/api/`, contracts/screens.md); `apps/mobile/src/api/movements.ts` y `apps/mobile/src/api/tags.ts` (clientes, tipos y `movementKeys` / `tagKeys`) y `apps/mobile/src/features/movement-cache.ts` (`invalidateMovements`: `['summary']` y `['movements']`; `invalidateTags`: `['tags']` y `['movements']`)
- [ ] T016 [P] [US1] `apps/mobile/src/features/movement-schema.ts` (validación del formulario con los mismos límites y `tagNameKey` para "ya existe")
- [ ] T017 [P] [US1] `apps/mobile/src/components/SegmentedControl.tsx` (radiogroup "Tipo de movimiento") y `apps/mobile/src/components/AmountInput.tsx` según docs/design-system.md
- [ ] T018 [P] [US1] `apps/mobile/src/components/TagPicker.tsx` (chips con `selected`, `hitSlop` a 44, "+ Nueva" que crea en el tipo actual y la elige)
- [ ] T019 [US1] `apps/mobile/src/components/MovementForm.tsx` y la ruta `apps/mobile/src/app/(app)/movement/new.tsx` (`type`, `preset`; `id` generado al abrir; cambiar de tipo conserva valor, concepto y fecha y quita la etiqueta si no es del tipo; "Guardar" deshabilitado durante el envío; fecha máxima = `today` de `/summary`); registrar la ruta en `apps/mobile/src/app/(app)/_layout.tsx`

---

## Phase 4: User Story 2 — Saldo y resumen del mes en el inicio (P1)

**Goal**: saldo disponible, selector de mes y Ingresos / Gastos / Diferencia.
**Independent Test**: con los cuatro movimientos del criterio, saldo $5.170.000 y +$3.500.000 / −$330.000 / +$3.170.000.

### Tests

- [X] T020 [P] [US2] `apps/api/test/movements.e2e-spec.ts` (mes): `GET /movements?month=2026-11` con `totals` del criterio, `bounds` (más antiguo → actual), meses vacíos en 0, `month` inválido → 400
- [X] T021 [P] [US2] Ampliar `apps/api/test/summary.e2e-spec.ts`: `balance` 5.170.000, `hasMovements`, `month.totals`; saldo negativo; y que `cards` y `recurring` siguen iguales (compatibilidad, R9)

### API

- [X] T022 [US2] En `movements.service.ts`: sumas agrupadas por `(type, system_key = 'adjustment')` (todo el historial y el mes) pasadas a `balanceOf` / `monthTotalsOf`; `bounds` con `movementMonthBounds`; `GET /movements` con lista del mes ordenada por fecha desc y data-model.md → Movement.created_at desc (R1, R9)
- [X] T023 [US2] `apps/api/src/summary/summary.service.ts` y su módulo: agregar `balance`, `hasMovements` y `month` sin quitar `today`, `cards` ni `recurring`

### App (tramo app)

- [ ] T024 [P] [US2] `apps/mobile/src/components/BalanceCard.tsx` (degradado `balanceGradient`, botones Gasto e Ingreso a `movement/new`) y `apps/mobile/src/components/MonthSwitcher.tsx`
- [ ] T025 [P] [US2] Variante compacta en `apps/mobile/src/components/StatTile.tsx` (fila de tres, `amountCompact`, signo con `formatSignedCop`)
- [ ] T026 [US2] Rehacer `apps/mobile/src/app/(app)/(tabs)/home.tsx`: saludo + BellButton, BalanceCard, MonthSwitcher y StatTiles con `GET /summary` y `GET /movements?month=`; sin carrusel ni recurrentes

---

## Phase 5: User Story 3 — Saldo inicial, ajustes y etiquetas (P1)

**Goal**: invitación de saldo inicial, ajustes fuera del resumen y gestión de etiquetas en Perfil → Etiquetas.
**Independent Test**: cuenta nueva → invitación → saldo inicial; Ingresos sigue en $0; renombrar una etiqueta propia sin uso y recibir 409 en una en uso.

### Tests

- [X] T027 [P] [US3] `apps/api/test/movements.e2e-spec.ts` (ajustes): ajuste de suma y de resta cambian el saldo y no los `totals`; `hasMovements` pasa a true
- [X] T028 [P] [US3] `apps/api/test/tags.e2e-spec.ts` (renombrar y borrar): propia sin uso → 200 / 204; en uso → 409 `TAG_IN_USE`; del sistema → 409 `TAG_SYSTEM`; nombre que ya existe en el tipo → 409 `TAG_NAME_TAKEN`; borrar una inicial y volver a llamar `GET /tags` no la revive (R3); al borrar su último movimiento vuelve a permitirse

### API

- [X] T029 [US3] `PATCH /tags/:id` y `DELETE /tags/:id` en `tags.controller.ts` / `tags.service.ts`: bloqueo `FOR UPDATE`, `TAG_SYSTEM`, `TAG_IN_USE`, `TAG_NAME_TAKEN`, 404 para ajenas (R5; data-model.md → Tag.system_key, Tag.name_key)

### App (tramo app)

- [ ] T030 [US3] Invitación "Registra tu saldo inicial" en BalanceCard cuando `hasMovements` es false → `movement/new?type=income&preset=initial` (concepto "Saldo inicial", etiqueta Ajuste de ingreso) en `apps/mobile/src/components/BalanceCard.tsx` y `movement/new.tsx`
- [ ] T031 [P] [US3] `apps/mobile/src/components/TagRow.tsx` y la pantalla `apps/mobile/src/app/(app)/tags/index.tsx` (SegmentedControl, "Del sistema", "En uso", "Renombrar", "Eliminar" con confirmación) y la hoja `apps/mobile/src/app/(app)/tags/[id]/rename.tsx`; entrada "Etiquetas" en `apps/mobile/src/app/(app)/(tabs)/profile.tsx`
- [ ] T032 [US3] Atajo en `TagPicker.tsx`: mantener presionado un chip propio sin uso ofrece Renombrar / Eliminar, también como `accessibilityActions`

---

## Phase 6: User Story 4 — Lista por día y filtro por etiqueta (P1)

**Goal**: lista agrupada por día y chips de filtro.
**Independent Test**: cuatro grupos (Hoy · 29 nov, 27 nov, 25 nov, 1 nov); con Transporte solo "Gasolina".

### Tests

- [X] T033 [P] [US4] `apps/api/test/movements.e2e-spec.ts` (filtro): `tags` del mes agrupados por nombre (Ajuste con dos ids), `tagId` repetido, `totals` sin filtrar, `tagId` ajeno → lista vacía

### API

- [X] T034 [US4] En `movements.service.ts`: chips (`tags` del mes agrupados por `name_key`) y filtro por uno o varios `tagId`

### App (tramo app)

- [ ] T035 [P] [US4] `apps/mobile/src/components/MovementRow.tsx` (etiqueta, origen, monto con signo y color, lectura accesible) y `apps/mobile/src/components/MovementDayGroup.tsx` (con `groupMovementsByDay`)
- [ ] T036 [P] [US4] `apps/mobile/src/components/TagFilterChips.tsx` (chip activo `text`, `hitSlop`, `selected`)
- [ ] T037 [US4] En `home.tsx`: chips; el filtro se pide al API con `GET /movements?month=…&tagId=…` (un `tagId` por cada id del chip; los `totals` siguen sin filtrar); lista agrupada, "Sin movimientos" y vuelta a "Todas" al cambiar a un mes sin la etiqueta activa; `use-refetch-on-app-active` para recalcular "Hoy" / "Ayer" y el límite de fecha si cambia el día con la app abierta

---

## Phase 7: User Story 6 — Pagos que descuentan del saldo (P1)

**Goal**: pagar extractos y ocurrencias con `deductFromBalance` crea el gasto en la misma transacción; deshacer lo borra.
**Independent Test**: pagar "Gimnasio" con el interruptor → gasto con origen "Pago recurrente"; deshacer → desaparece.

### Tests

- [X] T038 [P] [US6] `apps/api/test/movement-payments.e2e-spec.ts`: ocurrencia con `{ amount, deductFromBalance: true }` → gasto con el monto pagado, etiqueta Pagos recurrentes, fecha de hoy y `origin.kind = recurring`; extracto con `{ deductFromBalance: true }` → "Pago <tarjeta>", etiqueta Tarjetas, monto "A pagar"; `false` → sin gasto; **sin cuerpo (extracto) o solo con `amount` (ocurrencia) → pagado sin gasto** (R6); pagar dos veces y dos `POST` concurrentes → un solo gasto; deshacer → gasto borrado y saldo como antes; registrar una compra no cambia el saldo
- [X] T039 [P] [US6] En el mismo archivo: `PATCH` y `DELETE /movements/:id` de un gasto con origen → 409 `MOVEMENT_HAS_ORIGIN`

### API

- [X] T040 [US6] Completar `createFromPayment` / `deleteForOrigin` en `movements.service.ts` (concepto recortado a 60, `ensureSystemTag`; data-model.md → Movement.statement_id, Movement.recurring_occurrence_id)
- [X] T041 [US6] `apps/api/src/statements/statements.controller.ts` y `statements.service.ts`: cuerpo opcional `{ deductFromBalance?: boolean }` (ausente = `false`); al pasar a pagado y con `true`, crear el gasto en la misma transacción; `unpay` borra el gasto del origen en la misma transacción; `StatementsModule` importa `MovementsModule`
- [X] T042 [US6] `apps/api/src/recurring/recurring.schemas.ts` (`payOccurrenceSchema` + `deductFromBalance` opcional, ausente = `false`), `occurrences.controller.ts` y `recurring.service.ts` igual que T041; `RecurringModule` importa `MovementsModule`

### App (tramo app)

- [ ] T043 [P] [US6] Interruptor "Descontar de mi saldo" (activado por defecto) en `apps/mobile/src/components/PayOccurrenceForm.tsx`; `apps/mobile/src/api/recurring.ts` siempre envía `deductFromBalance` explícito; invalidar también `['movements']`
- [ ] T044 [P] [US6] En `apps/mobile/src/app/(app)/statement/[id].tsx`: la confirmación de pago pasa a la misma hoja "Marcar pagado" con el interruptor (docs/design-system.md), sin campo de monto; `apps/mobile/src/api/statements.ts` siempre envía `deductFromBalance`; `invalidateCardLedger` en `apps/mobile/src/features/ledger-cache.ts` suma `['movements']`

---

## Phase 8: User Story 7 — Nueva navegación (P1)

**Goal**: botón central con hoja, pestaña Tarjetas con lo que salió del inicio, Pagos sin cambios.
**Independent Test**: desde el botón central llegar a gasto, ingreso y compra con tarjeta; en Tarjetas ver ciclo, Deuda total, extractos y Archivadas.

- [ ] T045 [P] [US7] `apps/mobile/src/app/(app)/register-sheet.tsx` (ActionSheet `formSheet`: Gasto, Ingreso, Compra con tarjeta con la tarjeta de `front-card-store` o EmptyCards, Cancelar) registrada en `apps/mobile/src/app/(app)/_layout.tsx` (tramo app)
- [ ] T046 [US7] `apps/mobile/src/components/TabBar.tsx` y `apps/mobile/src/app/(app)/(tabs)/register.tsx`: botón central con etiqueta "Registrar" que abre `register-sheet` (tramo app)
- [ ] T047 [US7] Rehacer `apps/mobile/src/app/(app)/(tabs)/cards.tsx`: título + Agregar, CardCarousel (guarda la tarjeta al frente), CycleSummary con "Deuda total", "Registrar compra" y "Ver extractos" de la tarjeta al frente, "Archivadas (n)" solo si hay (tramo app)

---

## Phase 9: User Story 5 — Editar y borrar (P2)

### Tests

- [X] T048 [P] [US5] `apps/api/test/movements.e2e-spec.ts` (edición): `GET /movements/:id`, `PATCH` parcial (valor, fecha a otro mes, cambio de tipo con etiqueta del nuevo tipo; sin ella → `TYPE_MISMATCH`), `DELETE` 204

### API

- [X] T049 [US5] `GET`, `PATCH` y `DELETE /movements/:id` en `movements.controller.ts` / `movements.service.ts` (409 `MOVEMENT_HAS_ORIGIN` con origen)

### App (tramo app)

- [ ] T050 [US5] `apps/mobile/src/app/(app)/movement/[id].tsx`: "Editar gasto / ingreso" con MovementForm y "Eliminar" con confirmación; con origen, detalle de solo lectura con "Se creó al marcar pagado …" y enlace a `statement/[id]` u `occurrence/[id]`

---

## Phase 10: User Story 8 — Aislamiento (P1)

- [X] T051 [P] [US8] `apps/api/test/movements-isolation.e2e-spec.ts` con dos usuarios: `GET/PATCH/DELETE /movements/:id` y `/tags/:id` ajenos → 404 sin cambios; listas, `/summary` y `/movements` solo con lo propio; `tagId` ajeno en un movimiento → 400; `id` de reintento ajeno → 404; pagar un extracto u ocurrencia ajenos con `deductFromBalance` → 404 y sin gasto
- [X] T052 [P] [US8] Ampliar `apps/api/test/delete-account.e2e-spec.ts`: eliminar la cuenta borra movimientos (con y sin origen) y etiquetas

---

## Phase 11: Polish & Cross-Cutting

- [ ] T053 [P] Actualizar `docs/mvp-spec.md`: HU-09 y HU-10, sacar el saldo del bolsillo de "Fuera del MVP", tablas `tags` y `movements`, rutas `/movements` y `/tags`, `deductFromBalance` en los pagos y spec 007 en "Orden de specs"
- [ ] T054 [P] Actualizar `CLAUDE.md` (estado) y `README.md` si cambia algún comando
- [ ] T055 Revisar en toda la UI nueva el principio IX: solo tokens, signo con color (regla 7), áreas de 44, lectura accesible
- [ ] T056 `pnpm lint`, `pnpm typecheck`, `pnpm --filter @corte/domain test:cov`, `pnpm --filter api test:e2e` en verde
- [ ] T057 Validación manual de la app en iOS y Android con quickstart.md B4 (la hace Raúl), incluidos SC-001 (registrar un gasto en menos de 15 s y 4 toques), SC-004 (saldo y resumen actualizados en menos de 1 s) y SC-006 (funciones de tarjetas a 2 toques o menos)

---

## Dependencies & Execution Order

- Setup (T001–T002) → Foundational (T003–T008) → historias.
- **Tramo dominio**: T003 → T004.
- **Tramo API** (después de T005–T008): US1 (T009–T014) → US2 (T020–T023) → US3 (T027–T029), US4 (T033–T034), US6 (T038–T042) en cualquier orden; luego US5 (T048–T049) y US8 (T051–T052) al final del tramo, porque cubre todos los endpoints.
- **Tramo app** (después de todo el API): T015–T019 → T024–T026 → T030–T032, T035–T037, T043–T044, T045–T047, T050.
- Dentro de un archivo, las tareas se hacen en orden: `movements.e2e-spec.ts` (T009, T020, T027, T033, T048), `movements.service.ts` (T008, T014, T022, T034, T040, T049), `home.tsx` (T026, T037), `tags.service.ts` (T007, T012, T029).

## Parallel Examples

- Foundational: T005 y T003 en paralelo (base de datos y dominio).
- US1: T009, T010, T011 y T013 en paralelo; luego T012 y T014.
- US6: T038 y T039 (mismo archivo, juntos) en paralelo con T040.
- App: T017, T018, T024, T025, T035, T036 y T045 en paralelo (componentes distintos).

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1 + US2 (registrar y ver saldo y resumen), primero en el API y luego en la app.
2. Sumar US3 (saldo inicial y etiquetas), US4 (lista y filtro) y US6 (pagos que descuentan).
3. US7 (navegación) antes de publicar la app, porque saca las tarjetas del inicio.
4. US5 (P2) va antes de US8, que cierra el tramo API.
5. Al terminar cada tramo, resumir y esperar (CLAUDE.md).
