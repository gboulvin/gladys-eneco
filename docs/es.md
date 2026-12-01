# Eneco

Contrato de energía dinámico de Eneco para Gladys Assistant: precios horarios de la electricidad del mercado neerlandés, precio de su contrato, escenas y un widget de panel.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Eneco** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e indique las condiciones de su contrato: margen del proveedor e impuesto energético por kWh (sin IVA), IVA, umbral de «precio bajo» e intervalo de actualización. Los precios horarios day-ahead vienen de la API pública EnergyZero: sin cuenta ni clave. **Probar el proveedor de precios** comprueba la conexión.

## Uso

El dispositivo **Eneco dynamic contract** muestra el precio del kWh (con IVA) de la hora actual y de la siguiente. La integración también alimenta el calendario tarifario `spot-nl` y ofrece la plantilla **Contrato dinámico Eneco** en el asistente de contratos de energía de Gladys: su consumo se valora hora a hora.

## Escenas y paneles

- Activadores: **Precio bajo alcanzado** (el precio bajó a su umbral, con `price`, `next_price` y `starts_at`) y **Precios de mañana disponibles** (con el precio y la hora más bajos).
- Acción: **Actualizar los precios** (devuelve el precio actual, el siguiente y si el precio es bajo).
- Widget **Precios dinámicos**: precio actual y de la próxima hora, nivel de precio, hora más barata y un botón de actualización.

## Límites

Esta versión cubre solo el contrato dinámico. El termostato Toon aún no es compatible. Los precios vienen del mercado, no de su cuenta Eneco: compruebe el margen y los impuestos con su contrato.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-eneco/issues).
