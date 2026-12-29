// MLS-MPM liquide, cm/s. usage: mpm dx frames slow outdir pourEnd  (lit sdf.bin : r,z -> distance,nr,nz)
#include <bits/stdc++.h>
#include <omp.h>
using namespace std; typedef float F; struct V{F x,y,z;}; struct Pt{F x[3],v[3],C[9],J;}; struct Cell{F m,v[3];};
int main(int c,char**a){F dx=atof(a[1]);int NF=atoi(a[2]);F slow=atof(a[3]);string out=a[4];F PE=atof(a[5]);omp_set_num_threads(4);
 F O[3]={-5.2f,-5.2f,8.6f},L[3]={10.4f,10.4f,17.5f};int N[3];for(int i=0;i<3;i++)N[i]=L[i]/dx;F inv=1/dx;
 // sdf (r,z) table : 200x400, r 0..8, z 8.6..26.1
 int nr=200,nz=400;vector<F>T(nr*nz*3);{ifstream f("sdf.bin",ios::binary);f.read((char*)T.data(),T.size()*4);}
 size_t M=(size_t)N[0]*N[1]*N[2];vector<Cell>g(M);vector<F>sd(M*4);
 for(int i=0;i<N[0];i++)for(int j=0;j<N[1];j++)for(int k=0;k<N[2];k++){F X=O[0]+i*dx,Y=O[1]+j*dx,Z=O[2]+k*dx,r=hypot(X,Y);int ir=min(nr-1,(int)(r/8*(nr-1)+.5f)),iz=min(nz-1,(int)((Z-8.6f)/17.5f*(nz-1)+.5f));F*t=&T[(ir*nz+iz)*3];F*q=&sd[(((size_t)i*N[1]+j)*N[2]+k)*4];q[0]=t[0];q[1]=r>1e-4?t[1]*X/r:0;q[2]=r>1e-4?t[1]*Y/r:0;q[3]=t[2];F n=sqrt(q[1]*q[1]+q[2]*q[2]+q[3]*q[3])+1e-9;q[1]/=n;q[2]/=n;q[3]/=n;}
 auto SD=[&](F x,F y,F z){F r=hypot(x,y);int ir=min(nr-1,(int)(r/8*(nr-1)+.5f)),iz=max(0,min(nz-1,(int)((z-8.6f)/17.5f*(nz-1)+.5f)));return T[(ir*nz+iz)*3];};
 const F C0=480;F dt=min(.42f*dx/(C0+170),2e-4f),h=dx/2,V0=h*h*h,G=-981;vector<Pt>p;mt19937 R(1);uniform_real_distribution<F>U(-1,1);normal_distribution<F>Nn(0,1);
 auto add=[&](F x,F y,F z,F vx,F vy,F vz){Pt q;memset(&q,0,sizeof q);q.x[0]=x;q.x[1]=y;q.x[2]=z;q.v[0]=vx;q.v[1]=vy;q.v[2]=vz;q.J=1;p.push_back(q);};
 for(F x=-5;x<5;x+=h)for(F y=-5;y<5;y+=h)for(F z=9.3;z<11.2;z+=h)if(SD(x,y,z)>.25f*dx)add(x+.3*h*U(R),y+.3*h*U(R),z+.3*h*U(R),0,0,0);
 int steps=lround(slow/24./dt);F t=0;double acc=0;F RAD=.36,VZ=-85,VX=-24;const int S=4;int ns=N[0]/S+1;vector<vector<int>>bin(ns);
 printf("p0 %zu dt %g steps %d\n",p.size(),dt,steps);fflush(stdout);double w0=omp_get_wtime();
 for(int f=1;f<=NF;f++){for(int s=0;s<steps;s++){
  if(t<PE){acc+=-VZ*dt;while(acc>=h){acc-=h;F k=RAD*(1+.07*sin(t*40)+.05*sin(t*97))*min(1.f,(PE-t)/.15f+.2f);for(F u=-.5;u<.5;u+=h)for(F v=-.5;v<.5;v+=h)if(hypot(u,v)<k)add(1.7+u+.05*sin(t*23)+.2*h*U(R),v+.05*sin(t*31+1)+.2*h*U(R),25.3+acc+.2*h*U(R),VX+1.5*Nn(R),1.5*Nn(R),VZ+1.5*Nn(R));}}
  int n=p.size();for(auto&b:bin)b.clear();for(int i=0;i<n;i++)bin[(int)((p[i].x[0]-O[0])*inv-.5f)/S].push_back(i);
  #pragma omp parallel for
  for(int i=0;i<N[0];i++)memset(&g[(size_t)i*N[1]*N[2]],0,sizeof(Cell)*N[1]*N[2]);
  for(int col=0;col<2;col++){
  #pragma omp parallel for schedule(dynamic,1)
  for(int b=col;b<ns;b+=2)for(int id:bin[b]){Pt&q=p[id];F w[3][3],fx[3];int B[3];for(int d=0;d<3;d++){F X=(q.x[d]-O[d])*inv;B[d]=(int)(X-.5f);F e=fx[d]=X-B[d];w[d][0]=.5f*(1.5f-e)*(1.5f-e);w[d][1]=.75f-(e-1)*(e-1);w[d][2]=.5f*(e-.5f)*(e-.5f);}
   F pr=0;if(q.J<1){F i2=1/(q.J*q.J);pr=C0*C0/7*(i2*i2*i2/q.J-1);}F k=-dt*4*inv*inv*V0,nu=.25f,A[9];for(int r=0;r<3;r++)for(int l=0;l<3;l++)A[r*3+l]=k*nu*(q.C[r*3+l]+q.C[l*3+r])+V0*q.C[r*3+l]-(r==l?k*pr:0);
   for(int i=0;i<3;i++)for(int j=0;j<3;j++){Cell*gg=&g[((size_t)(B[0]+i)*N[1]+B[1]+j)*N[2]+B[2]];F wij=w[0][i]*w[1][j],px=(i-fx[0])*dx,py=(j-fx[1])*dx;for(int l=0;l<3;l++){F W=wij*w[2][l],pz=(l-fx[2])*dx;gg[l].m+=W*V0;for(int r=0;r<3;r++)gg[l].v[r]+=W*(V0*q.v[r]+A[r*3]*px+A[r*3+1]*py+A[r*3+2]*pz);}}}}
  #pragma omp parallel for
  for(int i=0;i<N[0];i++)for(int j=0;j<N[1];j++)for(int k=0;k<N[2];k++){size_t I=((size_t)i*N[1]+j)*N[2]+k;Cell&u=g[I];if(u.m<=0)continue;for(int r=0;r<3;r++)u.v[r]/=u.m;u.v[2]+=dt*G;F*q=&sd[I*4];
   if(q[0]<.5f*dx&&O[2]+k*dx<20.2f){F vn=u.v[0]*q[1]+u.v[1]*q[2]+u.v[2]*q[3];if(vn<0){F D=1-dt*5;for(int r=0;r<3;r++)u.v[r]=(u.v[r]-vn*q[1+r])*D;}}
   int id[3]={i,j,k};for(int r=0;r<3;r++){if(id[r]<3&&u.v[r]<0)u.v[r]=0;if(id[r]>N[r]-4&&u.v[r]>0)u.v[r]=0;}}
  #pragma omp parallel for schedule(static)
  for(int id=0;id<n;id++){Pt&q=p[id];F w[3][3],fx[3];int B[3];for(int d=0;d<3;d++){F X=(q.x[d]-O[d])*inv;B[d]=(int)(X-.5f);F e=fx[d]=X-B[d];w[d][0]=.5f*(1.5f-e)*(1.5f-e);w[d][1]=.75f-(e-1)*(e-1);w[d][2]=.5f*(e-.5f)*(e-.5f);}
   F nv[3]={0,0,0},C[9]={0};for(int i=0;i<3;i++)for(int j=0;j<3;j++){Cell*gg=&g[((size_t)(B[0]+i)*N[1]+B[1]+j)*N[2]+B[2]];F wij=w[0][i]*w[1][j];for(int l=0;l<3;l++){F W=wij*w[2][l],dp[3]={i-fx[0],j-fx[1],l-fx[2]};for(int r=0;r<3;r++){F z=W*gg[l].v[r];nv[r]+=z;C[r*3]+=z*dp[0];C[r*3+1]+=z*dp[1];C[r*3+2]+=z*dp[2];}}}
   for(int r=0;r<9;r++)q.C[r]=C[r]*4*inv;F tr=q.C[0]+q.C[4]+q.C[8];q.J=min(1.f,max(.6f,q.J*(1+dt*tr)));for(int r=0;r<3;r++){q.v[r]=nv[r];q.x[r]=min(max(q.x[r]+dt*nv[r],O[r]+3*dx),O[r]+(N[r]-4)*dx);}}
  t+=dt;}
  char nm[300];sprintf(nm,"%s/%03d.bin",out.c_str(),f);ofstream o(nm,ios::binary);for(auto&q:p)o.write((char*)q.x,12);
  if(f%6==1){printf("%d n %zu t %.3f  %.1fs\n",f,p.size(),t,omp_get_wtime()-w0);fflush(stdout);}}}
