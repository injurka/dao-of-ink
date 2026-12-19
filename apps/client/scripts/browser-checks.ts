import type { GameState } from '@dao-of-ink/infrastructure'
import type { TestContext } from 'node:test'
import type { Browser, Page } from 'playwright-core'
import type { PreviewServer } from 'vite'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

let server: PreviewServer
let browser: Browser
let url: string

before(async () => {
  server = await preview({
    root: fileURLToPath(new URL('../', import.meta.url)),
    configFile: false,
    preview: { host: '127.0.0.1', port: 0 },
  })
  url = server.resolvedUrls!.local[0]!
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--enable-unsafe-swiftshader'] })
})

after(async () => {
  await browser?.close()
  await server?.close()
})

async function fresh(t: TestContext) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 } })
  const errors: string[] = []
  context.on('page', child => child.on('pageerror', error => errors.push(error.message)))
  t.after(async () => {
    await context.close()
    assert.deepEqual(errors, [])
  })
  context.setDefaultTimeout(6000)
  const page = await context.newPage()
  await page.goto(url)
  await page.getByText('Открыть лавку').click()

  return page
}

async function capture(page: Page, name: string) {
  if (process.env.INK_SCREENSHOTS)
    await page.screenshot({ path: `${process.env.INK_SCREENSHOTS}/${name}.png`, animations: 'disabled' })
}

async function skip(page: Page) {
  await page.getByRole('button', { name: 'Настройки', exact: true }).click()
  await page.getByText('Пропустить обучение', { exact: true }).click()
  await page.getByText('Пропустить', { exact: true }).click()
  await page.getByText('Торговец Дэн', { exact: true }).first().waitFor()
}

async function readSlot(page: Page) {
  return page.evaluate(async () => {
    const open = indexedDB.open('DaoOfInkDatabase')
    const db = await new Promise<IDBDatabase>(resolve => open.onsuccess = () => resolve(open.result))
    const get = db.transaction('gameState').objectStore('gameState').get(1)
    const result = await new Promise<GameState>(resolve => get.onsuccess = () => resolve(get.result))
    db.close()

    return result
  })
}

test('продажа сохраняется вместе с очередью при закрытии вкладки', async (t) => {
  const page = await fresh(t)
  await skip(page)
  await page.getByText('~28', { exact: true }).click()
  await page.locator('[data-shop-reward]').getByText('28', { exact: true }).waitFor()
  await capture(page, 'offer')
  await page.setViewportSize({ width: 720, height: 360 })
  const offering = await page.locator('[data-shop-scales]').boundingBox()
  const nav = await page.locator('nav[aria-label="Разделы игры"]').boundingBox()
  assert.ok(offering && nav && offering.y > 0 && offering.y + offering.height < nav.y)
  await page.getByText('Передать амулет', { exact: true }).click()
  await page.getByText('Заказ выполнен').waitFor()
  const next = await page.context().newPage()
  await page.close()
  await next.goto(url)
  await next.getByText('74', { exact: true }).first().waitFor()
  const slot = await readSlot(next)
  assert.equal(slot.coins, 74)
  assert.equal(slot.craftedAmulets.length, 0)
  assert.equal(slot.shopShift!.visitorIndex, 1)
  assert.equal(slot.shopShift!.dayStats.servedCount, 1)
  assert.equal(slot.shopShift!.dayStats.dealsLog.length, 1)
  const guest = slot.shopShift!.visitors[1]
  assert.ok(guest?.type === 'merchant')
  await next.getByText(guest.merchant.name, { exact: true }).first().waitFor()
  await capture(next, 'next-guest')
})

test('старая вкладка не отменяет отказ гостю', async (t) => {
  const first = await fresh(t)
  await skip(first)
  const second = await first.context().newPage()
  await second.goto(url)
  await second.getByText('Отказать (−2 Дао)').click()
  await second.getByText('Гость ушёл').waitFor()
  await first.bringToFront()
  await first.locator('[data-coach="nav-writing"]').click()
  await first.getByText('Не знаю', { exact: true }).click()
  await first.getByText('Прогресс изменён в другой вкладке').waitFor()
  assert.equal((await readSlot(second)).reputation, 22)
})

test('при отказе хранилища доступен повторный запуск', async (t) => {
  const page = await fresh(t)
  await page.getByText('Принять', { exact: true }).waitFor()
  await page.addInitScript(() => {
    if (sessionStorage.getItem('fail-open'))
      return

    sessionStorage.setItem('fail-open', 'once')
    IDBFactory.prototype.open = () => {
      throw new DOMException('Storage unavailable', 'SecurityError')
    }
  })
  await page.reload()
  await page.getByText('Повторить загрузку').waitFor()
  await capture(page, 'retry')
  await page.getByText('Повторить загрузку').click()
  await page.getByText('Принять', { exact: true }).waitFor()
})

