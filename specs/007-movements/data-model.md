# Data Model: Movimientos e ingresos (spec 007)

Una migración (`movements`). Montos en `BIGINT` (pesos enteros) y fechas de negocio en `DATE`
(constitución IV). Los CHECK se agregan a mano en el SQL de la migración.

## Enums

- `movement_type`: `income`, `expense`.
- `tag_system_key`: `adjustment`, `cards`, `recurring`.

## Tabla `tags` (Tag)

| Columna | Tipo | Reglas |
| --- | --- | --- |
| `id` | uuid PK | `gen_random_uuid()` |
| `user_id` | uuid FK → `users` | `ON DELETE CASCADE` |
| `type` | `movement_type` | |
| `name` | varchar(20) | 1–20 caracteres tras recortar (CHECK `char_length(btrim(name)) BETWEEN 1 AND 20`) |
| `name_key` | varchar(20) | `tagNameKey(name)` del dominio: recortado, en minúsculas, sin tildes y con los espacios internos repetidos reducidos a uno |
| `system_key` | `tag_system_key` nulo | no nulo = etiqueta del sistema (no se renombra ni se borra) |
| `created_at`, `updated_at` | timestamptz | |

- `UNIQUE (user_id, type, name_key)`.
- `UNIQUE (user_id, type, system_key)` (los nulos no chocan).
- CHECK: `system_key = 'adjustment'` admite los dos tipos; `cards` y `recurring` solo `expense`.

Etiquetas que crea `ensureDefaults` (research R3):

| Tipo | Del sistema | Iniciales (propias) |
| --- | --- | --- |
| `expense` | Ajuste (`adjustment`), Tarjetas (`cards`), Pagos recurrentes (`recurring`) | Mercado, Transporte, Servicios, Restaurantes, Salud, Hogar, Entretenimiento, Otros |
| `income` | Ajuste (`adjustment`) | Salario, Otros |

## Tabla `movements` (Movement)

| Columna | Tipo | Reglas |
| --- | --- | --- |
| `id` | uuid PK | lo puede enviar la app (research R8) |
| `user_id` | uuid FK → `users` | `ON DELETE CASCADE` |
| `type` | `movement_type` | |
| `amount` | bigint | CHECK `amount > 0 AND amount <= 9999999999` |
| `concept` | varchar(60) | CHECK 1–60 tras recortar |
| `date` | date | no posterior a hoy del usuario (lo valida el servicio) |
| `tag_id` | uuid FK → `tags` | `ON DELETE RESTRICT`; del mismo usuario y del mismo `type` (lo valida el servicio) |
| `statement_id` | uuid FK → `statements` nulo | `UNIQUE`; `ON DELETE NO ACTION` |
| `recurring_occurrence_id` | uuid FK → `recurring_occurrences` nulo | `UNIQUE`; `ON DELETE NO ACTION` |
| `created_at`, `updated_at` | timestamptz | `created_at` ordena dentro del día |

- CHECK `num_nonnulls(statement_id, recurring_occurrence_id) <= 1`.
- Índice `(user_id, date DESC, created_at DESC)`: lista del mes, límites de meses y sumas.
- Índice `(tag_id)`: `inUse` y la comprobación de `TAG_IN_USE`.
- Un movimiento con origen siempre es `expense` con la etiqueta `cards` (extracto) o `recurring`
  (ocurrencia).

## Tabla `users` (cambio)

- `tags_seeded_at` timestamptz nulo: cuándo se crearon las etiquetas iniciales (research R3).

## Derivados (no se guardan)

- **Saldo** = Σ `income` − Σ `expense` de todos los movimientos del usuario (dominio
  `balanceOf`).
- **Resumen del mes** = Σ `income` y Σ `expense` del mes sin etiquetas `adjustment`; diferencia =
  ingresos − gastos (dominio `monthTotalsOf`).
- **Origen** en la respuesta: `{ kind: 'statement', statementId, cardId, cardName }` o `{ kind:
  'recurring', occurrenceId, recurringPaymentId, name }`.
- **Etiqueta en uso** = existe al menos un movimiento con ese `tag_id`.

## Transiciones

- Pagar extracto u ocurrencia con `deductFromBalance = true` explícito (si no llega es `false`; no pagado → pagado): crea un
  movimiento con ese origen. Pagado → pagado: nada.
- Deshacer el pago (pagado → no pagado): borra el movimiento con ese origen, si existe.
- Movimiento con origen: no admite `PATCH` ni `DELETE` (409 `MOVEMENT_HAS_ORIGIN`).
- Etiqueta: crear siempre; renombrar o borrar solo si `system_key` es nulo (si no, 409
  `TAG_SYSTEM`) y no está en uso (si no, 409 `TAG_IN_USE`).

## Dominio (`packages/domain/src/movements.ts`)

| Función | Qué hace |
| --- | --- |
| `balanceOf(totals)` | Saldo desde las sumas por `(type, isAdjustment)`. |
| `monthTotalsOf(totals)` | `{ income, expense, difference }` sin ajustes. |
| `groupMovementsByDay(movements, today)` | Grupos por fecha desc, `created_at` desc dentro del día, con su etiqueta ("Hoy · 29 nov", "Ayer · 28 nov", "27 nov"). |
| `signedAmount(type, amount)` / `formatSignedCop(signed)` | Monto con el signo del tipo; "+$3.500.000", "−$250.000" (U+2212), "$0". |
| `tagNameKey(name)` / `normalizeTagName` / `validateTagName` | Clave de unicidad, nombre guardado y validación (1–20). |
| `movementMonthBounds(oldestDate, today)` | `{ minMonth, maxMonth }` para el selector de mes. |
| `validateMovementDate(date, today)` | Rechaza fechas futuras. |
