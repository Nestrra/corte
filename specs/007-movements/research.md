# Research: Movimientos e ingresos (spec 007)

Decisiones técnicas tomadas para el plan. No quedan `NEEDS CLARIFICATION`.

## R1. Saldo y resumen: agregación en la base, reglas en el dominio

- **Decision**: el API agrupa los movimientos del usuario por `(type, es_ajuste)` con una sola
  consulta de agregación (`SUM(amount)`), para todo el historial (saldo) y para el mes pedido
  (resumen). El dominio recibe esas sumas y aplica las reglas: `balanceOf(totals)` = ingresos −
  gastos, ajustes incluidos (un ajuste de suma es `income`, uno de resta es `expense`);
  `monthTotalsOf(totals)` = ingresos y gastos sin ajustes y su diferencia. No hay columna de saldo
  guardada.
- **Rationale**: el principio I pide que la regla viva en el dominio; sumar en la base evita traer
  todo el historial. Sin saldo guardado no hay nada que desincronizar al editar, borrar o deshacer
  un pago.
- **Alternatives**: saldo guardado y actualizado en cada mutación (riesgo de desfase, más casos de
  prueba); sumar en memoria todos los movimientos (crece sin límite).

## R2. Ajustes: tipo + etiqueta del sistema, monto siempre positivo

- **Decision**: un movimiento tiene `type` (`income` | `expense`) y `amount > 0`. Un ajuste es un
  movimiento con una etiqueta cuyo `system_key = 'adjustment'`; su dirección es su `type` (suma =
  `income`, resta = `expense`). "Saldo inicial" es un ajuste `income`. Existen dos etiquetas
  "Ajuste" por usuario, una por tipo.
- **Rationale**: cumple "dirección con monto positivo" sin un campo extra que pueda contradecir al
  tipo, y reutiliza el selector de tipo del formulario. Excluir del resumen se decide por
  `system_key`, no por el nombre (que en las propias puede cambiar).
- **Alternatives**: columna `direction` aparte (redundante con `type`); un tercer tipo
  `adjustment` (complica filtros, formulario y sumas).

## R3. Etiquetas iniciales y del sistema: creación perezosa e idempotente

- **Decision**: `TagsService.ensureDefaults(tx, userId)` inserta las etiquetas del sistema (Ajuste
  ×2, Tarjetas, Pagos recurrentes) y las iniciales (Mercado… Otros; Salario, Otros) con `INSERT …
  ON CONFLICT DO NOTHING`, y marca `users.tags_seeded_at`. Se llama la primera vez que el usuario
  las necesita: `GET /tags`, `GET /movements`, `GET /summary`, `POST/PATCH /movements` y los pagos
  con `deductFromBalance`. Si `tags_seeded_at` ya tiene fecha, no hace nada (una lectura de la
  fila del usuario, que esas rutas ya hacen para la zona horaria).
- **Rationale**: no exige migrar datos de los usuarios existentes ni tocar el registro; es segura
  ante llamadas concurrentes (las claves únicas deciden) y el marcador evita volver a crear una
  inicial que el usuario borró a propósito.
- **Alternatives**: crearlas al registrarse + backfill en la migración (dos caminos y una
  migración de datos en producción); crearlas en cada llamada sin marcador (revivirían las
  iniciales borradas).
- **Detalle**: las del sistema se buscan siempre por `(user_id, type, system_key)`, nunca por
  nombre. Si alguna faltara (p. ej. una versión futura agrega otra), `ensureSystemTag` la crea con
  el mismo `ON CONFLICT` aunque `tags_seeded_at` exista.

## R4. Unicidad de nombres sin mayúsculas ni tildes

- **Decision**: columna `name_key` = nombre recortado, con los espacios internos repetidos reducidos a uno, en
  minúsculas y sin diacríticos (NFD sin marcas), calculada con `tagNameKey()` del dominio; `UNIQUE (user_id, type, name_key)`. Crear con
  un nombre existente devuelve la etiqueta existente (200); renombrar a uno existente responde 409
  `TAG_NAME_TAKEN`.
