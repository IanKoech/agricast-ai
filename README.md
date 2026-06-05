# AgriCast AI

AgriCast AI is an agriculture-focused React dashboard that integrates the WeatherAI developer API and turns forecast data into practical farm decisions.

The app helps a farmer or field operator answer:

- Is today a good day to spray?
- Is irrigation needed?
- Is wind or heat likely to affect field work?
- What does the 7-day forecast mean operationally?

## Features

- Current weather conditions for selected farm coordinates
- Location search that converts place names into coordinates
- 7-day farm risk outlook
- WeatherAI AI summary support
- Crop-aware recommendations for maize, tea, beans, vegetables, coffee, wheat, and sorghum
- Server-side API calls through Firebase Functions so the WeatherAI key is not exposed in the browser

## WeatherAI endpoints used

- `GET /v1/weather`

WeatherAI weather endpoints currently require coordinates. AgriCast AI adds a small `/api/geocode` helper to resolve a human-readable location search into latitude and longitude before calling WeatherAI.

## Tech stack

- JavaScript / TypeScript
- React
- HTML / CSS
- Node.js
- Firebase Hosting
- Firebase Cloud Functions

## Local setup

1. Clone the repository.
2. Install frontend dependencies:

   ```bash
   npm install
   ```

3. Install Firebase Functions dependencies:

   ```bash
   npm --prefix functions install
   ```

4. Copy the Firebase Functions local secret file:

   ```bash
   cp functions/.secret.local.example functions/.secret.local
   ```

5. Add your WeatherAI API key:

   ```bash
   # functions/.secret.local
   WEATHERAI_API_KEY=wai_your_key_here
   ```

6. In one terminal, start Firebase emulators:

   ```bash
   firebase emulators:start --only functions,hosting
   ```

7. In another terminal, start Vite:

   ```bash
   npm run dev
   ```

8. Open the local Vite URL.

For the default Vite proxy, the Firebase project id is `agricast-ai`. If you change the project id in `.firebaserc`, update `vite.config.ts` to match the emulator URL.

## Deployment

Deploy on Firebase:

1. Create a Firebase project.
2. Update `.firebaserc` with your Firebase project id.
3. Set the WeatherAI API key as a Firebase Functions secret:

   ```bash
   firebase functions:secrets:set WEATHERAI_API_KEY
   ```

4. Build and deploy:

   ```bash
   npm run deploy
   ```

## Architecture

The browser calls local API routes:

- `/api/weather`
- `/api/geocode`

Firebase Hosting rewrites those routes to the Node.js Firebase Function in `functions/src/index.ts`. The function attaches the `Authorization: Bearer <key>` header and calls `https://api.weather-ai.co`.

This keeps the API key private and makes the frontend safe to publish as a public GitHub repository.
