# NexusOps Dashboard

## Setup

```bash
npm install
npm run dev
```

Then open the printed local URL (usually http://localhost:5173).

## Structure

```
nexusops/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx        # Entire dashboard (all views, single-file prototype)
    ├── main.tsx        # React entry point
    ├── index.css       # Tailwind directives
    └── vite-env.d.ts
```

## Notes

- This is the single-file prototype version (all views live inside `App.tsx`
  with a state-based sidebar switcher instead of react-router).
- All data is mocked in-memory. To connect to a real FastAPI backend, replace
  the mock arrays with `axios`/React Query calls.
- For a production split into modular pages/components (as originally
  architected), break `App.tsx` up into `src/pages/*` and `src/components/*`
  per the folder structure discussed earlier, and reintroduce
  `react-router-dom` for routing.
