---
title: "Recipes"
description: "Turn devtools Copy as cURL, Copy as fetch and HAR files into request objects, and record fetches to a HAR file."
sidebar:
  order: 2
---

## From "Copy as cURL"

The command spans several lines, and `curl.toRequest` does not handle the
backslash at the end of each one. Join the lines first. `text` is what you
pasted:

```javascript
import * as curl from '@johnhenry/http-converter/curl';

const request = curl.toRequest(text.replace(/\\\r?\n/g, ' '));
```

Browsers use `$'...'` quoting for some bodies (for example, bodies with
newlines), which the parser does not read. Use "Copy as fetch" for those.

## From "Copy as fetch"

`fetch.parse` reads the text without running it:

```javascript
import * as fetchConv from '@johnhenry/http-converter/fetch';

const request = fetchConv.parse(text);
```

## From a HAR file

`har.toRequest` takes a whole HAR file; `entryIndex` picks the entry:

```javascript
import { readFile } from 'node:fs/promises';
import * as har from '@johnhenry/http-converter/har';

const file = JSON.parse(await readFile('session.har', 'utf8'));

file.log.entries.forEach((entry, i) => {
  console.log(i, entry.request.method, entry.request.url);
});

const request = har.toRequest(file, { entryIndex: 0 });
```

## Record fetches to a HAR file

Wrap `fetch`, and convert each exchange after it finishes. Bodies are read
as text, so this suits text APIs, not binary downloads.

```javascript
import * as http from '@johnhenry/http-converter';

const entries = [];

async function recordedFetch(input, init) {
  const request = new Request(input, init);
  const requestCopy = request.clone(); // fetch() consumes the original
  const started = Date.now();
  const response = await fetch(request);
  const time = Date.now() - started;

  // Read a clone into a plain object; the caller still gets `response`
  const plain = await http.fetch.toResponse(response.clone());
  entries.push(
    await http.har.fromResponse(plain, requestCopy, {
      startedDateTime: new Date(started).toISOString(),
      time,
      timings: { wait: time },
    })
  );
  return response;
}

const harFile = () => ({
  log: { version: '1.2', creator: { name: 'my-app', version: '1.0' }, entries },
});
```

The entries hold every header the code sent and received that `fetch` exposes,
so remove tokens and cookies before you share the file.
