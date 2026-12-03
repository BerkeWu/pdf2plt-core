#!/usr/bin/env python3
"""Convert the CommonJS core/ (tested in Node) into ESM for the uni-app project."""
import re, os, sys
src = os.path.join(os.path.dirname(__file__), '..', 'core')
dst = os.path.join(os.path.dirname(__file__), '..', '..', 'uniapp', 'src', 'core')
os.makedirs(dst, exist_ok=True)
for f in sorted(os.listdir(src)):
    if not f.endswith('.js'): continue
    s = open(os.path.join(src, f), encoding='utf-8').read()
    s = re.sub(r"const \{([^}]*)\} = require\('(\./[^']+)'\);", lambda m: "import {%s} from '%s.js';" % (m.group(1), m.group(2)), s)
    s = re.sub(r"const (\w+) = require\('(pako)'\);", r"import \1 from 'pako';", s)
    s = re.sub(r"module\.exports\.(\w+) = \w+;", r"export { \1 };", s)
    s = re.sub(r"module\.exports = (\{[^}]*\});", lambda m: "export " + m.group(1) + ";", s)
    if 'require(' in s: print('WARN require left in', f)
    open(os.path.join(dst, f), 'w', encoding='utf-8').write(s)
print('synced', os.listdir(dst))
