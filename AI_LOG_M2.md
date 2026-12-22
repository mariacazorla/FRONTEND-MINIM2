# AI LOG — Mínimo 2: mapa de extraescolares (frontend)

## Prompt 1 — Modelo y servicio compartidos

**Prompt:**

> Ahora pasamos al frontend, que ya está en la rama feat/mapa-actividades. Empezamos por la parte compartida (packages/shared), que es la que usan la web y el móvil.
>
> 1. Vamos a crear el modelo de las actividades en models/activity.model.ts, con los mismos campos que en el backend: nombre, ubicación, categoría, coordenadas, horario, quién la ha creado, la cita y los comentarios. También ponemos la lista de categorías y lo que se envía al crear o editar una. Igual que los otros modelos, como el de report.
>
> 2. Vamos a crear el servicio services/activity.service.ts con las llamadas al backend: ver todas, ver una, crear, editar y borrar. Igual que el servicio de report, para que el token se envíe solo.
>
> Y al acabar los exportamos para que la web y el móvil los puedan usar.

**Resultado:** Se crean `activity.model.ts` (la actividad, las categorías con su nombre para enseñar y lo que se envía al crear o editar) y `activity.service.ts` (ver todas, ver una, crear, editar y borrar), y se exportan. Compila y los tests de shared siguen pasando.

## Prompt 2 — Librerías del mapa

**Prompt:**

> Antes de nada, vamos a instalar las librerías para usar OpenStreetMap en React: Leaflet y react-leaflet (la versión que va con React 19), solo en la web.

**Resultado:** Se instalan en la web `leaflet`, `react-leaflet` 5 (la que va con React 19) y los tipos de Leaflet para TypeScript. Cambian el `package.json` de la web y el `package-lock.json`, y todo sigue compilando.

## Prompt 3 — Pantalla del mapa

**Prompt:**

> Vamos a crear la página Mapa.tsx. Se entrará con un botón nuevo, "Extraescolares", en el menú del estudiante, donde están La Orla, Mis Dates y Mi perfil. Al abrirla saldrá el mapa de OpenStreetMap con todos los sitios recomendados, cada uno con una chincheta en forma de corazón con el rosa de Studate. Al pulsar una chincheta se verá su información: el nombre, el sitio, la categoría, el horario y quién la recomienda. Con el mismo diseño que el resto de la app. El panel de la derecha para crear y editar lo hacemos en el siguiente paso, de momento dejamos el hueco.

**Resultado:** Nueva página `Mapa.tsx` con el mapa centrado en Castelldefels. Cada actividad es un corazón rosa y al pulsarlo sale su información. Se añaden la ruta `/extraescolares`, el botón "Extraescolares" con un icono nuevo en el menú y los estilos en `componentes.css` con los colores del tema. A la derecha queda el hueco del panel.

## Prompt 4 — Fallo con los acentos

**Prompt:**

> Cuando hay acentos no se ven bien (en el mapa sale "Tarde de p�del").

**Fallos / solución:** El fallo no era del código, sino de las actividades de prueba: se habían creado desde el terminal de Windows, que no envió el texto en UTF-8, y la "á" llegó ya rota. Se borraron y se volvieron a crear bien, y ahora los acentos salen bien. Desde la app no pasa, porque el navegador siempre envía en UTF-8.

## Prompt 5 — Recomendar un sitio

**Prompt:**

> Ahora vamos a hacer el panel de la derecha de Extraescolares para poder recomendar un sitio. Tendrá un formulario con el nombre, el sitio, la categoría (en un desplegable) y el horario, que es opcional. Para elegir dónde está, haremos clic en el mapa: saldrá una chincheta provisional y se guardarán sus coordenadas. Al guardar, el corazón nuevo tiene que salir en el mapa sin recargar la página. Si falta algo o algo va mal, se enseña el error como en el resto de formularios de la app. Con el mismo diseño que el resto de la app.

**Resultado:** Se añade el formulario "Recomienda un sitio", hecho con el `useForm` y el `Field` que ya tenía la app y con las mismas reglas que el Joi del backend. El clic en el mapa deja un corazón hueco y guarda sus coordenadas. Al guardar, el corazón nuevo sale al momento, aparece un aviso y el formulario se vacía. Si la API da error, se enseña arriba del formulario.

## Prompt 6 — Botón para recomendar y "Revisa tus actividades"

**Prompt:**

> Vale, vamos a cambiar el panel de la derecha de Extraescolares, porque no queremos que el formulario esté ahí todo el rato. En su lugar pondremos un botón de "Recomienda un sitio", y al pulsarlo ya se abre el formulario, con una opción para volver atrás.
>
> Debajo pondremos un desplegable de "Revisa tus actividades" donde salgan solo las que has recomendado tú, cada una con un botón de "Editar". Al darle se abre el mismo formulario pero ya relleno con sus datos, y cuando guardas se llama a la función de editar del servicio (updateActivity), que hace el PUT /activities/:id al backend, y el cambio se ve también en el mapa. Como el backend solo deja editar al que la ha creado, si da error se enseña en el formulario. Y si pulsas en una de tus actividades, el mapa te lleva hasta ella.
>
> Ah, y ahora mismo cada vez que pulsas en el mapa te pone un corazón, y eso no lo queremos. Solo se tiene que poder marcar un sitio cuando le has dado a "Recomienda un sitio" o a "Editar", y si cierras el formulario, el corazón ese desaparece.

**Resultado:** Ahora el panel enseña el botón "Recomienda un sitio" y el desplegable con tus actividades. El mismo formulario sirve para crear (POST) y para editar (PUT `/activities/:id`) y tiene "← Volver". Al pulsar una de tus actividades, el mapa va hasta ella y abre su información. Solo se puede marcar un sitio con el formulario abierto, y al editar el corazón hueco empieza donde estaba la actividad.