test('сбой записи не списывает амулет и не сдвигает очередь', async (t) => {
  const page = await fresh(t)
  await skip(page)

  if (!await page.getByText('~28', { exact: true }).isVisible())
    await page.getByRole('button', { name: /Амулеты.*1/ }).first().click()

  await page.getByText('~28', { exact: true }).click()
  await page.locator('[data-shop-reward]').getByText('28', { exact: true }).waitFor()
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await page.getByText('Передать амулет', { exact: true }).click()
  await page.getByText('Не удалось сохранить игру').waitFor()
  const slot = await readSlot(page)
  assert.equal(slot.coins, 46)
  assert.equal(slot.craftedAmulets.length, 1)
  assert.equal(slot.shopShift!.visitorIndex, 0)
  assert.equal(slot.shopShift!.dayStats.servedCount, 0)
})

test('микшер сохраняет уровни и отдельные каналы при отключении звука игры', async (t) => {
  const page = await fresh(t)
  await skip(page)
  const settings = page.getByRole('button', { name: 'Настройки', exact: true })
  const master = page.getByLabel('Звуки игры')
  const music = page.getByLabel('Музыка', { exact: true })
  const ambience = page.getByLabel('Громкость · Окружение')
  const voice = page.getByLabel('Громкость произношения')
  await settings.click()
  await page.getByText('Дождь по черепице · капли').waitFor()
  await ambience.press('End')
  await ambience.press('ArrowLeft')
  await music.uncheck()
  assert.equal(await page.getByLabel('Громкость · Музыка').isDisabled(), true)
  await master.uncheck()
  assert.equal(await ambience.isDisabled(), true)
  await voice.press('Home')
  await page.reload()
  await settings.click()
  assert.equal(await master.isChecked(), false)
  assert.equal(await voice.inputValue(), '5')
  await master.check()
  assert.equal(await ambience.inputValue(), '95')
  assert.equal(await music.isChecked(), false)
  assert.equal(await page.getByLabel('Действия', { exact: true }).isChecked(), true)
  await page.keyboard.press('Escape')
  await page.locator('[data-coach="nav-amulet"]').click()
  await settings.click()
  await page.getByText('Тлеющие угли · звон бронзы').waitFor()
})

test('копия восстанавливает смену, неверный формат отклоняется', async (t) => {
  const page = await fresh(t)
  await skip(page)
  const settings = page.getByRole('button', { name: 'Настройки', exact: true })
  await settings.click()
  const focus = () => page.evaluate(() => document.activeElement?.outerHTML)
  const initial = await focus()
  await page.keyboard.press('Tab')
  assert.notEqual(await focus(), initial)
  await page.keyboard.press('Shift+Tab')
  assert.equal(await focus(), initial)
  await page.getByLabel('Звуки игры').uncheck()
  await page.getByLabel('Эффекты над интерфейсом').uncheck()
  const done = page.waitForEvent('download')
  await page.getByText('Скачать копию').click()
  const path = await (await done).path()
  await page.keyboard.press('Escape')
  await page.getByText('Отказать (−2 Дао)').click()
  await page.getByText('Гость ушёл').waitFor()
  await settings.click()
  const input = page.locator('dialog input[type=file]')
  await input.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await page.getByText(/Не удалось прочитать копию/).waitFor()
  assert.equal((await readSlot(page)).reputation, 22)
  await input.setInputFiles(path)
  await page.getByText('Заменить прогресс').click()
  await page.getByText('Торговец Дэн', { exact: true }).first().waitFor()
  const restored = await readSlot(page)
  assert.equal(restored.shopShift!.visitorIndex, 0)
  assert.equal(restored.reputation, 24)
  await settings.click()
  assert.equal(await page.getByLabel('Звуки игры').isChecked(), false)
  assert.equal(await page.getByLabel('Эффекты над интерфейсом').isChecked(), false)
})

test('первая пропись доступна без трёх вводных окон', async (t) => {
  const page = await fresh(t)
  await page.setViewportSize({ width: 720, height: 360 })
  await page.getByText('Принять', { exact: true }).click()
  await page.locator('[data-coach="nav-writing"]').click()
  await page.locator('[data-compendium-char="水"]').click()
  await checkStrokes(page, '水', 4)
})

