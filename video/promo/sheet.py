import sys,glob,os
from PIL import Image, ImageDraw
d=sys.argv[1]
fs=sorted(glob.glob(d+'/f_*.jpg'),key=lambda f:float(os.path.basename(f)[2:-4]))
W,H=960,540; cols=2; rows=(len(fs)+1)//2
sheet=Image.new('RGB',(W*cols,H*rows),'black')
for i,f in enumerate(fs):
  im=Image.open(f).resize((W,H)); dr=ImageDraw.Draw(im); dr.rectangle([0,0,110,34],fill='black'); dr.text((6,8),os.path.basename(f)[2:-4],fill='yellow')
  sheet.paste(im,((i%cols)*W,(i//cols)*H))
sheet.save(d+'/sheet.jpg',quality=80)
