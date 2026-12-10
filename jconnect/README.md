# J-Connect Studio 홈페이지

- `index.html` — 완성본(단일 파일). 브라우저에서 바로 열면 됩니다.
- `src.html`, `gl.js` — 원본 소스(레이아웃·문구 / 3D 기기 장면).
- `img/ren.jpg`, `img/ren-hi.jpg` — 히어로 이미지.

## 다시 빌드하기

```bash
cd jconnect && python3 build.py
```

`src.html`에 이미지와 `gl.js`를 넣어 `index.html`을 새로 만듭니다.

3D 장면은 three.js(0.170)를 unpkg CDN에서 불러옵니다. 실제 배포 때는 이 파일을 자체 서버에 두는 것을 권장합니다.
