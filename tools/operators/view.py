"""quick shaded look at a mesh from a few sides, on the CPU"""
import numpy as np, cv2, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
def look(V,F,col=None,views=((0,0),(140,0)),size=(420,820),centre=(0,.9,0),span=1.95,path='/home/claude/bake/v.jpg'):
    m=trimesh.Trimesh(V,F,process=False); R=RayMeshIntersector(m); n=m.vertex_normals; out=[]
    for yaw,pit in views:
        a=np.radians(yaw);p=np.radians(pit);f=np.array([-np.sin(a)*np.cos(p),-np.sin(p),np.cos(a)*np.cos(p)]);r=np.array([-np.cos(a),0,-np.sin(a)]);u=np.cross(r,f); u=u if u[1]>0 else -u; w,h=size; X,Y=np.meshgrid((np.arange(w)-w/2)/h*span,-(np.arange(h)-h/2)/h*span); o=np.array(centre)-f*4+X[...,None]*r+Y[...,None]*u; o=o.reshape(-1,3); d=np.repeat(f[None],len(o),0)
        loc,ir,it=R.intersects_location(o,d,multiple_hits=False); img=np.full((w*h,3),30.); b=trimesh.triangles.points_to_barycentric(V[F[it]],loc); nn=np.einsum('ij,ijk->ik',b,n[F[it]]); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; nn*=np.sign(-(nn@f))[:,None]
        L=np.clip(nn@(-f*.5+u*.7-r*.5)/1.0,0,1)*.75+np.clip(nn@(f*.3+r*.9+u*.2),0,1)*.35+.12; c=np.array([200,200,200.]) if col is None else np.einsum('ij,ijk->ik',b,col[F[it]]); img[ir]=np.clip(c*L[:,None],0,255); out.append(img.reshape(h,w,3).astype(np.uint8)[...,::-1])
    cv2.imwrite(path,np.hstack(out))
def tris(faces):
    o=[]
    for f in faces: o.append(f[:3]); 
    for f in faces:
        if len(f)==4: o.append([f[0],f[2],f[3]])
    return np.array(o)
