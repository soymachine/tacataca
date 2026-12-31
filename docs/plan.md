# Tacataca: plan del juego

Dec 31, 2026 · @Dani moya

## Concepto

**Tacataca** es una comedia de supervivencia en 3D: eres Eusebio, 84 años, y tienes que aguantar siete días en la residencia Atardecer Dorado sin perder los huesos, la dignidad ni la herencia.

- **Título:** Tacataca. Es el andador, y también el sonido que marca el ritmo al caminar.
- **Repositorio:** `tacataca`
- **Frase de venta:** «Llegar al baño nunca fue tan épico».
- **Gancho:** caminar es el reto. Ir despacio es seguro, pero no llegas; correr te rompe la cadera.
- **Público:** partidas cortas en navegador, con momentos que la gente quiera grabar y compartir.

### Juegos parecidos

| Juego | Qué hace | Cómo nos separamos |
| --- | --- | --- |
| [Escape from the Nursing Home](https://store.steampowered.com/app/2516870) | Rol con enfermedades, horarios y fuga | No va de fugarse: va de moverse y defender lo tuyo, en días de cinco minutos |
| [Just Die Already](https://store.steampowered.com/app/979070/Just_Die_Already/) | Caos en mundo abierto con ancianos frágiles | Un solo edificio, objetivos claros y tensión constante |

El primero ya usa bastón, achaques y personal que vigila. El andar a ritmo, la dentadura cambiada y los nietos tienen que ser lo que más se vea en el tráiler.

## Objetivo y partida

El objetivo es llegar al domingo, cuando los nietos vienen con un notario, con la mayor herencia posible. Una partida completa son siete días de unos cinco minutos.

### Un día en la residencia

1. **Despertar.** Compruebas qué dentadura te han puesto y lees las tres tareas del día.
2. **Mañana.** Desayuno, pastillero y primer viaje urgente al baño.
3. **Mediodía.** Bingo, trueques y visitas de los nietos.
4. **Siesta.** Pasillos vacíos: buen momento para buscar objetos o recuperar lo robado.
5. **Noche.** Eliges una mejora y escondes tus objetos de valor.

Las tareas son cortas y chocan entre sí: coger sitio en el comedor, recuperar tus dientes, cobrar el bingo, llamar al notario. Cumplir dos de tres basta para pasar de día; la tercera da un premio.

### La semana

| Día | Novedad | Reto principal |
| --- | --- | --- |
| Lunes | Andar y vejiga | Llegar al comedor y al baño |
| Martes | Dentadura cambiada | Encontrar la tuya |
| Miércoles | Primer nieto | Que no encuentre la cartilla |
| Jueves | Bingo y contrabando | Conseguir la pastilla azul |
| Viernes | Suelo mojado y obras | Cruzar la residencia sin caerte |
| Sábado | Baile | Subir la dignidad y ganar aliados |
| Domingo | Nietos y notario | Persecución final a paso de andador |

### Cómo se pierde

- **Tres huesos rotos a la vez:** ingreso en el hospital.
- **Dignidad a cero:** te trasladan a la temida Planta 3.

Al perder repites el día, no la semana.

### Finales

- **Benidorm:** conservas casi toda la herencia y te vas de viaje.
- **Rey de la residencia:** mucha dignidad y muchos aliados.
- **Desheredados:** firmas un testamento a favor del gato.
- **Sin un duro:** los nietos se lo llevan todo y te dejan una foto suya.

## Cámara, controles y movimiento

La cámara es en tercera persona, alta y en tres cuartos, con ángulo fijo y paredes que se recortan. Así se ven las caídas, la cara y lo que viene por el pasillo. En primera persona se perdería casi todo el humor físico.

Hay primeros planos en tres momentos: al ponerte la dentadura, en las discusiones y al romperte algo.

### Controles

| Acción | Teclado | Mando | Móvil |
| --- | --- | --- | --- |
| Caminar | WASD o flechas | Stick izquierdo | Joystick táctil |
| Darse prisa | Shift | RT | Botón mantenido |
| Golpe de andador, a ritmo | Espacio | A | Botón grande |
| Coger, usar, hablar | E | X | Botón contextual |
| Usar objeto guardado | Q | Y | Icono del objeto |
| Recuperar el equilibrio | Dirección contraria | Stick contrario | Joystick contrario |

### Cómo se camina

- **Paso normal:** lento y seguro.
- **Prisa:** el doble de rápido, pero gasta equilibrio. Las curvas, alfombras y suelos mojados gastan más.
- **Tropiezo:** con el equilibrio a cero tienes menos de un segundo para empujar al lado contrario. Si fallas, te caes y se rompe un hueso.
- **Modo tacataca:** con andador, pulsar al ritmo cuatro veces seguidas te lanza a la velocidad máxima sin gastar equilibrio. Un fallo corta la racha.

El ritmo puede ponerse en automático desde las opciones, para quien no oiga la música o juegue en móvil.

## Mecánicas

Todo gira en torno a una tensión: la vejiga te mete prisa y los huesos te piden calma. Las cifras son valores de partida para el prototipo y se ajustarán jugando.

| Sistema | Cómo funciona | Valor inicial |
| --- | --- | --- |
| Equilibrio | Baja con prisa, empujones y suelos malos; sube al parar | 5 s de prisa antes de tropezar |
| Vejiga | Se llena sola; el café y las prisas la aceleran | Llena en 2 min |
| Dignidad | Baja con insultos, accidentes y caídas en público; sube con réplicas y tareas | Accidente: −30 de 100 |
| Huesos | Cada fractura cambia cómo juegas | Cura en 2 días |
| Herencia | Es tu dinero y tu puntuación; los nietos la roban | 10.000 € al empezar |

### Huesos

| Hueso | Efecto |
| --- | --- |
| Cadera | No puedes darte prisa |
| Rodilla | Te desvías hacia un lado |
| Muñeca | No puedes usar el andador |
| Costillas | El equilibrio se recupera más lento |
| Coxis | Sentarte ya no te descansa |

### Vejiga y pañales

Un pañal absorbe una emergencia completa sin perder dignidad. Después pesa: caminas un 10 % más lento hasta que te cambias. Los baños pueden estar ocupados, sin papel o cerrados por limpieza.

### Dentadura

Cada noche alguien mezcla los vasos. La dentadura equivocada te deforma la cara y cambia tus diálogos, y recuperar la tuya exige una cadena de trueques.

| Dentadura | Efecto |
| --- | --- |
| Enorme | Réplicas más fuertes, pero se te cae si corres |
| Diminuta | Silbas al hablar y te oyen llegar |
| De caballo | Asusta a los nietos; nadie te entiende |
| De oro | Vale una fortuna; los nietos te persiguen |
| Ninguna | Solo comes puré; das pena y te regalan cosas |

### La pastilla azul

Es el superbonus: como mucho una al día, escondida o comprada de contrabando. Durante 10 segundos vas a toda velocidad, no te caes y apartas a cualquiera. A cambio no puedes usar el baño y, al terminar, llega un bajón de otros 10 segundos.

En el juego se llama «la Azul», porque Viagra es una marca registrada. El chiste funciona mejor insinuado: música de saxofón, mirada intensa y una manta colocada con prisa.

### Insultos y réplicas

Cuando te insultan tienes tres respuestas y pocos segundos. Una buena réplica sube la dignidad y otra mala la baja; las mejores se aprenden escuchando a otros residentes.

## Objetos, personajes y mapa

Cada objeto resuelve un problema y crea otro. Solo puedes llevar dos.

### Objetos

| Objeto | Ventaja | Inconveniente |
| --- | --- | --- |
| Bastón | La prisa gasta un 40 % menos de equilibrio; engancha objetos lejanos | Ocupa una mano |
| Tacataca | Desbloquea el modo a ritmo; empuja | No sube escalones; hace ruido |
| Pelotas de tenis | Andador silencioso | Resbala en suelo mojado |
| Silla de ruedas a motor | La más rápida | Batería corta y malos frenos |
| Zapatillas antideslizantes | El suelo mojado no afecta | Un poco más lento |
| Pañal | Una emergencia gratis | Pesa después |
| Flan | Moneda de trueque | Se lo comen si lo dejas a la vista |
| Café | Más velocidad | Llena la vejiga |
| La Azul | 10 s invencible | Bajón posterior |

### Personajes

| Personaje | Papel |
| --- | --- |
| Eusebio o Maruja | Protagonista a elegir, mismas reglas |
| Doña Virtudes | Insulta con una precisión admirable |
| Don Anselmo | Te confunde con su capitán; si le sigues la corriente, te ayuda |
| Paquita la del bingo | Contrabando: flanes, pañales y la Azul |
| Enfermera Remedios | Te frena si corres; te cura si te caes |
| Directora Montalvo | Recorta en todo y decide quién va a la Planta 3 |
| Borja, nieto | Finge cariño mientras registra cajones |
| Jimena, nieta | Te trae papeles para firmar escondidos en postales |
| Izan, bisnieto | Te roba el andador para jugar |
| Notario | Señal del final; los dos bandos quieren su firma |

### Mapa

Es una sola planta en anillo, para que siempre haya dos rutas. El baño queda lejos de todo a propósito.

| Zona | Para qué sirve | Peligro |
| --- | --- | --- |
| Tu habitación | Dormir, esconder valores | Registros de los nietos |
| Pasillo principal | Conecta todo | Carros, suelo mojado |
| Comedor | Tareas y flanes | Peleas por el sitio |
| Sala de la tele | Insultos, trueques, bingo | Dignidad |
| Baños | Aliviar la vejiga | Cola |
| Enfermería | Curas y pañales | Remedios |
| Lavandería | Atajo y contrabando | Vapor y escalones |
| Jardín | Visitas y persecución final | Gravilla y palomas |

## Tono, arte y sonido

Nos reímos con los abuelos, no de ellos. Los villanos son los nietos y la directora; los residentes son listos, tercos y tienen las mejores frases.

- **Demencia:** el chiste nunca es la enfermedad. Los insultos vienen sobre todo de residentes lúcidos y con mala leche. Los desorientados viven su propia aventura, y seguirles la corriente tiene premio.
- **Caídas:** exageradas y de dibujos animados, con crujido cómico y sin sangre.
- **Arte:** formas simples con aspecto de plastilina, cabezas grandes y manos enormes. Verde hospital y crema para el edificio; colores vivos para lo que se puede usar.
- **Cara:** la boca se deforma en tiempo real según la dentadura. Es la imagen que vende el juego.
- **Música:** pasodoble y bolero que se aceleran con la vejiga. El golpe del andador es la percusión.
- **Voces:** murmullos inventados con subtítulos, que cambian con cada dentadura. Abarata traducir a otros idiomas.

## Tecnología y despliegue

TypeScript con Three.js y Vite. Compila a una carpeta estática que se sube a cualquier alojamiento, y más adelante se puede empaquetar para Steam con Electron.

| Pieza | Elección | Motivo |
| --- | --- | --- |
| Lenguaje | TypeScript | Detecta errores antes de jugar; ayuda mucho al trabajar con Claude |
| Gráficos | Three.js | 3D web maduro y muy documentado |
| Compilación | Vite | Recarga inmediata y versión web con un comando |
| Física | Rapier | Choques, empujones y caídas |
| Interfaz | HTML y CSS | Menús, textos y barras sin cargar la escena 3D |
| Audio | Web Audio | Reloj preciso, imprescindible para el ritmo |
| Pruebas | Vitest y Playwright | Reglas sin gráficos, y partidas reales en navegador |

### Estructura del repositorio

```text
tacataca/
  CLAUDE.md          normas, comandos y arquitectura
  src/
    core/            reglas puras: equilibrio, vejiga, huesos, días
    data/            objetos, personajes, diálogos y valores (JSON)
    game/            escena, cámara, personajes, física
    audio/           ritmo, música y efectos
    ui/              menús, barras y diálogos
    platform/        guardado y logros: web ahora, Steam después
  public/            modelos GLB, texturas y sonidos
  tests/
```

### Normas técnicas

- `core/` no importa Three.js ni usa el navegador. Así se simulan miles de días para equilibrar el juego.
- El azar usa una semilla, para poder repetir cualquier partida.
- Todos los textos van en archivos de idioma desde el principio.
- El ritmo se mide con el reloj de audio, nunca con los fotogramas.
- Objetivo: 60 fps en un portátil normal y menos de 25 MB de descarga inicial.

### Publicar

`npm run build` genera `dist/`. Esa carpeta se sube a itch.io como ZIP, o se publica sola en Cloudflare Pages o GitHub Pages con cada cambio en `main`. Las rutas deben ser relativas (`base: './'` en Vite) para que funcione en los tres.

## Recursos con fal.ai

Los modelos, sonidos e imágenes se generan con fal.ai durante el desarrollo y se guardan en el repositorio. El juego publicado nunca llama a fal.ai.

| Recurso | Modelo de partida | Uso |
| --- | --- | --- |
| Imagen de referencia | A elegir en el catálogo | Fijar el estilo antes de pasar a 3D |
| Modelo 3D | [Meshy 7.1](https://fal.ai/models/fal-ai/meshy/v7.1/image-to-3d/llms.txt), con modo low-poly | Personajes y objetos en GLB |
| Esqueleto | [Meshy Rigging](https://fal.ai/models/fal-ai/meshy/rigging/api) | Animar personajes humanoides |
| Efectos | [ElevenLabs SFX v3](https://fal.ai/models/elevenlabs/sound-effects/v3/llms.txt) | Golpes, crujidos, cisterna, murmullos |
| Música | [ElevenLabs Music](https://fal.ai/models/fal-ai/elevenlabs/music/llms.txt) | Pasodoble y bolero |

- **Clave:** `FAL_KEY` vive en el entorno, nunca en el código ni en la web publicada.
- **Registro:** cada recurso guarda su prompt, modelo y fecha en `assets/manifest.json`.
- **Orden:** primero una imagen de estilo aprobada; después, todo lo demás a partir de ella.
- **Boca:** las deformaciones de la dentadura se hacen a mano o por código, porque un modelo generado no las trae preparadas.
- **Golpe del andador:** se recorta para que suene justo al pulsar, sin silencio inicial.

## Fases

Primero se prueba si caminar hace gracia; solo después se construye el resto. Cada fase tiene una condición para seguir.

| Fase | Qué incluye | Se avanza si |
| --- | --- | --- |
| 1. Pasillo | Cajas grises, andar, equilibrio, caída, andador a ritmo y vejiga | Quien lo prueba se ríe y repite sin que se lo pidas |
| 2. Un lunes completo | Cinco zonas, tres tareas, bastón, pañal, dentadura, Doña Virtudes, Remedios y Borja | Un desconocido termina el día sin ayuda |
| 3. Demo web | Arte y sonido definitivos de ese día, publicado en itch.io | La mayoría acaba la demo y pide más |
| 4. La semana | Siete días, todos los personajes, bingo, la Azul y finales | Se completa en unos 35 minutos y apetece repetir |
| 5. Steam | Electron, logros, guardado en la nube y mando | La demo web ha demostrado interés |

Fuera de la primera versión: multijugador, varias plantas, editor de personajes y voces reales.

## Decisiones pendientes

- [ ] ¿Humor blanco o más gamberro? Cambia los insultos y la pastilla azul.
- [ ] ¿Se juega en móvil desde la demo o solo en ordenador?
- [ ] ¿Español e inglés desde el principio?
- [ ] Declarar en Steam el arte, el sonido y los textos hechos con IA al preparar la ficha.
- [ ] Revisar si Tacataca está registrado como marca antes de publicar.