- **Rationale**: una sola función en el dominio para el API y la app (la app avisa "ya existe" sin
  ir al servidor); no requiere la extensión `unaccent` ni intercalaciones no deterministas.
- **Alternatives**: `citext` + `unaccent` (extensión nueva en la base); índice funcional
  (difícil de expresar en Prisma).

## R5. Etiquetas en uso: 409 `TAG_IN_USE`

- **Decision**: `PATCH` y `DELETE /tags/:id` bloquean la etiqueta (`SELECT … FOR UPDATE`), y si
  existe algún movimiento con ese `tag_id` responden 409 `TAG_IN_USE`; si es del sistema, 409
  `TAG_SYSTEM`. La FK `movements.tag_id` es `ON DELETE RESTRICT` como red de seguridad. `GET /tags`
  devuelve `inUse` y `system` para que la app oculte las acciones.
- **Rationale**: el bloqueo evita que un movimiento nuevo use la etiqueta entre la comprobación y
  el borrado; `inUse` sale de un `EXISTS` por etiqueta con el índice `(tag_id)`.
- **Alternatives**: borrado lógico de etiquetas (más estados sin necesidad de la spec).

## R6. Gasto creado al pagar: misma transacción y unicidad por origen

- **Decision**: `POST /statements/:id/payment` (hoy sin cuerpo) y `POST /occurrences/:id/payment`
  aceptan `deductFromBalance` (booleano; si no llega, `false`). Dentro de la transacción que ya
  bloquea el extracto u ocurrencia, al pasar a pagado se crea el gasto (concepto "Pago <tarjeta>"
  recortado a 60 o el nombre del pago; etiqueta del sistema `cards` o `recurring`; fecha = hoy del
  usuario; monto = `paidAmount`). `movements.statement_id` y `movements.recurring_occurrence_id`
  son `UNIQUE`, con un `CHECK` de que a lo sumo uno no es nulo. Si ya estaba pagado, la respuesta
  es la misma de hoy y no se crea nada. `DELETE …/payment` borra en la misma transacción el
  movimiento con ese origen, si existe.
- **Rationale**: atomicidad (nunca un pago sin su gasto ni un gasto huérfano) y doble garantía de
  "a lo sumo un gasto por pago": la lógica idempotente existente y la clave única.
- **Compatibilidad**: si `deductFromBalance` no llega (sin cuerpo en extractos, o el cuerpo de la
  spec 005 con solo `amount` en ocurrencias), vale `false`: los builds instalados antes de esta spec
  no muestran movimientos, y crear gastos que el usuario no ve le cambiaría el saldo sin aviso. La
  app nueva siempre envía el valor explícito del interruptor, que está activado por defecto en la
  UI (FR-016, FR-017).
- **Alternativa descartada**: `true` por defecto (descontaría desde que se despliega el API, aunque
  el teléfono aún no tenga la app nueva).
- **Alternatives**: endpoint aparte para crear el gasto (dos llamadas, no atómico); crear el gasto
  en segundo plano (puede fallar en silencio).

## R7. Orígenes y borrados

- **Decision**: FKs de origen con `ON DELETE NO ACTION`. Los extractos pagados nunca se recalculan
  ni se borran (spec 003) y las ocurrencias pagadas se conservan al eliminar el pago recurrente
  (spec 005), así que un origen no desaparece mientras su gasto existe. Al eliminar la cuenta, el
  borrado en cascada desde `users` elimina movimientos, extractos y ocurrencias en la misma
  sentencia, lo que `NO ACTION` permite (se comprueba al final de la sentencia).
- **Rationale**: un borrado inesperado de un origen falla en vez de dejar un gasto editable que
  debería ser de solo lectura.

## R8. Envíos repetidos de un movimiento (FR-004)

- **Decision**: `POST /movements` acepta un `id` (UUID) opcional que la app genera al abrir el
  formulario. Si ya existe un movimiento con ese id del mismo usuario, responde 200 con él; si es
  de otro usuario, 404. La app además deshabilita "Guardar" mientras la petición está en curso.