test('заказ на низком экране, возврат из мастерской и все разделы', async (t) => {
  const page = await fresh(t)
  await page.getByText('Принять', { exact: true }).waitFor()
  await page.waitForLoadState('networkidle')
  const metrics = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[]

    return {
      decoded: resources.reduce((n, r) => n + r.decodedBodySize, 0),
      js: resources.filter(r => r.name.endsWith('.js')).reduce((n, r) => n + r.decodedBodySize, 0),
      images: resources.filter(r => /webp|png/.test(r.name)).reduce((n, r) => n + r.decodedBodySize, 0),
      workers: resources.filter(r => r.name.includes('shop-worker')).length,
      portraits: resources.filter(r => r.name.includes('npc-')).length,
    }
  })
  t.diagnostic(JSON.stringify(metrics))
  assert.ok(metrics.portraits < 3)
  assert.equal(metrics.workers, 0)
  await skip(page)
  await page.getByText('~28', { exact: true }).waitFor()

  for (const key of ['ctrlKey', 'metaKey']) {
    assert.equal(await page.evaluate(modifier => window.dispatchEvent(new WheelEvent('wheel', { [modifier]: true, deltaY: 100, cancelable: true })), key), true)
  }

  for (const [width, height] of [[1366, 768], [844, 390], [720, 360], [390, 844]] as const) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(400)
    await capture(page, `shop-${width}`)

    for (const selector of ['[data-shop-reward]', '[data-shop-scales]', '[data-coach=shop-deliver]']) {
      const box = await page.locator(selector).boundingBox()
      const nav = await page.locator('nav[aria-label="Разделы игры"]').boundingBox()
      assert.ok(box && nav && box.y > 0 && box.y + box.height <= nav.y && box.x >= 0 && box.x + box.width <= width, JSON.stringify({ width, selector, box, nav }))
    }
  }

  await page.setViewportSize({ width: 844, height: 390 })
  assert.equal(await page.getByText(/Собрать амулет →/).count(), 0)
  await page.locator('[data-coach=shop-shelf]').getByText('Знаки', { exact: true }).click()
  await page.locator('[data-coach=nav-writing]').click()
  await page.locator('[data-coach=nav-shop]').click()
  await page.locator('[data-screen="shop"]:not([inert])').waitFor()
  await page.locator('[data-coach=shop-shelf]').getByText('Знаки', { exact: true }).waitFor()
  assert.equal(await page.getByText('~28', { exact: true }).isVisible(), false)

  await seed(page, { craftedAmulets: [] })
  await page.getByText(/Собрать амулет →/).waitFor()
  await capture(page, 'missing')
  await page.getByText(/Собрать амулет →/).click()
  await page.locator('[data-screen="amulet"]:not([inert])').waitFor()
  await page.getByText('Гости', { exact: true }).first().click()
  await page.locator('[data-screen="shop"]:not([inert])').getByText('Торговец Дэн', { exact: true }).first().waitFor()

  for (const name of ['scroll', 'book', 'writing']) {
    await page.locator(`[data-coach=nav-${name}]`).click()
    await page.locator(`[data-screen="${name}"]:not([inert]) > *`).first().waitFor()
    await page.waitForTimeout(600)
    await capture(page, name)
  }
})

async function seed(page: Page, changes: Partial<GameState>) {
  const state = await readSlot(page)
  await page.evaluate(async (row) => {
    const open = indexedDB.open('DaoOfInkDatabase')
    const db = await new Promise<IDBDatabase>(resolve => open.onsuccess = () => resolve(open.result))
    const tx = db.transaction('gameState', 'readwrite')
    tx.objectStore('gameState').put(row)
    await new Promise<void>(resolve => tx.oncomplete = () => resolve())
    db.close()
  }, { ...state, ...changes })
  await page.reload()
}

async function checkStrokes(page: Page, glyph: string, count: number) {
  await page.getByText(`Напишите ${glyph} · 0 из ${count}`).waitFor()
  const canvas = await page.locator('canvas.touch-none').boundingBox()
  assert.ok(canvas)

  for (let i = 1; i <= count; i++) {
    await page.mouse.move(canvas.x + 30, canvas.y + 20 * i)
    await page.mouse.down()
    await page.mouse.move(canvas.x + 90, canvas.y + 20 * i, { steps: 4 })
    await page.mouse.up()
    await page.getByText(i === count ? (glyph === '水' ? 'Проверьте знак' : `Проверьте ${glyph}`) : `Напишите ${glyph} · ${i} из ${count}`).waitFor()

    if (glyph === '你' && i === 4)
      await capture(page, 'strokes')
  }

  if (glyph === '水')
    await page.getByRole('toolbar', { name: 'Инструменты холста' }).getByLabel('Назад').click()
  else
    await page.keyboard.press('Control+z')

  await page.getByText(`Напишите ${glyph} · ${count - 1} из ${count}`).waitFor()
  const coach = page.locator('.coach-bubble')
  const rail = page.getByRole('toolbar', { name: 'Инструменты холста' })
  await page.waitForFunction(() => {
    const bubble = document.querySelector('.coach-bubble')?.getBoundingClientRect()
    const tools = document.querySelector('[aria-label="Инструменты холста"]')?.getBoundingClientRect()

    return bubble && tools && bubble.bottom <= tools.top
  })
  const box = await coach.boundingBox()
  const tools = await rail.boundingBox()
  assert.ok(box && tools && box.x >= 0 && box.x + box.width <= canvas.x && box.y + box.height <= tools.y)
}

test('уроки 日, 月, 你 и 买 учитывают длину трафарета и отмену', async (t) => {
  const page = await fresh(t)
  await page.getByText('Принять', { exact: true }).waitFor()
  const plan = ['trace:R-shui', 'sell:R-shui', 'lesson:R-ri', 'guide:book-water', 'visit:NPC-farmer-day2-sun', 'lesson:R-yue', 'trace:R-yue', 'scroll:scroll-ming', 'trace:R-ni']
  const characters = ['R-shui', 'R-ri', 'R-yue', 'C-ming', 'R-ni', 'R-mai']

  for (const [glyph, strokes, step, done, known] of [['日', 4, 3, 4, 2], ['月', 4, 4, 6, 3], ['你', 7, 6, 8, 5], ['买', 6, 7, 9, 6]] as const) {
    await seed(page, {
      day: 4,
      tutorialStep: 'done',
      progression: {
        completedActionIds: plan.slice(0, done),
        startedStepIds: Array.from({ length: step - 1 }, (_, i) => `ch0-step0${i + 1}`),
      },
      unlockedCharacters: characters.slice(0, known),
      ownedFormulaIds: [],
      quantities: { 'R-shui': 1 },
      shopShift: null,
    })
    await page.locator('[data-coach=nav-writing]').click()
    await checkStrokes(page, glyph, strokes)
  }
})

