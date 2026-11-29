# 重新打包 docs/vendor/lib.js

只有想升级 Firebase SDK 时才需要：

```
cd tools
npm install firebase@12 qrcode-generator esbuild
npx esbuild vendor-entry.js --bundle --format=esm --minify --outfile=../docs/vendor/lib.js
```
