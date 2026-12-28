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
El catálogo se abre en / y el tablero de tareas en /avance/.
React 19, Next.js App Router con Turbopack, TypeScript, Tailwind, shadcn/ui y Base UI. Vite empaqueta el Worker y los recursos generados por Next.

La portada muestra directamente el catálogo de demostración, y las preguntas frecuentes aclaran que los precios e imágenes son ilustrativos. El registro también es una demostración: valida los datos en el navegador, no crea cuentas en un servidor y descarta la contraseña. Los datos de ejemplo se declaran en lib/demo-catalog.ts; sus imágenes, nombres, características y precios son ejemplos ilustrativos, no inventario real. Los modelos 3D son aproximaciones paramétricas originales. La bolsa y los favoritos usan almacenamiento local; las tareas del proyecto se guardan por cuenta en D1.

## Pagos
El checkout está en modo de demostración, sin cobro ni pedido real. El código heredado admite integración de sandbox con Mercado Pago mediante configuración exclusiva de servidor. No introducir datos financieros en esta vista previa. Antes de lanzamiento comercial se debe definir inventario real, despacho, permisos, políticas de compra, verificación de stock y migración segura del pago.

## Tests
Vitest, Testing Library y SQLite en memoria; objetivo global 80% de cobertura de líneas, ramas, funciones y sentencias. El tablero refleja el último informe verificado.

## GitHub y CI
La rama `main` representa la versión estable y `develop` es la base de desarrollo.
Las nuevas funcionalidades pueden trabajarse en ramas `feature/*` y las correcciones en `fix/*`.
GitHub Actions ejecuta validación de TypeScript, la suite con umbral del 80 % de cobertura y la compilación en pushes y pull requests a ambas ramas.

Para ejecutar el proyecto localmente, usa Node.js 24, `npm ci` y `npm run dev`.

Esta exportación no contiene secretos ni el identificador de un sitio privado. El archivo `.openai/hosting.json` es una plantilla portable; la publicación en la plataforma de origen se gestiona por separado. La vinculación con GitHub no sincroniza automáticamente ese despliegue.