test('цель дня, серия из пяти карточек и работа над ошибками', async (t) => {
  const page = await fresh(t)
  await skip(page)
  await page.locator('[data-coach=hud-day]').click()
  await page.getByText('Цель дня').waitFor()
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click()
  await page.getByText('Не знаю', { exact: true }).click()
  await page.locator('[data-coach=writing-mode-review]').click()
  const review = page.locator('section[aria-label=Повторение]')
  const firstAnswer = review.locator('button[aria-disabled=false]').first()
  await firstAnswer.waitFor()
  const totals = page.getByRole('button', { name: 'Объём повторения и награды' })
  await totals.click()
  await page.getByText(/Доступно 7 · Знаки 6 · Слова 1/).waitFor()
  await totals.click()

  for (let i = 1; i <= 5; i++) {
    if (i === 1)
      await capture(page, 'cards')

    await firstAnswer.click()
    await review.getByRole('button', { name: i === 5 ? 'Итоги' : 'Далее' }).click()
  }

  await page.getByText('Серия завершена').waitFor()
  const state = await readSlot(page)
  assert.equal(state.studyHistory?.attempts, 6)
  assert.ok(state.studyHistory?.mistakes.some(item => item.kind === 'writing'))
  await review.getByRole('button', { name: 'Продолжить' }).click()
  await firstAnswer.click()
  await review.getByRole('button', { name: /Итоги|Далее/ }).click()
  assert.equal((await readSlot(page)).ink, state.ink)
  await page.getByRole('button', { name: /Ошибки/ }).click()
  await page.getByRole('button', { name: /Прописать 水/ }).click()
  await page.locator('[data-coach=writing-canvas]').waitFor()
  await page.locator('[data-coach=hud-day]').click()
  await page.getByText(/Точность ·/).waitFor()
})

test('повреждённый слот можно восстановить без сброса игры', async (t) => {
  const page = await fresh(t)
  await skip(page)
  const state = await readSlot(page)
  await seed(page, { coins: -12 })
  await page.getByText('Повреждённое сохранение', { exact: true }).waitFor()
  assert.equal((await readSlot(page)).coins, -12)
  await page.locator('dialog[open] input[type=file]').setInputFiles({
    name: 'good.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'dao-of-ink', version: 1, state })),
  })
  await page.getByText('Заменить прогресс').click()
  await page.getByText('Торговец Дэн', { exact: true }).first().waitFor()
  assert.equal((await readSlot(page)).coins, 46)
})

test('покупка и следующий день сохраняют свои очереди после перезапуска', async (t) => {
  const page = await fresh(t)
  await skip(page)
  await page.getByText('Отказать (−2 Дао)').click()
  await page.getByText('Следующий гость', { exact: true }).click()
  await page.getByRole('button', { name: 'Купить', exact: true }).first().click()
  await page.waitForFunction(async () => {
    const open = indexedDB.open('DaoOfInkDatabase')
    const db = await new Promise<IDBDatabase>(resolve => open.onsuccess = () => resolve(open.result))
    const get = db.transaction('gameState').objectStore('gameState').get(1)
    const row = await new Promise<GameState>(resolve => get.onsuccess = () => resolve(get.result))
    db.close()

    return row.coins < 46
  })
  await page.reload()
  const bought = await readSlot(page)
  const shift = bought.shopShift!
  assert.equal(shift.dayStats.copperSpent, 46 - bought.coins)
  assert.equal(Object.keys(shift.boughtToday).length, 1)
  await seed(page, { shopShift: { ...shift, visitorIndex: shift.visitors.length, completedAtMs: Date.now() - 65000 } })
  await page.locator('[data-coach=shop-next-day]').click()
  await page.getByText('День 7', { exact: true }).waitFor()
  await page.locator('[data-coach=shop-customer], [data-coach^=lesson-]').first().waitFor()
  await page.reload()
  await page.getByText('День 7', { exact: true }).waitFor()
  const next = await readSlot(page)
  assert.equal(next.shopShift?.day, 7)
  assert.equal(next.shopShift?.visitorIndex, 0)
  assert.deepEqual(next.shopShift?.boughtToday, {})
})

test('амулет без трафарета и Печать Мастера дают показанную сумму', async (t) => {
  const page = await fresh(t)
  await skip(page)
  const state = await readSlot(page)
  await seed(page, {
    masterSealDay: state.day,
    craftedAmulets: state.craftedAmulets.map(item => ({ ...item, withoutStencil: true })),
  })
  await page.getByText(/~\d+/).first().click()
  await page.locator('[data-shop-reward]').getByText('69', { exact: true }).waitFor()
  await page.getByText('Передать амулет', { exact: true }).click()
  await page.getByText('Заказ выполнен').waitFor()
  const sold = await readSlot(page)
  assert.equal(sold.coins - state.coins, 69)
  assert.equal(sold.reputation - state.reputation, 4)
})

