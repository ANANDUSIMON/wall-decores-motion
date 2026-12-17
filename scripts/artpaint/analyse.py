import cv2, numpy as np, json
im=cv2.imread('ref.png'); H,W=im.shape[:2]
rgb=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)
lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32)
# 1 palette (k-means in Lab)
K=14; Z=lab.reshape(-1,3); crit=(cv2.TERM_CRITERIA_EPS+cv2.TERM_CRITERIA_MAX_ITER,30,0.5)
_,lbl,cen=cv2.kmeans(Z,K,None,crit,3,cv2.KMEANS_PP_CENTERS); lbl=lbl.reshape(H,W)
cen8=cv2.cvtColor(cen.reshape(1,K,3).astype(np.uint8),cv2.COLOR_LAB2RGB).reshape(K,3)
area=np.bincount(lbl.ravel(),minlength=K)/lbl.size
pal=[{'hex':'#%02x%02x%02x'%tuple(cen8[i]),'pct':round(float(area[i])*100,1)} for i in np.argsort(-area)]
# 2 edges + orientation (structure tensor) + local detail scale
g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32)/255
gx=cv2.Sobel(cv2.GaussianBlur(g,(0,0),1.2),cv2.CV_32F,1,0); gy=cv2.Sobel(cv2.GaussianBlur(g,(0,0),1.2),cv2.CV_32F,0,1)
mag=np.hypot(gx,gy)
Jxx=cv2.GaussianBlur(gx*gx,(0,0),6);Jyy=cv2.GaussianBlur(gy*gy,(0,0),6);Jxy=cv2.GaussianBlur(gx*gy,(0,0),6)
coh=np.sqrt((Jxx-Jyy)**2+4*Jxy**2)/(Jxx+Jyy+1e-6)
ang=0.5*np.arctan2(2*Jxy,Jxx-Jyy)+np.pi/2   # contour direction
edge=(cv2.Canny(cv2.GaussianBlur(im,(0,0),0.8),40,110)>0)
# detail energy at scales
def band(a,b): return np.abs(cv2.GaussianBlur(g,(0,0),a)-cv2.GaussianBlur(g,(0,0),b))
sc={'1-2px':band(1,2),'2-4px':band(2,4),'4-8px':band(4,8),'8-16px':band(8,16),'16-32px':band(16,32)}
en={k:float(v.mean()) for k,v in sc.items()}
# 3 pieces: connected components of the palette labels with area > 400 px
pieces=[]
for k in range(K):
    m=(lbl==k).astype(np.uint8); n,cc,st,cent=cv2.connectedComponentsWithStats(m,connectivity=8)
    for j in range(1,n):
        x,y,w,h,a=st[j]
        if a>=1500:
            mk=cc==j; pieces.append({'hex':'#%02x%02x%02x'%tuple(cen8[k]),'area':int(a),'bbox':[int(x),int(y),int(w),int(h)],
              'edge_density':round(float(edge[mk].mean()),3),'coherence':round(float(coh[mk].mean()),2),'contour_deg':round(float(np.degrees(np.arctan2(np.sin(2*ang[mk]).mean(),np.cos(2*ang[mk]).mean())/2)),0)})
pieces.sort(key=lambda p:-p['area'])
# 4 thin-line structures: 1-3px bright/dark ridges
tophat=cv2.morphologyEx(g,cv2.MORPH_TOPHAT,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))
black=cv2.morphologyEx(g,cv2.MORPH_BLACKHAT,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))
fine=((tophat>0.06)|(black>0.06)).mean()
# 5 grid / mosaic: autocorrelation of green area
gm=(rgb[...,1]>rgb[...,0]*1.05)&(rgb[...,1]>rgb[...,2]*1.1)
out={'size':[W,H],'palette':pal,'detail_energy_by_scale':en,'edge_pixel_pct':round(float(edge.mean())*100,1),'fine_line_pct':round(float(fine)*100,1),
 'green_area_pct':round(float(gm.mean())*100,1),'coherence_mean':round(float(coh.mean()),2),'n_pieces':len(pieces),'pieces_top':pieces[:24]}
json.dump(out,open('analysis.json','w'),indent=1)
cv2.imwrite('a_labels.png',cv2.cvtColor(cen8[lbl].astype(np.uint8),cv2.COLOR_RGB2BGR))
cv2.imwrite('a_edges.png',(edge*255).astype(np.uint8))
# flow visual
vis=np.zeros((H,W,3),np.uint8); hsv=np.stack([(ang/np.pi*180).astype(np.uint8),np.full((H,W),255,np.uint8),(np.clip(coh*mag*8,0,1)*255).astype(np.uint8)],-1); cv2.imwrite('a_flow.png',cv2.cvtColor(hsv,cv2.COLOR_HSV2BGR))
print(json.dumps({k:out[k] for k in ['palette','detail_energy_by_scale','edge_pixel_pct','fine_line_pct','green_area_pct','n_pieces']},indent=0))
