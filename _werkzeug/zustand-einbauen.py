import re,sys,glob,os
HIER=os.path.dirname(os.path.abspath(__file__))
import subprocess
src=subprocess.run(['npx','terser',os.path.join(HIER,'zustand.js'),'-c','-m','--comments','false'],capture_output=True,text=True,check=True).stdout.strip()
LEICHT={'mathe/gesicht.html','mathe/verpackung-aufschneiden.html'}
root=os.path.dirname(HIER)
files=sorted(glob.glob(root+'/mathe/*.html')+glob.glob(root+'/nt/*.html')+glob.glob(root+'/rzg/*.html'))
for f in files:
    rel=os.path.relpath(f,root)
    t=open(f,encoding='utf-8').read()
    t=re.sub(r'\n?<!-- zustand -->.*?<!-- /zustand -->\n?','\n',t,flags=re.S)
    modus='leicht' if rel in LEICHT else 'voll'
    block='\n<!-- zustand -->\n<script data-modus="%s">%s</script>\n<!-- /zustand -->\n'%(modus,src)
    m=re.search(r'<meta[^>]*charset[^>]*>',t,flags=re.I)
    if not m: m=re.search(r'<head[^>]*>',t,flags=re.I)
    assert m,rel
    t=t[:m.end()]+block+t[m.end():].lstrip('\n')
    open(f,'w',encoding='utf-8').write(t)
    print(rel,modus)
