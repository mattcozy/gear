// voxel fill, distance sampling, cloth, ambient occlusion helpers. gcc -O3 -march=native -ffast-math -shared -fPIC
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef unsigned char u8;
// parity fill along axis a. out[nx*ny*nz] (x fastest slowest? index = (x*ny+y)*nz+z) gets +1 where inside
void fill(const double*V,const int*F,int nf,const double*o,double h,const int*n,int a,u8*out){
  int b=(a+1)%3,c=(a+2)%3; int nb=n[b],nc=n[c],na=n[a]; u8*t=calloc((size_t)nb*nc*(na+1),1);
  for(int f=0;f<nf;f++){const double*p=V+3*F[3*f],*q=V+3*F[3*f+1],*r=V+3*F[3*f+2];
    double pb=(p[b]-o[b])/h+1.13e-4,pc=(p[c]-o[c])/h+2.17e-4,qb=(q[b]-o[b])/h+1.13e-4,qc=(q[c]-o[c])/h+2.17e-4,rb=(r[b]-o[b])/h+1.13e-4,rc=(r[c]-o[c])/h+2.17e-4;
    double det=(qb-pb)*(rc-pc)-(rb-pb)*(qc-pc); if(fabs(det)<1e-14)continue;
    int i0=ceil(fmin(pb,fmin(qb,rb))),i1=floor(fmax(pb,fmax(qb,rb))),j0=ceil(fmin(pc,fmin(qc,rc))),j1=floor(fmax(pc,fmax(qc,rc)));
    if(i0<0)i0=0;if(j0<0)j0=0;if(i1>=nb)i1=nb-1;if(j1>=nc)j1=nc-1;
    for(int i=i0;i<=i1;i++)for(int j=j0;j<=j1;j++){double u=((i-pb)*(rc-pc)-(rb-pb)*(j-pc))/det,v=((qb-pb)*(j-pc)-(i-pb)*(qc-pc))/det;if(u<0||v<0||u+v>1)continue;
      double d=(p[a]+(q[a]-p[a])*u+(r[a]-p[a])*v-o[a])/h; int k=ceil(d); if(k<0)k=0; if(k>na)continue; t[((size_t)i*nc+j)*(na+1)+k]^=1;}
  }
  size_t st[3]={(size_t)n[1]*n[2],n[2],1};
  for(int i=0;i<nb;i++)for(int j=0;j<nc;j++){u8 s=0;u8*T=t+((size_t)i*nc+j)*(na+1);for(int k=0;k<na;k++){s^=T[k];if(s)out[i*st[b]+j*st[c]+k*st[a]]++;}}
  free(t);
}
static inline float samp(const float*G,const double*o,double h,const int*n,const double*p,double*g){
  double x=(p[0]-o[0])/h,y=(p[1]-o[1])/h,z=(p[2]-o[2])/h; if(!(x>=0&&y>=0&&z>=0&&x<n[0]-1&&y<n[1]-1&&z<n[2]-1)){if(g)g[0]=g[1]=g[2]=0;return 1;}
  int i=x,j=y,k=z;double u=x-i,v=y-j,w=z-k;size_t A=(size_t)n[1]*n[2],B=n[2];const float*q=G+i*A+j*B+k;
  double c000=q[0],c001=q[1],c010=q[B],c011=q[B+1],c100=q[A],c101=q[A+1],c110=q[A+B],c111=q[A+B+1];
  double c00=c000+(c001-c000)*w,c01=c010+(c011-c010)*w,c10=c100+(c101-c100)*w,c11=c110+(c111-c110)*w,c0=c00+(c01-c00)*v,c1=c10+(c11-c10)*v;
  if(g){g[0]=(c1-c0)/h;g[1]=((c01-c00)*(1-u)+(c11-c10)*u)/h;double d0=(c001-c000)*(1-v)+(c011-c010)*v,d1=(c101-c100)*(1-v)+(c111-c110)*v;g[2]=(d0+(d1-d0)*u)/h;}
  return c0+(c1-c0)*u;
}
void sample(const float*G,const double*o,double h,const int*n,const double*P,int np,double*d,double*g){for(int i=0;i<np;i++)d[i]=samp(G,o,h,n,P+3*i,g?g+3*i:0);}
// cloth. e: edges, r: rest, k: stiffness. pins: weight w toward P0 per step
void cloth(double*X,int nv,const double*im,const int*E,const double*R,const float*K,int ne,const double*pin,const double*pw,const float*G,const double*o,double h,const int*n,const double*gap,int steps,int iters,double grav,double damp,double fric,const double*wind,double self){
  double*P=malloc(sizeof(double)*3*nv),*Q=malloc(sizeof(double)*3*nv);double dt=1./120;memcpy(P,X,sizeof(double)*3*nv);double*X0=malloc(sizeof(double)*3*nv);memcpy(X0,X,sizeof(double)*3*nv);double*IM=malloc(sizeof(double)*nv);for(int i=0;i<nv;i++)IM[i]=pw[i]>=1?0:im[i];im=IM;
  int H=1<<17;int*head=malloc(sizeof(int)*H),*next=malloc(sizeof(int)*nv);
  for(int s=0;s<steps;s++){double ramp=(s+1)/90.;if(ramp>1)ramp=1;ramp=ramp*ramp*(3-2*ramp);
    for(int i=0;i<nv;i++){for(int a=0;a<3;a++){double x=X[3*i+a],v=(x-P[3*i+a])*damp;P[3*i+a]=x;double mx=self>0?self*.8:.01;if(v>mx)v=mx;if(v<-mx)v=-mx;X[3*i+a]=x+(im[i]>0?v+(a==1?-grav*dt*dt:0)+(wind?wind[a]*dt*dt:0):0);}}
    for(int it=0;it<iters;it++){
      for(int q=0;q<2;q++)for(int e=q;e<ne;e+=2){int i=E[2*e],j=E[2*e+1];double*a=X+3*i,*b=X+3*j,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=sqrt(dx*dx+dy*dy+dz*dz)+1e-9,w=im[i]+im[j];if(w<=0)continue;double c=(l-R[e])/l*K[e]/w;a[0]+=dx*c*im[i];a[1]+=dy*c*im[i];a[2]+=dz*c*im[i];b[0]-=dx*c*im[j];b[1]-=dy*c*im[j];b[2]-=dz*c*im[j];}
      for(int i=0;i<nv;i++)if(pw[i]>0)for(int a=0;a<3;a++)X[3*i+a]+=(X0[3*i+a]+(pin[3*i+a]-X0[3*i+a])*ramp-X[3*i+a])*(pw[i]>1?1:pw[i]);
      if(self>0&&it==iters/2&&s%2==0){ // keep layers of cloth apart
        for(int i=0;i<H;i++)head[i]=-1;double c=self;
        for(int i=0;i<nv;i++){int a=floor(X[3*i]/c),b=floor(X[3*i+1]/c),d=floor(X[3*i+2]/c);unsigned q=((unsigned)a*73856093u^(unsigned)b*19349663u^(unsigned)d*83492791u)&(H-1);next[i]=head[q];head[q]=i;}
        for(int i=0;i<nv;i++){int a=floor(X[3*i]/c),b=floor(X[3*i+1]/c),d=floor(X[3*i+2]/c);for(int u=-1;u<2;u++)for(int v=-1;v<2;v++)for(int w=-1;w<2;w++){unsigned q=((unsigned)(a+u)*73856093u^(unsigned)(b+v)*19349663u^(unsigned)(d+w)*83492791u)&(H-1);for(int j=head[q];j>=0;j=next[j])if(j>i){double dx=X[3*j]-X[3*i],dy=X[3*j+1]-X[3*i+1],dz=X[3*j+2]-X[3*i+2],l=dx*dx+dy*dy+dz*dz;if(l<c*c&&l>1e-12){l=sqrt(l);double wt=im[i]+im[j];if(wt<=0)continue;double k=(c-l)/l*.5/wt;X[3*i]-=dx*k*im[i];X[3*i+1]-=dy*k*im[i];X[3*i+2]-=dz*k*im[i];X[3*j]+=dx*k*im[j];X[3*j+1]+=dy*k*im[j];X[3*j+2]+=dz*k*im[j];}}}}
      }
      if(it%3==2||it==iters-1)for(int i=0;i<nv;i++)if(im[i]>0){double g[3];double d=samp(G,o,h,n,X+3*i,g)-gap[i];if(d<0){double l=g[0]*g[0]+g[1]*g[1]+g[2]*g[2];l=sqrt(l)+1e-6;if(d<-.03)d=-.03;for(int a=0;a<3;a++)X[3*i+a]-=g[a]/l*d;for(int a=0;a<3;a++)X[3*i+a]+=(P[3*i+a]-g[a]/l*d*0-X[3*i+a])*0;double t[3],dn=0;for(int a=0;a<3;a++){t[a]=X[3*i+a]-P[3*i+a];dn+=t[a]*g[a]/l;}for(int a=0;a<3;a++)X[3*i+a]-=(t[a]-dn*g[a]/l)*fric;}}
    }
  }
  free(P);free(Q);free(X0);free(IM);free(head);free(next);
}
