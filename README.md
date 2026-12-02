<p align="center">
  <a href="https://www.editrr.pics">
    <img src="public/og.png" alt="EDITRR: film stocks, lenses, cameras and color grades for any photo" width="100%">
  </a>
</p>

<p align="center">
  A free darkroom in your browser. Film stocks, lenses, cameras from every era, flash, color grades and textures.<br>
  Your photo never leaves your device.
</p>

<p align="center">
  <a href="https://www.editrr.pics"><strong>Open EDITRR</strong></a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
  &nbsp;·&nbsp;
  <a href="#deploy-your-own-copy">Deploy your own</a>
</p>

<p align="center">
  <a href="https://www.editrr.pics">
    <img src="docs/editor.jpg" alt="The EDITRR editor with the Cinema Light look on the sample photo" width="100%">
  </a>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/blue-star.jpg" alt="The Blue Star look"></td>
    <td width="50%"><img src="docs/pop-booth.jpg" alt="The Pop Booth look"></td>
  </tr>
  <tr>
    <td align="center"><sub>Blue Star</sub></td>
    <td align="center"><sub>Pop Booth</sub></td>
  </tr>
</table>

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
