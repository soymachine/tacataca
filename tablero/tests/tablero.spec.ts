import { type Locator, type Page, expect, test } from '@playwright/test';
import { type Semilla, type Tarea, simular } from './base-simulada';

const hace = (dias: number): string => new Date(Date.now() - dias * 86_400_000).toISOString();
const tarjeta = (d: Record<string, unknown>) => ({
  texto: '', tipo: 'idea', estado: 'ideas', area: '', madre: '', rama: '', sesion: '', enlace: '',
  creado: hace(5), tocado: hace(5), novedades: [{ f: hace(5), q: 'Sesión A', t: 'Tarjeta creada.' }], ...d,
});
const SEMILLA: Semilla = {
  'areas/sonido': { nombre: 'Sonido', hay: 'Pasodoble\nPasos de goma', falta: 'Voces', orden: 1 },
  'areas/vecinos': { nombre: 'Vecinos', hay: 'Doña Virtudes', falta: '', orden: 2 },
  'estado/principal': { rama: 'main', entradas: [{ f: hace(1), t: 'Entró el plano' }, { f: hace(2), t: 'Entró la dentadura' }] },
  'tarjetas/voces': tarjeta({ titulo: 'Voces con sílabas', area: 'sonido' }),
  'tarjetas/gestos': tarjeta({ titulo: 'Gestos de los vecinos', tipo: 'mejora', estado: 'curso', area: 'vecinos', rama: 'claude/gestos', sesion: 'Sesión A', enlace: 'https://claude.ai/code/x' }),
  'tarjetas/parpadeo': tarjeta({ titulo: 'Que parpadeen', tipo: 'mejora', area: 'vecinos', madre: 'gestos' }),
  'tarjetas/mapa': tarjeta({ titulo: 'El plano corta la racha', tipo: 'bug', estado: 'curso', novedades: [{ f: hace(1), q: 'Sesión B', t: 'Localizado.' }] }),
  'tarjetas/rara': { titulo: 'Solo título', estado: 'loquesea', area: 'perdida', novedades: 'mal' },
};
const abrir = async (page: Page, modo: 'bien' | 'sin-base' | 'falla' = 'bien', hash = '', tarea: Tarea = 'arranca'): Promise<void> => {
  await page.addInitScript(simular, { semilla: SEMILLA, modo, tarea });
  await page.goto(`./${hash}`);
};
const col = (page: Page, id: string): Locator => page.locator(`[data-columna=${id}]`);
const tar = (page: Page, id: string): Locator => page.locator(`[data-tarjeta="${id}"]`);
const leer = (page: Page, ruta: string) =>
  page.evaluate((r) => (window as unknown as { __leer(r: string): Record<string, never> | null }).__leer(r), ruta) as Promise<any>;
const otra = (page: Page, ruta: string, d: Record<string, unknown>) =>
  page.evaluate(([r, x]) => (window as unknown as { __otra(r: unknown, d: unknown): void }).__otra(r, x), [ruta, d]);
const foto = (page: Page, nombre: string) =>
  page.screenshot({ path: `test-results/capturas/${test.info().project.name}-${nombre}.png`, animations: 'disabled' });

/** Arrastra de verdad: con ratón en ordenador, con el dedo (manteniendo pulsado) en móvil. */
async function arrastrar(page: Page, id: string, a: string): Promise<void> {
  await tar(page, id).scrollIntoViewIfNeeded();
  const o = (await tar(page, id).boundingBox())!;
  const x = o.x + o.width / 2;
  const y = o.y + 24;
  if (test.info().project.name === 'ordenador') {
    const d = (await col(page, a).boundingBox())!;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 12, y + 8);
    await page.mouse.move(d.x + d.width / 2, d.y + 120, { steps: 8 });
    await foto(page, 'arrastrando');
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const dedo = (type: 'touchStart' | 'touchMove' | 'touchEnd', px = 0, py = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }] });
  const ancho = page.viewportSize()!.width;
  await dedo('touchStart', x, y);
  await page.waitForTimeout(350);
  // En el borde, el tablero se desplaza solo hasta que la columna queda bajo el dedo.
  for (let i = 0; i < 60; i++) {
    const d = (await col(page, a).boundingBox())!;
    if (d.x > 0 && d.x < ancho * 0.4) break;
    await dedo('touchMove', ancho - 12 - (i % 2), y + 10);
    await page.waitForTimeout(60);
  }
  await dedo('touchMove', ancho / 2, y + 30); // Lejos del borde, para que se pare.
  await page.waitForTimeout(80);
  await foto(page, 'arrastrando');
  await page.waitForTimeout(80);
  await dedo('touchEnd');
}

