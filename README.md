# Alama Global Solutions CRM

A single-file build of the AGS CRM. Records are fictional and held in each visitor's browser. No database is connected yet.

## Deploy
Vercel: import this repo and press Deploy. Leave all settings as they are. There is no build step.

## Files
- index.html: the whole application
- vercel.json: keeps the site out of search engines and adds basic security headers

## Source
`source/` holds the editable code. Run `python3 source/build.py` to rebuild `index.html`, then commit. Pushing to `main` redeploys on Vercel.
