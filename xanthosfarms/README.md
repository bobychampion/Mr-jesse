# Xanthos Farms Limited: website

The company website for Xanthos Farms Limited, built with [Astro](https://astro.build) and Tailwind CSS. It is a fast, static site that can be hosted almost anywhere.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # outputs the finished site to dist/
npm run preview    # serves dist/ locally
```

## Where things live

| What | Where |
|---|---|
| Company details, emails, services, leadership, compliance | `src/data/site.ts`: edit text here, and every page updates |
| Pages | `src/pages/` (`services/[slug].astro` renders all five service pages) |
| Header, footer, shared blocks | `src/components/` |
| Colours and fonts | `src/styles/global.css` (`@theme`) |
| Photos | `src/assets/images/`, converted to WebP automatically at build. Credits are in `CREDITS.md` |
| Logo | `assets/brand/` (master files) and `scripts/build_logo.py` (regenerates them) |

## Contact form

The form sends each enquiry type to the right person:

| Enquiry type | Goes to |
|---|---|
| General, produce, construction | info@ |
| Partnerships / investment | jessie.ameri@ |
| Fish / aquaculture | clark.samson@ |
| Quotes, invoices, procurement | nimi.noah@ |

These mappings are set in `contacts` in `src/data/site.ts`.

- **By default** (no setup needed), pressing *Send* opens the visitor's email app with the message already filled in and addressed to the right team.
- **To send directly from the website**, create a free access key at [web3forms.com](https://web3forms.com) using info@xanthosfarms.com. Then add the key to a `.env` file and rebuild:

  ```
  PUBLIC_WEB3FORMS_KEY=your-key-here
  ```

  Messages then arrive at info@ with the enquiry type in the subject line and the intended team named in the message.
- **With the Xanthos Group Hub** (once it is live), set `PUBLIC_HUB_URL=https://hub.xanthosfarms.com` in `.env.production` and rebuild. Enquiries then land in the Hub's Enquiries inbox, and the two options above are only used if the Hub can't be reached.

## Deploying to cPanel

```bash
npm run package
```

This builds the site and creates **`xanthosfarms-website.zip`** in the project folder. The zip holds everything that goes in `public_html`, including the `.htaccess` file, which handles:
- HTTPS
- the www redirect
- the 404 page
- compression and caching

### First upload
1. **Turn on SSL.** In cPanel, open **SSL/TLS Status** and make sure xanthosfarms.com and www.xanthosfarms.com have a certificate. If they don't, click **Run AutoSSL**.
2. **Back up the current site.** Open **File Manager** and go to `public_html`. If anything is already there, select it all and **Compress** it into a backup zip, then download that zip.
3. **Clear the old files.** Delete the old site files, but keep these:
   - your backup zip
   - `cgi-bin`
   - `.well-known`, which SSL needs
4. **Upload and extract.**
   - Click **Upload**, choose `xanthosfarms-website.zip`, and wait for it to finish.
   - Back in File Manager, right-click the zip, choose **Extract**, and set the target to `/public_html`.
   - Delete the zip afterwards.
5. **Show hidden files.** Click **Settings** (top right) and tick **Show Hidden Files (dotfiles)**. Check that `.htaccess` is in `public_html`.
6. **Check the site.** Open https://www.xanthosfarms.com.

### Updating the site later
Edit the content, run `npm run package`, then upload and extract the new zip over the old files. Choose to overwrite when asked.

- Old files in `_astro/` are harmless; delete that folder before extracting if you want a clean slate.
- If HTTPS isn't working yet, the redirect in `.htaccess` will cause errors. Comment out the two HTTPS lines until SSL is active.
- `astro.config.mjs` and `.htaccess` assume the address **www**.xanthosfarms.com. Change both if the site should live at the bare domain.

## Before launch: to confirm with the client
- [ ] Approve the redrawn logo, or supply the original artwork
- [ ] Replace stock photos with real photos of the farms, mill and ponds where possible
- [ ] Confirm the head office address (the profile uses Plot 527 Imiringi Industrial Layout; the letterhead uses Lake View Road, Ekeki)
- [ ] Confirm which services are fully operational and which are in development
- [ ] Optional: add real figures for the home page (hectares, mill capacity, ponds)
- [ ] Create the Web3Forms key (see above) and confirm all four mailboxes receive mail