test('очередь из прежней вкладки переносится один раз', async (t) => {
  const page = await fresh(t)
  await skip(page)
  const { shopShift } = await readSlot(page)
  await page.evaluate(shift => sessionStorage.setItem('dao-of-ink:shop-shift:v2', JSON.stringify(shift)), { ...shopShift, visitorIndex: 1 })
  await seed(page, { revision: undefined, shopShift: undefined })
  await page.getByRole('button', { name: 'Купить', exact: true }).first().waitFor()
  assert.equal((await readSlot(page)).shopShift?.visitorIndex, 1)
  await page.evaluate(shift => sessionStorage.setItem('dao-of-ink:shop-shift:v2', JSON.stringify(shift)), shopShift)
  await page.reload()
  await page.getByRole('button', { name: 'Купить', exact: true }).first().waitFor()
  assert.equal((await readSlot(page)).shopShift?.visitorIndex, 1)
})

test('срочный заказ блокирует переходы и записывает один результат', async (t) => {
  const page = await fresh(t)
  await skip(page)
  const state = await readSlot(page)
  const shift = state.shopShift!
  await seed(page, {
    shopShift: {
      ...shift,
      visitors: [{
        type: 'urgent',
        order: {
          id: 'rush-water',
          courierName: 'Гонец',
          courierRole: 'Вестник',
          dialogue: 'Нужна вода',
          targetCharacterId: 'R-shui',
          targetChar: '水',
          targetPinyin: 'shui3',
          targetTranslation: 'вода',
          timeLimitSeconds: 30,
          baseCopper: 5,
          copperReward: 10,
          reputationReward: 2,
        },
      }, ...shift.visitors],
    },
  })
  await page.getByText('Взять срочный заказ').click()
  await page.locator('[data-screen="writing"]:not([inert])').waitFor()
  await page.locator('[data-coach=hud-day]').click()
  assert.ok(await page.getByText('Сначала завершите испытание').isDisabled())
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Отмена/ }).click()
  await page.getByText('Следующий гость', { exact: true }).waitFor()
  await page.reload()
  await page.getByText('Торговец Дэн', { exact: true }).first().waitFor()
  const settled = await readSlot(page)
  assert.equal(settled.shopShift?.visitorIndex, 1)
  assert.equal(settled.shopShift?.dayStats.dismissedCount, 1)
  assert.equal(settled.reputation, state.reputation - 1)
})

test('живые фоны останавливаются на скрытом экране, в настройках и при сокращении движения', async (t) => {
  const page = await fresh(t)
  await skip(page)
  await page.locator('.shop-scene[data-weather="rain"] .rain').waitFor()
  const shop = page.locator('[data-art="shop"] .lamp')
  const animationState = () => shop.evaluate(el => getComputedStyle(el).animationPlayState)
  assert.equal(await animationState(), 'running')

  // Count actual WebGL draws, including any running under a hidden screen.
  await page.evaluate(() => {
    const proto = WebGL2RenderingContext.prototype
    const draw = proto.drawElements
    proto.drawElements = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest('.scene-background-fog'))
        this.canvas.dataset.draws = String(Number(this.canvas.dataset.draws ?? 0) + 1)

      draw.apply(this, args)
    }
  })
  await page.locator('[data-coach=nav-writing]').click()
  const fog = page.locator('[data-screen="writing"] .scene-background-fog canvas')
  const draws = () => fog.getAttribute('data-draws')
  await page.waitForFunction(() => Number(document.querySelector<HTMLCanvasElement>('.scene-background-fog canvas')?.dataset.draws) > 2)
  assert.equal(await animationState(), 'paused')

  async function checkStill() {
    await page.waitForTimeout(200)
    const frame = await draws()
    await page.waitForTimeout(320)
    assert.equal(await draws(), frame)
  }

  await page.locator('[data-coach=nav-shop]').click()
  await checkStill()
  const settings = page.getByRole('button', { name: 'Настройки', exact: true })
  await settings.click()
  await page.getByLabel('Живые фоны').uncheck()
  await page.keyboard.press('Escape')
  assert.equal(await animationState(), 'paused')
  await page.locator('[data-coach=nav-writing]').click()
  await checkStill()
  await settings.click()
  await page.getByLabel('Живые фоны').check()
  await page.keyboard.press('Escape')
  const frame = await draws()
  await page.waitForFunction(prev => document.querySelector<HTMLCanvasElement>('.scene-background-fog canvas')?.dataset.draws !== prev, frame)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await checkStill()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('[data-coach=nav-shop]').click()
  assert.equal(await animationState(), 'running')
})

async function checkDialogCursor(page: Page) {
  const dialog = page.locator('dialog:modal')
  const box = await dialog.boundingBox()
  assert.ok(box)
  const x = Math.round(box.x + box.width / 2)
  const y = Math.round(box.y + box.height / 2)
  await page.mouse.move(x, y)
  const dot = await dialog.locator('.kit-cursor-dialog > :last-child').boundingBox()
  assert.ok(dot && dot.width && dot.height)
  assert.equal(dot.x + dot.width / 2, x)
  assert.equal(dot.y + dot.height / 2, y)
  assert.equal(await page.locator('.kit-cursor-global').isVisible(), false)
}

