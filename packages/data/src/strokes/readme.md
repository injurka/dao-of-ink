# Эталоны каллиграфии

`stroke-medians.json` содержит срединные линии штрихов из Hanzi Writer Data 2.0.1. При импорте мы выбираем глифы из каталога игры и сохраняем для них порядок штрихов и исходные координаты. Данные основаны на проекте Make Me a Hanzi и шрифтах Arphic Technology, copyright 1999. Они распространяются на условиях Arphic Public License. [Hanzi Writer Data](https://github.com/chanind/hanzi-writer-data) · [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) · [Лицензия в составе веб-сборки и приложения](../../../../apps/client/public/licenses/ARPHICPL.TXT)

`stroke-data.json` хранит ранее использовавшиеся эталоны по ID, включая вручную составленный `囍`. При совпадении ID этот эталон имеет приоритет. По записанным линиям Каллиграфия рисует подсказку и проверяет форму знака. Порядок ввода и направление отдельных штрихов при распознавании свободны.

Для обновления скачайте [архив hanzi-writer-data@2.0.1](https://registry.npmjs.org/hanzi-writer-data/-/hanzi-writer-data-2.0.1.tgz) и передайте его вместе с файлами каталога в `packages/data/scripts/import-stroke-medians.py`. Скрипт проверяет контрольную сумму архива, копирует лицензию и выводит глифы, для которых в источнике отсутствуют эталоны.

```bash
python packages/data/scripts/import-stroke-medians.py /path/to/hanzi-writer-data-2.0.1.tgz \
  packages/data/src/characters/tiers/{tier0,tier1,tier2,tier3,hsk1-pack}.json \
  packages/data/src/characters/hsk/hsk-2021-characters.json \
  packages/data/src/characters/hsk/hsk-exam-2025-characters.json
```
