# Luciano Designs

Static site (HTML, CSS, JavaScript). No build step. Orders go to the shop's WhatsApp.

- Run locally: `python3 -m http.server 8000`, then open http://localhost:8000
- Test the cart: `node cart.test.mjs`
- Deploy: `netlify deploy --prod --no-build --dir .`

The previous Next.js site, including the Paystack checkout, is on `master`.
