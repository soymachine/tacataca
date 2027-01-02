# El bucle de juego, cuarta ronda: tres juegos que se entienden de un vistazo

2 de enero de 2027 · Propuesta. Las nueve ideas anteriores (`bucle-de-juego.md`, `-2` y `-3`) no convencieron a Dani. Nada de esto está en el juego ni cambia `plan.md` hasta que elija.

Ninguna idea se ha jugado. Las cifras son puntos de partida.

## Qué cambia en esta ronda

Dani no ha dicho qué falla en las nueve, así que esto es una suposición: todas había que explicarlas. Ahora hay dos reglas.

1. **Se entiende mirando una imagen.** Una carrera, una multitud, un tablero. El bucle de base ya se sabe que engancha; lo nuestro es lo que le añadimos.
2. **Lo que haces al principio se queda en el juego y te lo encuentras al final.** No como número: como rival, como pared o como sala.

| | 1. La Copa del Tacataca | 2. Domingo de visita | 3. De aquí no se mueve nada |
| --- | --- | --- | --- |
| En una frase | Carreras clandestinas de andadores, con paradas en el baño | Aguantas diez minutos a una familia que no para de llegar | Defiendes los muebles de la residencia, turno a turno |
| Bucle | Correr → ganar → elegir pieza → correr contra las que dejaste | Dormir visitas → coger caramelos → elegir truco → vienen más | Ver qué harán → estropeárselo → salvar la sala → usarla en la siguiente |
| Lo que da gusto | Una curva clavada | Dormir a veinte de golpe | Que dos mozos se choquen por tu culpa |
| ¿Por qué otra vez? | «Medio segundo y le gano» | «Ahora pruebo solo con caramelos» | «Había una forma de salvar la tele» |
| El principio pesa al final porque… | en la final corres contra las piezas que dejaste pasar | los que dormiste son las paredes del último minuto | las salas que salvaste pelean contigo |
| Partida | 15 min, cinco carreras | 10 min | 20 min, cuatro salas |
| Conserva el andar | Sí, es todo | Sí, es lo único que controlas | No; se mueve por casillas |
| Riesgo mayor | Que conducir el andador no dé gusto | Que haya muchos juegos así | Que sea lento para este humor |

**Haría la 1.** Es la única que parece nacer del título. Convierte en ventaja lo que ya tenemos (andar, ritmo, equilibrio y vejiga) y se puede saber pronto si funciona: o una vuelta sola divierte, o no.

---

## 1. La Copa del Tacataca

De noche, cuando Remedios apaga las luces, los pasillos son un circuito. Cuatro andadores, seis vueltas y una mesa con cafés. El baño son los boxes.

**Bucle principal.** Corres → según el puesto eliges pieza → los rivales montan las que dejas → la siguiente carrera es contra ellas.

**El verbo: tomar la curva.** Antes de la curva clavas el andador en el suelo y giras alrededor de él. Si lo sueltas al ritmo, sales lanzado. Si aguantas demasiado, pierdes equilibrio y te vas al suelo. Una vuelta son cuatro curvas: se aprende en un minuto y se mejora durante horas.

**La decisión: café y baño.** Cada vuelta puedes coger un café. Corres más, pero llena la vejiga. Con ella muy llena andas con las rodillas juntas, y si revienta pierdes la carrera. Parar en el baño la vacía y cuesta cinco segundos; si hay alguien dentro, once. Desde el pasillo se ve el cartel de ocupado.

### De dónde sale el final del juego

**Las piezas que no coges las llevan tus rivales.** Tras cada carrera hay cuatro sobre la mesa. Eliges antes cuanto mejor quedes, y el resto se reparte.

- ¿Coges el termo, que es lo que te va bien?
- ¿O el pañal, que no lo necesitas, pero con él Virtudes no tendrá que parar?

En la final tienes delante la parrilla que has ido montando tú. Si te gana, sabes en qué carrera empezó.

| Momento | Qué piensas |
| --- | --- |
| Principio | Aprender las curvas y no reventar |
| Mitad | ¿Mejoro lo mío o dejo sin nada a Virtudes? |
| Final | Cuatro andadores muy distintos y un circuito que conoces de memoria |

