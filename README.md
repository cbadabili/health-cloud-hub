# Health Cloud Hub

Cloud-based Electronic Medical Records (EMR) and medical billing platform.

---

## Tech Stack

- React + TypeScript  
- Vite (build & dev server)  
- Tailwind CSS  
- shadcn-ui (Radix UI primitives)  
- Supabase (auth & database)  
- React Router DOM  
- @tanstack/react-query  

---

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/your-org/health-cloud-hub.git
cd health-cloud-hub

# 2. Install dependencies
npm install

# 3. Start the dev server (Vite)
npm run dev
```

Vite starts on port **8080** by default.  
If that port is busy it will automatically pick the next free port (check the console output).  
Open the printed URL, e.g. `http://localhost:8080`.

---

## npm Scripts

| Script     | Purpose                           |
|------------|-----------------------------------|
| `dev`      | Start Vite development server     |
| `build`    | Production build to `dist/`       |
| `preview`  | Preview the production build      |
| `lint`     | Run ESLint over the codebase      |

---

## Configuration Notes

- **Vite** configuration: `vite.config.ts`  
  - Sets server host/port, aliases, and React SWC plugin.
- **Tailwind CSS** configuration: `tailwind.config.ts`  
  - Custom theme and shadcn-ui integration.

### Lovable setup

This project uses Vite, React, Tailwind CSS, and the Supabase JavaScript client.
The Lovable editor preview uses Lovable Cloud: its public URL and
publishable key are in `.env`, written by Lovable (made-up data only).
Staging and production run on Azure: Vercel sets `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY`, which take priority over `.env`. The app displays a setup screen if either value is
missing or the URL is invalid. Never put a service-role key in a `VITE_`
variable; browser variables are included in the client bundle.

---

## Folder Structure (high level)

```
src/
├─ pages/               # Route components (Index, Auth, Dashboard, …)
├─ components/
│  ├─ ui/               # shadcn-ui derived primitives
│  ├─ dashboards/       # Role-specific dashboards
│  ├─ admin/ doctor/ …  # Feature modules
├─ hooks/               # Reusable React hooks
├─ integrations/
│  └─ supabase/         # Supabase client & types
└─ lib/                 # Utility helpers
```

---

## License

[MIT](LICENSE) (placeholder – update with your license of choice)
