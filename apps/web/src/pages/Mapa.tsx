import { useStore } from '@nanostores/react';
import {
  $user,
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_LABELS,
  activityService,
} from '@studate/shared';
import type { Activity, ActivityCategory, Coordenadas } from '@studate/shared';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet';

import { Field } from '../components/Field';
import { useToast } from '../context/ToastContext';
import { useForm } from '../hooks/useForm';
import { errorMessage, isAbort } from '../utils/api-error';

// Extraescolares: el mapa de OpenStreetMap con los sitios que recomienda la gente que ha ido allí en
// una cita. Cada actividad es una chincheta en forma de corazón; al pulsarla se ve su información.
// En el panel de la derecha está el botón "Recomienda un sitio" y el desplegable "Revisa tus
// actividades" para editar las mías. Con el formulario abierto, el sitio se marca con un clic en el mapa.

// Dónde se abre el mapa: el campus de Castelldefels, con el zoom de barrio
const CENTRO_INICIAL: [number, number] = [41.2756, 1.9867];
const ZOOM_INICIAL = 14;

// La chincheta de corazón. Es un divIcon: un trozo de HTML (un SVG) en vez de la imagen por defecto
// de Leaflet. Se pinta con la clase .pin-corazon, que usa el rosa de Studate (var(--rosa-boton)).
// iconAnchor es el punto del dibujo que cae justo sobre la coordenada: la punta de abajo del corazón
const PIN_CORAZON = L.divIcon({
  className: 'pin-corazon',
  html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.7-7.5-10.6A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.8C19.5 16.3 12 21 12 21z"/></svg>',
  iconSize: [34, 34],
  iconAnchor: [17, 31],
  popupAnchor: [0, -28],
});

// La chincheta provisional: marca el sitio que se acaba de elegir con un clic, antes de guardarlo.
// Es el mismo corazón, pero con la clase .nuevo (hueco y con el borde rosa) para distinguirlo
const PIN_NUEVO = L.divIcon({
  className: 'pin-corazon nuevo',
  html: PIN_CORAZON.options.html,
  iconSize: [34, 34],
  iconAnchor: [17, 31],
});

// El nombre de quien la recomienda: llega con el populate; si solo fuera el id, no se enseña
const quienRecomienda = (activity: Activity) =>
  typeof activity.creadoPor === 'string' ? undefined : activity.creadoPor.name;

// Escucha los clics en el mapa y avisa con las coordenadas del punto pulsado.
// useMapEvents es un hook de react-leaflet: solo funciona dentro de <MapContainer>, por eso es un
// componente aparte que no pinta nada (devuelve null)
function ClicEnMapa({ onClic }: { onClic: (punto: Coordenadas) => void }) {
  useMapEvents({
    click: (e) => onClic({ latitud: e.latlng.lat, longitud: e.latlng.lng }),
  });
  return null;
}

// Los campos del formulario. La categoría empieza vacía para obligar a elegir una
interface ValoresActividad extends Record<string, string> {
  nombre: string;
  ubicacion: string;
  categoria: '' | ActivityCategory;
  horario: string;
}

const VACIO: ValoresActividad = { nombre: '', ubicacion: '', categoria: '', horario: '' };

// Las mismas reglas que el Joi del backend, para avisar antes de enviar
function validarActividad(values: ValoresActividad) {
  const errores: Partial<Record<keyof ValoresActividad, string>> = {};
  if (!values.nombre.trim()) errores.nombre = 'Ponle un nombre a la actividad';
  else if (values.nombre.trim().length > 100) errores.nombre = 'Máximo 100 caracteres';
  if (!values.ubicacion.trim()) errores.ubicacion = 'Di cómo se llama el sitio';
  else if (values.ubicacion.trim().length > 100) errores.ubicacion = 'Máximo 100 caracteres';
  if (!values.categoria) errores.categoria = 'Elige una categoría';
  if (values.horario.trim().length > 200) errores.horario = 'Máximo 200 caracteres';
  return errores;
}