test('enseña columnas, datos de las tarjetas y avisos', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await abrir(page);
  await expect(tar(page, 'gestos')).toContainText('Vecinos');
  await expect(tar(page, 'gestos')).toContainText('claude/gestos');
  await expect(tar(page, 'gestos')).toContainText('Sesión A');
  await expect(tar(page, 'gestos')).toContainText('Ha salido 1 tarjeta');
  await expect(tar(page, 'parpadeo')).toContainText('Sale de «Gestos de los vecinos»');
  await expect(tar(page, 'gestos')).toContainText('5 días sin novedades');
  await expect(tar(page, 'mapa')).not.toContainText('sin novedades');
  await expect(tar(page, 'voces')).not.toContainText('sin novedades');
  await expect(col(page, 'ideas').locator('[data-tarjeta=rara]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole('link', { name: 'Probar el juego' })).toHaveAttribute('href', 'https://soymachine.github.io/tacataca/');
  await foto(page, 'tablero');
  expect(errores).toEqual([]);
});

test('crear, ver tras recargar y deshacer', async ({ page }) => {
  await abrir(page);
  await expect(tar(page, 'voces')).toBeAttached();
  await page.getByRole('button', { name: /Nueva/ }).click();
  await page.getByLabel('Título').fill('Bingo de los jueves: ¿línea?');
  await page.getByLabel('Descripción').fill('Con Paquita.');
  await page.locator('#f-tipo').click();
  await page.getByRole('option', { name: 'Mejora' }).click();
  await page.locator('#f-area').click();
  await page.getByRole('option', { name: 'Vecinos' }).click();
  await foto(page, 'formulario');
  await page.getByRole('button', { name: 'Crear tarjeta' }).click();
  await expect(tar(page, 'bingo-de-los-jueves-linea')).toContainText('Vecinos');
  const d = await leer(page, 'tarjetas/bingo-de-los-jueves-linea');
  expect(Object.keys(d).sort()).toEqual(['area', 'creado', 'enlace', 'estado', 'madre', 'novedades', 'rama', 'sesion', 'texto', 'tipo', 'titulo', 'tocado']);
  expect(d).toMatchObject({ tipo: 'mejora', area: 'vecinos', estado: 'ideas', novedades: [{ q: 'Dani' }] });
  await page.reload();
  await expect(tar(page, 'bingo-de-los-jueves-linea')).toBeAttached();

  // Otra con el mismo título no pisa a la primera, y se puede deshacer.
  await page.getByRole('button', { name: /Nueva/ }).click();
  await page.getByLabel('Título').fill('Bingo de los jueves: ¿línea?');
  await page.getByRole('button', { name: 'Crear tarjeta' }).click();
  await expect(tar(page, 'bingo-de-los-jueves-linea-2')).toBeAttached();
  await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Deshacer' }).click();
  await expect(tar(page, 'bingo-de-los-jueves-linea-2')).toHaveCount(0);
  await expect(tar(page, 'bingo-de-los-jueves-linea')).toBeAttached();
});

test('arrastrar a otra columna y deshacer', async ({ page }) => {
  await abrir(page);
  await arrastrar(page, 'voces', 'curso');
  await expect(col(page, 'curso').locator('[data-tarjeta=voces]')).toBeAttached();
  await expect.poll(async () => (await leer(page, 'tarjetas/voces')).estado).toBe('curso');
  expect((await leer(page, 'tarjetas/voces')).novedades.at(-1)).toMatchObject({ q: 'Dani', t: 'Pasa de Ideas a En curso.' });
  await expect(tar(page, 'voces')).not.toContainText('sin novedades');
  await page.locator('header').getByRole('button', { name: 'Deshacer' }).click();
  await expect(col(page, 'ideas').locator('[data-tarjeta=voces]')).toBeAttached();
  expect((await leer(page, 'tarjetas/voces')).novedades).toHaveLength(1);
});

test('editar, apuntar una novedad y no pisar a otra sesión', async ({ page }) => {
  await abrir(page);
  await tar(page, 'gestos').click();
  await expect(page.getByRole('dialog')).toContainText('Lleva 5 días en curso sin novedades');
  await expect(page.getByRole('link')).toHaveAttribute('href', 'https://claude.ai/code/x');
  await page.getByLabel('Apuntar una novedad').fill('Ya mueven las cejas.');
  await page.getByRole('button', { name: 'Apuntar' }).click();
  await expect(page.getByRole('dialog').locator('li').first()).toContainText('Ya mueven las cejas.');
  await expect(page.getByRole('dialog')).not.toContainText('sin novedades');
  await foto(page, 'ficha');

  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Título').fill('Gestos y cejas');
  // Mientras tanto, otra sesión cambia otro dato: se conservan los dos.
  await otra(page, 'tarjetas/gestos', { rama: 'claude/otra' });
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('dialog')).toContainText('Gestos y cejas');
  expect(await leer(page, 'tarjetas/gestos')).toMatchObject({ titulo: 'Gestos y cejas', rama: 'claude/otra' });

  // Si cambia el mismo dato, avisa antes de pisarlo y no pierde lo escrito.
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Título').fill('El mío');
  await otra(page, 'tarjetas/gestos', { titulo: 'El de otra' });
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Otra sesión ha cambiado esto' })).toBeVisible();
  await expect(page.getByLabel('Título')).toHaveValue('El mío');
  expect((await leer(page, 'tarjetas/gestos')).titulo).toBe('El de otra');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect.poll(async () => (await leer(page, 'tarjetas/gestos')).titulo).toBe('El mío');

  // Deshacer tampoco pisa lo que otra sesión haya cambiado después.
  await otra(page, 'tarjetas/gestos', { titulo: 'Cambiado después' });
  await page.keyboard.press('Escape');
  await page.locator('header').getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'No se deshace' })).toBeVisible();
  expect((await leer(page, 'tarjetas/gestos')).titulo).toBe('Cambiado después');
});

