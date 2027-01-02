# Premium Store Max

Tienda multicategoría en español de Chile, derivada del ecommerce RUIDO con una identidad comercial independiente.

## Desarrollo

```sh
npm ci
npm run dev
bun run check
bun run lint
bun run format:check
bun run coverage
npm run build
```

Las revisiones usan las herramientas de Bun 1.5 o posterior (`bun check`, `bun lint`, `bun fmt` y `bun test`); la instalación y el build siguen con npm y Node.

El catálogo se abre en /, el plan del MVP en /avance/ y la administración en /admin/.
React 19, Next.js App Router con Turbopack, TypeScript, Tailwind, shadcn/ui y Base UI. Vite empaqueta el Worker y los recursos generados por Next.

La portada muestra los productos guardados en la base de datos, que se leen desde `/api/catalog` al abrir la página. Los modelos 3D son aproximaciones paramétricas originales; la vista 3D está oculta por ahora y se reactiva con `view3d` en `lib/features.ts`. La bolsa y los favoritos usan almacenamiento local.

Cada producto sin página propia tiene su enlace, útil para anuncios y WhatsApp: `/?producto=<id>`. La categoría (`categoria`) y el orden (`orden`) también quedan en la dirección; el texto buscado, no.

## Plan del MVP

`/avance/` muestra las historias de usuario (HU) por sprint. El plan está en `lib/mvp.ts`: al empezar o terminar una HU se cambia su `status` en el mismo PR, y el panel publicado queda al día cuando llega a `main`.

Desde el panel se pueden agregar HU propias (códigos `N-`) y cambiar estados. Eso se guarda solo en el navegador; «Copiar mis HU» entrega el texto para sumarlas al plan.

## Landing de las zapatillas de agua

`/pack-3-zapatillas-de-agua-unisex/` vende un solo producto con dos opciones: 1 par o pack de tres. Las tallas y sus reglas están en `lib/pack.ts`; el precio y el stock, en la base. Los nombres de sus variantes deben coincidir con los de `lib/pack.ts`: si se cambian en la administración, esa opción deja de venderse. Un producto con `page` se compra en su propia página: en el catálogo, la tarjeta lleva a ella en vez de agregar al carro. El carro y la compra (`components/shop.tsx`) son los mismos en la tienda y en la landing.

Una página nueva necesita también su ruta en `worker/index.ts`.

## Landing de envíos a todo Chile

`/envios-a-todo-chile/` presenta la tienda por su envío, no por un producto. Se llega desde el encabezado de la portada y vuelve con «Ver tienda». El costo, el envío gratis y el plazo salen de las condiciones guardadas en `/admin/`; mientras falten, no promete ninguno. Las regiones y el cálculo de las fechas están en `lib/chile.ts`, que descuenta fines de semana y los feriados de fecha fija.

## Pedidos

Se compra como invitado: carro, datos de entrega y WhatsApp. `POST /api/orders` guarda el pedido con su número y devuelve el enlace de WhatsApp con el detalle escrito; el pago es por transferencia. Los precios salen siempre de la base. Si el total cambió respecto del que vio el cliente, el pedido no se guarda hasta que lo acepte.

La tienda no recibe pedidos mientras falten el número de WhatsApp o las condiciones de envío, que se escriben en `/admin/`.

En `/admin/` se ven los pedidos y se cambia su estado. Confirmar descuenta el stock; cancelar un pedido ya confirmado lo devuelve. En los pedidos pagados se ve qué comprar al proveedor, y se anotan el número de esa compra, su costo y el código de seguimiento (tabla `purchases`), que se envía al cliente en el aviso de despacho. Los estados y las reglas están en `lib/order.ts`; el servidor, en `worker/orders.ts`. Las comunas de `lib/comunas.ts` siguen el Código Único Territorial.

La tabla `sandbox_orders` quedó del pago de prueba anterior y ya no se usa. Mercado Pago es la HU-20.

## Condiciones de la tienda

WhatsApp, datos del vendedor, envío, devoluciones y cuenta bancaria se escriben en `/admin/`, en «Datos de la tienda», y se guardan en la tabla `store_settings`. No van en el código, porque el repositorio es público.

