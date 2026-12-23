from wear import *; import cv2
from trimesh.ray.ray_pyembree import RayMeshIntersector
def merge(op,parts=None):
    V=[];F=[];c=[];s=[];W=[];b=0
    for p in parts or op.P: V.append(p['V']);F.append(p['F']+b);c.append(p['c']);s.append(p['s']);W.append(p['W']);b+=len(p['V'])
    return np.concatenate(V),np.concatenate(F),np.concatenate(c),np.concatenate(s),np.concatenate(W)
def photo(op,path='/home/claude/bake/v.jpg',views=((0,0),(35,0),(180,0),(-90,0)),centre=(0,.9,0),span=1.95,size=(460,860)):
    from view import look
    V,F,c,s,W=merge(op); q=op.B.to_pose(V,W); look(q,F,np.where(s[:,3:]>0,[120,240,250],np.clip(c*2.6+8,0,255)),views=views,centre=centre,span=span,path=path,size=size)
