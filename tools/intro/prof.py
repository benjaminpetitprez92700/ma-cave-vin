import numpy as np
# profil intérieur du verre (cm) : z -> rayon
Z=np.array([9.3,9.35,9.6,10,10.6,11.3,12,13,14,15,16,17,18,19,20]); R=np.array([0.02,.55,1.45,2.25,3.05,3.65,4.05,4.38,4.46,4.38,4.2,3.97,3.72,3.48,3.27])
def inner(z): return np.interp(z,Z,R)
def smooth(n=90):
    # courbe lissée (Catmull-Rom paramétrée)
    P=np.stack([R,Z],1); P=np.vstack([[-P[1,0],P[1,1]],P,[2*P[-1]-P[-2]]]); out=[]
    for i in range(1,len(P)-2):
        for t in np.linspace(0,1,n//(len(P)-3)+2,endpoint=False):
            a,b,c,d=P[i-1:i+3]; out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(P[-2]); o=np.array(out); o[:,0]=np.maximum(o[:,0],0); return o
