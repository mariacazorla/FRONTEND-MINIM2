import type { Activity, CreateActivity, UpdateActivity } from '../models';
import { request } from './http';

interface ActivityResponse {
  activity: Activity;
}

interface ActivityListResponse {
  activities: Activity[];
}

// Las actividades del mapa (/activities). Verlas y crearlas lo puede hacer cualquier usuario con
// sesión; editar, solo quien la creó (403 si no); borrar, solo el admin (403 a los demás).
// request() pone el token en cada llamada y renueva la sesión si ha caducado
export const activityService = {
  /** GET /activities: todas, para pintar los marcadores en el mapa (sin paginar) */
  getActivities: (signal?: AbortSignal) =>
    request<ActivityListResponse>('/activities', { signal }).then((res) => res.activities),

  /** GET /activities/:id: una entera, con quien la creó y los comentarios */
  getActivity: (id: string, signal?: AbortSignal) =>
    request<ActivityResponse>(`/activities/${id}`, { signal }).then((res) => res.activity),

  /** POST /activities: recomendar un sitio */
  createActivity: (payload: CreateActivity) =>
    request<ActivityResponse>('/activities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }).then((res) => res.activity),

  /** PUT /activities/:id: editar una actividad propia; se envía solo lo que cambia */
  updateActivity: (id: string, payload: UpdateActivity) =>
    request<ActivityResponse>(`/activities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }).then((res) => res.activity),

  /** DELETE /activities/:id: borrarla para siempre (solo admin) */
  deleteActivity: (id: string) => request<void>(`/activities/${id}`, { method: 'DELETE' }),
};
