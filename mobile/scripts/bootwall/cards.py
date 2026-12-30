from PIL import Image, ImageDraw, ImageFont
import glob
F=[f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'DejaVuSans-Bold.' in f or 'DejaVuSerif-Bold.' in f]
print(F)
sf=[f for f in F if 'Sans' in f][0]; rf=([f for f in F if 'Serif' in f] or [sf])[0]
W,H=250,350
def card(r,s,red):
    im=Image.new('RGB',(W,H),(244,240,232)); d=ImageDraw.Draw(im); c=(186,14,30) if red else (20,20,26)
    d.text((38,40),r,font=ImageFont.truetype(rf,56 if len(r)<2 else 46),fill=c,anchor='mm'); d.text((38,92),s,font=ImageFont.truetype(sf,46),fill=c,anchor='mm')
    t=im.crop((0,0,80,130)).rotate(180); im.paste(t,(W-80,H-130))
    d.text((W/2,H/2),s,font=ImageFont.truetype(sf,170),fill=c,anchor='mm'); return im
A=Image.new('RGB',(W*5,H))
for i,(r,s,k) in enumerate([('A','♠',0),('K','♥',1),('Q','♦',1),('J','♣',0),('10','♥',1)]): A.paste(card(r,s,k),(i*W,0))
A.save('cards.png')
