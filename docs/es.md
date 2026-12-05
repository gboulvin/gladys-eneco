# Eneco

Contratos de energía Eneco para Gladys Assistant, en Países Bajos y Bélgica: precios dinámicos y fijos de la electricidad, escenas y un widget de panel.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Eneco** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e indique las condiciones de su contrato: margen del proveedor e impuesto energético por kWh (sin IVA), IVA, umbral de «precio bajo» e intervalo de actualización. Los precios horarios day-ahead vienen de la API pública EnergyZero: sin cuenta ni clave. **Probar el proveedor de precios** comprueba la conexión.

## Uso

El dispositivo **Eneco dynamic contract** muestra el precio del kWh (IVA incluido) de la hora actual y de la siguiente en el mercado neerlandés. La integración también alimenta los calendarios tarifarios `spot-nl` (Países Bajos, EnergyZero) y `spot-be` (Bélgica, Energy-Charts), y ofrece cuatro plantillas en el asistente de contratos de energía de Gladys, todas tarificadas por la integración:

| Plantilla                          | País | Precio                                                                 |
| ---------------------------------- | ---- | ---------------------------------------------------------------------- |
| Contrato dinámico Eneco            | NL   | mercado day-ahead + margen + impuesto energético, luego IVA (21 %)     |
| Contrato dinámico Eneco (Bélgica)  | BE   | mercado day-ahead belga (15 minutos) + margen + tasas, luego IVA (6 %) |
| Contrato fijo Eneco (Países Bajos) | NL   | su precio fijo + impuesto energético, luego IVA (21 %)                 |
| Contrato fijo Eneco (Bélgica)      | BE   | su precio fijo + tasas, luego IVA (6 %)                                |

Rellene los campos de la plantilla con las condiciones de su contrato (euros por kWh sin IVA; el IVA se puede cambiar). Para el contrato dinámico belga, añada también el dispositivo Eneco: su actualización alimenta el calendario `spot-be`.

## Escenas y paneles

- Activadores: **Precio bajo alcanzado** (el precio bajó a su umbral, con `price`, `next_price` y `starts_at`) y **Precios de mañana disponibles** (con el precio y la hora más bajos).
- Acción: **Actualizar los precios** (devuelve el precio actual, el siguiente y si el precio es bajo).
- Widget **Precios dinámicos**: precio actual y de la próxima hora, nivel de precio, hora más barata y un botón de actualización.

## Límites

**Países:** solo Países Bajos (NL) y Bélgica (BE). **Solo electricidad:** los contratos de energía de Gladys tarifican la electricidad, por lo que no hay tarifa de gas ni otra. El termostato Toon aún no es compatible. Los precios vienen del mercado o de las cifras que introduzca, no de su cuenta Eneco: compruebe margen, impuestos y tasas (según la región en Bélgica) con su contrato. Los activadores, la acción y el widget siguen el mercado neerlandés.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-eneco/issues).