test('последняя почта сохраняет ход испытания и закрывает главу при передаче письма', async (t) => {
  const page = await fresh(t)
  await page.setViewportSize({ width: 1366, height: 820 })
  await skip(page)
  const fixture = fileURLToPath(new URL('./pass-exam-fixture.ts', import.meta.url))
  const changes: Partial<GameState> = JSON.parse(execFileSync('bun', [fixture], { encoding: 'utf8' }))
  await seed(page, changes)
  await page.locator('[data-coach=shop-customer], [data-coach^=lesson-], [data-shop-scales]').first().waitFor()
  const state = await readSlot(page)
  const shift = state.shopShift!
  const visitorIndex = shift.visitors.findIndex(v => v.type === 'customer' && v.customer.id === 'NPC-road-09-3')
  assert.ok(visitorIndex >= 0)
  await seed(page, { shopShift: { ...shift, visitorIndex } })
  async function begin() {
    await page.locator('[data-coach=shop-shelf]').getByText('如果下雪她就不走', { exact: true }).click()
    await page.locator('[data-coach=shop-deliver]').click()
    await page.getByRole('dialog', { name: 'Последняя почта' }).waitFor()
  }
  await begin()
  const exam = page.getByRole('dialog', { name: 'Последняя почта' })
  await checkDialogCursor(page)
  await exam.getByText('你买水吗').click()
  await exam.getByText(/Попробуйте ещё раз/).waitFor()
  await exam.getByText('你喝茶吗').click()
  await exam.getByText('Мою книгу').waitFor()
  await page.reload()
  await begin()
  await capture(page, 'final-exam')

  for (const text of ['Мою книгу', '日月', '因为下雨，所以我不去。', '虽然冷，但她还去。', 'Отправить письмо'])
    await exam.getByText(text, { exact: true }).click()

  await page.getByText('Заказ выполнен').waitFor()
  const final = await readSlot(page)
  assert.equal(final.progression.passAnswers, 5)
  assert.ok(final.progression.completedActionIds.includes('visit:NPC-road-09-3'))
  assert.equal(final.craftedAmulets.length, 0)
})

async function openTree(page: Page) {
  await page.locator('[data-coach=nav-book]').click()
  await page.locator('[data-coach=book-nature]').click()
  await page.getByRole('button', { name: 'Древо связей', exact: true }).click()
  await page.locator('[data-node-id="R-shui"]').waitFor()
}

