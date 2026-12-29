# 110 images -> N images : images intermédiaires par flot optique dans les deux sens, puis grain fin fixe contre les paliers dans le noir.
import cv2,numpy as np,sys,os
N=168; a0,b0=int(sys.argv[1]),int(sys.argv[2]); os.makedirs('film3',exist_ok=True)
L=lambda f: np.load(f'film2/{f:03d}.npy').astype('f'); g=lambda a: cv2.cvtColor(np.clip(np.sqrt(np.maximum(a,0)/255)*255,0,255).astype('u1'),cv2.COLOR_BGR2GRAY)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); H,W=960,540; yy,xx=np.mgrid[0:H,0:W].astype('f'); D=np.random.default_rng(1).uniform(-.5,.5,(1280,720,1)).astype('f')
wp=lambda a,fx,fy: cv2.remap(a,xx+fx,yy+fy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
for i in range(a0,b0+1):
    x=1+(i-1)*109/(N-1); f=min(109,int(x)); t=x-f; A,B=L(f),L(f+1)
    if t<.02: r=A
    elif t>.98: r=B
    else:
        ab=dis.calc(g(A),g(B),None); ba=dis.calc(g(B),g(A),None); ab=cv2.GaussianBlur(ab,(0,0),1.5); ba=cv2.GaussianBlur(ba,(0,0),1.5)
        a=wp(A,-t*ab[...,0],-t*ab[...,1]); b=wp(B,-(1-t)*ba[...,0],-(1-t)*ba[...,1]); r=a*(1-t)+b*t
    r=cv2.resize(r,(720,1280),interpolation=cv2.INTER_LANCZOS4); s=cv2.GaussianBlur(r,(0,0),1.1); r=r+.35*(r-s)
    cv2.imwrite(f'film3/{i:03d}.png',np.clip(r+D,0,255).round().astype('u1'))
