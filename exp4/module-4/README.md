# Experiment 4 — Record Change Counter

This React application updates cupboard records from Experiment 2, alters name/phone details in Experiment 3's `customers_altered.json`, and stores persistent update/alter counts in `count.json`. After every operation it displays a thank-you message with the new count.

## Run the experiment

From this folder, run:

```bash
npm run build
npm start
```

Open http://localhost:3001 in the browser.

The server serves the production build from `dist`, so run `npm run build` after changing files in `src`. For development with hot reload, use `npm run dev` and open the Vite URL shown in the terminal; the API still needs the server running on port 3001.
