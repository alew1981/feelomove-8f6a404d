// Textos propios de 14 fichas que ya están en las posiciones 5–20 de Google (plan de enero de Tráfico, 29/12/2026).
// Contenido: /mnt/project-files/contenido/fichas-enero-15.md. Van en el código (no en la BD) porque durante el corte
// de Supabase la web sale de una copia fija de los datos. Clave = slug de la ficha.
export interface EventSeoFaq { q: string; a: string }
export interface EventSeoOverride {
  titleEs: string; descEs: string; introEs: string; faqEs: EventSeoFaq[];
  titleEn?: string; descEn?: string; introEn?: string; faqEn?: EventSeoFaq[];
}
export const EVENT_SEO_OVERRIDES: Record<string, EventSeoOverride> = {
  "lucho-rk-soge-culebra-elo-minetti-murcia": {
    "titleEs": "Entradas Lucho RK Murcia 2027: La Condomina, 16 de octubre",
    "descEs": "Lucho RK, con Soge Culebra y Elo Minetti, en la Plaza de Toros de La Condomina (Murcia) el 16 de octubre de 2027. Entradas y hoteles.",
    "introEs": "Lucho RK cierra su gira de 2027 en Murcia el sábado 16 de octubre a las 20:00, en la Plaza de Toros de La Condomina (Ronda de Garay, 48), con Soge Culebra y Elo Minetti en el mismo cartel. La plaza está en el barrio de La Condomina, junto al río Segura, a un paseo del centro histórico, así que lo más cómodo es ir andando o en taxi; en noches de concierto el tráfico de la Ronda de Garay se complica y aparcar cerca es difícil. Para dormir, el centro (Catedral, Santo Domingo, Gran Vía o la plaza de las Flores) te deja ir y volver a pie y tiene la mejor oferta de bares para antes y después.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Lucho RK en Murcia?",
        "a": "El sábado 16 de octubre de 2027 a las 20:00, en la Plaza de Toros de La Condomina, con Soge Culebra y Elo Minetti."
      },
      {
        "q": "¿Dónde está la Plaza de Toros de La Condomina?",
        "a": "En la Ronda de Garay, 48, en el barrio de La Condomina, junto al río Segura y a un paseo del centro de Murcia."
      }
    ]
  },
  "la-cura-fest-by-carin-leon-rivas-vaciamadrid": {
    "titleEs": "La Cura Fest Madrid 2027: entradas, precio y hotel",
    "descEs": "Carín León y La Cura Fest, 12 de junio de 2027 en el Auditorio Miguel Ríos (Rivas). Precio de las entradas, cómo llegar y hoteles cerca.",
    "introEs": "La Cura Fest, el festival de Carín León, llega al Auditorio Miguel Ríos de Rivas-Vaciamadrid el sábado 12 de junio de 2027, con puertas por la tarde (15:00). El recinto está en el Paseo Alicia Alonso, al sureste de Madrid. En transporte público, la parada más cercana es Rivas Futura (metro línea 9), a unos 15–20 minutos a pie, y los autobuses interurbanos 331 y 332 salen de Conde Casal. En coche se llega por la A-3, salida 17, pero el aparcamiento se llena pronto en los conciertos grandes. Para dormir, Rivas tiene pocos hoteles: lo práctico es alojarse en Madrid cerca de Conde Casal o de la línea 9 y volver en taxi si se hace tarde.",
    "faqEs": [
      {
        "q": "¿Cuándo es La Cura Fest de Carín León en Madrid?",
        "a": "El sábado 12 de junio de 2027, desde la tarde, en el Auditorio Miguel Ríos de Rivas-Vaciamadrid."
      },
      {
        "q": "¿Cómo llego al Auditorio Miguel Ríos?",
        "a": "En metro, línea 9 hasta Rivas Futura y unos 15–20 minutos andando; en autobús, líneas 331 y 332 desde Conde Casal; en coche, A-3 salida 17."
      }
    ],
    "titleEn": "La Cura Fest Madrid 2027: Tickets, Prices & Hotels",
    "descEn": "Carín León's La Cura Fest, 12 June 2027 at the Auditorio Miguel Ríos (Rivas, Madrid). Ticket prices, how to get there and hotels nearby.",
    "introEn": "La Cura Fest, Carín León's festival, comes to the Auditorio Miguel Ríos in Rivas-Vaciamadrid on Saturday 12 June 2027, starting in the afternoon (3 pm). The venue is on Paseo Alicia Alonso, south-east of Madrid. By public transport, the nearest stop is Rivas Futura on metro line 9, about 15–20 minutes on foot, and interurban buses 331 and 332 leave from Conde Casal. By car, take the A-3 to exit 17, but parking fills up early at big concerts. Rivas has few hotels, so the easiest option is to stay in Madrid near Conde Casal or along line 9 and take a taxi back if it gets late.",
    "faqEn": [
      {
        "q": "When is La Cura Fest by Carín León in Madrid?",
        "a": "On Saturday 12 June 2027, from the afternoon, at the Auditorio Miguel Ríos in Rivas-Vaciamadrid."
      },
      {
        "q": "How do I get to the Auditorio Miguel Ríos?",
        "a": "Metro line 9 to Rivas Futura and a 15–20 minute walk; buses 331 and 332 from Conde Casal; or by car, A-3 exit 17."
      }
    ]
  },
  "lucho-rk-badajoz": {
    "titleEs": "Entradas Lucho RK Badajoz 2027: 19 de junio",
    "descEs": "Lucho RK en Badajoz el sábado 19 de junio de 2027 a las 22:00. Entradas, recinto y hoteles en el centro de la ciudad.",
    "introEs": "Lucho RK actúa en Badajoz el sábado 19 de junio de 2027 a las 22:00. Ticketmaster tiene a la venta este concierto con dos recintos distintos, la Alcazaba Árabe y el Auditorio del Recinto Ferial, así que antes de ir comprueba en tu entrada cuál es el tuyo. La Alcazaba está en lo alto del casco antiguo y se sube a pie desde la Plaza Alta; el Recinto Ferial queda fuera del centro, y lo más cómodo es ir en taxi. Para dormir, lo mejor es el centro: alrededor de la Plaza Alta, la Plaza de España o el Paseo de San Francisco tienes la mayor oferta de hoteles y restaurantes. Si llegas en coche, déjalo en un aparcamiento del centro hasta el día siguiente.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Lucho RK en Badajoz?",
        "a": "El sábado 19 de junio de 2027 a las 22:00."
      },
      {
        "q": "¿Dónde es el concierto de Lucho RK en Badajoz?",
        "a": "Ticketmaster lo vende con dos recintos, la Alcazaba Árabe y el Auditorio del Recinto Ferial. El recinto que vale es el que pone en tu entrada."
      }
    ]
  },
  "interstellar-live-madrid": {
    "titleEs": "Interestelar Live Madrid 2027: entradas en Vistalegre",
    "descEs": "Interstellar Live, la música de Interestelar en directo: 6 de junio de 2027 en el Palacio Vistalegre, pases 14:15 y 20:05. Entradas y cómo llegar.",
    "introEs": "Interstellar Live, la música de la película de Christopher Nolan interpretada en directo, llega al Palacio Vistalegre de Madrid el domingo 6 de junio de 2027 con dos pases: a las 14:15 y a las 20:05. Vistalegre está en Carabanchel, con la entrada en la calle Matilde Hernández. Las estaciones más cercanas son Oporto (metro líneas 5 y 6) y Vista Alegre (línea 5), a pocos minutos a pie, y la línea 5 te deja sin transbordo en Ópera y Callao. El metro funciona hasta la 1:30, así que vuelves sin problema incluso del pase de la noche. Para dormir, el centro (Ópera, Callao o La Latina) está a 15–20 minutos en la línea 5.",
    "faqEs": [
      {
        "q": "¿Cuándo es Interstellar Live en Madrid?",
        "a": "El domingo 6 de junio de 2027, con dos pases: 14:15 y 20:05, en el Palacio Vistalegre."
      },
      {
        "q": "¿Cómo llego al Palacio Vistalegre?",
        "a": "En metro: Oporto (líneas 5 y 6) o Vista Alegre (línea 5), a pocos minutos andando de la entrada de la calle Matilde Hernández."
      }
    ]
  },
  "camilo-las-palmas-de-gran-canaria": {
    "titleEs": "Camilo en Gran Canaria 2027: entradas Gran Canaria Arena",
    "descEs": "Camilo en el Gran Canaria Arena el 23 de julio de 2027 a las 20:00. Entradas, cómo llegar y hoteles en Las Canteras.",
    "introEs": "Camilo actúa en Gran Canaria el viernes 23 de julio de 2027 a las 20:00 (hora canaria), en el Gran Canaria Arena de Las Palmas de Gran Canaria. El pabellón está junto al Estadio de Gran Canaria, en la zona de Siete Palmas, en la parte alta de la ciudad, en la calle Fondos de Segura. Desde el centro y desde Las Canteras se llega en guagua o en taxi en unos 15–20 minutos; en noches de concierto lo más cómodo para volver es el taxi. Para dormir, la playa de Las Canteras y el barrio de Santa Catalina tienen la mayor oferta de hoteles y ambiente después del concierto; Triana y Vegueta son la alternativa más tranquila.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Camilo en Gran Canaria?",
        "a": "El viernes 23 de julio de 2027 a las 20:00 (hora canaria), en el Gran Canaria Arena."
      },
      {
        "q": "¿Dónde está el Gran Canaria Arena?",
        "a": "En Las Palmas de Gran Canaria, junto al Estadio de Gran Canaria (Siete Palmas), en la calle Fondos de Segura."
      }
    ]
  },
  "marc-anthony-madrid": {
    "titleEs": "Entradas Marc Anthony Madrid 2027: Movistar Arena",
    "descEs": "Marc Anthony en el Movistar Arena de Madrid el 22 de julio de 2027 a las 20:30. Entradas, metro y hoteles cerca.",
    "introEs": "Marc Anthony actúa en Madrid el jueves 22 de julio de 2027 a las 20:30, en el Movistar Arena (Avenida de Felipe II, barrio de Salamanca). Es uno de los recintos mejor comunicados de la ciudad: la estación de Goya (metro líneas 2 y 4) está junto a la entrada, y O'Donnell (línea 6) y Príncipe de Vergara (líneas 2 y 9) quedan a un paseo. El metro funciona hasta la 1:30 y después hay búhos desde Cibeles. Para dormir, el barrio de Salamanca, alrededor de Goya y la calle de Alcalá, te deja ir y volver a pie; Retiro y Sol–Gran Vía están a 10–15 minutos en la línea 2, con muchos más hoteles y restaurantes.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Marc Anthony en Madrid en 2027?",
        "a": "El jueves 22 de julio de 2027 a las 20:30, en el Movistar Arena."
      },
      {
        "q": "¿Cómo llego al Movistar Arena?",
        "a": "En metro: Goya (líneas 2 y 4), junto a la entrada; también O'Donnell (línea 6) y Príncipe de Vergara (líneas 2 y 9)."
      }
    ],
    "titleEn": "Marc Anthony Madrid 2027 Tickets: Movistar Arena",
    "descEn": "Marc Anthony at the Movistar Arena, Madrid, on 22 July 2027 at 8:30 pm. Tickets, metro and hotels near the venue.",
    "introEn": "Marc Anthony plays Madrid on Thursday 22 July 2027 at 8:30 pm, at the Movistar Arena (Avenida de Felipe II, Salamanca district). It is one of the best-connected venues in the city: Goya station (metro lines 2 and 4) is next to the entrance, and O'Donnell (line 6) and Príncipe de Vergara (lines 2 and 9) are a short walk away. The metro runs until about 1:30 am, and búho night buses leave from Cibeles after that. Stay in Salamanca, around Goya and Calle de Alcalá, to walk to and from the arena, or in Retiro or Sol–Gran Vía, 10 to 15 minutes away on line 2, with many more hotels and restaurants.",
    "faqEn": [
      {
        "q": "When is Marc Anthony's Madrid concert in 2027?",
        "a": "On Thursday 22 July 2027 at 8:30 pm, at the Movistar Arena."
      },
      {
        "q": "How do I get to the Movistar Arena?",
        "a": "By metro: Goya (lines 2 and 4) is next to the entrance; O'Donnell (line 6) and Príncipe de Vergara (lines 2 and 9) are close by."
      }
    ]
  },
  "morat-cordoba-live-cordoba": {
    "titleEs": "Entradas Morat Córdoba 2027: Córdoba Live, 9 de julio",
    "descEs": "Morat en Córdoba Live, Recinto Ferial de El Arenal, el 9 de julio de 2027 a las 22:00. Entradas, cómo llegar y hoteles.",
    "introEs": "Morat toca en Córdoba el viernes 9 de julio de 2027 a las 22:00, dentro del ciclo Córdoba Live, en el Recinto Ferial de El Arenal, el mismo espacio donde se celebra la Feria de Mayo, junto al río Guadalquivir. Desde el casco histórico se puede llegar andando por la ribera o en taxi; en noches de concierto hay mucho movimiento a la salida, así que conviene quedar en un punto fijo para volver. En julio en Córdoba hace mucho calor también por la noche: lleva agua y llega con tiempo. Para dormir, el centro (alrededor de la Mezquita, la Judería o las Tendillas) tiene la mejor oferta y te deja cerca de la ribera para volver.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Morat en Córdoba en 2027?",
        "a": "El viernes 9 de julio de 2027 a las 22:00, dentro de Córdoba Live, en el Recinto Ferial de El Arenal."
      },
      {
        "q": "¿Dónde está el Recinto Ferial de El Arenal?",
        "a": "En Córdoba, junto al río Guadalquivir; es el recinto de la Feria de Mayo y se llega a pie o en taxi desde el centro."
      }
    ]
  },
  "lucho-rk-caceres": {
    "titleEs": "Entradas Lucho RK Cáceres 2027: 15 de julio",
    "descEs": "Lucho RK en el Estadio Príncipe Felipe de Cáceres el 15 de julio de 2027 a las 22:30. Entradas y dónde dormir.",
    "introEs": "Lucho RK actúa en Cáceres el jueves 15 de julio de 2027 a las 22:30, en el Estadio Príncipe Felipe, el campo de fútbol de la ciudad, en la carretera N-630. Al ser un recinto al aire libre y grande, la entrada y la salida se alargan: llega con margen y, para volver, mejor taxi o un coche compartido que buscar aparcamiento en la zona. En julio, Cáceres puede pasar de 35 °C de día, así que lleva agua. Para dormir, la Ciudad Monumental y la Plaza Mayor son lo más bonito y lo más cerca de bares y restaurantes; la zona de Cánovas y la avenida de España tiene más hoteles y conexión rápida en taxi con el estadio.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Lucho RK en Cáceres?",
        "a": "El jueves 15 de julio de 2027 a las 22:30, en el Estadio Príncipe Felipe."
      },
      {
        "q": "¿Dónde está el Estadio Príncipe Felipe?",
        "a": "En Cáceres, en la carretera N-630. Desde el centro, lo más cómodo es ir en taxi."
      }
    ]
  },
  "kany-garcia-concert-music-festival-chiclana-de-la-frontera": {
    "titleEs": "Kany García en Chiclana 2027: entradas Sancti Petri",
    "descEs": "Kany García en el Concert Music Festival de Sancti Petri (Chiclana) el 15 de julio de 2027. Entradas y hoteles en La Barrosa.",
    "introEs": "Kany García actúa en el Concert Music Festival el jueves 15 de julio de 2027 a las 22:30, en el Poblado de Sancti Petri, en Chiclana de la Frontera (Cádiz). El escenario está al aire libre junto al poblado marinero, frente a la isla y el castillo de Sancti Petri, al sur de la playa de La Barrosa. Para llegar, lo habitual es el coche o el taxi desde Chiclana o desde la zona de hoteles de Novo Sancti Petri; consulta la web del festival por si hay autobuses o lanzaderas esa noche. Para dormir, lo más cerca son los hoteles de playa de La Barrosa y Novo Sancti Petri.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Kany García en Chiclana?",
        "a": "El jueves 15 de julio de 2027 a las 22:30, en el Concert Music Festival de Sancti Petri."
      },
      {
        "q": "¿Dónde se celebra el Concert Music Festival?",
        "a": "En el Poblado de Sancti Petri, en Chiclana de la Frontera (Cádiz), al sur de la playa de La Barrosa."
      }
    ]
  },
  "metrika-granada": {
    "titleEs": "Metrika Granada 2027: entradas Industrial Copera",
    "descEs": "Metrika en la Sala Industrial Copera (La Zubia, Granada) el 18 y 19 de marzo de 2027. Entradas, cómo llegar y dónde dormir.",
    "introEs": "Metrika actúa en Granada el viernes 19 de marzo de 2027 a las 21:00 (y hay otra fecha la víspera, el jueves 18), en la Sala Industrial Copera. Ojo: la sala no está en el centro, sino en La Zubia, en el área metropolitana del sur de Granada, en la calle Desmond Tutu. Lo más práctico es ir y volver en taxi o VTC desde el centro, sobre todo a la salida. Para dormir, el centro de Granada (Gran Vía, Plaza Nueva o la zona de Recogidas) tiene la mayor oferta y te deja a un trayecto corto en taxi de la sala; si prefieres quedarte cerca, hay alojamiento en La Zubia y en los municipios del sur, como Armilla.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Metrika en Granada en 2027?",
        "a": "El viernes 19 de marzo de 2027 a las 21:00, en la Sala Industrial Copera. Hay otra fecha el jueves 18 de marzo."
      },
      {
        "q": "¿Dónde está la Sala Industrial Copera?",
        "a": "En La Zubia, al sur de Granada, en la calle Desmond Tutu. Desde el centro se llega mejor en taxi."
      }
    ]
  },
  "u2-the-greatest-show-on-earth-world-tour-sevilla": {
    "titleEs": "U2 Sevilla 2027: entradas del tour en La Cartuja",
    "descEs": "U2 en el Estadio La Cartuja de Sevilla el 22 y 24 de mayo de 2027. Entradas, autobuses TUSSAM y hoteles cerca.",
    "introEs": "U2 llega a Sevilla con su gira The Greatest Show On Earth el sábado 22 de mayo de 2027 a las 20:30, y repite el lunes 24 de mayo, en el Estadio La Cartuja. El estadio está en la Isla de la Cartuja, al noroeste del centro, y no tiene metro: en días de gran concierto, TUSSAM refuerza las líneas C1, C2 y 2 desde unas tres horas y media antes y hasta el final. También se puede ir andando desde el puente del Alamillo o el de la Barqueta, unos 30 minutos desde el centro. Para dormir, Triana, la Alameda de Hércules y la Barqueta son lo más cercano para volver a pie.",
    "faqEs": [
      {
        "q": "¿Cuándo toca U2 en Sevilla en 2027?",
        "a": "El sábado 22 de mayo y el lunes 24 de mayo de 2027, a las 20:30, en el Estadio La Cartuja, dentro de su gira The Greatest Show On Earth."
      },
      {
        "q": "¿Cómo llego al Estadio La Cartuja?",
        "a": "En autobús: TUSSAM refuerza las líneas C1, C2 y 2 los días de concierto. A pie, unos 30 minutos desde el centro por los puentes de la Barqueta o del Alamillo."
      }
    ]
  },
  "morat-concert-music-festival-chiclana-de-la-frontera": {
    "titleEs": "Entradas Morat Chiclana 2027: Sancti Petri, 22 de julio",
    "descEs": "Morat en el Concert Music Festival de Sancti Petri (Chiclana) el 22 de julio de 2027. Entradas y hoteles en La Barrosa.",
    "introEs": "Morat actúa en el Concert Music Festival el jueves 22 de julio de 2027 a las 22:30, en el Poblado de Sancti Petri, en Chiclana de la Frontera (Cádiz). Es un escenario al aire libre junto al poblado marinero, frente al castillo de Sancti Petri y al sur de la playa de La Barrosa. Para llegar, lo más habitual es el coche o el taxi desde Chiclana o desde la zona de hoteles de Novo Sancti Petri; consulta la web del festival por si hay autobuses o lanzaderas esa noche. Para dormir, los hoteles de La Barrosa y Novo Sancti Petri son los más cercanos y te permiten unir el concierto con un día de playa.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Morat en Chiclana?",
        "a": "El jueves 22 de julio de 2027 a las 22:30, en el Concert Music Festival de Sancti Petri."
      },
      {
        "q": "¿Dónde se celebra el Concert Music Festival?",
        "a": "En el Poblado de Sancti Petri, en Chiclana de la Frontera (Cádiz), al sur de la playa de La Barrosa."
      }
    ]
  },
  "morat-alicante": {
    "titleEs": "Morat Alicante 2027: entradas Área 12, 10 de julio",
    "descEs": "Morat en Área 12 (Alicante) el 10 de julio de 2027 a las 22:00. Entradas, cómo llegar y hoteles en el centro.",
    "introEs": "Morat toca en Alicante el sábado 10 de julio de 2027 a las 22:00, en Área 12, el recinto de conciertos al aire libre de la calle Xàtiva, en la zona de Rabasa, al noroeste del centro. Desde el centro se llega mejor en taxi o en coche, y el recinto tiene aparcamiento propio. A la salida hay mucha gente a la vez, así que conviene acordar el punto de recogida si vas a volver en taxi o VTC. Para dormir, el centro de Alicante (Explanada, Rambla de Méndez Núñez o el entorno del Mercado Central) tiene la mayor oferta de hoteles y te deja a un trayecto corto en taxi del recinto.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Morat en Alicante en 2027?",
        "a": "El sábado 10 de julio de 2027 a las 22:00, en Área 12."
      },
      {
        "q": "¿Dónde está Área 12?",
        "a": "En la calle Xàtiva, en la zona de Rabasa, al noroeste del centro de Alicante. Tiene aparcamiento propio; desde el centro, mejor en taxi."
      }
    ]
  },
  "camilo-valencia": {
    "titleEs": "Entradas Camilo Valencia 2027: Roig Arena",
    "descEs": "Camilo, el cantante colombiano, en el Roig Arena de Valencia el 3 de julio de 2027 a las 21:00. Entradas, tranvía y hoteles.",
    "introEs": "Ojo, que no es Camela: es Camilo, el cantante colombiano de «Vida de rico» y «Tutu». Camilo actúa en Valencia el sábado 3 de julio de 2027 a las 21:00, en el Roig Arena, el nuevo pabellón de la calle Bomber Ramon Duart, en el barrio de Quatre Carreres, junto a la Ciudad de las Artes y las Ciencias. Se llega en el tranvía 10 (parada Quatre Carreres) y en los autobuses de la EMT 7, 13, 14, 35 y 99. La parada de taxis está en la avenida Antonio Ferrandis, junto a la puerta E. Para dormir, Russafa y el entorno de la Ciudad de las Artes son lo más cercano; el centro histórico está a 10–15 minutos.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Camilo en Valencia?",
        "a": "El sábado 3 de julio de 2027 a las 21:00, en el Roig Arena. Es Camilo, el cantante colombiano, no el grupo Camela."
      },
      {
        "q": "¿Cómo llego al Roig Arena?",
        "a": "En el tranvía 10 hasta Quatre Carreres o en los autobuses de la EMT 7, 13, 14, 35 y 99. Está junto a la Ciudad de las Artes y las Ciencias."
      }
    ]
  },
  "samurai-el-rastro-del-amarre-barcelona": {
    "titleEs": "Samuraï Barcelona 2027: entradas Razzmatazz",
    "descEs": "Samuraï presenta «El rastro del amarre» en Razzmatazz el 25 de junio de 2027 a las 21:00. Entradas, metro y hoteles.",
    "introEs": "Samuraï presenta su gira «El rastro del amarre» en Barcelona el viernes 25 de junio de 2027 a las 21:00, en Razzmatazz 1, la sala grande del complejo Razzmatazz, en la calle Almogàvers 122, en el Poblenou. Se llega en metro hasta Marina (línea 1) o Bogatell (línea 4), a pocos minutos a pie. Al ser viernes, el metro funciona hasta las 2:00, y después hay NitBus. Para dormir, el Poblenou y la zona de la Villa Olímpica te dejan volver andando y están cerca de la playa; el Eixample y el entorno de Plaza de Catalunya, a pocas paradas, tienen mucha más oferta de hoteles.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Samuraï en Barcelona?",
        "a": "El viernes 25 de junio de 2027 a las 21:00, en Razzmatazz 1, dentro de su gira «El rastro del amarre»."
      },
      {
        "q": "¿Dónde está Razzmatazz?",
        "a": "En la calle Almogàvers 122, en el Poblenou. En metro, Marina (línea 1) o Bogatell (línea 4)."
      }
    ]
  },
  "u2-the-greatest-show-on-earth-world-tour-sevilla-1": {
    "titleEs": "U2 Sevilla 2027: entradas del tour en La Cartuja",
    "descEs": "U2 en el Estadio La Cartuja de Sevilla el 22 y 24 de mayo de 2027. Entradas, autobuses TUSSAM y hoteles cerca.",
    "introEs": "U2 llega a Sevilla con su gira The Greatest Show On Earth el sábado 22 de mayo de 2027 a las 20:30, y repite el lunes 24 de mayo, en el Estadio La Cartuja. El estadio está en la Isla de la Cartuja, al noroeste del centro, y no tiene metro: en días de gran concierto, TUSSAM refuerza las líneas C1, C2 y 2 desde unas tres horas y media antes y hasta el final. También se puede ir andando desde el puente del Alamillo o el de la Barqueta, unos 30 minutos desde el centro. Para dormir, Triana, la Alameda de Hércules y la Barqueta son lo más cercano para volver a pie.",
    "faqEs": [
      {
        "q": "¿Cuándo toca U2 en Sevilla en 2027?",
        "a": "El sábado 22 de mayo y el lunes 24 de mayo de 2027, a las 20:30, en el Estadio La Cartuja, dentro de su gira The Greatest Show On Earth."
      },
      {
        "q": "¿Cómo llego al Estadio La Cartuja?",
        "a": "En autobús: TUSSAM refuerza las líneas C1, C2 y 2 los días de concierto. A pie, unos 30 minutos desde el centro por los puentes de la Barqueta o del Alamillo."
      }
    ]
  },
  // Segunda tanda (Contenido, 1/1/2027: contenido/fichas-enero-tanda2.md)
  "karol-g-viajando-por-el-mundo-tropitour-madrid": {
    "titleEs": "Entradas Karol G Madrid 2027: Metropolitano, 24 de junio",
    "descEs": "Karol G y su Tropitour en el Estadio Riyadh Air Metropolitano (Madrid) el 24 de junio de 2027. Entradas, cómo llegar y hoteles cerca.",
    "introEs": "Karol G llega a Madrid con su Viajando por el Mundo Tropitour el jueves 24 de junio de 2027 a las 20:00, en el Estadio Riyadh Air Metropolitano (Avenida de Luis Aragonés, 4). La estación Estadio Metropolitano (metro línea 7) está junto al estadio, a unos 26 minutos de Sol; a la salida suelen ir más despejadas Las Musas (línea 7), Las Rosas (línea 2) y Canillejas (línea 5). El metro funciona hasta la 1:30 y en los conciertos grandes el Consorcio suele reforzar el servicio. Para dormir, Avenida de América, el barrio de Salamanca y la calle de Alcalá tienen metro directo al estadio y mucha oferta; los hoteles de Canillejas y del aeropuerto están más cerca.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Karol G en Madrid?",
        "a": "El jueves 24 de junio de 2027 a las 20:00, en el Estadio Riyadh Air Metropolitano, dentro del Viajando por el Mundo Tropitour."
      },
      {
        "q": "¿Cómo llego al Metropolitano?",
        "a": "En metro, línea 7 hasta Estadio Metropolitano, junto al estadio. Para volver, Las Musas (L7), Las Rosas (L2) o Canillejas (L5) suelen ir menos llenas."
      }
    ]
  },
  "karol-g-viajando-por-el-mundo-tropitour-sevilla": {
    "titleEs": "Entradas Karol G Sevilla 2027: La Cartuja, 11 de junio",
    "descEs": "Karol G y su Tropitour en el Estadio La Cartuja (Sevilla) el 11 de junio de 2027. Entradas, cómo llegar en TUSSAM y hoteles cerca.",
    "introEs": "Karol G actúa en Sevilla el viernes 11 de junio de 2027 a las 20:00, en el Estadio La Cartuja, con su Viajando por el Mundo Tropitour. El estadio está en la Isla de la Cartuja, al noroeste del casco histórico, y no tiene metro. En los conciertos grandes, TUSSAM refuerza las líneas C1, C2 y 2 desde unas tres horas y media antes, y los autobuses esperan a la salida. Andando, desde los puentes del Alamillo o de la Barqueta son unos 30 minutos desde el centro. En junio hace calor incluso de noche: lleva agua. Para dormir, Triana, la Alameda de Hércules y la Barqueta te dejan volver a pie.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Karol G en Sevilla?",
        "a": "El viernes 11 de junio de 2027 a las 20:00, en el Estadio La Cartuja."
      },
      {
        "q": "¿Cómo se llega al Estadio La Cartuja?",
        "a": "En autobús de TUSSAM (líneas C1, C2 y 2, reforzadas el día del concierto) o andando unos 30 minutos desde el centro por los puentes de la Barqueta o del Alamillo."
      }
    ]
  },
  "u2-the-greatest-show-on-earth-world-tour-barcelona-2": {
    "titleEs": "Entradas U2 Barcelona 2027: Estadi Olímpic, 17 de mayo",
    "descEs": "U2 en el Estadi Olímpic Lluís Companys (Barcelona) el lunes 17 de mayo de 2027. Entradas, cómo volver tras el concierto y hoteles cerca.",
    "introEs": "U2 toca en Barcelona el lunes 17 de mayo de 2027 a las 20:30, en el Estadi Olímpic Lluís Companys de Montjuïc, con su gira The Greatest Show On Earth. Se sube desde Plaça d'Espanya (metro L1 y L3) por las escaleras mecánicas de la avenida Reina Maria Cristina, unos 20 minutos, o en el bus 150, que refuerza antes de los conciertos. Ojo con la vuelta: al ser lunes, el metro cierra a medianoche, así que después toca NitBus desde Plaça de Catalunya o volver andando. Los taxis no suben al estadio. Para dormir, Plaça d'Espanya, Sant Antoni o el Poble-sec te permiten bajar a pie después del concierto; el Eixample es la segunda opción.",
    "faqEs": [
      {
        "q": "¿Cuándo toca U2 en Barcelona en 2027?",
        "a": "El lunes 17 de mayo de 2027 a las 20:30, en el Estadi Olímpic Lluís Companys, dentro de The Greatest Show On Earth."
      },
      {
        "q": "¿Hay metro después del concierto de U2 en Barcelona?",
        "a": "El lunes el metro cierra a medianoche. Después funcionan los NitBus, casi todos con parada en Plaça de Catalunya."
      }
    ]
  },
  "james-1001-musicas-caixabank-granada": {
    "titleEs": "Entradas James Granada 2027: 1001 Músicas, 4 de septiembre",
    "descEs": "James en el Palacio de los Deportes de Granada el 4 de septiembre de 2027 (1001 Músicas-CaixaBank). Entradas, metro y hoteles cerca.",
    "introEs": "James, la banda de Manchester de «Sit Down» y «Laid», actúa en Granada el sábado 4 de septiembre de 2027 a las 22:00, dentro del ciclo 1001 Músicas-CaixaBank, en el Palacio de los Deportes (Paseo del Emperador Carlos V). El pabellón está al sur de la ciudad, junto al estadio Nuevo Los Cármenes, y tiene parada propia de metro: Palacio Deportes, en la línea 1, a pocas paradas de Recogidas y del centro. Para dormir, la zona de Recogidas y Camino de Ronda te deja a un trayecto corto de metro; el centro histórico (Plaza Nueva, Albaicín) está algo más lejos, pero es la excusa perfecta para quedarse el domingo y subir a la Alhambra.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de James en Granada?",
        "a": "El sábado 4 de septiembre de 2027 a las 22:00, en el Palacio de los Deportes, dentro de 1001 Músicas-CaixaBank."
      },
      {
        "q": "¿Cómo llego al Palacio de los Deportes de Granada?",
        "a": "En metro, línea 1 hasta la parada Palacio Deportes. Está junto al estadio Nuevo Los Cármenes."
      }
    ]
  },
  "pablo-alboran-concert-music-festival-chiclana-de-la-frontera-1": {
    "titleEs": "Entradas Pablo Alborán Chiclana 2027: Sancti Petri, 9 julio",
    "descEs": "Pablo Alborán en el Concert Music Festival de Sancti Petri (Chiclana) el 9 de julio de 2027. Entradas, cómo llegar y hoteles de playa.",
    "introEs": "Pablo Alborán actúa en el Concert Music Festival el viernes 9 de julio de 2027 a las 22:30. El escenario se monta al aire libre en el Poblado de Sancti Petri, en Chiclana de la Frontera, con vistas al castillo sobre el islote y a pocos minutos de la playa de La Barrosa. Es un plan de verano redondo: playa por la mañana, cena en el poblado y concierto con la brisa del Atlántico. Se llega en coche o en taxi desde Chiclana; antes de ir, mira en la web del festival si ese día hay autobuses especiales. Para alojarte, Novo Sancti Petri y La Barrosa tienen hoteles de playa a un paso del recinto.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Pablo Alborán en Chiclana?",
        "a": "El viernes 9 de julio de 2027 a las 22:30, en el Concert Music Festival de Sancti Petri."
      },
      {
        "q": "¿Dónde dormir cerca del Concert Music Festival?",
        "a": "En Novo Sancti Petri o La Barrosa, con hoteles de playa a pocos minutos del recinto."
      }
    ]
  },
  "pimpinela-concert-music-festival-chiclana-de-la-frontera": {
    "titleEs": "Entradas Pimpinela Chiclana 2027: Concert Music Festival",
    "descEs": "Pimpinela en el Concert Music Festival de Sancti Petri (Chiclana) el 3 de agosto de 2027. Entradas, cómo llegar y dónde dormir.",
    "introEs": "El dúo argentino Pimpinela, los hermanos Lucía y Joaquín Galán, sube al escenario del Concert Music Festival el martes 3 de agosto de 2027 a las 22:00. El festival se celebra cada verano junto al puerto deportivo y el poblado de Sancti Petri, en Chiclana de la Frontera (Cádiz), y cada noche tiene su propio cartel. Como es entre semana, es más fácil encontrar sitio para dormir que en fin de semana: lo más cómodo son los hoteles de Novo Sancti Petri o del centro de Chiclana, a unos minutos en taxi. Si vas en coche, sal con tiempo, porque la carretera del poblado se llena antes de cada concierto.",
    "faqEs": [
      {
        "q": "¿Cuándo actúa Pimpinela en Chiclana?",
        "a": "El martes 3 de agosto de 2027 a las 22:00, en el Concert Music Festival de Sancti Petri."
      },
      {
        "q": "¿Dónde es el Concert Music Festival?",
        "a": "En el Poblado de Sancti Petri, en Chiclana de la Frontera (Cádiz), junto al puerto deportivo."
      }
    ]
  },
  "la-flamenca-xxl-concert-music-festival-chiclana-de-la-frontera": {
    "titleEs": "Entradas La Flamenca XXL Chiclana 2027: 30 de julio",
    "descEs": "La Flamenca XXL en el Concert Music Festival de Sancti Petri (Chiclana) el 30 de julio de 2027. Entradas, cómo llegar y hoteles.",
    "introEs": "La Flamenca trae su espectáculo XXL al Concert Music Festival el viernes 30 de julio de 2027 a las 20:00, antes de lo habitual en este festival, así que conviene llegar con luz. El recinto está en el Poblado de Sancti Petri, en el extremo sur de la playa de La Barrosa, en Chiclana de la Frontera. Lo más práctico es ir en taxi o en coche desde Chiclana o desde la urbanización de Novo Sancti Petri, y revisar en la web del festival si hay lanzaderas esa noche. Para dormir, La Barrosa y Novo Sancti Petri son lo más cercano; el centro de Chiclana, más económico, queda a unos 15 minutos en coche.",
    "faqEs": [
      {
        "q": "¿Cuándo es La Flamenca XXL en Chiclana?",
        "a": "El viernes 30 de julio de 2027 a las 20:00, en el Concert Music Festival de Sancti Petri."
      },
      {
        "q": "¿Cómo llego al Concert Music Festival?",
        "a": "En coche o taxi desde Chiclana o Novo Sancti Petri. Consulta en la web del festival si hay lanzaderas ese día."
      }
    ]
  },
  "samurai-el-rastro-del-amarre-madrid": {
    "titleEs": "Entradas Samuraï Madrid 2027: La Riviera, 22 de mayo",
    "descEs": "Samuraï presenta El rastro del amarre en La Riviera (Madrid) el 22 de mayo de 2027. Entradas, metro y hoteles cerca de la sala.",
    "introEs": "Samuraï lleva «El rastro del amarre» a Madrid el sábado 22 de mayo de 2027 a las 21:00, en La Riviera, la sala a orillas del Manzanares, junto al Puente de Segovia y Madrid Río. Las estaciones más cercanas son Puerta del Ángel (línea 6) y Príncipe Pío (líneas 6 y 10 y Cercanías), a unos 10 minutos a pie; desde el Palacio Real o Plaza de España también se llega andando en unos 20 minutos. El metro funciona hasta la 1:30 y después hay búhos desde Cibeles. Para dormir, Ópera, La Latina o Plaza de España están llenas de hoteles y bares y te permiten volver a pie por Madrid Río.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Samuraï en Madrid?",
        "a": "El sábado 22 de mayo de 2027 a las 21:00, en La Riviera."
      },
      {
        "q": "¿Cómo llego a La Riviera?",
        "a": "En metro hasta Puerta del Ángel (L6) o Príncipe Pío (L6, L10 y Cercanías), a unos 10 minutos andando."
      }
    ]
  },
  "jere-klein-madrid": {
    "titleEs": "Entradas Jere Klein Madrid 2027: Sala Wagon, 14 de mayo",
    "descEs": "Jere Klein en la Sala Wagon (estación de Chamartín, Madrid) el 14 de mayo de 2027. Entradas, cómo llegar y hoteles cerca.",
    "introEs": "Jere Klein, el artista urbano chileno de «Mándame tu ubi», actúa en Madrid el viernes 14 de mayo de 2027 a las 21:00, en la Sala Wagon, en la planta ático de la estación de Chamartín-Clara Campoamor. Es de las salas mejor comunicadas de la ciudad: llegas en metro (líneas 1 y 10) o en Cercanías hasta la propia estación y solo tienes que subir. El metro funciona hasta la 1:30. Para dormir, los hoteles del entorno de Chamartín y Plaza de Castilla te dejan a pocos minutos a pie; si prefieres más ambiente, el centro está a unos 15–20 minutos en la línea 10 o en Cercanías hasta Sol.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Jere Klein en Madrid?",
        "a": "El viernes 14 de mayo de 2027 a las 21:00, en la Sala Wagon."
      },
      {
        "q": "¿Dónde está la Sala Wagon?",
        "a": "En la planta ático de la estación de Chamartín-Clara Campoamor. Se llega en metro (L1 y L10) o en Cercanías."
      }
    ]
  },
  "almost-monday-thank-god-it-s-almost-monday-tour-barcelona": {
    "titleEs": "Entradas Almost Monday Barcelona 2027: Razzmatazz 2",
    "descEs": "Almost Monday en Razzmatazz 2 (Barcelona) el 18 de febrero de 2027. Entradas, metro, horario de vuelta y hoteles en el Poblenou.",
    "introEs": "Almost Monday, la banda de pop rock de San Diego, presenta su Thank God It's Almost Monday Tour en Barcelona el jueves 18 de febrero de 2027 a las 20:30, en Razzmatazz 2, con entrada por la calle Pamplona, 88, en el Poblenou. Las paradas más cercanas son Marina (metro L1) y Bogatell (L4), y también el tranvía T4 en Marina. Al ser jueves, el metro cierra a medianoche; si se alarga, hay NitBus hasta Plaça de Catalunya. Para dormir, el Poblenou, Glòries y la Vila Olímpica quedan a un paseo de la sala y cerca de la playa; el Eixample y el Barrio Gótico están a 10–15 minutos en metro.",
    "faqEs": [
      {
        "q": "¿Cuándo es el concierto de Almost Monday en Barcelona?",
        "a": "El jueves 18 de febrero de 2027 a las 20:30, en Razzmatazz 2."
      },
      {
        "q": "¿Cómo llego a Razzmatazz 2?",
        "a": "En metro hasta Marina (L1) o Bogatell (L4), o en tranvía T4 hasta Marina. La entrada es por la calle Pamplona, 88."
      }
    ]
  },
  "interstellar-live-madrid-1": {
    "titleEs": "Interstellar Live Madrid 2027: pase de las 14:15, Vistalegre",
    "descEs": "Pase de tarde de Interstellar Live en el Palacio Vistalegre (Madrid) el 6 de junio de 2027 a las 14:15. Entradas, metro y hoteles.",
    "introEs": "Interstellar Live, la música de la película de Christopher Nolan en directo, tiene un pase de tarde en Madrid el domingo 6 de junio de 2027 a las 14:15, en el Palacio Vistalegre (hay otro pase ese mismo día a las 20:05). El recinto está en Carabanchel. Se llega en metro hasta Oporto (líneas 5 y 6) o Vista Alegre (línea 5), a pocos minutos a pie, y la línea 5 te deja sin transbordo en Ópera y Callao. Al ser de día, es un plan fácil para venir y volver en el mismo día. Si te quedas a dormir, el centro (Ópera, Callao, La Latina) está a 15–20 minutos en la línea 5.",
    "faqEs": [
      {
        "q": "¿A qué hora es el pase de tarde de Interstellar Live en Madrid?",
        "a": "A las 14:15 del domingo 6 de junio de 2027, en el Palacio Vistalegre. Hay otro pase a las 20:05."
      },
      {
        "q": "¿Cómo llego al Palacio Vistalegre?",
        "a": "En metro hasta Oporto (líneas 5 y 6) o Vista Alegre (línea 5), a pocos minutos andando."
      }
    ]
  }
};

/** URL antiguas con impresiones en Google que ya no existen (slug cambiado en Ticketmaster) → ficha actual. */
export const EXTRA_REDIRECTS: Record<string, string> = {
  "/conciertos/lucho-rk-murcia": "/conciertos/lucho-rk-soge-culebra-elo-minetti-murcia",
  "/en/tickets/lucho-rk-murcia": "/en/tickets/lucho-rk-soge-culebra-elo-minetti-murcia",
};

export function eventSeoOverride(slug: string | undefined | null, lang: "es" | "en") {
  const o = slug ? EVENT_SEO_OVERRIDES[slug] : undefined;
  if (!o) return null;
  if (lang === "en") return o.introEn ? { title: o.titleEn!, description: o.descEn!, intro: o.introEn, faq: o.faqEn || [] } : null;
  return { title: o.titleEs, description: o.descEs, intro: o.introEs, faq: o.faqEs };
}