test('borrar y recuperar tal como estaba', async ({ page }) => {
  await abrir(page);
  await expect(tar(page, 'gestos')).toBeAttached();
  const antes = await leer(page, 'tarjetas/gestos');
  await tar(page, 'gestos').click();
  await page.getByRole('button', { name: 'Borrar' }).click();
  await expect(tar(page, 'gestos')).toHaveCount(0);
  expect(await leer(page, 'tarjetas/gestos')).toBeNull();
  await expect(tar(page, 'parpadeo')).toContainText('gestos (borrada)');
  await foto(page, 'borrada');
  if (test.info().project.name === 'ordenador') await page.keyboard.press('Control+z');
  else await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Deshacer' }).click();
  await expect(tar(page, 'gestos')).toBeAttached();
  expect(await leer(page, 'tarjetas/gestos')).toEqual(antes);
});

test('sacar una tarjeta de otra', async ({ page }) => {
  await abrir(page);
  await tar(page, 'mapa').click();
  await page.getByRole('button', { name: 'Sacar otra de aquí' }).click();
  await page.getByLabel('Título').fill('Plano de varias plantas');
  await page.getByRole('button', { name: 'Crear tarjeta' }).click();
  await expect(tar(page, 'plano-de-varias-plantas')).toContainText('Sale de «El plano corta la racha»');
  expect((await leer(page, 'tarjetas/plano-de-varias-plantas')).madre).toBe('mapa');
});

test('buscar y filtrar', async ({ page }) => {
  await abrir(page);
  const todas = page.locator('[data-tarjeta]');
  await expect(todas).toHaveCount(5);
  await page.getByLabel('Buscar tarjetas').fill('SILABAS');
  await expect(todas).toHaveCount(1);
  await page.getByLabel('Buscar tarjetas').fill('localizado');
  await expect(tar(page, 'mapa')).toBeAttached();
  await expect(todas).toHaveCount(1);
  await page.getByLabel('Buscar tarjetas').fill('');
  await page.getByLabel('Filtrar por área').click();
  await page.getByRole('option', { name: 'Vecinos' }).click();
  await expect(todas).toHaveCount(2);
  await page.getByLabel('Filtrar por tipo').click();
  await page.getByRole('option', { name: 'Bug' }).click();
  await expect(todas).toHaveCount(0);
  await foto(page, 'filtros');
  await page.getByRole('button', { name: /Quitar filtros/ }).click();
  await expect(todas).toHaveCount(5);
});

test('vista del proyecto', async ({ page }) => {
  await abrir(page);
  await page.getByRole('tab', { name: 'El proyecto' }).click();
  await expect(page.locator('[data-area=sonido]')).toContainText('Pasos de goma');
  await expect(page.locator('[data-area=sonido]')).toContainText('Voces');
  await expect(page.getByText('Entró el plano')).toBeVisible();
  await foto(page, 'proyecto');
  await page.locator('[data-area=vecinos]').getByRole('button').click();
  await expect(page.locator('[data-tarjeta]')).toHaveCount(2);
});

