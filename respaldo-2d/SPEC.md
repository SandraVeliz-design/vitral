# VITRAL: El último fuego — Spec de la beta

> Nombre provisional. Juego original: personaje, mundo, historia, arte y movimientos propios.
> Los juegos de pelea y de acción que nos gustan sirven solo como referencia de ritmo y profundidad.

## 1. Visión

Acción 2D de mundo abierto en navegador. El jugador **dirige el fuego con la mano** y lo convierte en vidrio
para pelear, moverse y rematar.

**Lema:** «No lances el fuego. Contrólalo.»

**Pilares**
1. El poder se dirige, no solo se dispara.
2. Combos de juego de pelea dentro de un mapa continuo, sin pantallas de carga.
3. Fácil de empezar, difícil de dominar.

## 2. Historia

El Gran Horno daba calor a Oriel. Una noche se apagó y la gente quedó convertida en estatuas de vidrio,
incluida Mira, hermana de Dren Askar. Dren guarda la última llama en su brazo de vidrio negro: cada vez que
la llama crece, él pierde un recuerdo. Al reencender el Horno descubrirá que fue él quien lo apagó.

- **Acto 1 (beta):** costa, bosque de ceniza, ruinas, cavernas y el Horno Menor.
- **Acto 2:** la ciudad de vidrio.
- **Acto 3:** salvar a Mira o conservar su memoria.

Se narra con ecos (visiones breves que no detienen el juego) y con el propio escenario. No hay aldeanos con diálogos.

## 3. Personaje: Dren Askar

Maestro vidriero. Cabello gris corto, delantal de cuero quemado, brazo derecho de vidrio negro, fuego turquesa y dorado.

## 4. Controles

| Acción | Tecla |
|---|---|
| Moverse / agacharse | A, D / S |
| Saltar y doble salto | Espacio o W |
| Golpe ligero / fuerte | Clic izquierdo / clic derecho (o J / K) |
| Fuego vivo (mantener; sigue el cursor) | E |
| Hilo de Vidrio (perseguir) | F |
| Esquivar | Shift |
| Bloquear / parry | Q |
| Súper | R |
| Cambiar Fluido / Maestro | Tab |
| Lista de combos / pausa | C / Esc |

## 5. Movimientos

| Movimiento | Comando |
|---|---|
| Tres Cortes | L, L, F |
| Colmillo Solar (eleva) | Mantener F, S + F, o → ↓ → + F (más daño) |
| Hilo de Vidrio | F (tecla) hacia el rival apuntado |
| Lluvia de Esquirlas | En el aire: L, L, L |
| Caída del Horno | En el aire: S + F, o F tras un golpe |
| Rastro Ardiente | ↓ → + L |
| Garra del Horno | ↓ ← + F |
| Vena Subterránea | S + E; sigue al cursor bajo tierra y estalla al soltar |
| Mil Vitrales (súper) | R con la barra llena |
| Obra Final (remate) | ↓ ↓ + F, o F en Fluido, con el rival aturdido |

### Fuego vivo

| Nivel | Duración | Efecto |
|---|---|---|
| 1 | 3 s | Una llama dirigible |
| 2 | 5 s | Atraviesa y deja plataformas de vidrio |
| 3 | 8 s | Dos llamas; el vidrio estalla |

### Caza en el Cielo

Elevar → cámara lenta y acercamiento → Hilo de Vidrio → combo aéreo → Caída del Horno.

**Límites:** 3 enganches por combo, gravedad creciente sobre el rival, menos daño por repetición y por largo de combo.
Los pesados y la jefa solo se elevan o aturden con la guardia rota.

| | Fluido | Maestro |
|---|---|---|
| Autoapuntado del Hilo | Amplio | Estrecho |
| Cámara lenta | Larga | Muy breve |
| Daño | ×1 | ×1.25 y más energía |
| Comandos difíciles | Funcionan | Funcionan |

## 6. Mundo

Mapa continuo de unos 900 metros con cinco zonas, rutas altas y cavernas: Costa de Sal, Bosque de Ceniza,
Ruinas de Oriel, Venas Profundas y Horno Menor. Faroles como puntos de control y fragmentos ocultos de memoria.

## 7. Enemigos

- **Hueco:** normal, cuerpo a cuerpo.
- **Polilla de Hollín:** voladora, dispara.
- **Coloso de Sal:** pesado, con guardia.
- **Madre Escoria (jefa):** 3 fases; se entierra, golpea el suelo y lanza escoria.

## 8. Tecnología

Three.js, TypeScript, Vite y Howler. Las reglas del juego (`src/sim`) no dependen de los gráficos (`src/view`),
lo que facilita la migración a 3D.

## 9. Recursos

Solo CC0: Poly Haven (texturas y cielos) y OpenGameArt (sonidos). Registro en `CREDITS.md`.

## 10. Criterios de aceptación de la beta

- Se puede ir de la costa a la jefa sin cargas y terminar el Acto 1.
- Todos los movimientos de la sección 5 se pueden ejecutar.
- El combo Colmillo Solar → Hilo → aéreo → Caída se logra en ambos modos.
- Se guarda el progreso en el navegador.

## 11. Fuera de la beta

Multijugador, móvil, mando, más personajes, actos 2 y 3, y 3D.

