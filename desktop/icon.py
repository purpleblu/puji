import sys
from PIL import Image, ImageDraw
im=Image.new('RGBA',(352,352),'white')
d=ImageDraw.Draw(im)
d.polygon([(8*x,8*y) for x,y in [(2,2),(42,2),(42,9),(24,36),(16,31),(30,10),(2,10)]],fill='#161616')
for x,y,r,color in [(7,19,5,'#155af4'),(17,33,10,'#ff3b94')]:
    d.ellipse(((x-r)*8,(y-r)*8,(x+r)*8,(y+r)*8),fill=color)
im.save(sys.argv[1],sizes=[(k,k) for k in (16,24,32,48,64,128,256)])