test('sin base de datos y con fallos al guardar, lo dice', async ({ page }) => {
  await abrir(page, 'sin-base');
  await expect(page.locator('p[role=status]')).toContainText('no se puede llegar a los datos');
  const p2 = await page.context().newPage();
  await abrir(p2, 'falla', '#t-voces');
  await p2.getByLabel('Apuntar una novedad').fill('algo');
  await p2.getByRole('button', { name: 'Apuntar' }).click();
  await expect(p2.locator('[data-sonner-toast]').filter({ hasText: 'No se ha guardado' })).toBeVisible();
  await expect(p2.getByLabel('Apuntar una novedad')).toHaveValue('algo');
});

test('tema oscuro', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await abrir(page);
  await expect(tar(page, 'voces')).toBeAttached();
  await foto(page, 'oscuro');
});

const llamadas = (page: Page) => page.evaluate(() => (window as unknown as { __llamadas: unknown[] }).__llamadas);
const RAMA = 'claude/voces';
/** Una tarjeta que un agente acaba de dejar para revisar. */
const lista = { estado: 'revisar', rama: RAMA, resumen: 'Hecho.', encargada: new Date().toISOString() };
const fusionar = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Dar por buena y fusionar' }).click();
  await page.getByRole('button', { name: 'Sí, fusionar' }).click();
};
const encargar = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Encargar a un agente' }).click();
  await page.getByRole('button', { name: 'Sí, encargar' }).click();
};

test('encargar: confirma, llama una vez, lo apunta y no deja repetir', async ({ page }) => {
  await page.clock.install();
  await abrir(page, 'bien', '#t-voces');
  await page.getByRole('button', { name: 'Encargar a un agente' }).click();
  await expect(page.getByRole('dialog')).toContainText('gasta uso de tu cuenta');
  await foto(page, 'encargar-pregunta');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  expect(await llamadas(page)).toHaveLength(0);
  await encargar(page);
  await page.clock.runFor(1000);
  await expect(page.getByRole('dialog')).toContainText('Se podrá volver a encargar a las');
  expect(await llamadas(page)).toEqual([
    ['Claude Code Remote', 'fire_trigger', { trigger_id: expect.stringMatching(/^trig_/), text: 'Tarjeta: tarjetas/voces' }, { cache: false }],
  ]);
  const d = await leer(page, 'tarjetas/voces');
  expect(d).toMatchObject({ estado: 'hacer', enlace: 'https://claude.ai/code/session_01Prueba', titulo: 'Voces con sílabas', area: 'sonido' });
  expect(d.encargada).toBeTruthy();
  expect(d.novedades).toHaveLength(2);
  expect(d.novedades[1]).toMatchObject({ q: 'Dani', t: 'Encargada a un agente.' });
  await expect(page.getByRole('button', { name: 'Encargar a un agente' })).toHaveCount(0);
  await foto(page, 'encargada');
  await page.keyboard.press('Escape');
  await expect(col(page, 'hacer').locator('[data-tarjeta=voces]')).toContainText('Encargada a un agente');
  await foto(page, 'encargada-tablero');
  // A la media hora deja de estar reservada.
  await page.clock.runFor(31 * 60_000);
  await expect(tar(page, 'voces')).not.toContainText('Encargada');
  await tar(page, 'voces').click();
  await expect(page.getByRole('button', { name: 'Encargar a un agente' })).toBeEnabled();
});

test('encargar: solo donde toca y sin nada a medias', async ({ page }) => {
  await abrir(page, 'bien', '#t-gestos');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Encargar a un agente' })).toHaveCount(0);
  await page.goto('./#t-voces');
  await page.getByLabel('Apuntar una novedad').fill('a medias');
  await expect(page.getByRole('button', { name: 'Encargar a un agente' })).toBeDisabled();
  await expect(page.getByRole('dialog')).toContainText('novedad sin apuntar');
  await page.getByLabel('Apuntar una novedad').fill('');
  await page.getByRole('button', { name: 'Encargar a un agente' }).click();
  // Si otra sesión la coge mientras se confirma, no se llama.
  await otra(page, 'tarjetas/voces', { encargada: new Date().toISOString() });
  await expect(page.getByRole('button', { name: 'Sí, encargar' })).toHaveCount(0);
  expect(await llamadas(page)).toHaveLength(0);
});

