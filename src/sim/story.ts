/** Ecos: se activan al llegar a esa altura del camino (z baja hacia el norte). */
export interface Echo { z: number; who: string; text: string }
export const ECHOES: Echo[] = [
  { z: 278, who: 'Dren', text: 'El mar no hace ruido. Hasta las olas esperan que vuelva el calor.' },
  { z: 236, who: 'La Llama', text: 'Camina, vidriero. Mientras yo arda, tú recuerdas quién eres.' },
  { z: 212, who: 'La Llama', text: 'Este bosque ardió la noche en que el Gran Horno se apagó.' },
  { z: 165, who: 'Mira, un eco', text: 'Dren, ¿por qué llevas el martillo? El Horno no se repara con eso.' },
  { z: 122, who: 'Dren', text: 'Era su voz. Pero yo no estaba allí… ¿o sí?' },
  { z: 80, who: 'La Llama', text: 'Oriel. Tú soplaste cada ventana de esta ciudad.' },
  { z: 28, who: 'Mira, un eco', text: 'El fuego pide un recuerdo por cada noche de calor. Ya no queda nadie que recuerde.' },
  { z: -30, who: 'Dren', text: 'El camino baja. Algo respira en el Horno Menor.' },
  { z: -85, who: 'La Llama', text: 'Las venas del mundo. Antes corría vidrio líquido por aquí.' },
  { z: -150, who: 'Dren', text: 'Tengo quemaduras en las dos manos. ¿Quién me hizo la izquierda?' },
  { z: -214, who: 'La Llama', text: 'Ella guarda la puerta. Es todo lo que el Horno desechó.' },
];
/** Vidrieras del comienzo. No cuentan quién apagó el Horno: eso se descubre al final. */
export const INTRO: { title: string; text: string; time: number }[] = [
  { title: 'El calor', text: 'Durante siglos, el Gran Horno dio calor al mundo entero.', time: 7 },
  { title: 'El precio', text: 'Se pagaba con sal. Cuando la sal se acabó, el fuego pidió recuerdos: una canción, un apodo, cada noche algo más.', time: 10 },
  { title: 'La noche', text: 'Hasta que una noche el Horno se apagó. Llegó el frío, y nadie sabe quién lo hizo.', time: 9 },
  { title: 'El vidriero', text: 'Dren Askar, maestro vidriero, no recuerda aquella noche. En su brazo de vidrio negro arde la última llama. Y la Llama le habla.', time: 11 },
  { title: 'El camino', text: 'Le pide que la lleve al Gran Horno para encenderlo de nuevo. La Madre Escoria guarda la puerta. Y cada vez que la llama crezca, Dren olvidará algo.', time: 12 },
];
export const LOST = ['', 'La llama crece. Olvidaste el sabor de la sal.', 'La llama crece. Olvidaste el rostro de tu madre.'];
export const MEMORIES: [string, string][] = [
  ['El primer soplo', 'Mira tenía seis años cuando hizo su primera botella. Salió torcida. Dren todavía la llevaba en el delantal.'],
  ['La sal', 'La costa pagaba el calor con sal. Cuando la sal se acabó, el Horno pidió otra cosa.'],
  ['El precio', 'Primero fueron recuerdos pequeños: una canción, un apodo. Nadie protestó por una canción.'],
  ['Las puertas', 'Los maestros cerraron el Horno por dentro. Dren tenía la única copia de la llave.'],
  ['La escoria', 'Lo que el fuego no quería caía a las venas. Allí abajo, aquello aprendió a tener hambre.'],
  ['La discusión', '«Si lo apagas, morimos de frío», dijo Mira. «Si no, morimos sin saber quiénes somos», dijo él.'],
  ['El brazo', 'El vidrio negro no fue un castigo. Dren metió la mano en el Horno para sacar algo.'],
  ['La mano izquierda', 'Alguien intentó sujetarlo. Sus dedos quedaron marcados en la quemadura.'],
];
export const ENDING = [
  'Madre Escoria se quiebra en mil colores.',
  'En el centro del Horno Menor hay un martillo. Tiene tu nombre grabado.',
  '«Ahora lo recuerdas», dice la Llama. «No vine a ayudarte a encenderlo. Vine a que no volvieras a apagarlo.»',
  'Fuiste tú, Dren.',
];
