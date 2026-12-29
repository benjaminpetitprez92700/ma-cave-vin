# Fond stable : chaque image est moyennée avec ses voisines, recalées par flot optique ; ce qui bouge vraiment (vin, bouteille) garde sa netteté.
import cv2,numpy as np,os,sys
N=110; src={}
def load(f):
    if f not in src:
        a=cv2.imread(f'film/{f:03d}.png')[:,:,:3].astype('f'); p=f'patch/{f:03d}.png'
        if os.path.exists(p):
            q=cv2.imread(p,-1).astype('f'); m=(q[:,:,3]>250).astype('f'); m=cv2.copyMakeBorder(m,8,8,8,8,cv2.BORDER_REPLICATE); m=cv2.GaussianBlur(cv2.erode(m,np.ones((11,11))),(0,0),2.5)[8:-8,8:-8,None]; a=a*(1-m)+q[:,:,:3]*m
        src[f]=a
    return src[f]
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); g=lambda a: cv2.cvtColor(np.clip(np.sqrt(np.maximum(a,0)/255)*255,0,255).astype('u1'),cv2.COLOR_BGR2GRAY)
yy,xx=np.mgrid[0:960,0:540].astype('f'); os.makedirs('film2',exist_ok=True); a0,b0=int(sys.argv[1]),int(sys.argv[2]); R=5; before=[];after=[]
prev=None
for f in range(a0,b0+1):
    c=load(f); acc=c.copy(); W=np.ones((960,540),'f'); cb=cv2.GaussianBlur(c,(0,0),3)
    for d in range(-R,R+1):
        k=f+d
        if d==0 or k<1 or k>N: continue
        o=load(k); fl=dis.calc(g(c),g(o),None); w=cv2.remap(o,xx+fl[...,0],yy+fl[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        wb=cv2.GaussianBlur(w,(0,0),3); gain=np.clip((cb+4)/(wb+4),.8,1.25); w=w*gain; e=np.abs(w-c).max(2); e=cv2.GaussianBlur(e,(0,0),2); ex=np.abs(cv2.GaussianBlur(w,(0,0),1.2)-cv2.GaussianBlur(c,(0,0),1.2)).max(2); inside=((xx+fl[...,0]>=0)&(xx+fl[...,0]<=539)&(yy+fl[...,1]>=0)&(yy+fl[...,1]<=959))
        p=np.exp(-(ex/5)**2-(e/6)**2)*inside; acc+=w*p[...,None]; W+=p
    r=acc/W[...,None]; np.save(f'film2/{f:03d}.npy',r.astype('f2')); src.pop(f-R-1,None)
print('ok',a0,b0)
