// Datos de la empresa en un solo sitio: cámbialos aquí y se actualiza toda la web.
export const SITE = {
  name: "ADGES Administración de Fincas",
  short: "ADGES",
  url: process.env.APP_URL ?? "http://localhost:3000",
  logo: "/brand/adges-logo1.png",
  heroImage: "/brand/imagenFondo.jpg",
  phone: "914 463 700",
  phoneIntl: "+34914463700",
  email: "adges.admf@gmail.com",
  street: "Calle de Nicasio Gallego, 17, 1ºB",
  postal: "28010",
  city: "Madrid",
  district: "Chamberí",
  maps: "https://maps.app.goo.gl/BMw6J6F8CQVRfsJ9A",
  geo: { lat: 40.4306, lng: -3.6974 },
  // Horario en texto (para mostrar) y por tramos (para Google), de lunes a viernes
  hours: "Lunes a viernes de 11:00 a 15:00 y de 18:00 a 20:00",
  openingRanges: [
    { opens: "11:00", closes: "15:00" },
    { opens: "18:00", closes: "20:00" },
  ],
  yearsText: "más de 20 años de experiencia",
  colegiado: true,
};

export const KEYWORDS = [
  "administración de fincas Madrid",
  "administrador de fincas Chamberí",
  "administración de comunidades de propietarios",
  "administrador de fincas Madrid",
  "administrador de fincas colegiado",
  "gestión de comunidades de vecinos",
  "mantenimiento de comunidades",
  "reparaciones comunidad de vecinos",
  "ITE Madrid",
  "ADGES",
  "ADGES administración",
];

export const SERVICES = [
  {
    slug: "administracion",
    title: "Administración de fincas",
    text: "Gestión integral de tu comunidad de propietarios: juntas, actas, cuentas, presupuestos, cobros y atención a vecinos.",
  },
  {
    slug: "reparaciones",
    title: "Reparaciones",
    text: "Coordinamos la reparación de averías e incidencias con profesionales de confianza y te informamos en cada paso.",
  },
  {
    slug: "mantenimiento",
    title: "Mantenimiento",
    text: "Contratos y revisiones periódicas de ascensores, instalaciones, limpieza e inspecciones obligatorias (ITE, OCA…).",
  },
  {
    slug: "gestion",
    title: "Gestión contable y documental",
    text: "Contabilidad clara, cuentas anuales, recibos y documentación de la comunidad siempre accesible para los propietarios.",
  },
  {
    slug: "legal",
    title: "Representación legal",
    text: "Representamos a la comunidad ante terceros y te asesoramos en conflictos, morosidad y cumplimiento de la Ley de Propiedad Horizontal.",
  },
];

export const AREAS = [
  "Chamberí",
  "Almagro",
  "Trafalgar",
  "Arapiles",
  "Gaztambide",
  "Ríos Rosas",
  "Vallehermoso",
  "Centro",
  "Salamanca",
  "Chamartín",
  "Tetuán",
  "Moncloa-Aravaca",
  "Retiro",
  "Arganzuela",
];

// Preguntas frecuentes: sirven a las personas, a Google (FAQPage) y a los buscadores de IA.
// Respuestas directas y autocontenidas. REVÍSALAS: deben reflejar cómo trabajáis de verdad.
export const FAQS = [
  {
    q: "¿Qué hace un administrador de fincas?",
    a: "Un administrador de fincas gestiona la comunidad de propietarios: convoca juntas y redacta actas, lleva la contabilidad y los recibos, ejecuta los acuerdos, contrata y supervisa el mantenimiento, atiende las incidencias de los vecinos y representa legalmente a la comunidad según la Ley de Propiedad Horizontal.",
  },
  {
    q: "¿Dónde trabaja ADGES Administración de Fincas?",
    a: "ADGES tiene su oficina en Chamberí (Calle de Nicasio Gallego, 17, 28010 Madrid) y administra comunidades en toda la ciudad de Madrid, sobre todo en Chamberí y los distritos colindantes: Centro, Salamanca, Chamartín, Tetuán, Moncloa-Aravaca, Retiro y Arganzuela.",
  },
  {
    q: "¿ADGES es un administrador de fincas colegiado?",
    a: "Sí. ADGES es una empresa familiar de administradores de fincas colegiados, con más de 20 años de experiencia administrando comunidades de propietarios en Madrid.",
  },
  {
    q: "¿Cuánto cuesta un administrador de fincas en Madrid?",
    a: "El precio depende del número de viviendas, locales y servicios de la comunidad (ascensor, garaje, portería, piscina…). En ADGES preparamos un presupuesto personalizado y sin compromiso: llama al 914 463 700 o solicítalo desde la página de contacto.",
  },
  {
    q: "¿Cómo cambiar de administrador de fincas?",
    a: "El cambio lo acuerda la junta de propietarios. Se vota la contratación del nuevo administrador y, una vez nombrado, se solicita al anterior la documentación de la comunidad (actas, contabilidad, contratos, claves). ADGES se encarga de gestionar la transición para que la comunidad no pierda continuidad.",
  },
  {
    q: "¿Qué servicios incluye la administración de una comunidad de propietarios?",
    a: "Administración y contabilidad, convocatoria de juntas y actas, gestión de recibos y morosidad, contratos de mantenimiento, coordinación de reparaciones y obras, seguimiento de inspecciones obligatorias como la ITE, atención a propietarios y representación legal de la comunidad.",
  },
  {
    q: "¿Qué es la ITE y cada cuánto hay que pasarla en Madrid?",
    a: "La ITE (Inspección Técnica de Edificios) revisa el estado de conservación del inmueble. En Madrid es obligatoria para los edificios con 30 años o más y debe repetirse cada 10 años. ADGES controla los plazos de cada comunidad y avisa con antelación. Conviene confirmar los plazos concretos de cada edificio con el Ayuntamiento.",
  },
  {
    q: "¿Pueden los propietarios consultar las cuentas y documentos de su comunidad?",
    a: "Sí. ADGES ofrece un área privada para clientes donde cada propietario consulta las cuentas, actas, recibos, obras e incidencias de su comunidad, con acceso protegido y datos cifrados.",
  },
  {
    q: "¿Cuál es el horario de atención de ADGES?",
    a: "La oficina de ADGES en Chamberí atiende de lunes a viernes de 11:00 a 15:00 y de 18:00 a 20:00. También puedes escribir a adges.admf@gmail.com o usar el formulario de contacto.",
  },
  {
    q: "¿Cómo puedo contactar con ADGES?",
    a: "Por teléfono en el 914 463 700, por email en adges.admf@gmail.com o con el formulario de contacto. La oficina está en Calle de Nicasio Gallego, 17, 1ºB, 28010 Madrid (Chamberí).",
  },
];