- `GET /api/tienda` publica todo menos la cuenta bancaria, que solo lee la administración.
- Mientras falte un dato, la tienda y `/politicas/` dicen que se publicará, en vez de prometerlo.
- `lib/terms.ts` calcula el envío (`shippingFor`) y guarda el horario, los 10 días de devolución y los 6 meses de garantía.
- El texto de las políticas está en `components/policies.tsx`.

## Servidor en Render

`npm run start` sirve la tienda compilada y la API en un mismo servicio web de Node.

- Build command: `npm install && npm run build`
- Start command: `npm run start`
- Health check path: `/api/health` (indica también si la base de datos responde)
- Variable de entorno `DATABASE_URL`: la «Internal Database URL» de la base Postgres de Render. Sin ella, la tienda funciona sin base de datos.

- Variables `ADMIN_EMAIL` y `ADMIN_PASSWORD`: acceso a `/admin/`. La contraseña necesita al menos 12 caracteres; cambiarla cierra todas las sesiones. Se escriben sin comillas: Render las tomaría como parte del valor.

Al arrancar, `npm run start` aplica las migraciones pendientes de `db/migrations/`. Si fallan, la tienda sigue en línea y el motivo queda en el registro. `npm run migrate` las aplica por separado con la misma `DATABASE_URL`.

## Paquete para AWS Amplify

La tienda sigue en Render. `npm run build:amplify` prepara además `.amplify/`, con el mismo servidor empaquetado para el Amplify lanzado en noviembre de 2026. `amplify.jsonc` indica cómo compilarlo.

- `scripts/amplify.mjs` es el servidor y `scripts/amplify-routes.mjs` decide qué entrega la red de AWS (scripts, estilos e imágenes) y qué pasa por el servidor (páginas, `/api/` y `/fotos/`).
- La conexión a la base usa una clave temporal de AWS. Se abre con la primera consulta, que también aplica las migraciones.
- Las migraciones están en `db/migrations/` porque Amplify ejecutaría una carpeta `migrations/` por su cuenta y exige otros nombres.
- Variables: `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `VISITOR_HEADER`, el encabezado en que Amplify escribe la dirección del visitante. **Sin `VISITOR_HEADER` no hay límite por visitante**; hay que confirmarlo en Amplify antes de recibir clientes.
- `@aws-amplifygen3/db-js` es una dependencia de desarrollo porque queda dentro del paquete. Arrastra una versión de `better-auth` con una falla conocida; la compilación se detiene si ese código llega al paquete.

Para probarlo en tu computador con una base PostgreSQL local:

```bash
npm run build:amplify
DATABASE_URL=postgres://... ADMIN_EMAIL=yo@tienda.cl ADMIN_PASSWORD=una-clave-larga \
  node node_modules/@aws-amplifygen3/deployment-manifest/dist/cjs/emulator/hosting-emulator.js
```

## Seguridad

- `scripts/server.mjs` agrega los encabezados de seguridad a todas las respuestas y limita las peticiones a `/api/` por visitante: 120 por minuto, 10 intentos de ingreso cada 15 minutos y 20 pedidos cada 15 minutos. La cuenta vive en memoria y se reinicia con el servidor. `/api/health` queda fuera del límite.
- En Render, el visitante se reconoce por `CF-Connecting-IP`; `X-Forwarded-For` se puede falsificar.
- `worker/policy.ts` define la política de contenido (CSP) de cada página y autoriza sus scripts por huella. Un servicio externo, como un video, no carga hasta agregar su dominio ahí.
- Los permisos se revisan en el servidor, en `worker/`, nunca solo en la página.
- CI falla si una dependencia de producción tiene una vulnerabilidad alta o crítica. Dependabot propone actualizaciones cada semana.

## Portada y modelos 3D

Mientras las zapatillas de agua sean el único producto visible, la portada es su página completa, con la compra incluida. Al publicar otro producto, conserva la apertura y muestra debajo el catálogo.

`components/three/shore.ts` dibuja las escenas y se descarga aparte, cuando una está por verse. Cada escena tiene una imagen fija en `public/images/portada/`: es lo que se ve mientras carga, sin tarjeta de video o con ahorro de datos. Lighthouse y PageSpeed miden sin tarjeta de video: ven la imagen fija, no el 3D. Si cambia una escena, hay que volver a sacar su imagen.

Los modelos se crean con [Sculta](https://github.com/wrong-nebula/sculta), que no se instala en la tienda:

```bash
node modelos/zapatilla.mjs > /tmp/zapatilla.sculta
npx -y sculta-3d@0.6.0 eval --strict --scene --out public/modelos/zapatilla.glb /tmp/zapatilla.sculta
npx -y sculta-3d@0.6.0 eval --strict --scene --out public/modelos/lugares.glb modelos/lugares.sculta
npx -y sculta-3d@0.6.0 eval --strict --scene --out public/modelos/envios.glb modelos/envios.sculta
```

`components/three/chile.ts` dibuja el mapa de la landing de envíos; sus imágenes fijas están en `public/images/envios/`. `modelos/relieve.py` crea `public/modelos/chile-*.webp` con alturas de [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) y el contorno de [Natural Earth](https://www.naturalearthdata.com/) (paquete `world-atlas`). Si cambia el mapa, hay que copiar a `chile.ts` los números que imprime.

## Píxel de Meta

Su número está en `metaPixel`, en `lib/features.ts`; al vaciarlo se apaga. La portada y la landing piden permiso y solo miden si el visitante acepta; la respuesta se cambia en `/politicas/#privacidad`. `lib/pixel.ts` envía `PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout` y `Lead` (pedido guardado, aún sin pagar), sin datos personales.

