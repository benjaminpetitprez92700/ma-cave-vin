# Ajoute le vin manquant : il coule au fond du goulot, passe le bord et rejoint le filet simulé.
import numpy as np,sys,os,math
import surf
ez=lambda t: t*t*t*(t*(6*t-15)+10)
RIN=float(os.environ.get('RIN','.93'))
def frame(f):
    u=ez(min(1,max(0,(f-56)/34))); th=math.radians(112-46*u); M=np.array([2.15+9*u,0,26.1+14*u]); d=np.array([-math.sin(th),0,math.cos(th)]); n=np.array([-d[2]*-1*-1,0,0]) if 0 else np.array([-math.cos(th),0,-math.sin(th)])
    return M,d,n
def bez(a,b,c,e,t): t=t[:,None]; return (1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*e
def extra(f,h):
    M,d,n=frame(f); k=1 if f<=54 else max(0,(61-f)/7); depth=.40 if f<=54 else max(.10,.40-(f-54)*.018)
    if f>84: return np.zeros((0,3)),None
    # tronçon dans le goulot, puis l'arc hors du goulot
    s0=np.linspace(-5,.0,60); cen=lambda s: M+s[:,None]*d+(RIN-depth-.02)*n
    A=cen(s0); wA=np.full(60,.80 if f<=54 else max(.4,.8-(f-54)*.02)); tA=np.full(60,depth)
    if f>=61: # il ne reste qu'une fine nappe, qui repart vers le fond
        A=A[:max(8,60-int((f-61)*2.2))]; wA=wA[:len(A)]; tA=tA[:len(A)]; C,W,Tt=A,wA,tA
    else:
        S=np.array([1.50,0,24.45]); T=np.array([-.24,0,-.97]); B=A[-1]; t=np.linspace(0,1,50)[1:]
        arc=bez(B,B+.62*d,S-.62*T,S,t); q=t*t*(3-2*t); r=.35*k
        C=np.vstack([A,arc]); W=np.r_[wA,(wA[-1]*(1-q)+r*q)*(k+(1-k)*(1-q))]; Tt=np.r_[tA,(tA[-1]*(1-q)+r*q)*(k+(1-k)*(1-q))]
    L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; rip=1+.03*np.sin(L*4.2-f*.7)+.015*np.sin(L*7.1-f*1.2+1); W=W*(1+.6*(rip-1)); Tt=Tt*rip
    lo=C.min(0)-1; hi=C.max(0)+1; X=np.stack(np.meshgrid(*[np.arange(lo[i],hi[i],h) for i in range(3)],indexing='ij'),-1).reshape(-1,3); lo[1]=-1
    from scipy.spatial import cKDTree
    Cf=np.stack([np.interp(np.linspace(0,L[-1],500),L,C[:,i]) for i in range(3)],1); Wf=np.interp(np.linspace(0,L[-1],500),L,W); Tf=np.interp(np.linspace(0,L[-1],500),L,Tt)
    _,j=cKDTree(Cf).query(X); e=X-Cf[j]; tg=np.gradient(Cf,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True); N=np.stack([-tg[:,2],0*tg[:,0],tg[:,0]],1)[j]
    y=e[:,1]; a=(e*N).sum(1); l=(e*tg[j]).sum(1); ins=(y/Wf[j])**2+(a/Tf[j])**2+(l/np.minimum(Tf[j],.3))**2<1
    # dans le goulot : contre la paroi, avec une surface plate
    q=X-M; ax=q@d; rad=np.linalg.norm(q-ax[:,None]*d,axis=1); ins&=~((ax<.12)&(rad>RIN+.02))
    return X[ins],k
if __name__=='__main__':
    dx=.12; h=.045; os.makedirs('m3/s',exist_ok=True)
    for f in range(int(sys.argv[2]),int(sys.argv[3])+1,int(sys.argv[4])):
        p=np.fromfile(f'm2/{f:03d}.bin','f').reshape(-1,3); E,k=extra(f,h)
        if len(E) and f<61: p=p[p[:,2]<24.6]
        q=np.vstack([p,E]).astype('f'); fn=f'm3/{f:03d}.bin'; q.tofile(fn); v,t=surf.surface(fn,dx); np.savez(f'm3/s/{f:03d}.npz',v=v.astype('f'),t=t.astype('i')); os.remove(fn); print(f,len(E),len(v),flush=True)
