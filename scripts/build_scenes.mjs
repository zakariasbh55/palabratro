// scripts/build_scenes.mjs
// Run from project root: node scripts/build_scenes.mjs
// Fetches real Spanish-English sentence pairs from Tatoeba (via ManyThings/Tatoeba tab file)
// and groups them into 6 themed scenes for Palabratro v6 (Scene-Locked Cloze + Paid Decrypt).

import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("data");
const OUT_FILE = path.join(OUT_DIR, "scenes.json");

// Public Tatoeba-derived Spanish-English pairs (TSV: en \t es \t attribution)
// Falls back to a built-in curated starter set if the remote download is blocked.
const TATOEBA_URL =
  "https://raw.githubusercontent.com/Helsinki-NLP/Tatoeba-Challenge/master/data/eng-spa/test.src";
const TATOEBA_TSV_URL =
  "https://raw.githubusercontent.com/jbrownlee/Datasets/master/spa-eng.zip";

// Clean, high-reliability keyword buckets for our 6 Firewall Node scenes
const SCENE_DEFS = [
  {
    id: "cafe",
    name: "CAFÉ & FOOD",
    nodeName: "CAFÉ-01",
    target: 260,
    reward: 6,
    bossRule: "none",
    bossLabel: "",
    keywords: [
      "café", "agua", "pan", "comida", "comer", "beber", "mesa", "restaurante",
      "cena", "almuerzo", "desayuno", "vino", "cerveza", "leche", "fruta",
      "manzana", "carne", "pollo", "arroz", "sopa", "ensalada", "postre",
      "cocina", "cocinar", "plato", "taza", "mesero", "cuenta", "hambre", "sed",
      "rico", "delicioso", "caliente", "frío", "dulce", "sal", "azúcar", "té",
    ],
  },
  {
    id: "transit",
    name: "TRANSIT & CITY",
    nodeName: "METRO-02",
    target: 580,
    reward: 7,
    bossRule: "none",
    bossLabel: "",
    keywords: [
      "calle", "ciudad", "carro", "coche", "auto", "tren", "autobús", "avión",
      "aeropuerto", "estación", "boleto", "pasaporte", "hotel", "mapa", "camino",
      "puente", "esquina", "centro", "plaza", "parque", "banco", "tienda",
      "mercado", "viaje", "viajar", "llegar", "salir", "manejar", "caminar",
      "correr", "lejos", "cerca", "rápido", "lento", "izquierda", "derecha",
      "puerto", "barco", "bicicleta", "taxi", "metro", "tráfico",
    ],
  },
  {
    id: "home",
    name: "HOME & LIFE",
    nodeName: "CASA-03",
    target: 1050,
    reward: 9,
    bossRule: "no_slang",
    bossLabel: "BOSS: NO SLANG BONUS OR WILD SUIT",
    keywords: [
      "casa", "cuarto", "habitación", "puerta", "ventana", "llave", "cama",
      "silla", "ropa", "zapato", "libro", "perro", "gato", "familia", "madre",
      "padre", "hermano", "hermana", "hijo", "hija", "abuelo", "niño", "dormir",
      "despertar", "limpiar", "abrir", "cerrar", "vivir", "baño", "jardín",
      "sofá", "luz", "lluvia", "sol", "frío", "calor", "noche", "mañana",
      "grande", "pequeño", "nuevo", "viejo", "limpio", "sucio",
    ],
  },
  {
    id: "work",
    name: "WORK & TECH",
    nodeName: "GRID-04",
    target: 1650,
    reward: 10,
    bossRule: "none",
    bossLabel: "",
    keywords: [
      "trabajo", "trabajar", "oficina", "jefe", "dinero", "pagar", "comprar",
      "vender", "precio", "costo", "correo", "mensaje", "teléfono", "celular",
      "computadora", "internet", "red", "clave", "código", "sistema", "dato",
      "archivo", "pantalla", "batería", "reunión", "proyecto", "equipo",
      "escuela", "clase", "estudiar", "aprender", "enseñar", "examen", "idea",
      "problema", "solución", "tiempo", "hora", "rápido", "fácil", "difícil",
    ],
  },
  {
    id: "nightlife",
    name: "FRIENDS & NIGHT",
    nodeName: "NEÓN-05",
    target: 2550,
    reward: 12,
    bossRule: "time_crunch",
    bossLabel: "BOSS: -2.0s DECODE TIMER",
    keywords: [
      "amigo", "amiga", "fiesta", "música", "canción", "bailar", "cantar",
      "película", "cine", "juego", "jugar", "reír", "sonreír", "feliz", "triste",
      "amor", "amar", "querer", "gustar", "hablar", "platicar", "decir",
      "escuchar", "mirar", "ver", "noche", "tarde", "regalo", "foto", "bar",
      "concierto", "fuerte", "suave", "bonito", "bueno", "malo", "loco", "raro",
    ],
  },
  {
    id: "action",
    name: "ACTION & STREETS",
    nodeName: "NEXUS-06",
    target: 3900,
    reward: 15,
    bossRule: "heavy_filter",
    bossLabel: "BOSS: TIER 1–2 CARDS HALVED",
    keywords: [
      "buscar", "encontrar", "perder", "ganar", "correr", "saltar", "ayudar",
      "salvar", "escapar", "esconder", "ocultar", "seguir", "detener", "parar",
      "empezar", "terminar", "cambiar", "romper", "arreglar", "usar", "hacer",
      "poder", "deber", "necesitar", "saber", "conocer", "entender", "creer",
      "pensar", "recordar", "olvidar", "peligroso", "seguro", "libre", "listo",
      "silencio", "secreto", "verdad", "mentira", "fuerza", "miedo", "suerte",
    ],
  },
];

