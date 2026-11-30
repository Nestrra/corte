# Pantallas: spec 007

Componentes y tokens en `docs/design-system.md` → "Movimientos e ingresos (spec 007)" y "Pantallas".

| Ruta (expo-router) | Pantalla | Datos | Notas |
| --- | --- | --- | --- |
| `(tabs)/home` | Inicio | `GET /summary` (saldo, `hasMovements`, `today`) y `GET /movements?month=` | Saludo + BellButton, BalanceCard (o invitación "Registra tu saldo inicial"), MonthSwitcher, StatTiles, TagFilterChips (el filtro se pide al API: `GET /movements?month=…&tagId=…` con los `tagIds` del chip; `totals` sin filtrar), lista agrupada con `groupMovementsByDay`. Ya no muestra tarjetas ni recurrentes. |
| `(tabs)/cards` | Tarjetas | `GET /summary` (`cards`) y `GET /cards?archived=true` (conteo) | Carrusel, CycleSummary + Deuda total, "Registrar compra", "Ver extractos", "Archivadas (n)". La tarjeta al frente se guarda en `front-card-store`. |
| `(tabs)/register` | Botón central | — | Navega a `register-sheet`; etiqueta accesible "Registrar". |
| `register-sheet` | ActionSheet (`formSheet`, `fitToContents`) | — | Gasto → `movement/new?type=expense`; Ingreso → `?type=income`; Compra con tarjeta → `purchase/new?cardId=<al frente>` o EmptyCards. |
| `(tabs)/payments` | Pagos | sin cambios (spec 005) | |
| `movement/new` | Nuevo gasto / ingreso | `GET /tags`; `POST /movements` | `type` y `preset=initial` (concepto "Saldo inicial", etiqueta Ajuste de ingreso). El `id` se genera al abrir (R8). |
| `movement/[id]` | Editar o detalle | `GET /movements/:id`; `PATCH`, `DELETE` | Con `origin`: solo lectura, "Se creó al marcar pagado …" y enlace a `statement/[id]` u `occurrence/[id]`. |
| `tags/index` | Perfil → Etiquetas | `GET /tags` | SegmentedControl Gasto / Ingreso; fila con "Del sistema", "En uso" o "Renombrar" / "Eliminar". |
| `tags/[id]/rename` | Renombrar etiqueta (`formSheet`) | `PATCH /tags/:id` | Errores 409 se muestran como texto ("Ya existe una etiqueta con ese nombre", "Esta etiqueta ya tiene movimientos"). |
| `occurrence/[id]/pay` | Marcar pagado (spec 005) | `POST /occurrences/:id/payment` | + interruptor "Descontar de mi saldo" (activado) → siempre envía `deductFromBalance` explícito. |
| `statement/[id]` | Extracto (spec 003) | `POST /statements/:id/payment` | La confirmación pasa a la hoja "Marcar pagado" con el interruptor (sin campo de monto); siempre envía `deductFromBalance` explícito. |

## Textos de error (códigos nuevos)

| Código | Texto |
| --- | --- |
| `TAG_IN_USE` | "Esta etiqueta ya tiene movimientos; no se puede cambiar." |
| `TAG_SYSTEM` | "Las etiquetas del sistema no se pueden cambiar." |
| `TAG_NAME_TAKEN` | "Ya existe una etiqueta con ese nombre." |
| `MOVEMENT_HAS_ORIGIN` | "Este gasto se creó al marcar un pago. Para quitarlo, deshaz el pago." |
| campo `date` `FUTURE` | "La fecha no puede ser posterior a hoy." |
| campo `tagId` `REQUIRED` | "Elige una etiqueta." |

## Caché (TanStack Query)

- Movimiento creado, editado o borrado → invalida `['summary']` y `['movements']`.
- Etiqueta creada, renombrada o borrada → `['tags']` y `['movements']`.
- Pagar o deshacer extracto u ocurrencia → lo de antes (`invalidateCardLedger`, caché de
  recurrentes) más `['movements']` (y `['summary']`, que ya estaba).
