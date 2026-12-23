# Contact sheet: python3 tools/sheet.py out.png columns width a.png b.png ...
import sys
from PIL import Image
out,cols,w,*fs=sys.argv[1:]; cols=int(cols); w=int(w)
ims=[Image.open(f).convert('RGB') for f in fs]; ims=[i.resize((w,round(i.height*w/i.width))) for i in ims]; h=max(i.height for i in ims)
o=Image.new('RGB',(cols*(w+12),-(-len(ims)//cols)*(h+12)),'black')
for n,i in enumerate(ims): o.paste(i,((n%cols)*(w+12),(n//cols)*(h+12)))
o.save(out)
