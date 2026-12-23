---
title: "Tutorial"
description: "Build a small site with sitefile: a first Sitefile, a template, data from CSV, a link check, export and serve."
sidebar:
  order: 1
---

This builds a small team site. It needs Node 26 or later. Every file is shown, so you can follow it in an empty folder.

```sh
npm install -g @johnhenry/sitefile
mkdir -p team-site/public team-site/templates && cd team-site
```

## 1. A first site

`public/style.css`:

```css
body { font-family: sans-serif; max-width: 40rem; margin: 2rem auto; }
```

`templates/index.html`:

```html
<!doctype html>
<meta charset="utf-8">
<title>${TITLE}</title>
<link rel="stylesheet" href="/style.css">
<h1>${TITLE}</h1>
```

`Sitefile`:

```dockerfile
ARG TITLE = "My site"
COPY ./public/ /
RENDER --escape=html ./templates/index.html TO /index.html
EXPORT / AS directory
```

```sh
sitefile build .                                  # writes ./dist/index.html and ./dist/style.css
sitefile build . --build-arg TITLE="Our team"     # an ARG set from the command line
```

`--escape=html` escapes every value, so a `<` in `TITLE` shows as text.

## 2. Add data and a page per person

`team.csv`:

```csv
name,role,joined
Ada,Engineering,2024-03-01
Grace,Research,2023-07-15
```

`templates/person.html`:

```html
<!doctype html>
<meta charset="utf-8">
<title>${person.name}</title>
${file "/style.css" | stylesheet}
<h1>${person.name}</h1>
<p>${person.role}, since ${person.joined}</p>
<p><a href="/">Back</a></p>
```

`templates/index.html`, now with a list:

```html
<!doctype html>
<meta charset="utf-8">
<title>${TITLE}</title>
${file "/style.css" | stylesheet}
<h1>${TITLE}</h1>
<ul>
${#each team as person}<li><a href="/team/${person.name}.html">${person.name}</a></li>
${/each}</ul>
```

`Sitefile`:

```dockerfile
ARG TITLE = "My site"
IMPORT team FROM ./team.csv AS csv SORT BY joined
COPY ./public/ /
RENDER --escape=html ./templates/index.html TO /index.html
RENDER --escape=html ./templates/person.html TO /team/${person.name}.html FOR person IN team
CHECKLINKS
EXPORT / AS directory
```

```sh
sitefile build .        # 4 files
```

`IMPORT` names the CSV, `FOR` writes one page per row, and `${file "/style.css" | stylesheet}` writes the `<link>` tag
with an `integrity` attribute. It reads the file from the output tree, so the `COPY` comes first.

`CHECKLINKS` fails the build when a page links to a file that does not exist. Change `href="/"` in
`templates/person.html` to `href="/nope.html"` and the build stops with `E_BROKEN_LINK`, naming each page and line.
Change it back before going on.

## 3. Ask what wrote a file

```sh
sitefile validate .             # parses and checks, without building
sitefile why /index.html .      # the instruction and inputs behind one output file
```

## 4. Export

The same recipe can write an archive or a Web Bundle:

```sh
sitefile build . -o site.zip
sitefile build . -o site.wbn --base-url https://example.com/
```

A Web Bundle stores each file under an absolute URL, so it needs `--base-url` or `EXPORT … BASE`.

## 5. Serve

```sh
sitefile serve -p 8080 ./dist        # http://127.0.0.1:8080/ ; /team/Ada answers from /team/Ada.html
sitefile serve --watch -p 8080 .     # or: build in memory, rebuild on change and reload open pages
```

Stop a foreground server with Ctrl-C. Next: [the language](/sitefile/language/), [the command line](/sitefile/cli/) and
[serving](/sitefile/serve/).
