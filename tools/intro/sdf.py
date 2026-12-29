import numpy as np; from prof import smooth; from scipy.spatial import cKDTree
P=smooth(800);P[0,0]=0;rr=np.linspace(0,8,200);zz=np.linspace(8.6,26.1,400);G=np.stack(np.meshgrid(rr,zz,indexing='ij'),-1)
d,_=cKDTree(P).query(G.reshape(-1,2));d=d.reshape(200,400);o=np.argsort(P[:,1]);ri=np.interp(zz,P[o,1],P[o,0],right=99);s=np.where(rr[:,None]<ri[None],1.,-1.);s[:,zz<P[0,1]]=-1;d*=s
a,b=np.gradient(d,rr,zz);np.stack([d,a,b],-1).astype('f').tofile('sdf.bin')
