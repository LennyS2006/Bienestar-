# Barro y Brasa, el juego

Un juego original de aldeas, dragones y batallas para teléfonos. Está hecho con [Phaser](https://phaser.io), guarda en la nube con [Firebase](https://firebase.google.com) y se empaqueta para Android con [Capacitor](https://capacitorjs.com). El arte sale de la carpeta [`arte/`](../arte) de este repositorio.

El juego es horizontal. En Android la pantalla queda fija acostada, para cualquiera de los dos lados. En una página web vertical se dibuja girado en un teléfono y con forma horizontal en una computadora.

Se puede jugar entero sin internet y sin Firebase. La nube agrega cinco cosas: copia de la partida, cuentas para cambiar de teléfono, un nombre único para la aldea, amigos a quienes visitar y duelos en vivo contra otra persona.

## Qué trae

- **La aldea.** Una isla de 48 por 48 casillas que se abre de a parcelas, con 29 construcciones de cinco niveles que van cambiando de aspecto y 40 adornos. Hay día y noche, lluvia, nieve, vecinos y animales.
- **Tutorial.** Ocho pasos cortos la primera vez, con el lugar que hay que tocar iluminado. Se puede saltar, y repasar desde Ajustes.
- **La campaña.** Seis regiones con cuatro batallas y un jefe cada una. Cada batalla es una isla con bosque y caminos: tu gente desembarca en la playa y hay que llevarla hasta la aldea de los Resecos, con guardias y una carreta perdida en el medio. Después sigue la Grieta Honda, que no termina.
- **Campamentos.** Cada tanto unos Resecos se instalan al lado de la aldea y se llevan una parte de las cosechas, hasta que lleves a tu gente a sacarlos.
- **Fortalezas.** Doce para tomar. Tú eliges quién baja, dónde y cuándo.
- **Duelos.** Una partida de estrategia en tiempo real, uno contra uno. Las dos aldeas empiezan iguales en un mapa simétrico, que cambia cada vez y puede tener agua o no, y tú decides qué hace cada aldeano: recoger frutas, talar, picar piedra, sacar oro o levantar edificios. Al principio el mapa está tapado y se descubre con un explorador a caballo. Hay mercado para cambiar recursos, caballeriza, una fragua que mejora a las tropas y un muelle con barcas de pesca, barcazas que llevan gente y galeras que tiran de a dos flechas. Cada aldea junta hasta 100 lugares de gente. Se puede cercar con muros y puertas de madera o de piedra: se traza el muro con el dedo y cada puerta se abre sola para los propios. La Gran Tinaja tiene una sola mejora, que abre el castillo y el horno de dragones: son caros, vuelan sobre los muros y solo les llegan las flechas y otros dragones. No hay límite de tiempo: gana quien derribe la Gran Tinaja de la otra aldea, y se lleva premios para la suya. Quien pierde peleando también recibe algo; quien se rinde, no. Se juega contra la máquina, con tres rivales, o contra otra persona al azar o invitada con un código.
- **Desafíos amistosos.** Contra las aldeas de otras personas o tres rivales nuevos cada día, con seis ligas. Nadie pierde nada de lo que construyó.
- **Dragones.** Once especies. Cuatro solo nacen al juntar dos adultos en el Nidal.
- **Tienda.** Una ruleta que regala un dragón por semana, desde el primer día, y recursos a cambio de brasas.
- **Héroes.** Cuatro, cada uno con su poder.
- **Metas.** 37 encargos, 31 logros de tres estrellas y tareas nuevas cada día.

## Instalarlo en un teléfono

Cada cambio que se sube a GitHub arma la app solo:

1. En la pestaña **Actions** del repositorio, abre la última ejecución de **Android**.
2. Abajo, en **Artifacts**, baja `barro-y-brasa.apk`. Hay que tener la sesión de GitHub iniciada.
3. Ábrelo en el teléfono y acepta instalar una app de origen desconocido.

Funciona desde Android 8. Si Android dice que la app «no se instaló», borra la versión anterior y prueba otra vez. Pasa cuando cambia la firma de prueba, y borrar la app borra la partida que no esté en la nube.

## Conectar Firebase

1. Crea un proyecto en la [consola de Firebase](https://console.firebase.google.com). El plan gratuito alcanza para empezar.
2. **Authentication → Método de acceso:** activa **Anónimo** y **Correo electrónico/contraseña**.
3. **Firestore Database → Crear base de datos:** elige la región más cercana a quienes van a jugar, porque no se puede cambiar después. Empieza en modo de producción.
4. **Firestore Database → Reglas:** borra lo que haya, pega el contenido de [`firestore.rules`](firestore.rules) y publica. Sin este paso el juego no puede guardar.
5. **Realtime Database → Crear base de datos:** es otra base, para los duelos entre dos personas. Elige la región y empieza en modo bloqueado. En su pestaña **Reglas** borra lo que haya, pega el contenido de [`database.rules.json`](database.rules.json) y publica.
6. **Configuración del proyecto → Tus apps:** agrega una app **web** (también para Android: el juego usa esa conexión) y copia los datos de `firebaseConfig` en [`src/nube/config.ts`](src/nube/config.ts). Tiene que estar `databaseURL`; si falta, recarga esa página después del paso 5.

Esos datos no son secretos, porque viajan dentro de la app. Lo que protege las partidas son las reglas. Lo que nunca debe subirse es una clave de cuenta de servicio (un JSON con `private_key`); este juego no la necesita.

**Cuánto alcanza gratis.** Firestore regala 20 000 escrituras y 50 000 lecturas por día ([precios](https://firebase.google.com/pricing)). El juego copia la partida cada dos minutos y solo si cambió, así que son unas 60 escrituras por hora de juego de cada persona. Si se acaba la cuota, el juego sigue andando y guarda en el teléfono.

Realtime Database regala [100 teléfonos conectados a la vez y 10 GB de bajada por mes](https://firebase.google.com/docs/database/usage/limits). El juego se conecta solo mientras alguien busca rival o juega un duelo, así que alcanza para unas 50 partidas al mismo tiempo. Una partida de 15 minutos gasta alrededor de 1 MB entre los dos teléfonos.

## Qué se guarda y dónde

| Dónde | Qué | Quién lo ve |
| --- | --- | --- |
| En el teléfono | La partida completa, cada 8 segundos | Solo esa persona |
| `partidas/{uid}` | Copia de la partida, con un número que sube de a uno | Solo su dueño |
| `aldeas/{uid}` | Nombre, nivel, encanto y la forma de la aldea | Quien tenga sesión |
| `aldeas/{uid}/regalos` | Un regalo por vecino y por día | El dueño de la aldea |
| `aldeas/{uid}/pedidos` | Quién te agregó como amigo | El dueño de la aldea |
| `nombres/{clave}` | De quién es cada nombre de aldea, para que no se repitan | Quien tenga sesión |
| `salas/{código}`, en Realtime Database | Un duelo en juego: los nombres, los niveles y las últimas órdenes | Quienes lo juegan. Se borra al terminar |

Sin cuenta, el nombre de la aldea se elige de una lista. Con cuenta se puede escribir uno propio, de 3 a 16 letras, que nadie más puede usar y con el que te encuentran tus amigos. Desde **Ajustes** se puede borrar la cuenta con todo lo que guarda.

## Trabajar en el juego

Hace falta Node 24.

```
cd juego
npm install
npm run dev         # abre el juego en el navegador
npm test            # reglas del juego, batallas, música y formato de la nube
npm run reglas      # prueba las reglas de las dos bases en los emuladores de Firebase (necesita Java 21)
npm run balance     # simula cientos de batallas y muestra qué ejército gana cada misión
npm run balance 8 crater    # solo una región, 8 veces cada batalla; «fuerte» mide las fortalezas y «campamento», los campamentos
npm run android     # pasa el juego al proyecto de Android
```

Después de `npm run android`, abre `juego/android` con Android Studio para probarlo en un teléfono conectado.

Cuando cambia la parte de Android, GitHub instala la app en teléfonos emulados y la usa: toca los botones, revisa que siga horizontal aunque se gire el teléfono, pelea contra un campamento, juega un duelo contra la máquina, la cierra, la vuelve a abrir y recupera una aldea desde la nube. Lo hace [`pruebas/android/probar.mjs`](pruebas/android/probar.mjs), que también sirve con un teléfono conectado por cable.

**Si cambias un duelo** (los números de `src/datos/duelo.ts` o las reglas de `src/nucleo/duelo.ts`), una prueba va a fallar para recordarte que subas `VERSION_D`. En línea, cada teléfono juega la partida entera y solo se mandan las órdenes: dos versiones distintas verían partidas distintas, y por eso no se mezclan.

| Carpeta | Contenido |
| --- | --- |
| `src/nucleo` | Las reglas, sin pantalla: aldea, economía, dragones, batallas y duelos |
| `src/datos` | Edificios, tropas, misiones, fortalezas, encargos, logros, nombres y música. Aquí se cambian precios, tiempos y textos |
| `src/escena` | Lo que dibuja Phaser: la aldea, el campo de batalla, los asaltos, el cielo y el agua |
| `src/interfaz` | Menús, paneles y ventanas |
| `src/fluidez.ts` | Mide cada cuadro y baja la resolución en los teléfonos que van lentos |
| `src/nube` | Firebase |
| `android` | El proyecto de Android |

La música y los efectos los hace [`herramientas/sonido.py`](../herramientas/sonido.py) con cuentas, sin grabaciones. El ícono y la pantalla de carga salen de los dibujos de `arte/marca`, y los prepara [`herramientas/marca.py`](../herramientas/marca.py).

## Publicarlo en Google Play

1. **Haz tu llave de firma** y guárdala fuera del repositorio, con una copia. Los archivos `*.jks` y `key.properties` ya están en `.gitignore`.

   ```
   cd juego/android
   keytool -genkeypair -keystore app/tienda.jks -alias tienda -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Crea `juego/android/key.properties`:

   ```
   storeFile=tienda.jks
   storePassword=…
   keyAlias=tienda
   keyPassword=…
   ```

3. **Arma el paquete.** El número tiene que subir en cada versión:

   ```
   cd juego && npm run android && cd android
   BARRO_VERSION=2 ./gradlew bundleRelease
   ```

   Queda en `app/build/outputs/bundle/release/app-release.aab`.

Antes de enviarlo, ten en cuenta:

- El identificador `com.barroybrasa.juego` no se puede cambiar una vez publicado. Está en `capacitor.config.ts` y en `android/app/build.gradle`.
- Las cuentas personales nuevas tienen que hacer una [prueba cerrada con 12 personas durante 14 días](https://support.google.com/googleplay/android-developer/answer/14151465).
- Google pide una política de privacidad y, como el juego tiene cuentas, [una página web para pedir que se borren](https://support.google.com/googleplay/android-developer/answer/13327111). El borrado dentro de la app ya está.
- Busca el nombre «Barro y Brasa» en el registro de marcas de tu país y en la tienda.

## Límites de esta versión

- El progreso se calcula en el teléfono. Las reglas impiden tocar partidas ajenas, pero alguien con conocimientos podría hacer trampa en la suya. Antes de agregar compras o competencias con premios, esos cálculos tienen que pasar a un servidor.
- Las visitas y los desafíos no son en vivo: se usa la última copia de la aldea del vecino, y a él no le pasa nada. Los duelos sí son en vivo: los dos tienen que estar conectados, y a quien se va o se queda sin conexión 40 segundos se le da por perdido.
- No hay compras ni anuncios.

## Licencias

Phaser y Capacitor usan la licencia MIT; Firebase, Apache 2.0; las letras Grandstander y Nunito Sans, la SIL Open Font License. Los avisos están en **Ajustes → Licencias** dentro del juego.
