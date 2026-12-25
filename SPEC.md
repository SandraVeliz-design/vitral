# VITRAL: El último fuego — especificación de la beta 3D

La primera beta, de vista lateral, está guardada en `respaldo-2d/`. Esta la sustituye.

## Idea
Acción en mundo abierto, en tercera persona y en el navegador. Juego original. Lo que lo distingue: **el fuego lo dirige el jugador**. Va adonde apunta la mira, dura según el nivel y se convierte en vidrio que se puede pisar o romper.

## Historia (Acto 1)
Dren Askar, maestro vidriero, lleva la última llama del Gran Horno en un brazo de vidrio negro. Cada vez que ella crece, él olvida algo. Camina hacia el norte para encenderlo de nuevo y descubre quién lo apagó. Se cuenta con ecos, recuerdos y estatuas; no hay aldeanos que hablen.

## Mundo
520 × 680 m, sin pantallas de carga: Costa de Sal → Bosque de Ceniza → Ruinas de Oriel → Venas Profundas → Horno Menor (jefa Madre Escoria, 3 fases). Hay 7 faroles (curan y guardan), fragmentos de recuerdo escondidos, anillos para el hilo, rocas y una torre para escalar.

## Movimiento
- WASD relativo a la cámara; ratón para mirar y apuntar.
- Trote 5,5 m/s; carrera 8,9 m/s (mantener Shift). Acelera, frena, derrapa al girar y pierde velocidad cuesta arriba.
- Salto: piernas que cargan, altura variable (1,0 a 2,0 m), caída más pesada que la subida, poco control en el aire y aterrizaje flexionado. El segundo salto permite cambiar de dirección.
- La velocidad de cada animación sigue a la velocidad real para que los pies no patinen.

## Combate
La guía de la esquina dice siempre qué golpe sale con cada clic.

| Combo | Comando |
|---|---|
| Cuatro Cortes | izq. ×4 |
| **Treinta Brasas** | izq. ×4, der., izq. ×2, der.: el remate de 30 golpes sale solo (3 + 5 + 8 + 13 + estallido) |
| **Sesenta Brasas** | la misma cadena con la energía llena (la gasta): 3 + 5 + 8 + 13 + 13 + 17 + estallido, final en el aire y cráter |
| Molino / Yunque | izq., der., izq. / y otro der. |
| Estela (alcanza al lanzado) | izq. ×2, der., izq. |
| Persecución Solar | izq. ×3, der., izq., der. |
| Media Luna | izq., der. |
| Tres Cortes | izq. ×2, der. |
| Soplo del Horno | izq. ×3, der. |
| Martillo del Horno | der. ×3 |
| Colmillo Solar (eleva) | mantener der. |
| Hilo de Vidrio (persigue) | F, hasta 3 por combo |
| Lluvia de Esquirlas | en el aire: izq. ×3 |
| Caída del Horno | en el aire: izq., der. |
| Fuego Vivo | mantener E y apuntar |
| Vena Subterránea | S + E, soltar |
| Súper combo final | R, con la energía llena |
| Rastro / Garra / Colmillo EX | S W + izq. / S S + der. / W S W + der. |
| Obra Final | der. junto a un rival aturdido (Maestro: S W + der.) |

**Fluido**: ayuda al apuntar y 30 % menos de daño recibido. **Maestro**: más daño en ambos sentidos, cámara lenta más corta y remates con comando.
Al empezar hay 11 retos con rivales de práctica (N los omite).

**Autoapuntado**: en Fluido fija a 14 m, persigue a 28 m y acerca los golpes hasta 4,4 m; en Maestro ayuda menos.
**Desmembrar**: un golpe fuerte sin bloquear, a un Hueco o Coloso con menos del 65 % de vida, arranca un brazo o una pierna. Sin pierna cojea y no esquiva; sin brazos pega menos.
**Enemigos**: rodean, embisten, encadenan, esquivan golpes fuertes, rompen combos largos en tierra y castigan los fallos. Atacan hasta 3 a la vez en Fluido y 4 en Maestro.
**Tu voz**: menú para grabar o cargar seis gritos. Se guardan solo en ese navegador (`src/voice.ts`).

**Objetivo**: unos corchetes marcan al rival que recibirá el ataque; la mira cambia a rojo al apuntarle. T o la rueda lo fija y la cámara lo sigue; si cae, pasa al siguiente.
**Correr**: doble toque en cualquier dirección, o mantener Shift.
**Poderes** (con espera): 1 Ramas de Vidrio, muro de 7 s que frena enemigos y disparos y al estallar congela; 2 Aliento de Escarcha, congela y un golpe fuerte quiebra; 3-3-3 Danza Arismandi, garras en avance con agarre final; 4 Torbellino del Horno, atrae y levanta; 5 Filo de Tres Cortes, atraviesa la fila y la parte en tres tramos. La jefa no se congela ni se levanta.
**Puño del Horno**: mantener clic derecho 0,55 s y soltar. Gasta 75 de fuego; el brazo crece 5 m, autoapunta hasta 13 m, atrapa, desmiembra con dos apretones en cámara lenta y aplasta con pausa de impacto (daño en área, 5,4 m). Soltar antes hace el Colmillo Solar. A la jefa la golpea sin agarrarla.
Al cargar, Dren se transforma: vidrio negro le cubre medio cuerpo, con púas y corona de un lado. Al aplastar, el suelo colapsa en un cráter real de 1,5 m que se cierra a los 11 s (0,35 m junto a faroles o la jefa).
**Cubrirse**: mantener Q. Frena golpes de frente y gasta aguante; a cero se rompe. No cubre la espalda ni el agarre rojo.
**Enemigos**: Hueco y Coloso: zarpazo, embestida, salto, giro, lanzamiento y agarre. Coloso además carga en carrera y lanza tres rocas. Los Huecos amagan y enlazan cadenas con final variable. Polilla: disparo, abanico y picada. **Lancero de Sal**: estocadas en cadena de largo alcance y barrido. **Brasero de Ceniza**: marca el suelo con explosiones, protege a los suyos y se desvanece si te acercas. **Ireno Vass, el Filo Callado** (minijefe, antes de la Ciudad de las Ventanas): cadenas de ritmo cambiante, desenvaine en línea, ondas de filo, contraataque y caída; a media vida saca la segunda espada. Vencido una vez, no vuelve en esa partida.
**Voces**: archivos en `voz/` con el nombre del ataque; si faltan, habla una voz sintética local.

## Código
- `src/sim`: reglas a 120 pasos por segundo, sin gráficos. `src/view`: Three.js. `src/main.ts`: menús, HUD y efectos.
- `tools/test.js`: pruebas con entradas simuladas (solo en desarrollo).

## Pendiente
Ajuste del tacto con jugadores reales, mando, más personajes, Acto 2.