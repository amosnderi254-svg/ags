import base64, glob, os, re
here = os.path.dirname(os.path.abspath(__file__))
b64 = lambda p: 'data:image/png;base64,' + base64.b64encode(open(os.path.join(here, p), 'rb').read()).decode()
assets = "const ASSETS = {full:'%s', mark:'%s'};\n" % (b64('logo-full.png'), b64('logo-mark.png'))
css = open(os.path.join(here, 'src/styles.css')).read()
js = '\n'.join(open(p).read() for p in sorted(glob.glob(os.path.join(here, 'src/0*.js'))))
meta = "Alama Global Solutions CRM. A working customer relationship manager for an international mobility consultancy: capture leads, convert them to clients, track visa, study and work cases, payments in several currencies, documents, tasks and partners. Calm neutral surfaces with a near-black navy primary, with a sidebar of registers, a management dashboard and a lead pipeline board. Sample data only, stored in the browser."
html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Alama Global Solutions CRM</title>
<meta name="claude:search" content="{meta}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="{b64('fav.png')}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
{css}
</style>
</head>
<body>
<div id="root"></div>
<div id="toasts" aria-live="polite"></div>
<script>
{assets}
{js}
</script>
</body>
</html>'''
open(os.path.join(here, '..', 'index.html'), 'w').write(html)
print('index.html', len(html) // 1024, 'KB')
