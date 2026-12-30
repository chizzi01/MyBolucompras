# Basta

App Android (10 o más nuevo) personal contra las apps que sacan tiempo: te saca de los reels dejando
el resto de cada app, y a las que elijas les pone un puzzle de entrada y minutos contados.

| App | Qué bloquea | Cómo lo detecta |
|---|---|---|
| Instagram | Reels | id del reproductor |
| YouTube | Shorts | id del reproductor |
| Snapchat | Spotlight | id / pestaña elegida |
| Facebook | Pestaña Reels | pestaña elegida (Facebook oculta sus ids) |
| TikTok, Kwai | Toda la app | paquete |

Es un servicio de accesibilidad: cuando ve la pantalla de reels aprieta "atrás", y si eso no
alcanza va al inicio del celular. No tiene permiso de Internet.

## Apps con límite

Se agrega cualquier app instalada (menos Ajustes y el teléfono). Para entrar hay que resolver un puzzle
al azar (cuentas, memoria u ordenar números); vale hasta gastar los minutos, aunque se salga y se
vuelva, y se empieza de cero tras 30 minutos sin usarla. Al tocar una app se ve cuánto queda y por qué
apareció cada puzzle. Cada app tiene sus minutos y su final: otro puzzle, esperar un rato o bloqueada hasta mañana. La lógica está en
`Control.java`.

Las redes sociales no llevan minutos. En la pestaña **Redes** se puede prender, para cada una, un puzzle
al entrar (no se repite si se vuelve antes de 5 minutos). En Instagram, YouTube, Facebook y Snapchat se
suma al bloqueo de reels; en TikTok y Kwai reemplaza al bloqueo total.

## Tapar los reels del feed (opcional, apagado de fábrica)

Dibuja un panel "Reel oculto" sobre los reels y Shorts mezclados en el feed de Instagram, Facebook y
YouTube. En Instagram los reconoce por id y en todas por la descripción para lectores de pantalla, en
español e inglés (`ReelsDelFeed.java`). Los toques pasan de largo, así se puede seguir scrolleando.

## Desactivar por un rato

**Desactivar el bloqueo** lo apaga entero (reels, feed y aviso de scroll) por 5, 15, 30 o 60 minutos y
después vuelve solo. Para desactivarlo hay que resolver un puzzle, igual que para apagar un interruptor,
entrar en modo diagnóstico o sacarle el límite a una app (`Candado.java`).
Una notificación fija muestra si está activo o a qué hora vuelve.

## Pausa por scrollear mucho

Tras 10 minutos de scroll en esas apps (se puede elegir entre 1 y 60) aparece un aviso que tapa la
pantalla: cerrar la aplicación o, para continuar, esperar 30 segundos (el primero del día), 1 minuto (el
segundo) o resolver un puzzle (del tercero en adelante). Cada día empieza de cero. El tiempo se suma entre
apps y vuelve a cero tras cumplir el aviso o pasar 5 minutos sin scrollear.

## Instalar

1. Pasar el APK al celular, abrirlo y aceptar "instalar apps desconocidas".
2. Abrir **Basta → Abrir Accesibilidad** y activar el servicio.
3. Si aparece "Configuración restringida" (Android 13+): **Info de la app → ⋮ → Permitir
   configuración restringida**, y repetir el paso 2.
4. Recomendado: en Ajustes → Apps → Basta → Batería, elegir "Sin restricciones".

## Compilar

Con el SDK de Android (plataforma 35) y Gradle 8.11 o más nuevo:

    gradle test assembleRelease

El APK queda en `app/build/outputs/apk/release/app-release.apk`. Se firma con la clave de debug de
la máquina: si se compila en otra, hay que desinstalar la versión anterior antes de instalar.

## Si deja de bloquear

Las apps cambian sus ids al actualizarse. Activar **Modo diagnóstico**, abrir los reels, volver y
compartir la última pantalla; el id nuevo se agrega en `Reglas.java`.