## Base de datos y administración

`db/migrations/` define las tablas de productos, proveedores, pedidos y sesiones en PostgreSQL. Cada archivo se aplica una sola vez; uno ya aplicado no se edita, se agrega otro. En `variants.stock`, null es sin límite (se pide al proveedor por cada venta) y 0 es agotada.

En `/admin/` se crean y editan los productos, sus variantes y las categorías. Los datos del proveedor nunca se envían a la tienda. Las fotos se reducen en el navegador antes de subirlas y se guardan en la tabla `photos`, porque el disco de Render se borra en cada publicación; se entregan desde `/fotos/`.

El repositorio es público: las contraseñas van en las variables del servidor, y los costos, los enlaces de proveedores y los datos de clientes, solo en la base.

En desarrollo se usa PGlite, un PostgreSQL local guardado en `.sites-runtime/`. Para probar la administración: `ADMIN_EMAIL=yo@tienda.cl ADMIN_PASSWORD=una-clave-larga npm run dev`.

### Cargar varios productos

En `/admin/`, "Cargar productos desde un archivo" recibe un JSON con una lista de productos. Cada uno lleva `name`, `category` (el nombre; se crea si no existe), `description`, `details`, `variants` (`name`, `price`, `stock` y `supplier`) y `photos`, con las imágenes en base64 ya reducidas. Se crean ocultos. Repetir la carga no duplica productos. Ese archivo tiene costos y enlaces del proveedor: no se guarda en el repositorio.

### Copias de seguridad

`/admin/` descarga productos, fotos, pedidos y datos de la tienda en un archivo `.jsonl`. Para restaurarlo en una base sin pedidos: `DATABASE_URL=... npm run restore -- respaldo.jsonl`. Aplica las migraciones, reemplaza el catálogo y las condiciones, y conserva la numeración. El archivo tiene datos personales: no se guarda en el repositorio. Al crear una tabla nueva, agrégala a `scripts/backup.mjs`.

## Tests

`bun test` (con su API compatible con Vitest, jsdom, Testing Library y PostgreSQL en memoria con PGlite); objetivo global 80% de cobertura de líneas y funciones, que revisa `scripts/quality.mjs`. La configuración está en `bunfig.toml`. El tablero refleja el último informe verificado.

## GitHub y CI

La rama `main` representa la versión estable y `develop` es la base de desarrollo.
Las nuevas funcionalidades pueden trabajarse en ramas `feature/*` y las correcciones en `fix/*`.
GitHub Actions ejecuta con Bun la revisión de tipos, el lint, el formato y la suite con umbral del 80 % de cobertura, y luego la compilación en pushes y pull requests a ambas ramas.

Para ejecutar el proyecto localmente, usa Node.js 24, `npm ci` y `npm run dev`.

Esta exportación no contiene secretos ni el identificador de un sitio privado. El archivo `.openai/hosting.json` es una plantilla portable; la publicación en la plataforma de origen se gestiona por separado. La vinculación con GitHub no sincroniza automáticamente ese despliegue.
