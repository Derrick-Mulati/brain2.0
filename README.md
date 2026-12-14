# Second Brain

A private, local-first place to capture and search notes, with optional AI answers grounded in your own notes.

## Run it

Requires Python 3.9 or newer. No Python packages or account are required.

```sh
python3 app.py
```

Open [http://127.0.0.1:8765](http://127.0.0.1:8765). The app binds to localhost only. Notes are saved in `data/brain.sqlite3` beside the app. Back up that file to back up your notes.

## Local AI (optional)

Install [Ollama](https://ollama.com), then download and start a model, for example:

```sh
ollama run llama3.2
```

Keep Ollama running while using **Ask your second brain**. By default, the app sends a question and up to six matching note excerpts to Ollama on your own computer; it does not contact a hosted AI service. If Ollama is unavailable, notes, editing, and search still work.

Configure another locally installed model or Ollama address with environment variables. If you point `OLLAMA_URL` at a remote machine, your question and matching note excerpts will be sent there:

```sh
BRAIN_MODEL=llama3.2 OLLAMA_URL=http://127.0.0.1:11434 python3 app.py
```

Set `PORT` to change the web port, or `BRAIN_DB_PATH` to store the database elsewhere.

## What it does

- Create, edit, tag, delete, and search notes.
- Search uses SQLite full-text search when available.
- Ask questions against matching saved notes. Answers are instructed to cite source notes; citations are checked against the supplied source numbers, and the sources are shown so you can verify them.
- Note content is not sent to a remote service by this app. Keep Ollama bound to your local machine if you want AI processing to remain local.

AI models can still misunderstand or omit details, and keyword search can miss relevant notes. This app cannot guarantee mistake-free answers: treat generated answers as suggestions and verify the cited notes, especially before acting on important information.

## Tests

```sh
python3 -m unittest discover -s tests -v
```
