# Desktop Application Layer (Electron)

Пакет `@dao-of-ink/desktop` (`apps/desktop`) отвечает за сборку десктопного приложения на базе **Electron**.

## Почему Electron?
В отличие от WebKitGTK (используемого в Tauri на Linux), движок Chromium в Electron обеспечивает:
- Полноценное аппаратурное ускорение WebGL2 для Three.js / TresJS 3D графики без зависаний.
- Стабильную работу Web Workers / RPC без внутренних сетевых багов `WebLoaderStrategy`.

## Архитектура
- **Движок:** Electron (Chromium + Node.js).
- **Сборка основного процесса:** `esbuild` (`src/main.ts` -> `dist-electron/main.js`).
- **Фронтенд сборка:** Ссылка на клиент `apps/client`.
- **Пакетный сборщик:** `electron-builder` (генерация `AppImage`, `deb`, `msi`, `exe`, `dmg`).

## Команды

### Разработка
Запуск приложения в режиме разработки:
```bash
bun run dev:desktop
# или из папки apps/desktop:
bun run dev
```

### Продакшн сборка
Создание исполняемых файлов:
```bash
bun run build:desktop
# или из папки apps/desktop:
bun run build
```
Исполняемые файлы и пакеты создаются в директории `apps/desktop/release/`.
