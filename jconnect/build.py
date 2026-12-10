import base64
s=open('src.html').read()
img=base64.b64encode(open('img/ren.jpg','rb').read()).decode()
s=s.replace('/*IMG*/',f'--i-ren:url(data:image/jpeg;base64,{img});',1).replace('/*GL*/',open('gl.js').read(),1)
hi=base64.b64encode(open('img/ren-hi.jpg','rb').read()).decode()
s=s.replace('/*HI*/',f'--i-hi:url(data:image/jpeg;base64,{hi});',1)
open('index.html','w').write(s); print(len(s)//1024,'KB')