interface FormActividadProps {
  // La actividad que se edita, o null si se está recomendando una nueva
  editando: Activity | null;
  // El punto elegido con un clic en el mapa (null si todavía no se ha elegido)
  punto: Coordenadas | null;
  onGuardada: (activity: Activity, esNueva: boolean) => void;
  onVolver: () => void;
}

// El formulario del panel de la derecha. Sirve para las dos cosas: recomendar un sitio nuevo
// (POST /activities) y editar uno mío (PUT /activities/:id). Al editar, empieza relleno con sus datos
function FormActividad({ editando, punto, onGuardada, onVolver }: FormActividadProps) {
  const { showToast } = useToast();
  const form = useForm<ValoresActividad>(
    editando
      ? {
          nombre: editando.nombre,
          ubicacion: editando.ubicacion,
          categoria: editando.categoria,
          horario: editando.horario ?? '',
        }
      : VACIO,
    validarActividad,
  );
  const [intentado, setIntentado] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    form.touchAll();
    setIntentado(true);
    if (!form.isValid || !punto || !form.values.categoria) {
      return;
    }

    // Quién la crea no se envía nunca: la API lo sabe por el token
    const datos = {
      nombre: form.values.nombre.trim(),
      ubicacion: form.values.ubicacion.trim(),
      categoria: form.values.categoria,
      coordenadas: punto,
    };

    setSaving(true);
    setError('');
    try {
      if (editando) {
        // Editar: PUT /activities/:id. El horario se envía siempre, para poder dejarlo vacío.
        // Si no fuera mía, el backend respondería 403 y el mensaje saldría arriba del formulario
        const activity = await activityService.updateActivity(editando._id, {
          ...datos,
          horario: form.values.horario.trim(),
        });
        showToast('Cambios guardados.');
        onGuardada(activity, false);
      } else {
        // Crear: POST /activities. El horario solo si tiene algo
        const activity = await activityService.createActivity({
          ...datos,
          ...(form.values.horario.trim() ? { horario: form.values.horario.trim() } : {}),
        });
        showToast('¡Sitio recomendado! Ya sale en el mapa.');
        onGuardada(activity, true);
      }
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="pila junta" onSubmit={handleSubmit} noValidate>
      <button type="button" className="mapa-volver" onClick={onVolver}>
        ← Volver
      </button>
      <h2 className="t2">{editando ? 'Edita tu actividad' : 'Recomienda un sitio'}</h2>
      <p className="sua">
        {editando
          ? 'Cambia lo que quieras. Para moverla, haz clic en otro punto del mapa.'
          : '¿Has ido a algún sitio en una cita y te ha encantado? Compártelo.'}
      </p>

      {error && (
        <p className="aviso" role="alert">
          {error}
        </p>
      )}

      <Field label="Nombre de la actividad" htmlFor="act-nombre" error={form.errorOf('nombre')}>
        <input
          id="act-nombre"
          name="nombre"
          value={form.values.nombre}
          onChange={form.handleChange}
          onBlur={form.handleBlur}
          placeholder="Tarde de pádel"
          maxLength={100}
        />
      </Field>

      <Field label="Sitio" htmlFor="act-ubicacion" error={form.errorOf('ubicacion')}>
        <input
          id="act-ubicacion"
          name="ubicacion"
          value={form.values.ubicacion}
          onChange={form.handleChange}
          onBlur={form.handleBlur}
          placeholder="Club de Pádel Castelldefels"
          maxLength={100}
        />
      </Field>

      <Field label="Categoría" htmlFor="act-categoria" error={form.errorOf('categoria')}>
        <select
          id="act-categoria"
          name="categoria"
          value={form.values.categoria}
          onChange={form.handleChange}
          onBlur={form.handleBlur}
        >
          <option value="">Elige una</option>
          {ACTIVITY_CATEGORIES.map((categoria) => (
            <option key={categoria} value={categoria}>
              {ACTIVITY_CATEGORY_LABELS[categoria]}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Horario (opcional)" htmlFor="act-horario" error={form.errorOf('horario')}>
        <input
          id="act-horario"
          name="horario"
          value={form.values.horario}
          onChange={form.handleChange}
          onBlur={form.handleBlur}
          placeholder="Viernes a partir de las 18:00"
          maxLength={200}
        />
      </Field>

      {/* Dónde está: no se escribe, se elige con un clic en el mapa */}
      <div className={intentado && !punto ? 'campo mal' : 'campo'}>
        <span className="et">Dónde está</span>
        {punto ? (
          <span className="chip">
            📍 {punto.latitud.toFixed(5)}, {punto.longitud.toFixed(5)}
          </span>
        ) : (
          <span className="sua">Haz clic en el mapa para marcar el sitio.</span>
        )}
        {intentado && !punto && <span className="error">Marca el sitio en el mapa</span>}
      </div>

      <button type="submit" className="btn entero" disabled={saving}>
        {saving ? 'Guardando…' : 'Guardar'}
      </button>
    </form>
  );
}

// El id de quien creó una actividad, venga con el populate o solo como id
const idCreador = (activity: Activity) =>
  typeof activity.creadoPor === 'string' ? activity.creadoPor : activity.creadoPor._id;

// Qué enseña el panel de la derecha: el menú (null), el formulario para crear o el de editar una
type ModoPanel = null | { tipo: 'crear' } | { tipo: 'editar'; activity: Activity };

export function Mapa() {
  const user = useStore($user);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modo, setModo] = useState<ModoPanel>(null);
  // El punto elegido con un clic en el mapa. Solo se puede elegir con el formulario abierto
  const [punto, setPunto] = useState<Coordenadas | null>(null);
  // El mapa de Leaflet y los marcadores, para poder llevar el mapa hasta una actividad y abrir su globo
  const [mapa, setMapa] = useState<L.Map | null>(null);
  const marcadores = useRef<Record<string, L.Marker>>({});

  // Mis actividades: las que he creado yo (las únicas que puedo editar)
  const mias = activities.filter((activity) => idCreador(activity) === user?._id);

  const abrirCrear = () => {
    setModo({ tipo: 'crear' });
    setPunto(null);
  };

  // Al editar, la chincheta provisional empieza donde ya estaba la actividad
  const abrirEditar = (activity: Activity) => {
    setModo({ tipo: 'editar', activity });
    setPunto(activity.coordenadas);
  };

  // Cerrar el formulario: vuelve el menú y desaparece la chincheta provisional
  const cerrar = () => {
    setModo(null);
    setPunto(null);
  };

  // Al guardar, la lista se actualiza y el mapa lo enseña al momento, sin recargar:
  // la nueva se añade y la editada se cambia por la versión que devuelve la API
  const onGuardada = (activity: Activity, esNueva: boolean) => {
    setActivities((lista) =>
      esNueva ? [activity, ...lista] : lista.map((a) => (a._id === activity._id ? activity : a)),
    );
    cerrar();
  };

  // Llevar el mapa hasta una actividad y abrir su globo
  const irA = (activity: Activity) => {
    mapa?.flyTo([activity.coordenadas.latitud, activity.coordenadas.longitud], 16);
    marcadores.current[activity._id]?.openPopup();
  };

  // La actividad que se está editando no se pinta como corazón: en su lugar va la chincheta provisional
  const visibles =
    modo?.tipo === 'editar' ? activities.filter((a) => a._id !== modo.activity._id) : activities;

  // Al entrar se piden todas las actividades (GET /activities). Si se sale de la pantalla antes de
  // que llegue la respuesta, se cancela la petición
  useEffect(() => {
    const controller = new AbortController();

    activityService
      .getActivities(controller.signal)
      .then((lista) => {
        setActivities(lista);
        setLoading(false);
      })
      .catch((err) => {
        if (!isAbort(err)) {
          setError(errorMessage(err));
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <div className="pila">
      <div className="fila separada">
        <div className="pila junta">
          <h1 className="t1">Extraescolares</h1>
          <p className="sua">
            Sitios que recomienda la gente que ha ido allí en una cita y le ha encantado.
          </p>
        </div>
        {!loading && !error && (
          <span className="chip">
            {activities.length} {activities.length === 1 ? 'sitio' : 'sitios'}
          </span>
        )}
      </div>

      {error && (
        <p className="aviso" role="alert">
          {error}
        </p>
      )}

      <div className="mapa-zona">
        {/* Con el formulario abierto, la clase .marcando pone el cursor de cruz para marcar el sitio */}
        <section
          className={modo ? 'card mapa-card marcando' : 'card mapa-card'}
          aria-busy={loading}
          aria-label="Mapa de actividades"
        >
          <MapContainer
            center={CENTRO_INICIAL}
            zoom={ZOOM_INICIAL}
            scrollWheelZoom
            className="mapa"
            ref={setMapa}
          >
            {/* Las teselas (las imágenes del mapa) son de OpenStreetMap: hay que citarlo */}
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {visibles.map((activity) => (
              <Marker
                key={activity._id}
                position={[activity.coordenadas.latitud, activity.coordenadas.longitud]}
                icon={PIN_CORAZON}
                title={activity.nombre}
                // Se guarda cada marcador por su id, para poder abrir su globo desde "Revisa tus actividades"
                ref={(marker) => {
                  if (marker) marcadores.current[activity._id] = marker;
                  else delete marcadores.current[activity._id];
                }}
              >
                <Popup>
                  <div className="pila junta mapa-popup">
                    <span className="et">{ACTIVITY_CATEGORY_LABELS[activity.categoria]}</span>
                    <b className="t2">{activity.nombre}</b>
                    <span>{activity.ubicacion}</span>
                    {activity.horario && <span className="sua">🕒 {activity.horario}</span>}
                    {quienRecomienda(activity) && (
                      <span className="sua">Lo recomienda {quienRecomienda(activity)}</span>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Solo con el formulario abierto: el clic en el mapa elige el sitio y ahí sale la chincheta provisional */}
            {modo && <ClicEnMapa onClic={setPunto} />}
            {modo && punto && (
              <Marker
                position={[punto.latitud, punto.longitud]}
                icon={PIN_NUEVO}
                title="El sitio que vas a recomendar"
              />
            )}
          </MapContainer>
        </section>

        {/* El panel de la derecha: el menú o, si se ha abierto, el formulario de crear o de editar.
            La key vuelve a montar el formulario cada vez que se abre, para que empiece con sus datos */}
        <aside className="card rellena mapa-panel" aria-label="Tus extraescolares">
          {modo ? (
            <FormActividad
              key={modo.tipo === 'editar' ? modo.activity._id : 'nueva'}
              editando={modo.tipo === 'editar' ? modo.activity : null}
              punto={punto}
              onGuardada={onGuardada}
              onVolver={cerrar}
            />
          ) : (
            <div className="pila junta">
              <button type="button" className="btn entero" onClick={abrirCrear}>
                Recomienda un sitio
              </button>

              {/* El desplegable con mis actividades: <details> se abre y se cierra solo */}
              <details className="mapa-mias">
                <summary>
                  Revisa tus actividades <span className="chip">{mias.length}</span>
                </summary>
                {mias.length === 0 ? (
                  <p className="sua">Todavía no has recomendado ningún sitio.</p>
                ) : (
                  <ul>
                    {mias.map((activity) => (
                      <li key={activity._id}>
                        <button
                          type="button"
                          className="mapa-mia"
                          onClick={() => irA(activity)}
                          title="Ver en el mapa"
                        >
                          <b>{activity.nombre}</b>
                          <span className="sua">
                            {ACTIVITY_CATEGORY_LABELS[activity.categoria]} · {activity.ubicacion}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn2"
                          onClick={() => abrirEditar(activity)}
                        >
                          Editar
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </details>
            </div>
          )}
        </aside>
      </div>

      {!loading && !error && activities.length === 0 && (
        <p className="sua centrado">Todavía nadie ha recomendado ningún sitio.</p>
      )}
    </div>
  );
}
