[English](README.md) | **Español**

# RackSense · Web

App web para monitorear los racks en tiempo real y administrarlos: estado de cada rack, inclinación, impactos, alarmas, controles del nodo y un modelo 3D de cada rack. Habla directamente con la API de ThingsBoard Cloud; no tiene un backend propio. La interfaz está en español.

Hecha con React 19, Vite, TypeScript, TanStack Query y Table, React Hook Form + Zod, Tailwind + shadcn, Recharts y three.js (React Three Fiber).

## Funciones

- **Inicio de sesión** con una cuenta de ThingsBoard.
- **Dashboard:** conteo de racks por estado, más alarmas sin reconocer, impactos de las últimas 24 h, nodos en línea y racks fuera de operación; una lista de lo que requiere atención; las últimas lecturas de credenciales de todos los racks; una card por rack (o una tabla) con su inclinación, minigráfica de la última hora, estado de servicio, cambio pendiente y temperatura/humedad; inclinación actual por rack y alarmas por día de los últimos 7 días; alarmas recientes; y salud de los nodos (señal, firmware, calibración, rack).
- **Racks:** tabla con búsqueda y filtros, y un formulario para crear y editar racks (nombre, ubicación y UID del tag RFID).
- **Detalle del rack:**
  - modelo 3D que se inclina según la inclinación reportada y se balancea después de un impacto;
  - estado actual, inclinación, vibración y señal;
  - gráficas de inclinación, vibración e impactos de la última 1 h, 6 h, 24 h o 7 días;
  - estado de servicio, con un diálogo para pedir un cambio y una cuenta regresiva mientras el nodo espera la credencial;
  - controles del nodo: activar o desactivar el buzzer, silenciar la alarma, calibrar y asignar el tag del rack;
  - umbrales editables, validados con los mismos límites que acepta el firmware;
  - alarmas del rack;
  - lecturas de credenciales RFID y cambios de estado de servicio de los últimos 30 días, con el nombre del operador y un acceso directo para registrar una credencial desconocida.
- **Editor del modelo 3D:** niveles, postes, medidas, posición del sensor, carga y colores. El modelo se guarda en el atributo `model_config` del rack.
- **Dispositivos:** lista de nodos con conexión, rack asignado, MAC, IP, firmware y última actividad.
- **Alarmas:** tabla con filtros por estado, severidad, rack y fechas; reconocer y borrar una o varias a la vez. Aparece un aviso cuando llega una alarma nueva.
- **Operadores:** nombre, UID de la credencial y fecha de alta de cada operador; agregar, renombrar y quitar. La lista se envía a todos los nodos, y la página muestra los nodos que no tienen la actual, con un botón para sincronizarlos.
- **Exportar a Excel:** las alarmas (todas las páginas que cumplen los filtros) y la actividad RFID de un rack, en `.xlsx` con fechas reales y la fila de encabezados fija.
- Tema claro y oscuro.

## Cómo funciona

- **API:** un cliente de Axios agrega el JWT a cada petición. Ante un 401 renueva el token una vez y reintenta; si falla, vuelve al inicio de sesión. Los tokens se guardan en `localStorage`.
- **Nodos sin conexión:** un nodo cuenta como sin conexión cuando ThingsBoard lo reporta inactivo o cuando su último estado tiene más de 20 segundos (publica cada 5 s). Las vistas en vivo lo revisan cada 5 segundos mientras el WebSocket está conectado, así que un nodo desconectado aparece sin conexión en unos 20 segundos.
- **Operadores:** cada nodo guarda la lista dos veces: `operators` (server attribute, con los nombres; nunca llega al nodo) y `operator_uids` (shared attribute, solo los UIDs, que el nodo valida sin conexión). Una lista vacía se guarda como valor vacío, porque el nodo ignora los atributos borrados y se quedaría con las credenciales guardadas. La lista se limita a 10 operadores.
- **Tiempo real:** un solo WebSocket con ThingsBoard atiende todas las suscripciones en vivo (telemetría, atributos y alarmas). Se reconecta con backoff exponencial y se cierra cuando no queda ninguna suscripción. Mientras está conectado, las consultas se vuelven a pedir cada 5 minutos por seguridad; sin él, cada 30 segundos.
- **Racks y nodos:** un rack se vincula con el nodo cuyo `rack_uid` coincide con el `rfid_uid` del rack. Los nodos sin rack aparecen en la card de salud de los nodos del dashboard para poder asignarlos.
- **Comandos al nodo:** se envían como RPC de dos vías. Los que tardan (cambio de estado, calibración, asignación de tag) responden de inmediato; la app sigue el resultado a través de los atributos del nodo por el WebSocket.

## Primeros pasos

Requiere [Bun](https://bun.sh).

```bash
cp .env.template .env
bun install
bun run dev
```

| Variable | Descripción |
| --- | --- |
| `VITE_TB_API_URL` | URL de ThingsBoard (por defecto `https://thingsboard.cloud`) |

## Scripts

| Script | Descripción |
| --- | --- |
| `bun run dev` | Servidor de desarrollo |
| `bun run build` | Revisión de tipos y build de producción en `dist/` |
| `bun run preview` | Sirve el build en local |
| `bun run lint` | Lint con oxlint |
| `bun run test` | Tests unitarios con Vitest |

## Estructura

```
src/
├── app/           # una carpeta por funcionalidad (auth, dashboard, racks, devices, alarms, operators)
│   └── <feature>/ # actions/, api/, components/, hooks/, interfaces/, schemas/
├── components/    # componentes compartidos; ui/ contiene los de shadcn
├── interfaces/    # tipos compartidos
├── layouts/       # layout de la app con la barra lateral
├── lib/           # lógica compartida (estado del rack, estados de servicio, utilidades)
├── router/        # rutas
└── services/api/  # cliente REST de ThingsBoard, sesión y WebSocket
test/              # refleja la estructura de src/
```

Cada funcionalidad separa su código en `api/` (llamadas HTTP), `actions/` (convierten las respuestas a los modelos de la app), `hooks/` (TanStack Query) y `components/`.

## Docker

La imagen ejecuta los tests, compila la app y la sirve con nginx.

```bash
docker build -t racksense-web .
docker run --rm -p 8080:80 racksense-web
```

La app queda disponible en http://localhost:8080.

- Otra instancia de ThingsBoard: `docker build --build-arg VITE_TB_API_URL=https://mi-thingsboard.com -t racksense-web .`
- El puerto se toma de la variable `PORT` (por defecto `80`): `docker run --rm -e PORT=3000 -p 3000:3000 racksense-web`

## Despliegue

**Render con Docker:** New → Web Service → este repositorio, Root Directory `web`, Runtime Docker. Opcionalmente, agregar `VITE_TB_API_URL` como variable de entorno. Cada push a `main` vuelve a desplegar.

**Render como Static Site (sin Docker):** Root Directory `web`, Build Command `bun install && bun run build`, Publish Directory `dist`, y una regla de Rewrite `/*` → `/index.html` para que funcione recargar rutas como `/racks/123`.

Los pull requests que modifican `web/` ejecutan lint, tests y build en GitHub Actions.
