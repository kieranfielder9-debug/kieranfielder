"""Inline the logo SVGs into src.html to produce index.html (the published editor)."""
import re, os
here = os.path.dirname(os.path.abspath(__file__))
def clean(p):
    t = open(os.path.join(here, p)).read()
    t = re.sub(r'<title>.*?</title>', '', t)
    t = re.sub(r' width="\d+" height="\d+"', '', t, count=1)
    return t.replace('<svg ', '<svg aria-hidden="true" ', 1)
s = open(os.path.join(here, 'src.html')).read()
s = s.replace('{{LOGO_H}}', clean('../logo/jcp-logo-horizontal-transparent.svg')).replace('{{ICON}}', clean('../logo/jcp-icon-transparent.svg'))
open(os.path.join(here, 'index.html'), 'w').write(s)
