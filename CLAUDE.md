# Монтаж видео

Этот репозиторий используется для монтажа видео. Пользователь пишет по-русски и
описывает, что нужно получить. Отвечай по-русски, делай работу сам, без лишних
вопросов.

## Окружение

Сессия должна быть запущена на облачном окружении **«-»**. Его скрипт настройки
ставит всё нужное при старте:

- `hyperframes` (npm, глобально): рендер HTML → MP4/WebM, субтитры, озвучка,
  удаление фона, ~450 готовых блоков. Перед работой загрузи навык `hyperframes`
  (и при необходимости `hyperframes-cli`, `hyperframes-registry`, `media-use`).
- `ffmpeg` / `ffprobe`.
- `openai-whisper` (Python, команда `whisper`).
- `kokoro-onnx`, `espeak-ng`: локальная озвучка.
- `transformers`, `torch`: MusicGen (не проверялся, медленно без GPU).
- `onnxruntime-node`: удаление фона.

Если `hyperframes` или `whisper` не найдены, значит скрипт настройки не отработал:
сообщи пользователю и проверь `hyperframes doctor`.

## Обязательно

- Все команды `hyperframes` запускай с `NODE_USE_ENV_PROXY=1`, иначе модели не
  скачиваются через прокси:
  `NODE_USE_ENV_PROXY=1 hyperframes transcribe audio.mp3 --model medium --language ru`
- Видеокарты нет: всё считается на CPU. Для `whisper` указывай `--fp16 False`.
- whisper.cpp hyperframes собирает сам при первой транскрибации.
- Если удаление фона падает на установке onnxruntime-node:
  `npm install onnxruntime-node@1.21.1 --onnxruntime-node-install-cuda=skip --prefix "/root/.cache/hyperframes/optional/onnxruntime-node@1.21.1"`

## Возможности и ограничения

- Субтитры: `hyperframes transcribe` (whisper.cpp), для русского `--language ru`,
  модель `small` или `medium`.
- Озвучка Kokoro (`hyperframes tts`): только en, es, fr, it, pt-br, hi, ja, zh.
  **Русского голоса нет.** Для русской озвучки нужен ключ ElevenLabs или HeyGen;
  ключ запрашивай через форму `request_credential`, никогда не в чате.
- Открытые хосты: Hugging Face (модели), cdn.jsdelivr.net, unpkg.com, Google Fonts,
  Openverse, Pixabay, Freesound, Wikimedia, HeyGen, ElevenLabs, carto basemaps.
  Если нужен новый хост, предложи изменить окружение через `update_environment`.

## Файлы

- Исходники (видео, аудио, картинки) кладутся в `media/`.
- Каждый проект: отдельная папка в `projects/<название>/`.
- Готовые ролики: в `renders/`. Крупные файлы (>50 МБ) не коммить без согласия
  пользователя.
- Контейнер временный: всё, что нужно сохранить, коммить и пушить в рабочую ветку.