for (const [nombre, tarea, dice, enlace] of [
  ['sin conectar', { code: 'server_not_connected', message: 'x' }, 'no está conectado en tu cuenta', null],
  ['la tarea da error', { code: 'tool_error', message: 'trigger not found' }, 'trigger not found', null],
  ['sin respuesta', { code: 'server_unavailable', message: 'x' }, 'No se sabe si el agente ha arrancado', /routines\/trig_/],
  ['respuesta sin sesión', 'sin-sesion', 'No se sabe si el agente ha arrancado', /routines\/trig_/],
] as [string, Tarea, string, RegExp | null][]) {
  test(`encargar falla: ${nombre}`, async ({ page }) => {
    await abrir(page, 'bien', '#t-voces', tarea);
    await page.getByRole('button', { name: 'Encargar a un agente' }).waitFor();
    const antes = await leer(page, 'tarjetas/voces');
    await encargar(page);
    await expect(page.getByRole('alert').filter({ hasText: dice })).toBeVisible();
    if (enlace) await expect(page.getByRole('link', { name: 'Abrir la tarea' })).toHaveAttribute('href', enlace);
    else await expect(page.getByRole('link', { name: 'Abrir la tarea' })).toHaveCount(0);
    await page.waitForTimeout(600);
    expect(await llamadas(page)).toHaveLength(1);
    expect(await leer(page, 'tarjetas/voces')).toEqual(antes);
    await foto(page, `encargar-${enlace ? 'duda' : 'fallo'}`);
  });
}

test('encargar: arranca pero no se puede apuntar, o no hay conectores', async ({ page }) => {
  await abrir(page, 'bien', '#t-voces', 'no-apunta');
  await encargar(page);
  await expect(page.getByRole('alert')).toContainText('no se ha podido apuntar');
  await expect(page.getByRole('link', { name: 'Abrir su conversación' })).toHaveAttribute('href', 'https://claude.ai/code/session_01Prueba');
  await expect(page.getByRole('button', { name: 'Encargar a un agente' })).toHaveCount(0);
  const p2 = await page.context().newPage();
  await abrir(p2, 'bien', '#t-voces', 'sin-conectores');
  await expect(p2.getByRole('dialog')).toContainText('Aquí no se puede. Abre el tablero en claude.ai.');
  await expect(p2.getByRole('button', { name: 'Encargar a un agente' })).toBeDisabled();
});

