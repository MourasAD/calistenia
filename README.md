# Calistenia — seguimiento de rutina

Aplicación móvil para Android que registra y sigue una rutina semanal de calistenia: entrada en calor de lunes a viernes, tres entrenamientos Full Body (Día 1, 2 y 3), cronómetros, historial y gráficos de progreso.

- **Funciona sin Internet.** Todo se guarda en el teléfono.
- **SQLite nativo** (`@capacitor-community/sqlite`) en el almacenamiento privado de la app. No usa `localStorage` ni `IndexedDB`.
- **Copias de seguridad** en JSON para exportar, importar y pasar los datos a otro celular.
- **React + TypeScript + Vite + Capacitor 8.**
- **GitHub Actions** compila el APK automáticamente.

---

## Índice

1. [Qué hace la app](#1-qué-hace-la-app)
2. [Estructura del proyecto](#2-estructura-del-proyecto)
3. [Subir el proyecto a GitHub](#3-subir-el-proyecto-a-github)
4. [Configurar la clave de firma (una sola vez)](#4-configurar-la-clave-de-firma-una-sola-vez)
5. [Generar el APK con GitHub Actions](#5-generar-el-apk-con-github-actions)
6. [Descargar e instalar el APK en el celular](#6-descargar-e-instalar-el-apk-en-el-celular)
7. [Actualizar la app sin perder los datos](#7-actualizar-la-app-sin-perder-los-datos)
8. [Copias de seguridad y cambio de celular](#8-copias-de-seguridad-y-cambio-de-celular)
9. [Desarrollo en tu computadora](#9-desarrollo-en-tu-computadora)
10. [Compilar el APK en tu computadora (opcional)](#10-compilar-el-apk-en-tu-computadora-opcional)
11. [Base de datos](#11-base-de-datos)
12. [Valores predeterminados y decisiones](#12-valores-predeterminados-y-decisiones)
13. [Problemas frecuentes](#13-problemas-frecuentes)

---

## 1. Qué hace la app

| Sección (barra inferior) | Contenido |
|---|---|
| **Inicio** | Actividad de hoy, calendario de la semana (L–D), entrenamientos y entradas en calor de la semana, próximo entrenamiento y acceso directo a un entrenamiento en curso. |
| **Entrada en calor** | Los 8 ejercicios, todos los días de lunes a viernes. Marcar cada uno como realizado, cronómetro por ejercicio, tiempo y repeticiones editables, objetivos opcionales y porcentaje completado. Se guarda por fecha (podés ir a días anteriores). |
| **Rutinas** | Día 1 (lunes), Día 2 (miércoles) y Día 3 (viernes), con la ficha completa: Nº, ejercicio, patrón, intensidad y repeticiones. Elegís 2, 3 o 4 rondas y empezás. |
| **Progreso** | Resumen y sesiones por semana (gráfico), calendario mensual, historial por ejercicio con gráfico de evolución, tabla cronológica y comparación entre dos sesiones, y listado de todas las sesiones. |
| **Configuración** | Rondas por defecto, descansos, vibración, pantalla encendida, objetivos de entrada en calor, exportar/importar copia y borrar datos. |

### Durante el entrenamiento

Cada ejercicio tiene su propia pantalla con: número, nombre, patrón, intensidad/variante, rango recomendado, selector de ronda, registro de repeticiones (campo grande con − / +) o **cronómetro grande** para los ejercicios por tiempo, y botones para **guardar**, **iniciar descanso** y pasar al **siguiente** ejercicio.

Flujo: elegís el ejercicio → registrás lo que hiciste → guardás la ronda → iniciás el descanso → al terminar, “Continuar” te lleva al siguiente ejercicio. El orden es en circuito (ejercicios 1 a 7 de la ronda 1, luego la ronda 2, etc.). Al final, **Finalizar** guarda el entrenamiento.

- Cada ronda guarda el **resultado real**: no hace falta llegar al máximo.
- Podés corregir una ronda ya guardada o borrarla.
- Se muestra el resultado de la sesión anterior del mismo ejercicio para comparar.
- Si cerrás la app en medio de un entrenamiento, queda “en curso” y lo retomás desde Inicio.
- El descanso entre ejercicios usa un cronómetro libre (la ficha dice “descanso mínimo” sin un número). El descanso entre rondas usa una cuenta regresiva de 2 a 4 minutos (configurable) con pitido y vibración.

---

## 2. Estructura del proyecto

```
├── .github/workflows/android.yml   # Compilación automática del APK
├── android/                        # Proyecto Android nativo (Capacitor)
├── assets/                         # Ícono y pantalla de inicio (fuentes)
├── public/icon.svg
├── scripts/
│   ├── generate-keystore.sh        # Crea la clave de firma del APK
│   └── generate-licenses.mjs       # Regenera THIRD_PARTY_LICENSES.md
├── src/
│   ├── app/context.tsx             # Estado global, navegación, diálogos
│   ├── components/                 # UI reutilizable, íconos y gráficos SVG
│   ├── data/routines.ts            # Rutinas y entrada en calor (fichas originales)
│   ├── db/
│   │   ├── driver.ts               # Interfaz SQL común
│   │   ├── nativeDriver.ts         # SQLite nativo (Capacitor)
│   │   ├── memoryDriver.ts         # sql.js en memoria (sólo pruebas/vista previa)
│   │   ├── schema.ts               # Tablas y migraciones versionadas
│   │   ├── repository.ts           # Todas las consultas
│   │   └── backup.ts               # Exportar / importar JSON
│   ├── domain/                     # Tipos y cálculos de estadísticas
│   ├── hooks/useTimer.ts           # Cronómetro y cuenta regresiva
│   ├── lib/                        # Fechas, archivos, vibración, sonido
│   ├── screens/                    # Pantallas
│   └── styles/global.css
├── tests/                          # Pruebas automáticas (Vitest)
├── capacitor.config.ts
├── package.json
└── vite.config.ts
```

---

## 3. Subir el proyecto a GitHub

> El proyecto tiene muchos archivos (incluidas carpetas ocultas como `.github`). La carga por arrastrar y soltar del sitio web de GitHub admite sólo 100 archivos por vez y a veces omite carpetas ocultas, así que usá **GitHub Desktop** o **git**.

### 3.1 Crear el repositorio

1. Entrá a <https://github.com/new>.
2. Nombre: por ejemplo `calistenia`. Podés elegir **Private**.
3. **No** marques “Add a README”, “.gitignore” ni “license” (el proyecto ya los trae).
4. Tocá **Create repository**.

### 3.2 Opción A — GitHub Desktop (sin comandos)

1. Instalá <https://desktop.github.com> e iniciá sesión.
2. Descomprimí el `.zip` del proyecto en una carpeta (por ejemplo `Documentos/calistenia`).
3. En GitHub Desktop: **File → Add local repository…** → elegí la carpeta → te va a ofrecer **create a repository**: aceptá.
4. Escribí un resumen (por ejemplo “Primera versión”) y tocá **Commit to main**.
5. Tocá **Publish repository** (si ya creaste el repositorio vacío en 3.1, usá **Repository → Repository settings → Remote** y pegá su URL, luego **Push origin**).

### 3.3 Opción B — Terminal (git)

```bash
cd calistenia
git init -b main
git add .
git commit -m "Primera versión"
git remote add origin https://github.com/TU_USUARIO/calistenia.git
git push -u origin main
```

Apenas subas el código, GitHub Actions empieza a compilar (pestaña **Actions**).

---

## 4. Configurar la clave de firma (una sola vez)

Android sólo permite instalar una actualización **encima** de la app (conservando los datos) si el APK nuevo está firmado con **la misma clave** que el anterior. Por eso hay que crear una clave una vez y guardarla en GitHub como secreto.

> Sin la clave, el workflow igual genera un APK de prueba (“debug”), pero cada compilación queda firmada con una clave distinta: para instalar una versión nueva tendrías que desinstalar la anterior y **perderías los datos** (salvo que exportes una copia antes).

### 4.1 Crear la clave

Necesitás Java (`keytool`). La forma más simple, sin instalar nada:

1. En tu repositorio de GitHub: botón verde **Code → Codespaces → Create codespace on main**.
2. En la terminal que se abre, ejecutá:
   ```bash
   bash scripts/generate-keystore.sh
   ```
3. Elegí una contraseña (anotala). Se crean `calistenia-release.jks` y `calistenia-release.jks.b64`.
4. Descargá `calistenia-release.jks` (clic derecho → Download) y **guardalo en un lugar seguro** junto con la contraseña. Es tu llave para siempre.

También podés correr el mismo script en tu computadora si tenés Java instalado (en Windows, desde *Git Bash*).

### 4.2 Cargar los secretos en GitHub

En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**, y creá estos cuatro:

| Nombre | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Todo el contenido del archivo `calistenia-release.jks.b64` (abrilo y copiá el texto completo) |
| `ANDROID_KEYSTORE_PASSWORD` | La contraseña |
| `ANDROID_KEY_ALIAS` | `calistenia` |
| `ANDROID_KEY_PASSWORD` | La contraseña |

Después **borrá** `calistenia-release.jks.b64` y `calistenia-release.jks` del Codespace (no los subas al repositorio; el `.gitignore` ya los excluye) y podés eliminar el Codespace.

---

## 5. Generar el APK con GitHub Actions

El workflow `.github/workflows/android.yml` instala dependencias, **corre las pruebas**, compila la web, sincroniza Capacitor y compila el APK.

Se ejecuta:

- **En cada push a `main`** → el APK queda como *artifact* de la ejecución.
- **Al publicar una versión (Release)** → el APK se adjunta automáticamente a la Release. ✅ Recomendado.
- **A mano**: Actions → **Android APK** → **Run workflow**.

### Publicar una versión (recomendado)

1. En el repositorio: **Releases → Draft a new release** (o *Create a new release*).
2. **Choose a tag** → escribí por ejemplo `v1.0.0` → *Create new tag*.
3. Título: `1.0.0` → **Publish release**.
4. Esperá unos 5–8 minutos: el archivo `Calistenia-1.0.0.apk` aparece en la sección **Assets** de la Release.

Cada compilación usa un `versionCode` creciente (1000 + número de ejecución), por eso cada APK nuevo se instala encima del anterior.

---

## 6. Descargar e instalar el APK en el celular

1. Desde el celular, abrí tu repositorio en GitHub → **Releases** → tocá `Calistenia-x.y.z.apk` para descargarlo.
   - Si usás un *artifact* de Actions: Actions → ejecución → **Artifacts**. Se descarga un `.zip`; abrilo con la app *Archivos* y extraé el `.apk`. (Para descargar artifacts tenés que haber iniciado sesión en GitHub.)
2. Abrí el `.apk` descargado. Android va a pedir permiso para **instalar apps de origen desconocido** para tu navegador o la app *Archivos*: activalo (Configuración → Apps → Acceso especial → Instalar apps desconocidas).
3. Tocá **Instalar**. Si aparece Google Play Protect, elegí **Instalar de todas formas** (la app es tuya y no está publicada en Play Store).
4. Abrí **Calistenia**.

Requisitos: Android 7.0 (API 24) o superior.

---

## 7. Actualizar la app sin perder los datos

Los datos están en la base SQLite privada de la app; Android **los conserva al actualizar** si se cumplen dos condiciones:

1. El APK nuevo está firmado con **la misma clave** (sección 4). Los APK de las Releases lo están.
2. El APK nuevo tiene un `versionCode` mayor (el workflow lo hace solo).

Pasos: publicá una nueva Release (por ejemplo `v1.1.0`), descargá el APK e instalalo **encima** de la app existente, **sin desinstalar**.

Las migraciones de la base (`src/db/schema.ts`) son versionadas: una versión nueva de la app agrega cambios sin borrar lo existente.

Buena práctica: antes de cada actualización, **exportá una copia** (Configuración → Exportar copia).

> ⚠️ Si alguna vez Android dice “La app no se instaló porque el paquete entra en conflicto”, el APK está firmado con otra clave (por ejemplo, un APK *debug*). No desinstales: exportá primero tu copia de seguridad.

---

## 8. Copias de seguridad y cambio de celular

**Exportar**: Configuración → **Exportar copia (JSON)**. La app guarda el archivo en `Documentos/Calistenia/` (si el sistema lo permite) y abre el menú **Compartir** para mandarlo a Google Drive, correo, WhatsApp, etc.

El archivo incluye:

- La rutina completa (las tres fichas, la entrada en calor y la configuración de rondas/descansos).
- Todo el historial: entrenamientos, rondas, repeticiones, tiempos, descansos y entradas en calor con sus fechas.
- La configuración personal y los objetivos de entrada en calor.

**Importar**: Configuración → **Importar copia** → elegí el archivo `.json`. La app muestra qué contiene y pide confirmación; los datos actuales se **reemplazan** por los de la copia. La importación es atómica: si el archivo tiene un error, no se modifica nada.

**Cambio de celular**: exportá en el viejo → instalá la app en el nuevo → importá la copia.

---

## 9. Desarrollo en tu computadora

Requisitos: **Node.js 22** o superior.

```bash
npm install          # instalar dependencias
npm run dev          # vista previa en el navegador (http://localhost:5173)
npm test             # pruebas automáticas
npm run build        # verificación de tipos + compilación
```

En el navegador de escritorio la app usa una base **en memoria** (sql.js) sólo para poder probar la interfaz: al recargar la página se pierde todo y en Configuración se indica “Vista previa (memoria)”. En el teléfono siempre se usa SQLite nativo.

Las pruebas (`tests/`) verifican que las fichas coincidan exactamente con las originales y prueban la capa de datos completa (ajustes, entrada en calor, rondas, historial, estadísticas, exportación/importación y reversión ante errores) con el mismo SQL que corre en el teléfono.

---

## 10. Compilar el APK en tu computadora (opcional)

Requisitos: Android Studio (incluye el SDK y Java 21).

```bash
npm install
npm run cap:sync      # compila la web y la copia al proyecto Android
npm run android:open  # abre Android Studio
```

En Android Studio: **Build → Build App Bundle(s) / APK(s) → Build APK(s)**. Para conectar tu celular por USB y ejecutar, activá la *Depuración USB* en las opciones de desarrollador y tocá ▶.

APK firmado desde la terminal:

```bash
cd android
export ANDROID_KEYSTORE_PATH=/ruta/a/calistenia-release.jks
export ANDROID_KEYSTORE_PASSWORD=...
export ANDROID_KEY_ALIAS=calistenia
export ANDROID_KEY_PASSWORD=...
export VERSION_CODE=2000 VERSION_NAME=1.0.0
./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

Si modificás plugins o la configuración de Capacitor, volvé a ejecutar `npm run cap:sync`.

---

## 11. Base de datos

SQLite nativo, archivo `calistenia` en el almacenamiento privado de la app.

| Tabla | Contenido |
|---|---|
| `settings` | Ajustes (rondas por defecto, descansos, vibración, pantalla encendida) |
| `warmup_config` | Objetivos opcionales (segundos / repeticiones) por ejercicio de entrada en calor |
| `warmup_sessions` / `warmup_entries` | Entrada en calor por fecha: realizado, tiempo y repeticiones de cada ejercicio |
| `workout_sessions` | Entrenamientos: fecha, día (1/2/3), rondas, inicio y fin |
| `set_logs` | Resultado de cada ronda de cada ejercicio (repeticiones o segundos) |
| `rest_logs` | Descansos realizados (entre ejercicios / entre rondas) |
| `meta` | Versión del esquema para las migraciones |

Las rutinas viven en `src/data/routines.ts` (no se pueden alterar desde la app, para respetar las fichas) y se incluyen en cada copia de seguridad.

---

## 12. Valores predeterminados y decisiones

La consigna pide no inventar series, repeticiones ni tiempos. Por eso:

- **Entrada en calor**: sin tiempos ni repeticiones predeterminados. Los objetivos se cargan opcionalmente por ejercicio.
- **Rondas**: limitadas de 2 a 4. Valor inicial: 2 (el mínimo de la ficha); se elige en cada entrenamiento y se puede cambiar en Configuración.
- **Descanso entre rondas**: limitado de 2 a 4 minutos. Valor inicial: 2:00 (el mínimo de la ficha).
- **Descanso entre ejercicios**: la ficha dice “mínimo”, sin un número; se usa un cronómetro libre que mide lo que descansaste. Si querés una cuenta regresiva, cargá los segundos en Configuración.
- **Ejercicios por tiempo**: los que tienen el rango en segundos (Cuelgues, Hollow body, Soporte en fondo paralelas, Plancha frontal, Soporte en pica, Wall sit, Plancha invertida). Flexiones excéntricas del Día 2 se registran por repeticiones (3-6); los “3-8 segundos” son la variante.
- **“Por lado”** (Estocadas, PMUP, Paseo lateral): se registran las repeticiones por lado.
- El historial arranca vacío: no hay datos de ejemplo.

---

## 13. Problemas frecuentes

**El workflow falla en “Compilar APK firmado”.** Revisá que los cuatro secretos estén bien escritos y que `ANDROID_KEYSTORE_BASE64` tenga el contenido completo del `.b64`, sin espacios extra. Las contraseñas deben ser las mismas que usaste al crear la clave.

**Aparece un aviso “Sin clave de firma” en Actions.** Faltan los secretos de la sección 4. El APK generado es *debug*.

**“App no instalada” al actualizar.** El APK nuevo tiene otra firma o un `versionCode` menor. Usá siempre los APK de las Releases firmadas.

**No encuentro la copia exportada.** Si Android no permitió escribir en *Documentos*, usá el menú *Compartir* que aparece al exportar para guardarla en Drive o en *Archivos*.

**Cambié el código y la app no lo muestra.** Después de cambiar código web hay que compilar de nuevo (`npm run cap:sync`) o publicar una nueva Release.

---

Licencia: MIT (ver `LICENSE`). Licencias de dependencias: `THIRD_PARTY_LICENSES.md`.
