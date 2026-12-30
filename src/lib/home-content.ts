// Contenido de la portada (textos de la web antigua de ADGES).
// Cambia aquí los textos y se actualiza la portada.

export const ABOUT = {
  title: "Más que administradores, somos parte de tu vecindad",
  text: "En ADGES Administración entendemos que una comunidad de vecinos no es solo un edificio de ladrillo y hormigón: es el hogar de muchas familias. Como empresa familiar con más de 20 años de experiencia, hemos sustituido la frialdad corporativa por un trato cercano y humano. Nos comprometemos a cuidar tu patrimonio como si fuera el nuestro, garantizando la paz y la armonía en tu comunidad. Cuando nos llamas, no hablas con una máquina: hablas con personas que conocen tu nombre y tu portal.",
};

export const HOME_SERVICES = [
  {
    icon: "users",
    title: "Atención a propietarios",
    desc: "Trato directo, humano y resolución de conflictos vecinales.",
  },
  {
    icon: "calculator",
    title: "Gestión contable",
    desc: "Transparencia total. Cuentas claras y accesibles 24/7 desde tu área privada.",
  },
  {
    icon: "scale",
    title: "Asesoría jurídica",
    desc: "Expertos en la Ley de Propiedad Horizontal a tu servicio.",
  },
] as const;

// Planes SIN precio: el importe depende de cada comunidad (viviendas, locales, servicios).
export const PLANS = [
  {
    name: "Plan Básico",
    features: ["Contabilidad básica", "1 junta anual", "Atención telefónica"],
    featured: false,
  },
  {
    name: "Plan Confort",
    features: [
      "Gestión de incidencias",
      "Reclamación de morosos",
      "Asesoría jurídica ilimitada",
    ],
    featured: true,
  },
  {
    name: "Plan Premium",
    features: [
      "Administración integral",
      "Visitas semanales",
      "Gestión de obras mayores",
    ],
    featured: false,
  },
] as const;