test('resumen y adjuntos: imagen que se amplía, vídeo y archivo', async ({ page }) => {
  await page.route('**/_blob/*', (r) => {
    const id = r.request().url().split('/').pop();
    if (id === 'img1') return r.fulfill({ path: 'tests/adjuntos/imagen.jpg', contentType: 'image/jpeg' });
    if (id === 'vid1') return r.fulfill({ path: 'tests/adjuntos/video.mp4', contentType: 'video/mp4' });
    return r.fulfill({ status: 404 });
  });
  await abrir(page);
  await expect(tar(page, 'voces')).toBeAttached();
  await otra(page, 'tarjetas/voces', {
    resumen: 'Hecho: las voces.\nComprobado: suenan.\nFalta: Borja.',
    adjuntos: [
      { id: 'vid1', tipo: 'video', nombre: 'Virtudes hablando' }, { id: 'img1', tipo: 'imagen', nombre: 'El plano' },
      { id: 'doc1', tipo: 'archivo', nombre: 'Lista de sílabas' }, { id: 'roto', tipo: 'imagen', nombre: 'La que falta' }, { id: '../mal', tipo: 'imagen' },
    ],
  });
  await expect(tar(page, 'voces')).toContainText('4 adjuntos');
  await expect.poll(() => tar(page, 'voces').locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await foto(page, 'adjuntos-tablero');
  await tar(page, 'voces').click();
  const ficha = page.getByRole('dialog');
  await expect(ficha.getByRole('region', { name: 'Resumen' })).toContainText('Falta: Borja.');
  await expect(ficha.locator('video')).toHaveAttribute('controls', '');
  await expect.poll(() => ficha.locator('video').evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
  await expect(ficha.getByRole('link', { name: 'Lista de sílabas' })).toHaveAttribute('href', '/_blob/doc1');
  await expect(ficha).toContainText('No se ha podido cargar.');
  await foto(page, 'adjuntos-ficha');
  await page.getByRole('button', { name: 'Ampliar: El plano' }).click();
  await expect(page.getByRole('dialog', { name: 'Imagen ampliada' }).locator('img')).toBeVisible();
  await foto(page, 'adjuntos-grande');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Voces con sílabas' })).toBeVisible();
  // Editar no se lleva por delante los campos nuevos.
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Título').fill('Voces');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect.poll(async () => (await leer(page, 'tarjetas/voces')).titulo).toBe('Voces');
  expect((await leer(page, 'tarjetas/voces')).adjuntos).toHaveLength(5);
});

test('fusionar: confirma, llama a su tarea, lo apunta y va de una en una', async ({ page }) => {
  await abrir(page);
  await expect(tar(page, 'voces')).toBeAttached();
  await otra(page, 'tarjetas/voces', lista);
  await otra(page, 'tarjetas/parpadeo', { ...lista, rama: 'claude/parpadeo' });
  await otra(page, 'tarjetas/mapa', { estado: 'revisar', rama: 'main' });
  await tar(page, 'voces').click();
  await page.getByRole('button', { name: 'Dar por buena y fusionar' }).click();
  await expect(page.getByRole('group', { name: 'Confirmar la fusión' })).toContainText(RAMA);
  await expect(page.getByRole('dialog')).toContainText('el juego se publica');
  await foto(page, 'fusionar-pregunta');
  expect(await llamadas(page)).toHaveLength(0);
  await page.getByRole('button', { name: 'Sí, fusionar' }).click();
  await expect(page.getByRole('dialog')).toContainText('Fusión en marcha');
  expect(await llamadas(page)).toEqual([
    ['Claude Code Remote', 'fire_trigger', { trigger_id: 'trig_01WzrreixGvr9TZq2cHNjEsZ', text: 'Fusionar: tarjetas/voces' }, { cache: false }],
  ]);
  const d = await leer(page, 'tarjetas/voces');
  expect(d).toMatchObject({ estado: 'revisar', rama: RAMA, enlace: '', enlaceFusion: 'https://claude.ai/code/session_01Prueba' });
  expect(d.fusion).toBeTruthy();
  expect(d.novedades.at(-1)).toMatchObject({ q: 'Dani', t: 'Dada por buena. Pedida la fusión.' });
  await expect(page.getByRole('button', { name: /Dar por buena|Encargar a un agente/ })).toHaveCount(0);
  await foto(page, 'fusion-en-marcha');
  // Mientras dura, no se puede pedir otra.
  await page.goto('./#t-parpadeo');
  await expect(page.getByRole('button', { name: 'Dar por buena y fusionar' })).toBeDisabled();
  await expect(page.getByRole('dialog')).toContainText('se está fusionando «Voces con sílabas»');
  // Lo que ya está en la principal no se fusiona.
  await page.goto('./#t-mapa');
  await expect(page.getByRole('dialog', { name: 'El plano corta la racha' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dar por buena y fusionar' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(tar(page, 'voces')).toContainText('Fusión en marcha');
  // Si el agente no puede, vacía el permiso y el botón vuelve a salir.
  await otra(page, 'tarjetas/voces', { fusion: '', enlaceFusion: '' });
  await tar(page, 'voces').click();
  await expect(page.getByRole('button', { name: 'Dar por buena y fusionar' })).toBeEnabled();
});

test('fusionar: los fallos no apuntan nada y otra rama no se cuela', async ({ page }) => {
  await abrir(page, 'bien', '', { code: 'server_unavailable', message: 'x' });
  await expect(tar(page, 'voces')).toBeAttached();
  await otra(page, 'tarjetas/voces', lista);
  const antes = await leer(page, 'tarjetas/voces');
  await tar(page, 'voces').click();
  await fusionar(page);
  await expect(page.getByRole('alert')).toContainText('No se sabe si el agente ha arrancado');
  await expect(page.getByRole('link', { name: 'Abrir la tarea' })).toHaveAttribute('href', /trig_01WzrreixGvr9TZq2cHNjEsZ/);
  expect(await llamadas(page)).toHaveLength(1);
  expect(await leer(page, 'tarjetas/voces')).toEqual(antes);
  const p2 = await page.context().newPage();
  await abrir(p2, 'bien', '#t-voces', 'no-apunta');
  await fusionar(p2);
  await expect(p2.getByRole('alert')).toContainText('no fusionará');
});

const casilla = (page: Page) => page.getByLabel('Avisar a un agente al guardar');
const comentar = async (page: Page, texto: string, boton: string): Promise<void> => {
  await page.getByLabel('Apuntar una novedad').fill(texto);
  await page.getByRole('button', { name: boton, exact: true }).click();
};

test('comentar y avisar: guarda, llama una vez, lo apunta y espera respuesta', async ({ page }) => {
  await page.clock.install();
  await abrir(page, 'bien', '#t-gestos');
  await expect(casilla(page)).toBeChecked();
  const antes = await leer(page, 'tarjetas/gestos');
  await page.getByLabel('Apuntar una novedad').fill('Que muevan más las cejas.');
  await expect(page.getByRole('button', { name: 'Apuntar y avisar' })).toBeVisible();
  await page.getByRole('button', { name: 'Apuntar y avisar' }).scrollIntoViewIfNeeded();
  await foto(page, 'avisar-casilla');
  await page.getByRole('button', { name: 'Apuntar y avisar' }).click();
  await page.clock.runFor(1000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Abrir su conversación' })).toHaveAttribute('href', 'https://claude.ai/code/session_01Prueba');
  expect(await llamadas(page)).toEqual([
    ['Claude Code Remote', 'fire_trigger', { trigger_id: 'trig_01U6TE46pHbEQ3fBg8XKywYV', text: 'Comentario: tarjetas/gestos' }, { cache: false }],
  ]);
  const d = await leer(page, 'tarjetas/gestos');
  const { avisada, enlaceAviso, tocado, novedades, ...resto } = d;
  const { tocado: _t, novedades: viejas, ...igual } = antes;
  expect(resto).toEqual(igual);
  expect(avisada && tocado).toBeTruthy();
  expect(enlaceAviso).toBe('https://claude.ai/code/session_01Prueba');
  expect(novedades).toEqual([...viejas, { f: expect.any(String), q: 'Dani', t: 'Que muevan más las cejas.' }]);
  await expect(tar(page, 'gestos')).toContainText('el agente está arrancando');
  await foto(page, 'avisar-tablero');
  await tar(page, 'gestos').click();
  await expect(page.getByRole('dialog')).toContainText('Comentario enviado, el agente está arrancando');
  await expect(casilla(page)).toBeChecked();
  // Un cambio de la página no es una respuesta; lo que escribe un agente, sí.
  await otra(page, 'tarjetas/gestos', { novedades: [...novedades, { f: new Date().toISOString(), q: 'Dani', t: 'Pasa de una a otra.' }] });
  await expect(page.getByRole('dialog')).toContainText('el agente está arrancando');
  await otra(page, 'tarjetas/gestos', { novedades: [...novedades, { f: hace(1), q: 'Agente', t: 'Me pongo.' }] });
  await expect(page.getByRole('dialog')).not.toContainText('el agente está arrancando');
  // Sin respuesta, se deja de esperar a los diez minutos.
  await otra(page, 'tarjetas/gestos', { novedades });
  await expect(page.getByRole('dialog')).toContainText('el agente está arrancando');
  await page.clock.runFor(11 * 60_000);
  await expect(page.getByRole('dialog')).not.toContainText('el agente está arrancando');
  // Lo que ya ha leído un agente no se deshace.
  await page.keyboard.press('Escape');
  await page.locator('header').getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'ya se ha avisado' })).toBeVisible();
  expect((await leer(page, 'tarjetas/gestos')).novedades).toHaveLength(2);
});

test('comentar sin avisar: desmarcada, en Ideas, sin comentario y sin conectores', async ({ page }) => {
  await abrir(page, 'bien', '#t-gestos');
  await casilla(page).uncheck();
  await comentar(page, 'Solo para mí.', 'Apuntar');
  await expect(page.getByRole('dialog').locator('li').first()).toContainText('Solo para mí.');
  // Cada tarjeta empieza con su valor de serie y sin lo escrito en otra.
  await page.getByLabel('Apuntar una novedad').fill('a medias');
  await page.goto('./#t-voces');
  await expect(page.getByRole('dialog', { name: 'Voces con sílabas' })).toBeVisible();
  await expect(page.getByLabel('Apuntar una novedad')).toHaveValue('');
  await expect(casilla(page)).not.toBeChecked();
  await foto(page, 'avisar-ideas');
  await comentar(page, 'Una idea.', 'Apuntar');
  await expect(page.getByRole('dialog').locator('li').first()).toContainText('Una idea.');
  await page.goto('./#t-gestos');
  await expect(casilla(page)).toBeChecked();
  // Editar y guardar, sin comentario, no avisa a nadie.
  await page.getByRole('button', { name: 'Editar' }).click();
  await expect(casilla(page)).toHaveCount(0);
  await page.getByLabel('Título').fill('Gestos');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('dialog', { name: 'Gestos' })).toBeVisible();
  expect(await llamadas(page)).toHaveLength(0);
  expect((await leer(page, 'tarjetas/gestos')).avisada).toBeUndefined();
  const p2 = await page.context().newPage();
  await abrir(p2, 'bien', '#t-gestos', 'sin-conectores');
  await expect(p2.getByLabel('Apuntar una novedad')).toBeVisible();
  await p2.waitForTimeout(200);
  await expect(casilla(p2)).toHaveCount(0);
});

test('avisar: si es seguro que no arrancó, se repite sin duplicar el comentario', async ({ page }) => {
  await abrir(page, 'bien', '#t-gestos', { code: 'server_not_connected', message: 'x' });
  await expect(casilla(page)).toBeChecked();
  await comentar(page, 'Sigue.', 'Apuntar y avisar');
  const alerta = page.getByRole('alert').filter({ hasText: 'el agente no ha arrancado' });
  await expect(alerta).toContainText('no está conectado en tu cuenta');
  await alerta.scrollIntoViewIfNeeded();
  await foto(page, 'avisar-fallo');
  await page.getByRole('button', { name: 'Avisar otra vez' }).click();
  await expect.poll(async () => (await llamadas(page)).length).toBe(2);
  await expect(alerta).toBeVisible();
  const d = await leer(page, 'tarjetas/gestos');
  expect(d.novedades).toHaveLength(2);
  expect(d.avisada).toBeUndefined();
});

for (const code of ['server_unavailable', 'upstream_error', 'cancelled', 'response_too_large']) {
  test(`avisar: con ${code} no se sabe y no se ofrece repetir`, async ({ page }) => {
    await abrir(page, 'bien', '#t-gestos', { code, message: 'x' });
    await expect(casilla(page)).toBeChecked();
    await comentar(page, 'Sigue.', 'Apuntar y avisar');
    await expect(page.getByRole('alert')).toContainText('No se sabe si el agente ha arrancado');
    await expect(page.getByRole('link', { name: 'Abrir la lista de encargos' })).toHaveAttribute('href', /trig_01U6TE46pHbEQ3fBg8XKywYV/);
    await expect(page.getByRole('button', { name: 'Avisar otra vez' })).toHaveCount(0);
    expect(await llamadas(page)).toHaveLength(1);
    expect((await leer(page, 'tarjetas/gestos')).novedades).toHaveLength(2);
    if (code === 'server_unavailable') {
      await page.getByRole('alert').scrollIntoViewIfNeeded();
      await foto(page, 'avisar-duda');
    }
  });
}

test('avisar: si no se guarda no se llama, y si no se apunta se dice', async ({ page }) => {
  await abrir(page, 'falla', '#t-gestos');
  await expect(casilla(page)).toBeChecked();
  await comentar(page, 'No lo pierdas.', 'Apuntar y avisar');
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'No se ha guardado' })).toBeVisible();
  await expect(page.getByLabel('Apuntar una novedad')).toHaveValue('No lo pierdas.');
  expect(await llamadas(page)).toHaveLength(0);
  const p2 = await page.context().newPage();
  await abrir(p2, 'bien', '#t-gestos', 'no-apunta');
  await expect(casilla(p2)).toBeChecked();
  await comentar(p2, 'Sigue.', 'Apuntar y avisar');
  await expect(p2.getByRole('alert')).toContainText('no se ha podido apuntar');
  await expect(p2.getByRole('button', { name: 'Avisar otra vez' })).toHaveCount(0);
});

test('avisar: no se cruza con una fusión ni con un encargo', async ({ page }) => {
  await abrir(page);
  await expect(tar(page, 'voces')).toBeAttached();
  await otra(page, 'tarjetas/voces', { ...lista, fusion: new Date().toISOString() });
  await tar(page, 'voces').click();
  await expect(casilla(page)).toBeDisabled();
  await expect(casilla(page)).not.toBeChecked();
  const f = new Date().toISOString();
  await otra(page, 'tarjetas/voces', { fusion: '', encargada: '', avisada: f, novedades: [{ f, q: 'Dani', t: 'Cambia el tono.' }] });
  await expect(page.getByRole('button', { name: 'Dar por buena y fusionar' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Encargar a un agente' })).toBeDisabled();
});
