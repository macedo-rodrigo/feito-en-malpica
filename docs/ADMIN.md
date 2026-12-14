# El panel de administración

Una zona privada en `/admin` para dar de alta artesanos y cambiar los textos,
con las pantallas del propio sitio. Quien edita entra con un correo y una
contraseña; no hace falta tener cuenta de GitHub ni saber nada de código.

## Cómo funciona

No hay base de datos. Al guardar, el panel escribe un cambio en el
repositorio de GitHub y el servidor reconstruye el sitio a partir de él. **El
cambio tarda uno o dos minutos en verse publicado**, y el panel lo avisa al
guardar.

Las páginas públicas siguen siendo ficheros estáticos, igual de rápidas. Solo
las cuatro pantallas de `/admin` necesitan servidor, y Netlify las cubre en el
plan gratuito.

---

## Ponerlo en marcha

Hacen falta cuatro variables en el servidor. Hay dos maneras de ponerlas.

### La rápida: rellenar un fichero y subirlo de una vez

```bash
cp .env.example .env          # y lo rellenas
npx netlify env:import .env   # las sube todas a Netlify
```

**El `.env` no se sube nunca al repositorio** y está ignorado por git a
propósito: lleva dentro el token de GitHub, que es la llave de escritura, y
este repositorio es público. El comando de arriba las manda a Netlify
directamente desde tu ordenador, sin pasar por GitHub.

Si prefieres hacerlo a mano, en Netlify están en
**Site configuration → Environment variables**.

### 1. Las cuentas

Una línea por persona. Genera cada una con:

```bash
npm run admin:password -- correo@ejemplo.com
```

Te pedirá la contraseña y te la hará repetir. **No se escribe en pantalla ni
se pasa como argumento**, para que no quede en el historial de la terminal.

Mínimo 6 caracteres, y el comando avisa si es corta.

**Por qué avisa:** no hay bloqueo tras varios intentos fallidos, así que la
longitud es la única defensa. Hay una pausa de 600 ms por intento, pero eso
no frena a quien lance intentos en paralelo, que es como se hace. Una
contraseña de seis letras minúsculas se agota en minutos.

Si puedes, tres o cuatro palabras sueltas (`peirao-lonxa-vimbio`) cuestan lo
mismo de escribir y muchísimo más de adivinar. Y **no uses el nombre del
sitio**: es lo primero que probaría cualquiera.

Imprime una línea con el correo y la contraseña cifrada. Todas juntas van en
`ADMIN_USERS`, **separadas por punto y coma y en una sola línea**, para que
se puedan pegar también en el panel web de Netlify sin que se rompan:

```
ADMIN_USERS="rodrigo@ejemplo.com a1b2c3:d4e5f6...;dario@ejemplo.com 9z8y7x:6w5v4u..."
```

Cada quien tiene **su propia contraseña**: no hay que compartir ninguna, y si
alguien deja el proyecto se borra su línea sin tocar la de los demás. Además,
el commit que genera cada guardado dice quién lo hizo.

La contraseña en claro no se guarda en ningún sitio. Si se pierde, se genera
otra línea y se sustituye.

### 2. El secreto de las sesiones

| Variable | Qué es |
| --- | --- |
| `SESSION_SECRET` | Con lo que se firman las sesiones. Lo imprime el mismo comando. Cambiarlo cierra todas las sesiones abiertas. |

### 3. El acceso al repositorio

El panel necesita permiso para escribir en el repositorio. Se hace con un
token:

1. En GitHub: *Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token*.
2. **Repository access**: solo este repositorio.
3. **Permissions → Contents: Read and write**. Nada más.
4. Ponle una caducidad y apúntala en algún sitio: cuando venza, el panel deja
   de guardar y hay que generar otro.

