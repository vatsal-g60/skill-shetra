# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
# Skill Shetra

Skill Shetra is a campus-focused student services marketplace built with React,
Vite and Supabase.

## Local development

Create `.env.local` from `.env.example` and provide the Supabase project URL and
publishable/anonymous key. Then run:

```bash
npm install
npm run dev
```

Production checks:

```bash
npm run lint
npm run build
```

## Netlify deployment

Use the `development/skill-shetra` folder as the site directory. Configure the
build command as `npm run build` and the publish directory as `dist`. Add these
environment variables in Netlify site settings:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SERVICE_DELETION_ENABLED=true` if the deployed Supabase project has the
  approved service deletion migration enabled
- Keep `VITE_CAMPUS_SIGNUP_ENABLED=false` until the signup database safeguards,
  email delivery and controlled OTP test are complete

The `public/_redirects` file keeps client-side routes working when a visitor
refreshes a page such as `/dashboard`.
