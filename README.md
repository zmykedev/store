# Premium Store Max

Tienda multicategoría en español de Chile, derivada del ecommerce RUIDO con una identidad comercial independiente.

## Desarrollo
```sh
npm ci
npm run dev
npm run check
npm run coverage
npm run build
```
El catálogo se abre en / y el plan del MVP en /avance/.
React 19, Next.js App Router con Turbopack, TypeScript, Tailwind, shadcn/ui y Base UI. Vite empaqueta el Worker y los recursos generados por Next.

La portada muestra directamente el catálogo de demostración, y las preguntas frecuentes aclaran que los precios e imágenes son ilustrativos. El registro también es una demostración: valida los datos en el navegador, no crea cuentas en un servidor y descarta la contraseña. Los datos de ejemplo se declaran en lib/demo-catalog.ts; sus imágenes, nombres, características y precios son ejemplos ilustrativos, no inventario real. Los modelos 3D son aproximaciones paramétricas originales; la vista 3D está oculta por ahora y se reactiva con `view3d` en `lib/features.ts`. La bolsa y los favoritos usan almacenamiento local.

## Plan del MVP
`/avance/` muestra las historias de usuario (HU) por sprint. El plan está en `lib/mvp.ts`: al empezar o terminar una HU se cambia su `status` en el mismo PR, y el panel publicado queda al día cuando llega a `main`.

Desde el panel se pueden agregar HU propias (códigos `N-`) y cambiar estados. Eso se guarda solo en el navegador; «Copiar mis HU» entrega el texto para sumarlas al plan.

## Landing de las zapatillas de agua
`/pack-3-zapatillas-de-agua-unisex/` vende un solo producto con dos opciones: 1 par o pack de tres. Los precios, las tallas y sus reglas están en `lib/pack.ts`; el producto, en `lib/demo-catalog.ts`. Un producto con `page` se compra en su propia página: en el catálogo, la tarjeta lleva a ella en vez de agregar al carro. El carro y la compra (`components/shop.tsx`) son los mismos en la tienda y en la landing.

Una página nueva necesita también su ruta en `worker/index.ts`.

## Pagos
El checkout está en modo de demostración, sin cobro ni pedido real. El código heredado admite integración de sandbox con Mercado Pago mediante configuración exclusiva de servidor. No introducir datos financieros en esta vista previa. Antes de lanzamiento comercial se debe definir inventario real, despacho, permisos, políticas de compra, verificación de stock y migración segura del pago.

## Servidor en Render
`npm run start` sirve la tienda compilada y la API en un mismo servicio web de Node.
- Build command: `npm install && npm run build`
- Start command: `npm run start`
- Health check path: `/api/health` (indica también si la base de datos responde)
- Variable de entorno `DATABASE_URL`: la «Internal Database URL» de la base Postgres de Render. Sin ella, la tienda funciona sin base de datos.

El servidor no crea tablas ni ejecuta migraciones. Los archivos de `drizzle/` están escritos para SQLite.

## Tests
Vitest, Testing Library y SQLite en memoria; objetivo global 80% de cobertura de líneas, ramas, funciones y sentencias. El tablero refleja el último informe verificado.

## GitHub y CI
La rama `main` representa la versión estable y `develop` es la base de desarrollo.
Las nuevas funcionalidades pueden trabajarse en ramas `feature/*` y las correcciones en `fix/*`.
GitHub Actions ejecuta validación de TypeScript, la suite con umbral del 80 % de cobertura y la compilación en pushes y pull requests a ambas ramas.

Para ejecutar el proyecto localmente, usa Node.js 24, `npm ci` y `npm run dev`.

Esta exportación no contiene secretos ni el identificador de un sitio privado. El archivo `.openai/hosting.json` es una plantilla portable; la publicación en la plataforma de origen se gestiona por separado. La vinculación con GitHub no sincroniza automáticamente ese despliegue.