| Variable | Valor |
| --- | --- |
| `GITHUB_TOKEN` | El token que acabas de generar |
| `GITHUB_REPO` | `macedo-rodrigo/feito-en-malpica` |
| `GITHUB_BRANCH` | La rama en la que guarda el panel. En Netlify tiene **un valor por contexto**: `main` en *Production* y `dev` en *Branch deploys* y *Deploy Previews*. Ver [El entorno de pruebas](#el-entorno-de-pruebas-dev). Sin ella, `main`. |

Este token es la llave del repositorio: quien lo tenga puede cambiar el sitio.
Vive solo en las variables del servidor y nunca llega al navegador.

### 4. Probar

Entra en `/admin`. Si falta algo, la página de entrada dirá **qué** variable
falta en vez de dar un error.

---

## Probarlo en esta máquina

Copia la plantilla y rellénala:

```bash
cp .env.example .env
```

```bash
npm run dev
```

Y abre `http://localhost:4321/admin/`. Todo funciona igual, salvo que
**guardar escribe en el repositorio de verdad**: si no quieres eso, no pongas
un token válido y te quedarás en la pantalla de error al guardar.

---

## El entorno de pruebas (`dev`)

Hay dos webs, cada una construida desde su rama:

| | Rama | Dirección | Su panel guarda en |
| --- | --- | --- | --- |
| Producción | `main` | https://feitoenmalpica.netlify.app | `main` |
| Pruebas | `dev` | https://dev--feitoenmalpica.netlify.app | `dev` |

Cada push a una de las dos ramas reconstruye su web en un par de minutos.
**Las construcciones de pruebas no gastan créditos de Netlify**; cada
publicación en producción gasta 15, de los 300 al mes del plan gratuito.

Lo que impide que el panel de pruebas toque la web real es `GITHUB_BRANCH`,
que en Netlify vale `main` en el contexto *Production* y `dev` en *Branch
deploys* y *Deploy Previews*. **Si alguien la borra o la vuelve a crear para
todos los contextos a la vez, el panel de pruebas guardaría en `main`**, y
cada prueba saldría publicada. Se comprueba con:

```bash
npx netlify env:get GITHUB_BRANCH --context production      # main
npx netlify env:get GITHUB_BRANCH --context branch-deploy   # dev
```

`env:import .env` no la toca mientras siga comentada en el `.env`.

### El flujo

1. **Antes de empezar, traer lo que han guardado los artesanos**, que
   siempre entra por `main`:

   ```bash
   git switch dev
   git pull
   git merge origin/main
   ```

2. Trabajar y empujar a `dev`. Probarlo en https://dev--feitoenmalpica.netlify.app.
3. Cuando funciona allí, abrir un pull request de `dev` a `main` y fusionarlo.
   Eso es lo que publica.

### Las dos reglas

**El contenido va siempre de `main` a `dev`, nunca al revés.** Las fichas las
escriben los artesanos en producción. Una ficha de prueba creada desde el
panel de `dev` vive en la rama `dev`, y si viaja a `main` al fusionar, aparece
en la web real.

Así que **en el pull request, la pestaña *Files changed* no debe tener nada
bajo `src/content/`.** Si lo tiene, son pruebas: antes de fusionar, devuelve
el contenido de `dev` al de producción:

```bash
git switch dev
git fetch origin
git restore --source=origin/main --staged --worktree src/content
git commit -m "Devolver el contenido al de producción"
git push
```

`restore` y no `checkout`: `checkout` dejaría en su sitio las fichas que solo
existen en `dev`, que son justo las de prueba.

**Esto lo vigila una comprobación automática**,
[`contenido-intacto.yml`](../.github/workflows/contenido-intacto.yml). En
cada pull request a `main` aparece *No toca src/content*: verde si no cambia
ninguna ficha, roja si cambia alguna, con la lista de ficheros y el comando de
arriba en el resumen.

Si un cambio de código obliga de verdad a tocar las fichas (un campo del
esquema que cambia de nombre, por ejemplo), se pone la etiqueta
**`toca-contenido`** al pull request. La comprobación pasa entonces con un
aviso por fichero, para revisarlos uno a uno.

Es una marca roja, no un candado: el botón de fusionar sigue funcionando. No
se puede hacer obligatoria con una protección de rama, porque el panel guarda
haciendo commit directamente en `main` y esa protección le impediría guardar.

**El panel de pruebas usa las mismas cuentas y contraseñas.** A los
artesanos solo se les da la dirección de producción.

---

## Qué puede hacer quien entra

| Pantalla | Qué hace |
| --- | --- |
| **Panel** | La lista de artesanos, con botón para añadir otro. |
| **Ficha** | Nombre, taller, oficio, resumen, texto largo, foto de perfil, contacto, dirección y las piezas con sus fotos y precio. |

Las fotos se suben desde el formulario y se guardan en la carpeta del
artesano. Deja el precio vacío y en la web pondrá «Consultar».

### Qué es obligatorio

Solo lo que deja la ficha coja si falta:

- Nombre, oficio y resumen corto.
- Foto de perfil, y la descripción de esa foto.
- **Una** forma de contacto: correo, teléfono o WhatsApp. Cualquiera vale.
- Al menos una pieza, con foto, título y la descripción de la foto.

Todo lo demás —nombre del taller, texto largo, dirección, cómo llegar, mapa,
web, Instagram, descripción de cada pieza, precio— se puede dejar vacío, y
entonces no aparece en la web. No queda un hueco ni un botón roto.

Las descripciones de las fotos no son opcionales porque son lo que lee en voz
alta un lector de pantalla. Un `alt` vacío deja la foto muda.

### Las fotos

Cada pieza admite **hasta tres fotos**: la primera es la que la representa en
los listados, y las otras dos son otros ángulos, que en la ficha aparecen con
unos números debajo para ir pasando. Las descripciones de la segunda y la
tercera son opcionales: si faltan, la web escribe «*título*, vista 2».

| | |
| --- | --- |
| Formatos | JPG, PNG, WEBP y AVIF. **HEIC no**, y el formulario lo dice al elegirlo. |
| Recorte | Perfil a 4:5 (mejor vertical). Piezas en cuadrado. |
| Tamaño | No hay que encogerlas a mano: el navegador lo hace antes de enviarlas. |

**Por qué se encogen en el navegador.** Netlify almacena la petición entera y
la corta en 6 MB, y un cuerpo binario viaja en base64, que ocupa un tercio
más: quedan unos 4,5 MB para **todas** las fotos del formulario juntas, no por
foto. Cuatro fotos recién sacadas del móvil son el triple de eso. El
formulario las reduce a 1600 px (1200 las de pieza, 1000 los ángulos extra) y
las reconvierte a WebP, que conserva la transparencia de un logo. Quedan en
unos cientos de KB cada una, y debajo del selector se ve la miniatura y lo que
pesa ya.

Si aun así no caben, el servidor lo dice con el total y sugiere guardar y
seguir en una segunda vez. Y si alguien tiene JavaScript desactivado, no se
encogen pero el servidor sigue avisando con un mensaje claro en vez de fallar.

**El HEIC.** Es el formato que usa el iPhone por defecto y la web no lo lee.
Antes el panel le cambiaba la extensión a `.jpg` y lo subía igual: el commit
entraba, y la reconstrucción del sitio fallaba varios minutos después y en
otro sitio. Ahora se rechaza al elegir el archivo, con las dos salidas
(cambiar el formato en los ajustes de la cámara, o pasarla por WhatsApp).

### Lo que no se puede hacer desde el panel

- **Borrar un artesano.** A propósito: es irreversible desde la web y fácil de
  pulsar sin querer. Se dice y se borra a mano.
- **Traducir al castellano o al inglés.** Lo que no esté traducido se ve en
  gallego, que es el comportamiento previsto. Las traducciones se hacen desde
  `/editor` o a mano.
- **Cambiar los textos de las páginas** (portada, «O proxecto», «Únete»).
  También desde `/editor`.
- **Añadir un oficio nuevo** a la lista. Eso toca código.

## `/editor`, la puerta de atrás

En `/editor` sigue estando el editor anterior (Sveltia), que entra con GitHub
y llega a todo: traducciones, textos de las páginas y borrado. Es la red de
seguridad para quien sí es técnico. Para usarlo en esta máquina sin login:

```bash
npm run admin
```

---

## Seguridad: lo que hay y lo que no

**Lo que hay.** La contraseña se guarda cifrada con scrypt, nunca en claro.
Las sesiones van en una cookie firmada que el navegador no puede leer ni
modificar, y caducan a las doce horas. Un intento fallido tarda medio segundo
a propósito, para que no se pueda probar una lista de contraseñas a toda
velocidad. La respuesta es la misma tanto si falla el correo como la
contraseña, para no decir cuál de las dos mitades acertaron.

Un correo que no existe tarda lo mismo en ser rechazado que uno que sí,
porque se verifica igualmente contra un hash señuelo. Sin eso, el login
estaría diciendo qué cuentas existen.

**Lo que no hay.** Bloqueo tras varios intentos fallidos: el servidor atiende
cada petición en un proceso distinto y no hay dónde llevar la cuenta sin
añadir una base de datos. La defensa es una contraseña larga.

**Si se filtra una contraseña** — y basta con haberla pegado en un chat o
haberla escrito en un comando: genera otra línea con
`npm run admin:password`, sustituye la de esa persona en `ADMIN_USERS` y
vuelve a desplegar. Las demás cuentas no se tocan. Si quieres echar a alguien
de inmediato, cambia también el `SESSION_SECRET`: eso cierra todas las
sesiones abiertas.

---

## Pendiente de probar

Todo el camino está verificado salvo un paso: **guardar contra GitHub de
verdad** nunca se ha ejecutado con un token real. El resto sí: el login, la
lista, el formulario, las validaciones, y que el fichero que genera el
formulario construye páginas correctas en los tres idiomas.

La primera vez que se guarde desde el panel conviene mirar el repositorio y
comprobar que ha aparecido el commit con la ficha y las fotos.