test('древо Трактата раскрывает семейства, формы ключей и другие ветви', async (t) => {
  const page = await fresh(t)
  await page.setViewportSize({ width: 1440, height: 900 })
  await skip(page)
  const fixture = fileURLToPath(new URL('./treatise-fixture.ts', import.meta.url))
  const changes: Partial<GameState> = JSON.parse(execFileSync('bun', [fixture], { encoding: 'utf8' }))
  await seed(page, changes)
  await openTree(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const node = (id: string) => page.locator(`[data-node-id="${id}"]`)
  const level = page.getByRole('combobox', { name: 'Глава древа Трактата' })
  assert.match(await level.textContent() ?? '', /Все уровни/)
  await page.locator('[data-edge="R-ri>C-ming"]').waitFor()
  await page.locator('[data-edge="R-yue>C-ming"]').waitFor()
  await page.mouse.move(70, 300)
  await capture(page, 'tree')
  await node('R-shui').click()
  await page.getByText('Сочетаний · 155', { exact: true }).waitFor()
  await page.locator('[data-edge="R-shui>R-shu-3"]').first().waitFor()
  const choices = page.getByRole('list', { name: 'Все сочетания' }).getByRole('listitem')
  assert.equal(await choices.count(), 155)
  await page.mouse.move(70, 300)
  await capture(page, 'water')
  await button('Следующие сочетания').click()
  await page.getByText('7–12', { exact: true }).waitFor()
  await button('Предыдущие сочетания').click()
  await node('R-shu-3').first().click()
  await page.getByText('Сочетаний · 151', { exact: true }).waitFor()
  await button('Назад по древу').click()
  await page.getByText('Сочетаний · 155', { exact: true }).waitFor()
  await button('Обзор ветви').click()
  await node('R-yu').click()
  await page.getByText('Сочетаний · 12', { exact: true }).waitFor()
  await button('Развернуть древо на весь экран').click()
  const modal = page.getByRole('dialog', { name: /Древо связей/ })
  await modal.waitFor()
  await checkDialogCursor(page)
  const tree = modal.getByRole('group', { name: /Древо развития/ })
  const start = await tree.boundingBox()
  assert.ok(start)
  const zoom = button('Уместить целиком')
  const before = await zoom.textContent()
  await page.mouse.move(start.x + 60, start.y + 60)
  await page.mouse.wheel(0, -100)
  await page.waitForFunction(value => document.querySelector('[aria-label="Уместить целиком"]')?.textContent !== value, before)
  const center = await node('R-yu').boundingBox()
  await page.mouse.down()
  await page.mouse.move(start.x + 110, start.y + 90, { steps: 4 })
  await page.mouse.up()
  const moved = await node('R-yu').boundingBox()
  assert.ok(center && moved && Math.abs(moved.x - center.x - 50) < 1)
  await zoom.click()
  await capture(page, 'rain-full')
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  await level.click()
  await page.getByRole('option', { name: 'Начальный свиток' }).click()
  await page.getByText('В разделе 11').waitFor()
  await level.click()
  await page.getByRole('option', { name: 'HSK 1', exact: true }).click()
  await page.getByText('В разделе 27', { exact: true }).waitFor()
  await level.click()
  await page.getByRole('option', { name: 'Все уровни' }).click()
  const find = page.getByLabel('Найти знак в древе')
  await find.fill('金')
  await find.press('Enter')
  await page.getByText('Сочетаний · 37', { exact: true }).waitFor()
  await node('R-jn-2').first().click()
  await button('Открыть ветвь').click()
  await page.getByRole('region', { name: /Ветвь «Человек и тело»/ }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByText('1–3', { exact: true }).waitFor()
  await capture(page, 'tree-mobile')
  await button('Следующая ветвь: Живая природа').click()
  await node('C-lin').click()
  await node('R-mu').waitFor()
  await node('C-fen').waitFor()
  await capture(page, 'forest')
  await node('C-fen').click()
  await node('R-mu').waitFor()
  await node('C-lin').waitFor()
  await node('R-huo').waitFor()
  await button('Открыть ветвь').waitFor()
  await capture(page, 'fire')
  const view = await page.locator('.tree-viewport').boundingBox()
  assert.ok(view)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  const fingers = (span: number) => [1, 2].map(id => ({
    id,
    x: view.x + view.width / 2 + (id === 1 ? -span : span),
    y: view.y + view.height / 2,
  }))
  const initial = Number.parseInt(await zoom.textContent() ?? '')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(35) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(70) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.ok(Number.parseInt(await zoom.textContent() ?? '') > initial)
  await cdp.detach()
})

test('древо Трактата дополняет обе части 三 и 尖 и открывает все 53 продолжения 一', async (t) => {
  const page = await fresh(t)
  await page.setViewportSize({ width: 1680, height: 980 })
  await skip(page)
  const fixture = fileURLToPath(new URL('./treatise-fixture.ts', import.meta.url))
  const changes: Partial<GameState> = JSON.parse(execFileSync('bun', [fixture], { encoding: 'utf8' }))
  await seed(page, changes)
  await openTree(page)

  for (let step = 0; step < 4; step++)
    await page.getByRole('button', { name: /^Следующая ветвь/ }).click()

  await page.mouse.move(60, 300)

  for (const id of ['C-sn-4', 'C-jin-9'])
    assert.equal(await page.locator(`[data-edge$=">${id}"]`).count(), 2)

  await capture(page, 'full-overview')
  await page.locator('[data-node-id="C-jin-9"]').hover({ position: { x: 6, y: 8 } })
  await page.getByText('小 + 大 → 尖', { exact: true }).waitFor()
  await page.waitForTimeout(300)
  await capture(page, 'full-jian')
  await page.locator('[data-node-id="R-y-15"]').click()
  const entries = page.getByRole('list', { name: 'Все сочетания' }).getByRole('listitem')
  assert.equal(await entries.count(), 53)
  assert.ok(await entries.first().evaluate(el => el.parentElement!.scrollWidth <= el.parentElement!.clientWidth))
  await page.mouse.move(60, 300)
  await page.waitForTimeout(300)
  await capture(page, 'full-yi')
  const view = await page.locator('.tree-viewport').boundingBox()
  assert.ok(view)
  await page.mouse.move(view.x + 45, view.y + 55)
  await page.mouse.wheel(0, view.height)
  await page.getByText('7–12', { exact: true }).waitFor()
  await entries.last().getByRole('button', { name: /Найти на схеме/ }).click()
  await page.getByText('49–53', { exact: true }).waitFor()
  await page.getByText('一 + 曲 + 日 → 曹', { exact: true }).waitFor()
  await page.locator('.tree-viewport [aria-pressed=true]').filter({ hasText: '曹' }).first().waitFor()
  await page.waitForTimeout(300)
  await capture(page, 'full-yi-last')
  await entries.last().getByRole('button').first().click()
  await page.getByLabel('Сведения о знаке 曹').waitFor()
  await page.getByRole('button', { name: 'Назад по древу' }).click()
  await page.getByText('49–53', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Развернуть древо на весь экран' }).click()
  await page.getByRole('button', { name: 'Обзор ветви' }).click()
  await page.mouse.move(60, 300)
  await page.waitForTimeout(400)
  await capture(page, 'full-branch')
})

test('древо Трактата показывает закрытые страницы без подсказок к рецептам', async (t) => {
  const page = await fresh(t)
  await page.setViewportSize({ width: 390, height: 844 })
  await skip(page)
  await openTree(page)
  const locked = page.getByRole('button', { name: /Пустая страница/ }).first()
  await locked.waitFor()
  await capture(page, 'tree-early')
  assert.equal((await locked.textContent())?.trim(), '')
  await locked.click()
  await page.getByRole('button', { name: /О знаке/ }).click()
  await page.getByLabel('Сведения о закрытом знаке').waitFor()
  assert.ok(await page.locator('.tree-content').evaluate(el => el.scrollWidth <= el.clientWidth))
  await page.getByRole('button', { name: 'Сбросить выбор знака' }).click()
  await page.setViewportSize({ width: 844, height: 390 })
  await page.getByRole('button', { name: 'Обзор ветви' }).scrollIntoViewIfNeeded()
  await capture(page, 'tree-low')
  const tree = await page.locator('.tree-canvas').boundingBox()
  const panel = await page.locator('.tree-content').boundingBox()
  assert.ok(tree && panel && tree.y + tree.height <= panel.y + panel.height)
  await page.getByRole('button', { name: 'Развернуть древо на весь экран' }).click()
  await page.getByRole('dialog', { name: /Древо связей/ }).waitFor()
  await capture(page, 'tree-low-full')
})

test('карта Свитков вмещает все главы и показывает завершённое поле', async (t) => {
  const page = await fresh(t)
  await page.setViewportSize({ width: 1680, height: 980 })
  await skip(page)
  const fixture = fileURLToPath(new URL('./scroll-map-fixture.ts', import.meta.url))
  const changes: Partial<GameState> = JSON.parse(execFileSync('bun', [fixture], { encoding: 'utf8' }))
  await seed(page, changes)
  await page.locator('[data-coach=nav-scroll]').click()
  const controls = page.getByRole('toolbar', { name: 'Управление картой свитков' })
  await controls.getByText('92/92').waitFor()
  await page.locator('.scroll-world-viewport canvas').waitFor()
  await page.waitForTimeout(1400)
  await capture(page, 'scroll-solution')
  await controls.getByRole('button', { name: 'Свернуть панель для обзора карты' }).click()
  const percent = controls.getByText(/\d+%/)
  await page.mouse.move(1000, 490)

  for (let step = 0; step < 15; step++)
    await page.mouse.wheel(0, 160)

  await page.waitForTimeout(500)
  const wheelZoom = await percent.textContent()
  const fit = controls.getByRole('button', { name: 'Показать всю открытую карту' })
  await fit.click()
  await page.waitForTimeout(2600)
  await capture(page, 'scroll-world')
  assert.equal(await percent.textContent(), wheelZoom)
  assert.ok(Number.parseInt(await percent.textContent() ?? '') < 11)
  await page.setViewportSize({ width: 844, height: 390 })
  await fit.click()
  await page.waitForTimeout(850)
  await capture(page, 'scroll-phone')
  assert.ok(Number.parseInt(await percent.textContent() ?? '') < 4)
})

test('карта Свитков позволяет перемешать ключи только до размещения табличек', async (t) => {
  const page = await fresh(t)
  await page.setViewportSize({ width: 1680, height: 980 })
  await skip(page)
  const fixture = fileURLToPath(new URL('./scroll-map-fixture.ts', import.meta.url))
  const changes: Partial<GameState> = JSON.parse(execFileSync('bun', [fixture], { encoding: 'utf8' }))
  changes.completedScrollIds = changes.completedScrollIds!.slice(0, -1)
  await seed(page, changes)
  await page.locator('[data-coach=nav-scroll]').click()
  const shuffle = page.getByRole('button', { name: 'Перемешать ключи' })
  await shuffle.waitFor()
  await page.mouse.move(350, 550)
  await page.waitForTimeout(1400)
  const scale = page.getByRole('toolbar', { name: 'Управление картой свитков' }).getByText(/\d+%/)
  const zoom = await scale.textContent()
  await capture(page, 'scroll-puzzle')
  await shuffle.click()
  await shuffle.waitFor()
  await page.mouse.move(350, 550)
  await page.waitForTimeout(750)
  await capture(page, 'scroll-shuffled')
  assert.equal(await scale.textContent(), zoom)
  const sidebar = page.locator('[aria-label="Знаки и свитки для постижения"]')
  await sidebar.getByText('水', { exact: true }).first().click()
  // Первая ячейка справа от центра всегда свободна. Ключи стоят на третьем кольце.
  const badge = await page.getByText(/Разных знаков в цепочке/).boundingBox()
  assert.ok(badge && zoom)
  const x = badge.x + badge.width / 2 + Math.sqrt(3) * 37 * Number.parseInt(zoom) / 100
  await page.mouse.click(x, 484)
  await shuffle.waitFor({ state: 'hidden' })
  await sidebar.locator('[data-coach=scrolls-tab]').click()
  await sidebar.locator('article').filter({ hasText: 'Свиток Овощей' }).getByRole('button', { name: 'На карте' }).click()
  await sidebar.locator('[data-coach=symbols-tab][aria-selected=true]').waitFor()
  await page.waitForTimeout(600)
  assert.equal(await shuffle.count(), 0)
  await page.mouse.click(x, 484)
  await shuffle.waitFor()
  assert.equal((await readSlot(page)).completedScrollIds.length, 91)
})