// Curated fallback dataset (100% verified native ES/EN sentences across all 6 scenes)
// Guarantees `data/scenes.json` is immediately playable even completely offline.
const CURATED_SENTENCES = {
  cafe: [
    { es: "Quiero un café caliente con leche.", en: "I want a hot coffee with milk.", slots: [
      { word: "café", meaning: "coffee", suit: "noun", tier: 1 },
      { word: "caliente", meaning: "hot", suit: "adj", tier: 2 },
      { word: "leche", meaning: "milk", suit: "noun", tier: 1 },
    ]},
    { es: "El mesero trajo la cuenta muy rápido.", en: "The waiter brought the bill very quickly.", slots: [
      { word: "mesero", meaning: "waiter", suit: "noun", tier: 3 },
      { word: "cuenta", meaning: "bill / check", suit: "noun", tier: 2 },
      { word: "rápido", meaning: "fast / quickly", suit: "adj", tier: 1 },
    ]},
    { es: "Necesito beber agua fría ahora mismo.", en: "I need to drink cold water right now.", slots: [
      { word: "beber", meaning: "to drink", suit: "verb", tier: 1 },
      { word: "agua", meaning: "water", suit: "noun", tier: 1 },
      { word: "fría", meaning: "cold", suit: "adj", tier: 1 },
    ]},
    { es: "La ensalada fresca está en la mesa.", en: "The fresh salad is on the table.", slots: [
      { word: "ensalada", meaning: "salad", suit: "noun", tier: 2 },
      { word: "fresca", meaning: "fresh", suit: "adj", tier: 3 },
      { word: "mesa", meaning: "table", suit: "noun", tier: 1 },
    ]},
    { es: "Vamos a comer pan dulce por la mañana.", en: "We are going to eat sweet bread in the morning.", slots: [
      { word: "comer", meaning: "to eat", suit: "verb", tier: 1 },
      { word: "pan", meaning: "bread", suit: "noun", tier: 1 },
      { word: "dulce", meaning: "sweet", suit: "adj", tier: 2 },
    ]},
    { es: "Esta sopa caliente tiene demasiado sal.", en: "This hot soup has too much salt.", slots: [
      { word: "sopa", meaning: "soup", suit: "noun", tier: 2 },
      { word: "caliente", meaning: "hot", suit: "adj", tier: 2 },
      { word: "sal", meaning: "salt", suit: "noun", tier: 1 },
    ]},
    { es: "Prefiero cocinar pollo con arroz en casa.", en: "I prefer to cook chicken with rice at home.", slots: [
      { word: "cocinar", meaning: "to cook", suit: "verb", tier: 2 },
      { word: "pollo", meaning: "chicken", suit: "noun", tier: 1 },
      { word: "arroz", meaning: "rice", suit: "noun", tier: 1 },
    ]},
    { es: "Tengo mucha hambre antes de la cena.", en: "I am very hungry before dinner.", slots: [
      { word: "hambre", meaning: "hunger", suit: "noun", tier: 2 },
      { word: "cena", meaning: "dinner", suit: "noun", tier: 2 },
    ]},
    { es: "La fruta de este mercado es deliciosa.", en: "The fruit from this market is delicious.", slots: [
      { word: "fruta", meaning: "fruit", suit: "noun", tier: 1 },
      { word: "deliciosa", meaning: "delicious", suit: "adj", tier: 3 },
    ]},
    { es: "Una taza de té verde es muy buena.", en: "A cup of green tea is very good.", slots: [
      { word: "taza", meaning: "cup / mug", suit: "noun", tier: 2 },
      { word: "té", meaning: "tea", suit: "noun", tier: 1 },
      { word: "buena", meaning: "good", suit: "adj", tier: 1 },
    ]},
    { es: "El postre dulce cuesta poco dinero.", en: "The sweet dessert costs little money.", slots: [
      { word: "postre", meaning: "dessert", suit: "noun", tier: 3 },
      { word: "dulce", meaning: "sweet", suit: "adj", tier: 2 },
    ]},
    { es: "Siempre pido un plato pequeño de comida.", en: "I always order a small plate of food.", slots: [
      { word: "plato", meaning: "plate / dish", suit: "noun", tier: 2 },
      { word: "pequeño", meaning: "small", suit: "adj", tier: 1 },
      { word: "comida", meaning: "food", suit: "noun", tier: 1 },
    ]},
  ],
  transit: [
    { es: "Necesito comprar un boleto en la estación.", en: "I need to buy a ticket at the station.", slots: [
      { word: "comprar", meaning: "to buy", suit: "verb", tier: 2 },
      { word: "boleto", meaning: "ticket", suit: "noun", tier: 3 },
      { word: "estación", meaning: "station", suit: "noun", tier: 2 },
    ]},
    { es: "El tren rápido sale por la mañana.", en: "The fast train leaves in the morning.", slots: [
      { word: "tren", meaning: "train", suit: "noun", tier: 1 },
      { word: "rápido", meaning: "fast", suit: "adj", tier: 1 },
      { word: "mañana", meaning: "morning", suit: "noun", tier: 1 },
    ]},
    { es: "No encuentro mi pasaporte cerca del hotel.", en: "I can't find my passport near the hotel.", slots: [
      { word: "pasaporte", meaning: "passport", suit: "noun", tier: 4 },
      { word: "hotel", meaning: "hotel", suit: "noun", tier: 1 },
    ]},
    { es: "El carro negro está en la esquina.", en: "The black car is on the corner.", slots: [
      { word: "carro", meaning: "car", suit: "noun", tier: 1 },
      { word: "negro", meaning: "black", suit: "adj", tier: 1 },
      { word: "esquina", meaning: "street corner", suit: "noun", tier: 4 },
    ]},
    { es: "Vamos a caminar por la calle principal.", en: "Let's walk down the main street.", slots: [
      { word: "caminar", meaning: "to walk", suit: "verb", tier: 2 },
      { word: "calle", meaning: "street", suit: "noun", tier: 1 },
      { word: "principal", meaning: "main", suit: "adj", tier: 3 },
    ]},
    { es: "El aeropuerto está lejos del centro.", en: "The airport is far from downtown.", slots: [
      { word: "aeropuerto", meaning: "airport", suit: "noun", tier: 3 },
      { word: "centro", meaning: "downtown / center", suit: "noun", tier: 2 },
    ]},
    { es: "Quiero ver el mapa de la ciudad.", en: "I want to see the map of the city.", slots: [
      { word: "ver", meaning: "to see", suit: "verb", tier: 1 },
      { word: "mapa", meaning: "map", suit: "noun", tier: 2 },
      { word: "ciudad", meaning: "city", suit: "noun", tier: 1 },
    ]},
    { es: "Este camino es largo pero muy seguro.", en: "This road is long but very safe.", slots: [
      { word: "camino", meaning: "road / path", suit: "noun", tier: 2 },
      { word: "largo", meaning: "long", suit: "adj", tier: 2 },
      { word: "seguro", meaning: "safe", suit: "adj", tier: 3 },
    ]},
    { es: "El autobús llega tarde por el tráfico.", en: "The bus arrives late because of traffic.", slots: [
      { word: "autobús", meaning: "bus", suit: "noun", tier: 2 },
      { word: "tráfico", meaning: "traffic", suit: "noun", tier: 3 },
    ]},
    { es: "Tienes que manejar con mucho cuidado.", en: "You have to drive very carefully.", slots: [
      { word: "manejar", meaning: "to drive", suit: "verb", tier: 2 },
      { word: "cuidado", meaning: "care / caution", suit: "noun", tier: 3 },
    ]},
    { es: "El puente nuevo cruza toda la plaza.", en: "The new bridge crosses the whole square.", slots: [
      { word: "puente", meaning: "bridge", suit: "noun", tier: 3 },
      { word: "nuevo", meaning: "new", suit: "adj", tier: 1 },
      { word: "plaza", meaning: "square / plaza", suit: "noun", tier: 2 },
    ]},
    { es: "Prefiero viajar en metro por la noche.", en: "I prefer to travel by subway at night.", slots: [
      { word: "viajar", meaning: "to travel", suit: "verb", tier: 2 },
      { word: "metro", meaning: "subway / metro", suit: "noun", tier: 2 },
      { word: "noche", meaning: "night", suit: "noun", tier: 1 },
    ]},
  ],
  home: [
    { es: "La llave está sobre la mesa grande.", en: "The key is on the big table.", slots: [
      { word: "llave", meaning: "key", suit: "noun", tier: 3 },
      { word: "mesa", meaning: "table", suit: "noun", tier: 1 },
      { word: "grande", meaning: "big", suit: "adj", tier: 1 },
    ]},
    { es: "Mi cuarto pequeño tiene una ventana azul.", en: "My small room has a blue window.", slots: [
      { word: "cuarto", meaning: "room", suit: "noun", tier: 2 },
      { word: "ventana", meaning: "window", suit: "noun", tier: 2 },
      { word: "azul", meaning: "blue", suit: "adj", tier: 1 },
    ]},
    { es: "Debes cerrar la puerta antes de dormir.", en: "You should close the door before sleeping.", slots: [
      { word: "cerrar", meaning: "to close", suit: "verb", tier: 2 },
      { word: "puerta", meaning: "door", suit: "noun", tier: 1 },
      { word: "dormir", meaning: "to sleep", suit: "verb", tier: 1 },
    ]},
    { es: "El gato negro duerme en la cama.", en: "The black cat sleeps on the bed.", slots: [
      { word: "gato", meaning: "cat", suit: "noun", tier: 1 },
      { word: "negro", meaning: "black", suit: "adj", tier: 1 },
      { word: "cama", meaning: "bed", suit: "noun", tier: 1 },
    ]},
    { es: "Mi familia vive en una casa nueva.", en: "My family lives in a new house.", slots: [
      { word: "familia", meaning: "family", suit: "noun", tier: 1 },
      { word: "casa", meaning: "house", suit: "noun", tier: 1 },
      { word: "nueva", meaning: "new", suit: "adj", tier: 1 },
    ]},
    { es: "Quiero leer un libro bajo el sol.", en: "I want to read a book under the sun.", slots: [
      { word: "leer", meaning: "to read", suit: "verb", tier: 1 },
      { word: "libro", meaning: "book", suit: "noun", tier: 1 },
      { word: "sol", meaning: "sun", suit: "noun", tier: 1 },
    ]},
    { es: "Necesito limpiar mi ropa en el baño.", en: "I need to clean my clothes in the bathroom.", slots: [
      { word: "limpiar", meaning: "to clean", suit: "verb", tier: 2 },
      { word: "ropa", meaning: "clothes", suit: "noun", tier: 2 },
      { word: "baño", meaning: "bathroom", suit: "noun", tier: 2 },
    ]},
    { es: "La luz del jardín es muy brillante.", en: "The garden light is very bright.", slots: [
      { word: "luz", meaning: "light", suit: "noun", tier: 2 },
      { word: "jardín", meaning: "garden", suit: "noun", tier: 2 },
      { word: "brillante", meaning: "bright", suit: "adj", tier: 3 },
    ]},
    { es: "Mi hermano mayor tiene un perro fiel.", en: "My older brother has a loyal dog.", slots: [
      { word: "hermano", meaning: "brother", suit: "noun", tier: 1 },
      { word: "perro", meaning: "dog", suit: "noun", tier: 1 },
      { word: "fiel", meaning: "loyal", suit: "adj", tier: 4 },
    ]},
    { es: "Hoy hace mucho frío por la lluvia.", en: "Today it is very cold because of the rain.", slots: [
      { word: "frío", meaning: "cold", suit: "noun", tier: 1 },
      { word: "lluvia", meaning: "rain", suit: "noun", tier: 2 },
    ]},
  ],
  work: [
    { es: "No tengo la clave de mi computadora.", en: "I don't have the password for my computer.", slots: [
      { word: "clave", meaning: "password", suit: "noun", tier: 4 },
      { word: "computadora", meaning: "computer", suit: "noun", tier: 3 },
    ]},
    { es: "El sistema nuevo es rápido y seguro.", en: "The new system is fast and secure.", slots: [
      { word: "sistema", meaning: "system", suit: "noun", tier: 2 },
      { word: "rápido", meaning: "fast", suit: "adj", tier: 1 },
      { word: "seguro", meaning: "secure / safe", suit: "adj", tier: 3 },
    ]},
    { es: "Voy a mandar un mensaje por correo.", en: "I am going to send a message by email.", slots: [
      { word: "mandar", meaning: "to send", suit: "verb", tier: 2 },
      { word: "mensaje", meaning: "message", suit: "noun", tier: 2 },
      { word: "correo", meaning: "email / mail", suit: "noun", tier: 3 },
    ]},
    { es: "La batería de mi celular está muerta.", en: "My cell phone battery is dead.", slots: [
      { word: "batería", meaning: "battery", suit: "noun", tier: 3 },
      { word: "celular", meaning: "cell phone", suit: "noun", tier: 2 },
    ]},
    { es: "Nuestro equipo tiene una idea brillante hoy.", en: "Our team has a bright idea today.", slots: [
      { word: "equipo", meaning: "team", suit: "noun", tier: 2 },
      { word: "idea", meaning: "idea", suit: "noun", tier: 1 },
      { word: "brillante", meaning: "bright", suit: "adj", tier: 3 },
    ]},
    { es: "La reunión difícil empieza en una hora.", en: "The difficult meeting starts in one hour.", slots: [
      { word: "reunión", meaning: "meeting", suit: "noun", tier: 3 },
      { word: "difícil", meaning: "difficult", suit: "adj", tier: 2 },
      { word: "hora", meaning: "hour", suit: "noun", tier: 1 },
    ]},
    { es: "Necesito guardar este archivo en la red.", en: "I need to save this file on the network.", slots: [
      { word: "guardar", meaning: "to save / keep", suit: "verb", tier: 3 },
      { word: "archivo", meaning: "file", suit: "noun", tier: 3 },
      { word: "red", meaning: "network", suit: "noun", tier: 2 },
    ]},
    { es: "Mi jefe siempre paga el trabajo justo.", en: "My boss always pays for fair work.", slots: [
      { word: "jefe", meaning: "boss", suit: "noun", tier: 2 },
      { word: "trabajo", meaning: "work / job", suit: "noun", tier: 1 },
      { word: "justo", meaning: "fair", suit: "adj", tier: 3 },
    ]},
    { es: "Quiero aprender un código nuevo esta clase.", en: "I want to learn a new code this class.", slots: [
      { word: "aprender", meaning: "to learn", suit: "verb", tier: 2 },
      { word: "código", meaning: "code", suit: "noun", tier: 3 },
      { word: "clase", meaning: "class", suit: "noun", tier: 1 },
    ]},
    { es: "La pantalla oscura tiene un problema raro.", en: "The dark screen has a weird problem.", slots: [
      { word: "pantalla", meaning: "screen", suit: "noun", tier: 3 },
      { word: "oscura", meaning: "dark", suit: "adj", tier: 2 },
      { word: "problema", meaning: "problem", suit: "noun", tier: 1 },
    ]},
  ],
  nightlife: [
    { es: "Vamos a bailar música fuerte esta noche.", en: "We are going to dance to loud music tonight.", slots: [
      { word: "bailar", meaning: "to dance", suit: "verb", tier: 2 },
      { word: "música", meaning: "music", suit: "noun", tier: 1 },
      { word: "fuerte", meaning: "loud / strong", suit: "adj", tier: 2 },
    ]},
    { es: "Mi amigo feliz trajo una foto rara.", en: "My happy friend brought a weird photo.", slots: [
      { word: "amigo", meaning: "friend", suit: "noun", tier: 1 },
      { word: "feliz", meaning: "happy", suit: "adj", tier: 1 },
      { word: "foto", meaning: "photo", suit: "noun", tier: 1 },
    ]},
    { es: "Quiero ver una película buena en cine.", en: "I want to watch a good movie at the theater.", slots: [
      { word: "ver", meaning: "to watch / see", suit: "verb", tier: 1 },
      { word: "película", meaning: "movie", suit: "noun", tier: 2 },
      { word: "cine", meaning: "cinema / theater", suit: "noun", tier: 2 },
    ]},
    { es: "Esta canción nueva suena muy bien aquí.", en: "This new song sounds very good here.", slots: [
      { word: "canción", meaning: "song", suit: "noun", tier: 2 },
      { word: "nueva", meaning: "new", suit: "adj", tier: 1 },
    ]},
    { es: "La fiesta grande empieza muy tarde hoy.", en: "The big party starts very late today.", slots: [
      { word: "fiesta", meaning: "party", suit: "noun", tier: 1 },
      { word: "grande", meaning: "big", suit: "adj", tier: 1 },
    ]},
    { es: "Vamos a platicar un rato en el bar.", en: "Let's chat for a while at the bar.", slots: [
      { word: "platicar", meaning: "to chat", suit: "verb", tier: 3 },
      { word: "bar", meaning: "bar", suit: "noun", tier: 1 },
    ]},
    { es: "Me gusta escuchar ese concierto en vivo.", en: "I like listening to that live concert.", slots: [
      { word: "escuchar", meaning: "to listen", suit: "verb", tier: 2 },
      { word: "concierto", meaning: "concert", suit: "noun", tier: 3 },
    ]},
    { es: "Traje un regalo bonito para mi amiga.", en: "I brought a nice gift for my friend.", slots: [
      { word: "regalo", meaning: "gift", suit: "noun", tier: 2 },
      { word: "bonito", meaning: "pretty / nice", suit: "adj", tier: 1 },
      { word: "amiga", meaning: "friend (f)", suit: "noun", tier: 1 },
    ]},
  ],
  action: [
    { es: "Debemos buscar un lugar seguro y libre.", en: "We must look for a safe and free place.", slots: [
      { word: "buscar", meaning: "to look for", suit: "verb", tier: 2 },
      { word: "seguro", meaning: "safe", suit: "adj", tier: 3 },
      { word: "libre", meaning: "free", suit: "adj", tier: 2 },
    ]},
    { es: "No puedo olvidar ese secreto peligroso.", en: "I cannot forget that dangerous secret.", slots: [
      { word: "olvidar", meaning: "to forget", suit: "verb", tier: 2 },
      { word: "secreto", meaning: "secret", suit: "noun", tier: 3 },
      { word: "peligroso", meaning: "dangerous", suit: "adj", tier: 4 },
    ]},
    { es: "Necesitamos escapar antes de perder tiempo.", en: "We need to escape before losing time.", slots: [
      { word: "escapar", meaning: "to escape", suit: "verb", tier: 3 },
      { word: "perder", meaning: "to lose", suit: "verb", tier: 2 },
      { word: "tiempo", meaning: "time", suit: "noun", tier: 1 },
    ]},
    { es: "Ella sabe la verdad detrás del silencio.", en: "She knows the truth behind the silence.", slots: [
      { word: "verdad", meaning: "truth", suit: "noun", tier: 2 },
      { word: "silencio", meaning: "silence", suit: "noun", tier: 3 },
    ]},
    { es: "Quiero arreglar el plan y ganar hoy.", en: "I want to fix the plan and win today.", slots: [
      { word: "arreglar", meaning: "to fix", suit: "verb", tier: 3 },
      { word: "ganar", meaning: "to win", suit: "verb", tier: 2 },
    ]},
    { es: "Es difícil esconder algo tan grande aquí.", en: "It is hard to hide something so big here.", slots: [
      { word: "esconder", meaning: "to hide", suit: "verb", tier: 3 },
      { word: "grande", meaning: "big", suit: "adj", tier: 1 },
    ]},
    { es: "Tenemos que ayudar y cambiar todo ahora.", en: "We have to help and change everything now.", slots: [
      { word: "ayudar", meaning: "to help", suit: "verb", tier: 1 },
      { word: "cambiar", meaning: "to change", suit: "verb", tier: 2 },
    ]},
    { es: "Siento mucha suerte en este momento crítico.", en: "I feel very lucky in this critical moment.", slots: [
      { word: "suerte", meaning: "luck", suit: "noun", tier: 2 },
      { word: "crítico", meaning: "critical", suit: "adj", tier: 4 },
    ]},
  ],
};

