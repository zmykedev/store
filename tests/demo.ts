import { packSizes, singleSizes, PACK_ID, PACK_PRICE, SINGLE_PRICE } from "@/lib/pack"
import type { CatalogItem, Product } from "@/lib/store"
import { noTerms, type Terms } from "@/lib/terms"
/** Catálogo de prueba, con la forma de GET /api/catalog. */
export const demo: (CatalogItem & Pick<Product, "shape" | "hex">)[] = [
  {
    id: "audio-pro",
    name: "Audífonos inalámbricos",
    category: "Tecnología",
    description:
      "Audio para acompañar tu día. Diadema ajustable, controles integrados y diseño cómodo para transportar.",
    details: "Grafito · Audio · Conectividad Bluetooth · almohadillas acolchadas · diseño plegable",
    photos: ["/fotos/audio-pro"],
    variants: ["Grafito", "Negro"].map((name) => ({ name, price: 34990, stock: null })),
    shape: "headphones",
    hex: "#333b3b",
  },
  {
    id: "teclado",
    name: "Teclado compacto",
    category: "Tecnología",
    description:
      "Mayor espacio sobre el escritorio, con un formato compacto y una distribución práctica para estudiar o trabajar.",
    details:
      "Verde bosque · Escritorio · Formato compacto · conexión inalámbrica · teclas de perfil alto",
    photos: ["/fotos/teclado"],
    variants: ["Español", "Inglés"].map((name) => ({ name, price: 44990, stock: null })),
    hex: "#365b48",
  },
  {
    id: "parlante",
    name: "Parlante portátil",
    category: "Tecnología",
    description:
      "Música donde la necesites. Su cuerpo compacto permite llevarlo fácilmente de un espacio a otro.",
    details: "Verde bosque · Audio · Conectividad Bluetooth · rejilla textil · diseño portátil",
    photos: ["/fotos/parlante"],
    variants: ["Verde bosque"].map((name) => ({ name, price: 29990, stock: null })),
    shape: "speaker",
    hex: "#3b5848",
  },
  {
    id: "termo",
    name: "Vaso térmico 900 ml",
    category: "Hogar",
    description:
      "Un vaso reutilizable de gran capacidad, pensado para mantener tus bebidas a mano durante el día.",
    details: "Verde salvia · Hidratación · Acero inoxidable · 900 ml · tapa con asa",
    photos: ["/fotos/termo"],
    variants: ["900 ml"].map((name) => ({ name, price: 15990, stock: null })),
    shape: "tumbler",
    hex: "#829b88",
  },
  {
    id: "lampara",
    name: "Lámpara LED de escritorio",
    category: "Hogar",
    description:
      "Iluminación ambiental suave con una silueta redondeada que se adapta a tu escritorio o mesa de noche.",
    details: "Blanco cálido · Iluminación · Luz LED · base compacta · cuerpo de acabado mate",
    photos: ["/fotos/lampara"],
    variants: ["Blanco", "Arena"].map((name) => ({ name, price: 24990, stock: null })),
    shape: "lamp",
    hex: "#eee9dd",
  },
  {
    id: "cesta",
    name: "Cesta organizadora",
    category: "Organización",
    description:
      "Organiza textiles y accesorios con una cesta ligera y versátil para cualquier espacio.",
    details: "Crema · Almacenamiento · Tejido resistente · asas laterales · estructura plegable",
    photos: ["/fotos/cesta"],
    variants: ["Mediana", "Grande"].map((name) => ({ name, price: 10990, stock: null })),
    hex: "#d5c9b3",
  },
  {
    id: "mouse",
    name: "Mouse inalámbrico",
    category: "Oficina",
    description: "Un accesorio discreto y práctico para acompañar tu notebook en casa o en movimiento.",
    details: "Negro · Ergonomía · Conexión inalámbrica · sensor óptico · diseño compacto",
    photos: ["/fotos/mouse"],
    variants: ["Negro"].map((name) => ({ name, price: 12990, stock: null })),
    hex: "#202525",
  },
  {
    id: "soporte",
    name: "Soporte para notebook",
    category: "Oficina",
    description:
      "Eleva la pantalla de tu equipo y libera espacio para una configuración de escritorio más ordenada.",
    details:
      "Aluminio · Escritorio · Aleación de aluminio · estructura plegable · apoyos antideslizantes",
    photos: ["/fotos/soporte"],
    variants: ["Hasta 15.6”", "Hasta 17”"].map((name) => ({ name, price: 19990, stock: null })),
    hex: "#bfc5c9",
  },
  {
    id: "organizador",
    name: "Estuche de viaje",
    category: "Accesorios",
    description:
      "Tus cables y accesorios pequeños siempre en un mismo lugar, gracias a su formato liviano y fácil de llevar.",
    details: "Gris oscuro · Viaje · Poliéster · cierre de cremallera · divisiones interiores",
    photos: ["/fotos/organizador"],
    variants: ["Única"].map((name) => ({ name, price: 9990, stock: null })),
    hex: "#51595a",
  },
  {
    id: PACK_ID,
    name: "Zapatillas de Agua Unisex",
    category: "Verano",
    description: "Livianas, para playa, río y piscina. Lleva 1 par o el pack de 3.",
    details: "Tela de secado rápido",
    photos: [],
    variants: [
      ...singleSizes.map((name) => ({ name, price: SINGLE_PRICE, stock: null })),
      ...packSizes.map((name) => ({ name, price: PACK_PRICE, stock: null })),
    ],
  },
]
/** Condiciones de prueba, con la forma de GET /api/tienda. */
export const demoTerms: Terms = {
  ...noTerms,
  whatsapp: "56911112222",
  shipping: { price: 3990, freeFrom: 80000, regions: { Aysén: 9990 }, minDays: 10, maxDays: 20 },
}
