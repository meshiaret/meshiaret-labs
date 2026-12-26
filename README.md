# meshiaret-labs

When I learn something, I rebuild it as a small lab. You can do each lab yourself.

- **This repo** holds the labs: the code and the steps.
- **[musings.meshiaret.com](https://musings.meshiaret.com)** holds the stories: what I learned, and why.

## Do a lab

1. Open a folder in [`labs/`](labs).
2. Follow its `README.md`.
3. Do the "Break it or change it" task at the end. Predict the result before you run it.

## Add a lab

You need [Node.js](https://nodejs.org) 22 or later.

1. Copy a template. The folder name becomes the slug of the lab, so use lowercase letters, numbers and hyphens.

   ```sh
   cp -r template-browser labs/my-lab   # the lab runs in the browser
   cp -r template labs/my-lab           # the lab runs with Docker or on a computer
   ```

   The browser template is a small page that works. Put your experiment in `demo/experiment.js`, and test it in `test/`.

2. Fill in `labs/my-lab/lab.yaml` and `labs/my-lab/README.md`. Add your code to the same folder.
3. Check the lab. If something is wrong, the command tells you what to correct.

   ```sh
   npm ci
   npm test
   npm run build
   ```

4. Open a pull request.

A lab has no domain folder. Its domains are the `tags` in `lab.yaml`, because one lab can have more than one domain.

## How the site gets the labs

```
labs/*/lab.yaml  ->  GitHub Action  ->  index.json on GitHub Pages  ->  site
```

On each push to `main`, the Action checks all the labs, writes one `index.json`, and publishes it. See [the contract](docs/contract.md) for the format.

## License

[MIT](LICENSE)