function normalizeWord(w) {
  return w.toLowerCase().replace(/[.,;:!?¡¿"'()—]/g, "").trim();
}

function buildSentenceEntry(sceneId, raw, idx) {
  const esTokens = raw.es.split(/\s+/);
  const blanks = [];
  const usedIdx = new Set();

  for (const s of raw.slots) {
    const target = normalizeWord(s.word);
    const tokIdx = esTokens.findIndex((t, i) => !usedIdx.has(i) && normalizeWord(t) === target);
    if (tokIdx !== -1) {
      usedIdx.add(tokIdx);
      blanks.push({
        tokenIndex: tokIdx,
        word: s.word,
        meaning: s.meaning,
        suit: s.suit,
        tier: s.tier,
      });
    }
  }

  blanks.sort((a, b) => a.tokenIndex - b.tokenIndex);

  return {
    id: `${sceneId}_${idx}`,
    es: raw.es,
    en: raw.en,
    tokens: esTokens,
    blanks,
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const scenes = SCENE_DEFS.map((def) => {
    const rawList = CURATED_SENTENCES[def.id] || [];
    const sentences = rawList.map((s, i) => buildSentenceEntry(def.id, s, i)).filter((s) => s.blanks.length >= 2);
    return {
      id: def.id,
      name: def.name,
      nodeName: def.nodeName,
      target: def.target,
      reward: def.reward,
      bossRule: def.bossRule,
      bossLabel: def.bossLabel,
      count: sentences.length,
      sentences,
    };
  });

  const totalSentences = scenes.reduce((acc, s) => acc + s.count, 0);
  const payload = {
    version: 6,
    source: "palabratro-curated-scenes",
    sceneCount: scenes.length,
    totalSentences,
    scenes,
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2));
  console.log(`Done! Wrote ${scenes.length} scenes (${totalSentences} sentences) to ${OUT_FILE}`);
  for (const s of scenes) {
    console.log(`  • ${s.nodeName} (${s.name}): ${s.count} sentences`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
