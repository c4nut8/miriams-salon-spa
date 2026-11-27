# Miriam's Salon & Spa — página web y panel de gestión con IA

Producto del proyecto *IA aplicada al marketing* (UNDC, 2026-II). Es un sitio estático (HTML, CSS y JavaScript) que se publica gratis en Vercel o GitHub Pages; los datos se guardan en Supabase.

## Estructura

```
06_App/
├── index.html            Página pública: promociones, servicios, Club Miriam's, registro y reserva
├── panel.html            Panel de gestión (con contraseña)
├── css/estilos.css       Estilos de la página pública
├── css/panel.css         Estilos del panel
├── js/config.js          Nombre, WhatsApp, horario, clave demo y claves de Supabase
├── js/catalogo.js        34 servicios con precio y duración
├── js/promociones.js     Motor de promociones: segmento K-Means + festividades + cumpleaños
├── js/modelos.js         K-Means, regresión logística y regresión lineal aplicados en el navegador
├── js/datos.js           Capa de datos (Supabase o modo demostración)
├── js/pagina.js          Lógica de la página pública
├── js/panel.js           Lógica del panel
├── datos/modelo.json     Parámetros entrenados en Google Colab
├── datos/semilla.json    Datos de demostración: 493 clientes, 3 013 citas, 103 productos
├── supabase/esquema.sql  Tablas, seguridad y función pública
└── herramientas/exportar_datos.py  Genera modelo.json y semilla.json desde los cuadernos
```

## Arquitectura (cinco capas)

| Capa | Componentes |
|---|---|
| Fuentes | Página web (registro y reservas), registro de citas del panel |
| Datos | Supabase: `clientes`, `citas`, `solicitudes`, `campanas`, `inventario` |
| Modelos | `modelos.js` con los parámetros de `modelo.json` (K-Means, logística, lineal) y reglas de asociación |
| Presentación | `index.html` (clientes) y `panel.html` (doctora) |
| Acción | Mensajes de WhatsApp, promociones por segmento y festividad, reposición de stock |

## Flujo

1. **Página web:** el cliente se registra (recibe el código de bienvenida) o pide una reserva → tabla `solicitudes` con estado *Pendiente*.
2. **Panel › Citas › Solicitudes:** la doctora confirma; se abre la cita con el cliente, el servicio y la promoción calculada. Si el cliente es nuevo, se crea su ficha.
3. **Panel › Agenda:** el día de la cita se marca *Atendida*, *No vino*, *Reprogramar* o *Cancelar*. La reprogramación guarda la cita original y crea la nueva.
4. **Recalcular:** con cada cambio se actualizan los indicadores del cliente (días sin venir, visitas, gasto, servicios distintos, tratamiento activo), su **segmento K-Means** y su **probabilidad de volver** en 60 días.
5. **Promociones:** el segmento define el nivel del Club; la página pública muestra al cliente su beneficio al escribir su celular.
6. **Panel › Campañas:** listas de reactivación, por segmento, seguimiento de tratamiento, festividad y cumpleaños, con el mensaje de WhatsApp listo. Se marca si respondió y si reservó → datos para el **modelo de conversión**.
7. **Panel › Stock:** stock y alertas, servicios esperados el próximo mes (regresión lineal) y qué recomendar junto (reglas de asociación).

## Reglas de promoción

| Segmento K-Means | Nivel | Beneficio |
|---|---|---|
| Sin historial | Bienvenida | 10 % en la primera cita |
| Recientes ocasionales | Ocasional | 10 % si vuelve dentro de 30 días |
| Habituales | Frecuente | 15 % al combinar dos categorías |
| Fieles VIP | VIP | Cortesía + prioridad de horario |
| Inactivos (en riesgo) | Te extrañamos | 15 % por 15 días |

Festividades: San Valentín, Día de la Mujer, Día de la Madre, Día del Padre, Fiestas Patrias, Halloween y Canción Criolla, Graduaciones, Navidad y Año Nuevo. Cumpleaños: 20 % en un servicio. Los descuentos no se acumulan: se aplica el mayor; la cortesía VIP sí se suma.

## Modo demostración

Sin claves de Supabase, todo funciona con `datos/semilla.json` y los cambios se guardan en el navegador. Contraseña del panel: `miriam2026` (cámbiala en `js/config.js`).

## Publicar

1. **Supabase** (supabase.com, plan gratis): crear proyecto → SQL Editor → pegar `supabase/esquema.sql` → Run. En *Authentication › Users* crear el usuario de la doctora (correo y contraseña). Copiar *Project URL* y *anon public key* en `js/config.js`.
2. Abrir `panel.html`, entrar y en **Modelos › Datos y ajustes** pulsar *Cargar datos de demostración en Supabase* (solo la primera vez).
3. **GitHub:** crear un repositorio y subir el contenido de esta carpeta.
4. **Vercel:** Add New Project → importar el repositorio → Deploy. La página queda en `https://<proyecto>.vercel.app` y el panel en `/panel.html`.