### Una partida

Cinco carreras de unos dos minutos, con una pausa corta para elegir pieza. **Objetivo:** ganar la final. Si en una carrera quedas el último, la directora te quita una pieza. Con dos últimos puestos, se acaba la copa.

### Economía

| Recurso | Se gana | Se gasta | Tipo |
| --- | --- | --- | --- |
| Turno para elegir | Quedando mejor en la carrera | En la pieza que coges o que quitas a otro | Escaso |
| Huecos del andador | Tres, fijos | Cada pieza ocupa uno; para poner otra hay que soltar una, y se la queda un rival | Muy escaso |
| Vejiga libre | Parando en el baño | En cafés | Se decide cada vuelta |
| Copas | Ganando la final | Abrir un piloto o un circuito | Se conserva |

### Progresión

Las piezas cambian cómo se corre, no solo cuánto:

- **Pelotas de tenis.** Derrapas más largo, pero en mojado no frenas.
- **Cesta.** Guardas un café y lo tomas cuando quieras.
- **Bocina.** El de delante se aparta, y se enciende la luz de Remedios.
- **Bastón.** Te enganchas al de delante en las rectas.

**Lo que queda.** Pilotos con otra forma de correr (Virtudes estorba, Anselmo no gira, pero nadie lo mueve), circuitos nuevos y tu mejor vuelta, que corre contigo como un fantasma.

**Cómo se complica.** Con lo que llevan los rivales y con el circuito: suelo fregado, un carro que cambia de sitio, Remedios, que baja a ver qué es ese ruido.

**Lo que se ve y se oye.** El pasodoble sube en la última vuelta. El andador chirría en la curva y suelta un chasquido si la clavas.

**Por qué volver.** Por medio segundo. Y por un circuito del día, igual para todos, para picarte con tu hermano.

### Lo que dicen los números

He simulado 4.000 carreras de cada tipo (`bucle-de-juego-4-carrera.mjs`), sin curvas ni choques.

| Cómo se corre | Tiempo medio |
| --- | --- |
| Sin café | 145 s |
| Café solo en las dos últimas vueltas | 138 s |
| Café siempre, baño solo al límite | 138 s |
| Café siempre, baño en cuanto aprieta | 132 s |
| Mirando si el baño está libre y cuántas vueltas quedan | 126 s |

Decidir gana a cualquier manía. Con los primeros valores no era así: parar siempre pronto daba casi lo mismo, y hubo que alargar la cola del baño.

También importan las piezas. Quien coge las que más corren y deja el resto gana solo el 36 % de las copas. Quien piensa en lo suyo, el 97 %; quien deja sin nada a los rivales, el 88 %.

**Lo que no está bien todavía:** esas dos últimas cifras son demasiado altas. Los rivales simulados son torpes, y habría que hacerlos más listos.

### Riesgos

- **Si conducir el andador no da gusto, no hay juego.** Es lo primero que hay que probar.
- El pasillo de hoy es recto. Hace falta un circuito en anillo, con formas sencillas para empezar.
- Cuatro rivales iguales aburren. Cada uno necesita su manía.
- «Sobrevivir» queda más ligero. Lo sostienen la vejiga, los huesos y Remedios.

---

## 2. Domingo de visita

Son las cinco y se abren las puertas. Vienen los hijos, los nietos, los primos y uno que nadie conoce. Todos quieren lo mismo: un beso, una foto y hablar del testamento. Eusebio solo quiere llegar a la cena.

**Bucle principal.** Andas entre ellos → tus manías los van durmiendo → sueltan caramelos → con los caramelos eliges otro truco → llegan más.

**El verbo: esquivar.** Solo te mueves. Lo demás sale solo: la batallita duerme a quien se queda cerca, el bastón barre a los lados. Da gusto pasar por el hueco justo con treinta personas detrás.

**La decisión.** Cada medio minuto, un truco entre tres. Solo caben cuatro. Y siempre hay otra más pequeña: ¿entro a por esos caramelos o me aparto?

### De dónde sale el final del juego

