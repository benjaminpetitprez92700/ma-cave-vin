# Recadre chaque rendu sur la bouteille et prolonge ses bords, pour qu'aucun bout de décor n'apparaisse sur la 3D.
import json,sys,os,numpy as np; from PIL import Image,ImageDraw,ImageFont
src,dst=sys.argv[1:3]; VIDE=bool(os.environ.get('VIDE')); SH=json.load(open('vides.json' if VIDE else 'shapes.json'))
for f in sorted(os.listdir(src)):
    k=f[:-4]; a=np.asarray(Image.open(f'{src}/{f}').convert('RGB')); h,w,_=a.shape; s=SH[k.split('-')[1]]; g=np.array(s['glass'][5:]); fo=np.array(s['foil']); o=a.copy(); top=2.945 if VIDE else 3.02
    for y in range(h):
        z=min(top-.012,max(.03,(h-y-.5)/h*3.2)); r=float(np.interp(z,g[:,1],g[:,0])) if z<fo[0,1] or z>fo[-1,1] else float(np.interp(z,fo[:,1],fo[:,0]))
        row=a[min(h-1,int(round(h-z/3.2*h-.5)))]; e=max(2,r/.8*w-1.6); x=np.arange(w); o[y]=row[np.clip(x,int(np.ceil(w/2-e)),int(np.floor(w/2+e))-1)]
    Image.fromarray(o).save(f'{dst}/{"e-" if VIDE else ""}{k}.webp',quality=86,method=6)
    if VIDE: continue

    # vignette de la liste : la même bouteille détourée, avec une étiquette
    e={'bordeaux':(.47,1.49),'bourgogne':(.24,1.24),'flute':(.25,1.27),'champenoise':(.22,1.18)}[k.split('-')[1]]; dark='champ' in k; R0=.344 if 'flute' in k else .379
    al=np.zeros((h,w)); Z=(h-np.arange(h)-.5)/h*3.2; ro=np.where(Z<fo[0,1],np.interp(Z,g[:,1],g[:,0]),np.interp(Z,fo[:,1],fo[:,0],right=0)); X=np.abs(np.arange(w)+.5-w/2)/w*.8; al=np.clip((ro[:,None]-X[None])*w/.8+.5,0,1)*255
    y0,y1=[int(h-q/3.2*h) for q in e][::-1]; L=Image.new('RGB',(400,y1-y0),(24,42,31) if dark else (244,235,214)); d=ImageDraw.Draw(L); gc=(196,150,66); H=y1-y0; ink=gc if dark else (110,20,40) if 'rouge' in k else (90,70,40)
    d.rectangle((14,8,385,H-9),outline=gc,width=4); cx=200
    q=lambda t:int(H*t)
    d.rectangle((cx-46,q(.25),cx+46,q(.38)),fill=ink); d.polygon([(cx-52,q(.25)),(cx-34,q(.18)),(cx+34,q(.18)),(cx+52,q(.25))],fill=ink)
    for t in (-62,62): d.rectangle((cx+t-15,q(.20),cx+t+15,q(.38)),fill=ink); d.polygon([(cx+t-20,q(.20)),(cx+t,q(.09)),(cx+t+20,q(.20))],fill=ink)
    d.rectangle((cx-120,int(H*.48),cx+120,int(H*.56)),fill=ink); d.rectangle((cx-85,int(H*.62),cx+85,int(H*.675)),fill=ink); d.rectangle((cx-45,int(H*.80),cx+45,int(H*.85)),fill=gc)
    L=np.asarray(L).astype(float); x=(np.arange(w)+.5-w/2)/w*.8/R0; ok=np.abs(x)<.93; ang=np.arcsin(np.clip(x,-1,1)); u=np.clip(((ang/1.2+1)/2*400).astype(int),0,399); sh=(.42+.62*np.cos(ang+.45))[None,:,None]; sh=np.clip(sh,.25,1.02)
    v=o.astype(float); lab=L[:,u]*sh; v[y0:y1][:,ok]=lab[:,ok]
    im=np.dstack([np.clip(v*1.12,0,255),al]).astype(np.uint8); m=int((.5-.40/.8)*w); Image.fromarray(im,'RGBA').crop((0,int(h*.05),w,h)).resize((150,570),3).save(f'{dst}/v-{k}.webp',quality=88,method=6)
