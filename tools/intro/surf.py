import numpy as np,sys,os,pysplashsurf as ps
from prof import *
P=smooth(800); P[0,0]=0; o=np.argsort(P[:,1]); Rz=lambda z: np.interp(z,P[o,1],P[o,0])
def surface(f,dx):
    p=np.fromfile(f,'f').reshape(-1,3).astype('f8'); r=dx/4
    m=ps.reconstruction_pipeline(p,particle_radius=r,rest_density=1000.,smoothing_length=2.4,cube_size=1.25,iso_surface_threshold=.6,mesh_smoothing_iters=20,mesh_smoothing_weights=True,mesh_cleanup=True,normals_smoothing_iters=0) if 0 else ps.reconstruction_pipeline(p,particle_radius=r,smoothing_length=3.2,cube_size=1.4,iso_surface_threshold=.55,mesh_smoothing_iters=60,mesh_smoothing_weights=False)
    mesh=m[0]; mesh=getattr(mesh,'mesh',mesh); v=np.array(mesh.vertices); t=np.array(mesh.triangles)
    # contact avec le verre : on pousse la surface juste dans la paroi pour ne laisser aucun vide
    q=np.hypot(v[:,0],v[:,1])+1e-9; z=v[:,2]; R=Rz(z); near=(q>R-1.1*dx)&(z<19.8)&(z>9.2); k=np.where(near,(R+.025)/q,1); v[:,0]*=k; v[:,1]*=k
    low=z<9.2+1.2*dx; v[low&(q<1.0),2]=np.minimum(v[low&(q<1.0),2],9.3)
    return v,t
if __name__=='__main__':
    d,dx,a,b=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); os.makedirs(d+'/s',exist_ok=True)
    for f in range(a,b+1):
        v,t=surface(f'{d}/{f:03d}.bin',dx); np.savez(f'{d}/s/{f:03d}.npz',v=v.astype('f'),t=t.astype('i')); print(f,len(v),len(t))
