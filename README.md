# Mr Jesse: websites and Group Hub

One Git repository for all of Mr Jesse's sites. Each folder is a separate app
with its own build and its own domain.

| Folder           | What it is                     | Tech         | Domain                                   |
| ---------------- | ------------------------------ | ------------ | ---------------------------------------- |
| `xanthosfarms/`  | Xanthos Farms website          | Astro        | https://www.xanthosfarms.com             |
| `xanthosenergy/` | Xanthos Energy website         | Astro        | https://www.xanthosenergy.org (to confirm) |
| `grouphub/`      | Xanthos Group Hub (staff app)  | Next.js      | https://hub.xanthosfarms.com             |
| `acilles/`       | Acilles International website  | Astro        | https://www.acilles.org (to confirm)     |

## Deploying each folder to its own domain

On the hosting provider (Cloudflare Pages, Netlify or Vercel), create **one
project per folder**, all connected to this same repository:

| Setting           | Astro sites (`xanthosfarms`, `xanthosenergy`, `acilles`) | `grouphub`            |
| ----------------- | --------------------------------------------- | --------------------- |
| Root directory    | the site's folder, e.g. `xanthosfarms`        | `grouphub`            |
| Build command     | `npm run build`                               | from `netlify.toml`   |
| Output directory  | `dist`                                        | (framework default)   |
| Domain            | from the table above                          | `hub.xanthosfarms.com` |

Then:

1. Add the domain in each project's **Domains** settings and follow the DNS
   instructions shown there.
2. Set each project's environment variables (see that folder's `.env.example`).
3. Turn on "only build when files in the root directory change" (named
   *build watch paths* or *ignored build step* depending on the host), so a
   change to one site doesn't redeploy the others.

The Group Hub runs on Netlify's free plan (serverless functions, settings in
`grouphub/netlify.toml`) with a free Neon Postgres database. See
`grouphub/README.md` for its environment variables and first-time setup.

The Hub's **Edit website** screens commit changes to each site's
`src/data/editable.json` in this repository, so Netlify rebuilds that site by
itself. Keep the build-only-on-folder-change setting on, or one site's edit
will rebuild all of them.

## Working locally

Each folder has its own `package.json`. Run commands from inside that folder:

```powershell
cd xanthosfarms
npm install
npm run dev
```

## Not kept in Git

These stay on disk but are excluded by the root `.gitignore`: `.env` files,
`node_modules`, build output, website `.zip` packages, Group Hub local data
(`grouphub/.data`), and the business documents in `xanthosfarms/invoice`,
`xanthosfarms/proposal` and `xanthosfarms/materials`.
