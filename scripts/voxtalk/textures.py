# procedural textures for the 3D house: oak planks, plaster bump, woven rug
import numpy as np, cv2
r=np.random.default_rng(4); S=1024
def n(sx,sy,a): return cv2.GaussianBlur(r.normal(0,1,(S,S)).astype(np.float32),(0,0),sigmaX=sx,sigmaY=sy)*a
img=np.zeros((S,S,3),np.float32); pw=128
for c in range(S//pw):
    y=int(r.integers(0,400)); 
    for k in range(-1,4):
        y0=y+k*400; base=np.array([92,138,178],np.float32)*(0.86+0.26*r.random())
        a,b=max(0,y0),min(S,y0+400)
        if b>a: img[a:b,c*pw:(c+1)*pw]=base
        if 0<=y0<S: img[y0:y0+3,c*pw:(c+1)*pw]*=0.55
    img[:,c*pw:c*pw+3]*=0.55
g=n(1.2,60,95)+n(5,120,160); img=np.clip(img*(1+g[...,None]/9*0.35),0,255)
cv2.imwrite('public/talk/tex/wood.jpg',img.astype(np.uint8),[1,88])
p=128+n(2,2,40)+n(9,9,190); cv2.imwrite('public/talk/tex/plaster.jpg',np.clip(p,0,255).astype(np.uint8),[1,85])
rug=np.zeros((512,768,3),np.float32); cols=[(196,214,226),(48,90,190),(150,170,186),(74,92,52),(196,214,226),(96,150,214)]
x=0;i=0
while x<768:
    w=[70,26,46,18,90,30][i%6]; rug[:,x:x+w]=cols[i%6]; x+=w;i+=1
yy,xx=np.mgrid[0:512,0:768]; dia=((np.abs((xx%128)-64)+np.abs((yy%128)-64))<34); rug[dia]=(60,78,170); dia=((np.abs((xx%128)-64)+np.abs((yy%128)-64))<18); rug[dia]=(200,220,232)
rug*=1+0.10*np.sign(np.sin(yy*1.3))[...,None]*0.5+r.normal(0,.05,(512,768,1)); cv2.imwrite('public/talk/tex/rug.jpg',np.clip(rug,0,255).astype(np.uint8),[1,85])