- **Rationale**: cubre el doble toque y el reintento tras un corte de red sin tabla de
  idempotencia.
- **Alternatives**: solo deshabilitar el botón (no cubre reintentos); cabecera
  `Idempotency-Key` con tabla aparte (más infraestructura).

## R9. `GET /movements` y `GET /summary`

- **Decision**:
  - `GET /movements?month=YYYY-MM[&tagId=…]` devuelve el mes: `totals` (ingresos, gastos,
    diferencia; nunca filtrados), `tags` (etiquetas con movimientos en el mes, agrupadas por
    `name_key` con sus ids, para los chips), `bounds` (`minMonth`, `maxMonth`) y `movements`
    (lista plana ordenada por fecha desc y `created_at` desc, filtrada si llega `tagId`). `tagId`
    se puede repetir para filtrar un chip que agrupa dos etiquetas (p. ej. Ajuste).
  - `GET /summary` conserva `today`, `cards` y `recurring` (los builds instalados los usan) y
    agrega `balance` (saldo), `hasMovements` y `month` (totales del mes actual). El inicio nuevo
    lee `balance` y `hasMovements`; la pestaña Tarjetas sigue usando `cards`; Pagos sigue usando
    `/recurring/occurrences`.
- **Rationale**: un solo viaje por mes para la lista y los totales; el agrupado por día es
  presentación y se hace con una función del dominio en la app. Mantener los campos de `/summary`
  evita romper la producción actual (SHA `3fc8039`) mientras los teléfonos se actualizan.
- **Alternatives**: `/summary?month=` (mezcla el saldo de hoy con meses pasados); paginar
  (innecesario a la escala de la spec).

## R10. Agrupación por día y textos

- **Decision**: el dominio expone `groupMovementsByDay(movements, today)` → `[{ date, label,
  items }]` con etiquetas "Hoy · 29 nov", "Ayer · 28 nov" o "27 nov" (reutiliza `shortDateEs`), y
  `formatSignedCop(amount, sign)` para "+$3.500.000" / "−$250.000" (U+2212) / "$0".
- **Rationale**: textos idénticos en pruebas y pantalla; el signo depende del tipo, no del color.

## R11. App: navegación y formularios sin dependencias nuevas

- **Decision**:
  - La pestaña `register` deja de abrir el registro de compra: el botón central navega a la ruta
    `register-sheet` presentada como `formSheet` (como "Marcar pagado"), con Gasto, Ingreso y
    Compra con tarjeta.
  - Formulario único `movement/new?type=expense|income[&preset=initial]` y `movement/[id]` (editar
    o, si tiene origen, detalle de solo lectura). SegmentedControl, AmountInput y TagPicker son
    componentes nuevos con tokens.
  - Perfil → `tags` (TagsScreen) y hoja `tags/[id]/rename`.
  - "Compra con tarjeta" usa el `front-card-store` existente.
  - El interruptor es el `Switch` de React Native.
  - BalanceCard usa `expo-linear-gradient`, ya instalado.
  - Ningún cambio nativo: no hace falta subir `version` ni un build nuevo; la app puede llegar por
    OTA a los builds de 0.1.0.
- **Caché**: `movementKeys` y `tagKeys`. Crear, editar o borrar movimientos invalida `['summary']`
  y `['movements']`; las mutaciones de etiquetas invalidan `['tags']` y `['movements']`; pagar o
  deshacer extractos y ocurrencias suma `['movements']` a lo que ya invalidan (`invalidateCardLedger`
  y la caché de recurrentes).

## R12. Fecha futura y "hoy"

- **Decision**: la fecha se valida en el servicio contra `ledger.todayFor(userId)` (zona del
  usuario); posterior a hoy → 400 `VALIDATION_ERROR` (convención de las specs anteriores) con `{ field: 'date', code: 'FUTURE' }`. La
  app limita el selector de fecha a hoy con el `today` de `/summary`.
- **Rationale**: "hoy" es el del servidor (spec 002), no el del teléfono.
