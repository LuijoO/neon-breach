// UMBRAL 70 — Narrative dialogue bank with speaker-specific Hades portraits ('kael' | 'vespera' | 'boss')

export const PORTRAIT_SRC = {
  kael: 'assets/kael_portrait.jpg',
  vespera: 'assets/vespera_portrait.jpg',
  boss: 'assets/boss_portrait.jpg',
};

export const DIALOGUE = {
  sanctuary: {
    firstRun: {
      speaker: 'VESPERA // ECO #07',
      portrait: 'vespera',
      text: 'Despierta, Kael. Tu mente apenas roza el 15% y las ruinas allá fuera no esperan. Canaliza tu magia y avanza hacia la Cúpula.',
    },
    afterDefeat: [
      {
        speaker: 'VESPERA // ECO #07',
        portrait: 'vespera',
        text: 'Otra caída, otra grieta en la estática. Tus sinapsis aprenden de cada herida... respira y vuelve a doblar la realidad.',
      },
      {
        speaker: 'KAEL VANCE',
        portrait: 'kael',
        text: 'Morir duele menos la segunda vez... o eso me repito. Vamos a grabar un par de sellos y volver ahí abajo.',
      },
    ],
    afterVictory: {
      speaker: 'VESPERA // ECO #07',
      portrait: 'vespera',
      text: 'Volviste entero y ardiendo en oro astral. Hasta tu hermana sintió ese pulso dentro de la cámara de estasis.',
    },
  },
  sectors: {
    1: {
      speaker: 'KAEL VANCE',
      portrait: 'kael',
      text: 'Suburbios de Ceniza... chatarra humeante y ecos hambrientos. Hogar, dulce hogar.',
    },
    2: {
      speaker: 'KAEL VANCE',
      portrait: 'kael',
      text: 'El Metro Sináptico canta dentro de mi cráneo. Aquí hasta el óxido recuerda cómo matar.',
    },
    3: {
      speaker: 'KAEL VANCE',
      portrait: 'kael',
      text: 'La Aguja del Cisma está a un suspiro. Si el aire arde, que sea por mis runas.',
    },
    endless: {
      speaker: 'KAEL VANCE',
      portrait: 'kael',
      text: 'Más allá del Cisma la realidad ya no tiene reglas. Perfecto: yo tampoco.',
    },
  },
  potentialMilestones: {
    30: {
      speaker: 'KAEL VANCE',
      portrait: 'kael',
      text: 'Treinta por ciento... Ya escucho el chasquido de sus ataques antes de que se muevan.',
    },
    50: {
      speaker: 'KAEL VANCE',
      portrait: 'kael',
      text: 'Cincuenta por ciento. Qué curioso... la gravedad se vuelve opcional cuando la miras de frente.',
    },
    70: {
      speaker: 'KAEL VANCE // ASCENDIDO',
      portrait: 'kael',
      text: 'Setenta por ciento. Silencio absoluto en la tormenta. Ahora mando yo.',
    },
  },
  bossIntros: {
    warden: {
      speaker: 'VEX-04, EL RECOLECTOR',
      portrait: 'boss',
      text: '«Tus sinapsis harán ruido bonito al apagarse.» — Kael: "Llegas tarde, hojalata; mi señal ya aprendió a morder."',
    },
    hydra: {
      speaker: 'LIRA, TEJEDORA DE RED',
      portrait: 'boss',
      text: '«Nadie desconecta el último sueño de la ciudad.» — Kael: "Mala suerte. Hoy vine con el volumen al máximo."',
    },
    overmind: {
      speaker: 'ARCONTE SOLIS, EL FALLIDO',
      portrait: 'boss',
      text: '«Yo abrí el abismo; ese 70% partirá tu cráneo.» — Kael: "Entonces cerraré esto antes de que mi cuerpo se entere."',
    },
  },
};
