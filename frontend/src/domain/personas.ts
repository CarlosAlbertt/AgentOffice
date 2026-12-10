// Look and personality of each department's mascot (its badge in the panels). Colours come from
// the backend catalogue; everything else is art direction and lives here, keyed by department id.

export type Ears = 'pods' | 'antenna' | 'antenna1' | 'bunny' | 'cat' | 'dish' | 'headset'
export type Hat = 'none' | 'hardhat' | 'beanie'
export type Prop = 'none' | 'baton' | 'lens' | 'wrench' | 'clipboard' | 'envelope' | 'pencil' | 'key'
export type Icon = 'star' | 'search' | 'code' | 'shield' | 'chat' | 'mail' | 'pen' | 'loop'
export type EyeShape = 'round' | 'wide' | 'happy' | 'focus' | 'heart' | 'star' | 'x' | 'dizzy'
export type MouthShape = 'smile' | 'grin' | 'o' | 'flat' | 'wavy' | 'talk' | 'cat'
export type Quirk = 'conduct' | 'peek' | 'tap' | 'check' | 'wave' | 'chat' | 'write' | 'bounce'

export interface Persona {
  eye: string
  ears: Ears
  hat: Hat
  prop: Prop
  icon: Icon
  eyes: EyeShape
  mouth: MouthShape
  quirk: Quirk
  /** 1..5: how fast and bouncy it moves. */
  energy: number
  /** 1..5: how much it looks around. */
  curiosity: number
  /** 1..5: how upright it stands. */
  formality: number
  trait: string
  phrase: string
  gesture: string
}

export const PERSONAS: Record<string, Persona> = {
  dir: {
    eye: '#d2c6ff', ears: 'pods', hat: 'none', prop: 'baton', icon: 'star', eyes: 'round', mouth: 'smile', quirk: 'conduct',
    energy: 3, curiosity: 3, formality: 5,
    trait: 'Calma y orden. Nunca corre, pero todo el mundo sabe qué tiene que hacer.',
    phrase: 'Cada uno a lo suyo, yo coordino.', gesture: 'Dirige con la batuta',
  },
  rrhh: {
    eye: '#b4dcff', ears: 'antenna', hat: 'none', prop: 'lens', icon: 'search', eyes: 'wide', mouth: 'o', quirk: 'peek',
    energy: 4, curiosity: 5, formality: 2,
    trait: 'Paciencia de mentor: siempre tiene una guía a mano para el recién llegado.',
    phrase: '¿Te enseño cómo se hace?', gesture: 'Se asoma con la lupa hacia ti',
  },
  dev: {
    eye: '#bdf7cf', ears: 'pods', hat: 'hardhat', prop: 'wrench', icon: 'code', eyes: 'round', mouth: 'grin', quirk: 'tap',
    energy: 4, curiosity: 3, formality: 2,
    trait: 'Manos a la obra. Si algo se rompe, ya tiene la llave en la mano.',
    phrase: 'Dame cinco minutos y compila.', gesture: 'Golpea la llave contra la palma',
  },
  leg: {
    eye: '#ffc9cc', ears: 'bunny', hat: 'none', prop: 'clipboard', icon: 'shield', eyes: 'round', mouth: 'flat', quirk: 'check',
    energy: 2, curiosity: 4, formality: 5,
    trait: 'Exigencia y detalle. Las orejas se le ponen de punta ante una cláusula dudosa.',
    phrase: 'Esto no se firma sin revisar.', gesture: 'Repasa la lista y asiente',
  },
  sis: {
    eye: '#aef3f5', ears: 'headset', hat: 'none', prop: 'none', icon: 'chat', eyes: 'happy', mouth: 'grin', quirk: 'wave',
    energy: 5, curiosity: 3, formality: 3,
    trait: 'Amabilidad pura: saluda a todo el que pasa por delante.',
    phrase: '¡Hola! ¿En qué te ayudo?', gesture: 'Te saluda con la mano',
  },
  ven: {
    eye: '#ffc8e4', ears: 'dish', hat: 'none', prop: 'envelope', icon: 'mail', eyes: 'round', mouth: 'smile', quirk: 'chat',
    energy: 4, curiosity: 4, formality: 3,
    trait: 'Siempre conectado y con un cliente pendiente de respuesta.',
    phrase: 'Te dejo un borrador, ¿lo envío?', gesture: 'Habla sin parar mientras gira la antena',
  },
  mkt: {
    eye: '#ffd8bb', ears: 'cat', hat: 'beanie', prop: 'pencil', icon: 'pen', eyes: 'round', mouth: 'cat', quirk: 'write',
    energy: 2, curiosity: 4, formality: 4,
    trait: 'Calma creativa. Escribe en el aire mientras piensa.',
    phrase: 'Déjame que lo deje bonito para la campaña.', gesture: 'Garabatea con el lápiz',
  },
  fin: {
    eye: '#fff3b0', ears: 'antenna1', hat: 'none', prop: 'key', icon: 'loop', eyes: 'happy', mouth: 'grin', quirk: 'bounce',
    energy: 5, curiosity: 2, formality: 2,
    trait: 'Cuadra cada céntimo y lleva la llave de la caja fuerte a la espalda.',
    phrase: '¿Cuánto nos cuesta cada ejecución?', gesture: 'Da saltitos al ritmo de la llave',
  },
}

/** A department the art team has not designed yet still gets a decent, neutral mascot. */
export const FALLBACK_PERSONA: Persona = {
  eye: '#e5e7eb', ears: 'pods', hat: 'none', prop: 'none', icon: 'star', eyes: 'round', mouth: 'smile', quirk: 'wave',
  energy: 3, curiosity: 3, formality: 3,
  trait: 'Recién llegado a la oficina.', phrase: '¡Hola!', gesture: 'Saluda',
}

export const personaFor = (departmentId: string): Persona => PERSONAS[departmentId] ?? FALLBACK_PERSONA

export const ICON_PATH: Record<Icon, string> = {
  star: 'M12 2l3 7 7 .7-5.3 4.8 1.6 7.2L12 18l-6.3 3.7 1.6-7.2L2 9.7 9 9z',
  search: 'M16 10a6 6 0 1 1-12 0a6 6 0 1 1 12 0M15 15l6 6',
  code: 'M8 6l-6 6 6 6M16 6l6 6-6 6',
  shield: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',
  chat: 'M4 4h16v12H9l-5 4z',
  mail: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 7l10 7 10-7',
  pen: 'M4 20l1-5L16 4l4 4L9 19z',
  loop: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 12a8 8 0 0 1-14 5.3L4 15M20 3v6h-6M4 21v-6h6',
}
