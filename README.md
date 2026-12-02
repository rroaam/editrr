# EDITRR

A free darkroom in your browser. Film stocks, lenses, cameras from every era, flash, color grades and textures. Your photo never leaves your device.

Live at [editrr.pics](https://www.editrr.pics).

## What it is

EDITRR is a static web app: plain HTML, CSS and JavaScript, no build step and no backend. Everything in `public/` is the app. All photo processing happens in the browser.

## Run it locally

Clone the repo and serve `public/` with any static server:

```sh
git clone https://github.com/rroaam/editrr.git
cd editrr
npx serve public
# or: python3 -m http.server 3000 --directory public
```

Then open the address the server prints.

## Deploy your own copy

1. Fork this repo.
2. In [Vercel](https://vercel.com/new), import your fork.
3. Deploy. `vercel.json` already points Vercel at `public/`, so there is nothing to configure.

Any other static host works too. Just publish the `public/` folder.

## Make it yours

- `public/index.html` holds the page and styles.
- `public/app.js` loads the app; `core.js` and the `round*.js` files hold the effects.
- Swap the logo, icons, `og.png` and `manifest.webmanifest` for your own brand.

## License

The code is released under the [MIT License](LICENSE).

The license covers the code only. The EDITRR name and logo are not included, so if you publish a fork, please give it your own name and logo.