**Quien se duerme se queda ahí, en su silla, y nadie pasa por encima.** Los que duermes en el minuto dos son las paredes del minuto nueve. Con una buena fila te haces un pasillo que solo tú conoces; con una mala, te encierras. El ruido los despierta: correr con el andador te salva ahora y te abre un agujero en la pared.

| Momento | Cómo es |
| --- | --- |
| Principio | Diez personas y sala vacía. Eliges dónde dormirlos |
| Mitad | Dos trucos se juntan y nace uno nuevo |
| Final | Doscientos, tu laberinto y la familia entera para la foto de grupo |

**Dos trucos se juntan.** Caramelo y batallita: van al caramelo y se duermen todos allí. Bastón y dentadura: la dentadura sale volando y vuelve.

### Una partida

Diez minutos, hasta la cena. **Objetivo:** llegar. Cada tres minutos viene alguien con quien los trucos no valen y hay que pensar: la suegra, que no se duerme; los gemelos, que despiertan a todos; el notario. Si la paciencia llega a cero, firmas lo que te pongan y se acaba.

### Economía

| Recurso | Se gana | Se gasta | Tipo |
| --- | --- | --- | --- |
| Caramelos | Durmiendo visitas | Trucos | Común. Hay que ir a por ellos |
| Huecos de truco | Cuatro, fijos | Cada truco ocupa uno; juntar dos libera uno | Escaso |
| Sitio en la sala | No se gana | Cada dormido ocupa | Es la tensión de la partida |
| Visitas nuevas en el álbum | Durmiendo a alguien especial | Abren un truco o una sala | Se conserva |

**Cómo se complica.** No solo son más: cambian. Niños que corren, primos que empujan las sillas, el del móvil que te deslumbra.

**Lo que se ve y se oye.** Bostezos en cadena y cabezas que caen a la vez. Cuantos más dormidos, más fuerte el ronquido de la sala.

**Por qué volver.** Otra pareja de trucos, otra sala y llegar un minuto más lejos.

### Riesgos

- Es un tipo de juego muy visto, desde Vampire Survivors. Lo propio es la pared de dormidos.
- Doscientas personas con esqueleto no van fluidas en un navegador. Habría que simplificarlas de lejos.
- El ritmo del andador pierde peso.

**Lo que no he comprobado:** nada, de momento. Lo primero sería ver si las paredes ayudan o solo estorban.

---

## 3. De aquí no se mueve nada

La directora Montalvo ha vendido los muebles. Cada tarde llegan los mozos a por una sala. Tres abuelos lentos contra gente joven y fuerte: por fuerza no se gana, así que hay que estorbar con cabeza.

**Bucle principal.** Ves qué se va a llevar cada mozo → mueves a tus tres abuelos para estropearlo → aguantas cinco turnos → la sala salvada te ayuda en la siguiente → vienen más mozos y mejor organizados.

**El verbo: desviar.** No se pega a nadie. Cada mozo anuncia su movimiento y lo cumple aunque lo muevas. Si lo empujas una casilla, agarra al compañero en vez de la tele.

- **Eusebio** empuja con el andador.
- **Virtudes** insulta desde lejos y el mozo se da la vuelta, ofendido.
- **Paquita** engancha con el bastón y atrae.

Un mueble aguanta un tirón; con el segundo se lo llevan. Nada es azar durante el turno: si pierdes la tele, la has perdido tú.

**La decisión.** Casi nunca llegas a todo. ¿Salvas la tele o el radiador?

### De dónde sale el final del juego

**Cada sala salvada trabaja para ti el resto de la partida, y la perdida se queda vacía.**

- La cocina da un café: repetir un turno.
- La capilla toca la campana: los mozos pierden un turno.
- La lavandería friega: un suelo por el que todos resbalan.

La última tarde vienen a por la residencia entera. La defiendes con lo que salvaste, y en las salas vacías no hay dónde esconderse.

| Momento | Cómo es |
| --- | --- |
| Principio | Dos mozos y una sala. Cada abuelo, a lo suyo |
| Mitad | Eliges qué sala defender hoy y cuál das por perdida |
| Final | Cinco mozos, tres salas a favor y turnos de «si este empuja a ese…» |

