import re,sys
for f in sys.argv[1:]:
    t=open(f,errors='ignore').read();xs=[];ys=[]
    for m in re.finditer(r'(?:PU|PD)([\d,\-]+);',t):
        n=list(map(int,m.group(1).split(',')));xs+=n[0::2];ys+=n[1::2]
    print(round((max(xs)-min(xs))/40),round((max(ys)-min(ys))/40),len(t.split(';')),f[-40:])
