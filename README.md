# Zef makes GIF

![alt text](image.png)

A lightweight HTML tool that uses the [FFMPEG WASM module](https://ffmpegwasm.netlify.app/) to convert videos into animated GIFs directly in your browser.

This tool is deployed on Vercel, but you can also clone this repository and run it locally using the Express server provided in app.js.

Since the conversion happens entirely in your browser using WebAssembly (WASM), all processing is done client-side—your video files never leave your computer.

⚠️ Note: Due to current WebAssembly limitations, converting very large video files may result in errors or extended processing times.