### Una partida

Cuatro salas de cinco turnos, unos veinte minutos. **Objetivo:** que en la cena quede donde sentarse.

### Economía

| Recurso | Se gana | Se gasta | Tipo |
| --- | --- | --- | --- |
| Muebles salvados | En cada sala | Cambiar uno por un truco nuevo, y te quedas sin el mueble | Común |
| Ayudas de las salas | Salvándolas | Una vez por tarde | Escaso |
| Abuelos | Terminando partidas | Eliges tres | Se conserva |

**Cómo se complica.** Con mozos distintos: uno carga dos cosas, otro trae carretilla, el capataz cambia las órdenes.

**Lo que se ve y se oye.** Cada turno es un golpe de teatro: el choque, la caída de culo, la tele que tiembla y no cae.

**Por qué volver.** Otro trío de abuelos, otras salas y ese turno que tenía solución.

### Lo que dicen los números

He simulado 150 salas de seis muebles con tres mozos (`bucle-de-juego-4-muebles.mjs`).

| Cómo se juega | Muebles que salva |
| --- | --- |
| Sin hacer nada | 0,1 de 6 |
| Cada abuelo hace lo mejor que ve | 3,4 de 6 |
| Pensando el turno entero | 4,1 de 6 |

Pensar sirve, aunque de momento menos de lo que debería. Al principio un solo tirón se llevaba el mueble y era casi imposible: se salvaban dos de seis.

### Riesgos

- Es pausado. El humor físico se ve, pero no lo manejas tú.
- Le debe mucho a Into the Breach. Lo propio son las salas que trabajan para ti.
- Se pierden el andar y el ritmo.

---

## Descartadas

- **Construir un vehículo para llegar cada vez más lejos hacia Benidorm.** Buen bucle, pero sale de la residencia y ya descartamos fugarse.
- **Duelos de insultos con frases que aprendes de quien te insulta.** El principio pesa mucho al final, pero es casi todo texto y habría que escribir cientos.

## Qué haría primero

Las nueve anteriores se han descartado en papel. Propongo que esta vez se juegue algo.

**Si eliges la 1:** un circuito en anillo con formas sencillas, Eusebio solo y el cronómetro. Curvas, ritmo y choques. Ni rivales, ni cafés, ni piezas. Si no quieres bajar tu tiempo, se deja ahí. Después, por orden: café y baño, un rival, las piezas y la copa.

**Si eliges la 2:** una sala, treinta visitas y dos trucos, con los dormidos haciendo de pared.

**Si eliges la 3:** una sala de cinco turnos con tres abuelos.

**Si no sabes cuál:** las tres pruebas, muy pequeñas y con cajas grises, para decidir jugando.

Ninguna gasta en fal.ai ni cambia el juego publicado. El lunes se queda como está. Si alguna funciona, habría que rehacer las fases 3 y 4 de `plan.md`.

### Cómo se guardaría la 1 (para quien lo programe)

Reglas en `src/core/`, valores en `src/data/`, textos en `src/locales/es.json`.

```ts
/** Un corredor, sea el jugador o un rival. */
interface Racer {
  who: PilotId;
  parts: PartId[];        // tres como mucho
  lap: number;
  along: number;          // metros recorridos del circuito
  bladder: number;        // 0-1
  drift: { side: -1 | 1; held: number } | null;
}

/** Una copa de cinco carreras. */
interface Cup {
  seed: number;
  leg: 1 | 2 | 3 | 4 | 5;
  grid: { who: PilotId; parts: PartId[]; lasts: number }[];
  table: PartId[];        // lo que se reparte tras la carrera, por orden de llegada
}

/** Lo que queda entre copas. */
interface Save {
  version: 1;
  cups: number;
  pilots: PilotId[];
  tracks: TrackId[];
  best: Record<TrackId, { seconds: number; path: { x: number; z: number; heading: number }[] }>;
}
```

El jugador simulado mediría lo importante: que clavar curvas, decidir bien los cafés y elegir bien las piezas pesen parecido, y que ninguna copa esté ganada antes de la final.
