// Una actividad del mapa: un sitio que recomienda alguien que ha ido allí en una cita y le ha gustado.
// Cualquier usuario puede añadir una, y cada una sale como un marcador en el mapa de OpenStreetMap.
// Refleja el modelo Activity del backend

// Los tipos de actividad. Se guardan sin espacios; para enseñarlos se usa ACTIVITY_CATEGORY_LABELS
export type ActivityCategory =
  'deporte' | 'musica' | 'bar_restaurante' | 'paseo' | 'cultura' | 'otro';

// La lista de categorías, en el orden en que salen en los filtros y en el formulario
export const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  'deporte',
  'musica',
  'bar_restaurante',
  'paseo',
  'cultura',
  'otro',
];

export const ACTIVITY_CATEGORY_LABELS: Record<ActivityCategory, string> = {
  deporte: 'Deporte',
  musica: 'Música',
  bar_restaurante: 'Bar / restaurante',
  paseo: 'Paseo',
  cultura: 'Cultura',
  otro: 'Otro',
};

// Dónde está el sitio, para poner el marcador en el mapa
export interface Coordenadas {
  // De -90 a 90
  latitud: number;
  // De -180 a 180
  longitud: number;
}

// Quien crea la actividad o escribe un comentario. La API lo manda con su nombre y su foto (populate)
export interface ActivityUser {
  _id: string;
  name: string;
  photo?: string;
}

// Un comentario de un usuario sobre la actividad
export interface Comentario {
  _id: string;
  // Llega con su nombre en el detalle; si no, es solo el id
  usuario: ActivityUser | string;
  texto: string;
  fecha: string;
}

export interface Activity {
  _id: string;
  nombre: string;
  // El nombre del sitio
  ubicacion: string;
  categoria: ActivityCategory;
  coordenadas: Coordenadas;
  horario?: string;
  // Quien la recomienda: con su nombre si viene del populate, o solo el id
  creadoPor: ActivityUser | string;
  // Id del Date en el que fueron a ese sitio
  cita?: string;
  comentarios: Comentario[];
  createdAt: string;
  updatedAt?: string;
}

// Lo que se envía al crear una actividad. Quién la crea lo sabe la API por el token,
// y los comentarios van aparte
export interface CreateActivity {
  nombre: string;
  ubicacion: string;
  categoria: ActivityCategory;
  coordenadas: Coordenadas;
  horario?: string;
  cita?: string;
}

// Al editar se envía solo lo que cambia (solo puede editarla quien la creó)
export type UpdateActivity = Partial<CreateActivity>;
