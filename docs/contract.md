# The contract with the site

The site and this repo agree on two formats. `lab.yaml` is the input that a person writes. `index.json` is the output that the site reads.

## Input: `lab.yaml`

Each lab has one `labs/<slug>/lab.yaml`. [`schema/lab.schema.json`](../schema/lab.schema.json) is the source of truth for the rules.

| Field | Required | Meaning |
|---|---|---|
| `title` | Yes | The name that a visitor sees. |
| `summary` | Yes | One sentence that tells a visitor what they will do. |
| `from` | No, but give it with `to` | What the visitor puts in, as a short phrase, such as `A password`. |
| `to` | No, but give it with `from` | What it becomes, such as `a session`. The site shows "A password becomes a session". |
| `date` | Yes | The day that you published the lab, as `YYYY-MM-DD`. |
| `tags` | Yes | One or more domains, such as `ai-security`. |
| `runs` | Yes | `browser`, `docker` or `local`. |
| `demo` | If `runs` is `browser` | A path to a file in the lab folder, or an `https://` URL. |
| `command` | If `runs` is `docker` or `local` | The command that starts the lab, run in the lab folder. |
| `musings` | No | The post on musings.meshiaret.com. |

The `README.md` of each lab must have the headings `## Goal`, `## Steps` and `## Break it or change it`.

The site shows the "Break it or change it" part as plain text, up to the next `##` heading. A `<details>` block does not hide text there. Put the hint and the answer under their own headings, such as `## Check your prediction`.

### Demo messages

The site shows the demo of a browser lab in a frame that is 320 px high. When the visitor gets a result, the demo sends it to the site, and the site shows the input become the result:

```js
parent.postMessage({ type: 'lab:become', input: 'DROP TABLE users;', result: 'REFUSED' }, '*');
```

`input` and `result` are text. The site shows 80 characters of each at most.

## Output: `index.json`

The Action publishes these files:

```
https://meshiaret.github.io/meshiaret-labs/index.json
https://meshiaret.github.io/meshiaret-labs/labs/<slug>/...
```

Example:

```json
{
  "version": 1,
  "labs": [
    {
      "slug": "my-lab",
      "title": "Name of the lab",
      "summary": "One sentence that tells a visitor what they will do.",
      "from": null,
      "to": null,
      "date": "2026-01-01",
      "tags": ["example-tag"],
      "runs": "local",
      "demo": null,
      "command": "node main.js",
      "musings": null,
      "readme": "labs/my-lab/README.md",
      "source": "https://github.com/meshiaret/meshiaret-labs/tree/main/labs/my-lab"
    }
  ]
}
```

Rules for the site:

- Each field is always there. A field with no value is `null`.
- The newest lab is first.
- `readme` is a path relative to `index.json`. `demo` is a relative path or an `https://` URL. `new URL(lab.demo, indexUrl)` is correct for both.
- `labs` can be empty.

## Change the contract

You can add a field and keep `version`. If you remove a field, rename it, or change its meaning, increase `version`, and update the site first so that it can read both versions.
