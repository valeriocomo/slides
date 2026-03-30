---
layout: section
---

# Writing Assistance API 

---
layout: center
---

# Writing Assistance API 

- Summarizer API

- Writer API

- Rewriter API

---
layout: default
---

# Writing Assistance API 
## Summarizer API
### Esempio

````md magic-move

```javascript
const summarizer = await Summarizer.create({
  type: 'key-points', // key-points | tldr | teaser | headline
  format: 'markdown', // markdown | plainText
  length: 'medium', // short | medium | long
  sharedContext: 'This is article about american pro basketball. The users expect to a response in Spanish',
});
```

```javascript
const summarizer = await Summarizer.create({
  type: 'key-points', // key-points | tldr | teaser | headline
  format: 'markdown', // markdown | plainText
  length: 'medium', // short | medium | long
  sharedContext: 'This is article about american pro basketball. The users expect to a response in Spanish',
  expectedInputLanguages: ['en', 'ja', 'es'],
  outputLanguage: 'es',
  expectedContextLanguages: ['en'],
});
```

```javascript
const longText = document.querySelector('article').innerHTML;
const summary = await summarizer.summarize(longText);
```

```javascript
const longText = document.querySelector('article').innerHTML;
const summary = await summarizer.summarize(longText, {
  context: 'This article is intended for readers who are familiar with American professional basketball',
});
```

```javascript
const summarizer = await Summarizer.create({
  type: 'key-points', // key-points | tldr | teaser | headline
  format: 'markdown', // markdown | plainText
  length: 'medium', // short | medium | long
  sharedContext: 'This is article about american pro basketball. The users expect to a response in Spanish',
  expectedInputLanguages: ['en', 'ja', 'es'],
  outputLanguage: 'es',
  expectedContextLanguages: ['en'],
});

const longText = document.querySelector('article').innerHTML;
const summary = await summarizer.summarize(longText, {
  context: 'This article is intended for readers who are familiar with American professional basketball',
});
```

```javascript
const summarizer = await Summarizer.create({
  type: 'key-points', // key-points | tldr | teaser | headline
  format: 'markdown', // markdown | plainText
  length: 'medium', // short | medium | long
  sharedContext: 'This is article about american pro basketball. The users expect to a response in Spanish',
  expectedInputLanguages: ['en', 'ja', 'es'],
  outputLanguage: 'es',
  expectedContextLanguages: ['en'],
});

const longText = document.querySelector('article').innerHTML;
const stream = await summarizer.summarizeStreaming(longText, {
  context: 'This article is intended for readers who are familiar with American professional basketball',
});

for await (const chunk of stream) {
  console.log(chunk);
}
```

````
---
layout: default
---

# Writing Assistance API 
## Summarizer API
### Configurazione - type

| Type        | Significato                                                                                                              |
|-------------|--------------------------------------------------------------------------------------------------------------------------|
| tldr        | Riepilogo breve e diretto, fornisce una rapida panoramica dell'input |
| teaser      | Riepilogo delle parti più interessanti o intriganti dell'input, progettato per invogliare il lettore a continuare la lettura. |
| key points  | Riepilogo dei punti più importanti dall'input, presentandoli come elenco puntato.                   |
| headline    | Riepilogo che contiene il punto principale dell'input in una singola frase, nel formato di un titolo di articolo. |

---
layout: default
---

# Writing Assistance API 
## Summarizer API
### Configurazione - type & length

| Type        | Length     | Output             |
|-------------|------------|--------------------|
| tldr        |  short     | 1 frase            |
| tldr        |  medium    | 3 frasi            |
| tldr        |  long      | 5 frasi            |
| teaser      |  short     | 1 frase            |
| teaser      |  medium    | 3 frasi            |
| teaser      |  long      | 5 frasi            |

---
layout: default
---

# Writing Assistance API 
## Summarizer API
### Configurazione - type & length

| Type        | Lunghezza  | Output             |
|-------------|------------|--------------------|
| key-points  |  short     | 3 punti elenco     |
| key-points  |  medium    | 5 punti elenco     |
| key-points  |  long      | 7 punti elenco     |
| headline    |  short     | 12 parole          |
| headline    |  medium    | 17 parole          |
| headline    |  long      | 22 parole          |

---
layout: default
---

# Writing Assistance API 
## Summarizer API
### Pro tip

<v-clicks>

- context window limitata

- summary of summaries

</v-clicks>

<v-click>

```javascript
// numero di token dell'input
await summarizer.measureInputUsage('your long text here')
// numero di token della context window
await summarizer.inputQuota
```

</v-click>