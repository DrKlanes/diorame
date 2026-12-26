# Diorame

![Diorame: a flat drawing with real depth](docs/media/diorame-hook.gif)

**Draw flat. Move in depth. Print it riso.**

Diorame is a free drawing app for layered illustration. You draw in 2D, one layer at a time, and every layer already sits at its own distance. Then you move a camera through your drawing and print it like a risograph, a photocopy or a stencil. It runs in the browser, on desktop and tablet. No account, free forever.

**[Use Diorame](https://diorame.dumaker.com)** · [Website](https://diorame.com) · [Super Riso Lab](https://super-riso.dumaker.com)

No generative AI anywhere in Diorame: no stroke, texture or effect comes from an AI model.

## Watch

| | English | Español |
|---|---|---|
| Introduction (2 min) | [Watch](https://youtu.be/MiXzFndPSzI) | [Ver](https://youtu.be/ds6Ui7qB6Yc) |
| Interface tour (2 min) | [Watch](https://youtu.be/CDC0PQLCHCQ) | [Ver](https://youtu.be/Xr5cw77hJls) |

## Draw

Two tools. Not one more.

- **Blob** for filled, organic shapes. **Brush** for ink, tapered or uniform lines.
- Eraser, text with 5 custom fonts, symmetry, draw inside and draw behind.
- **Perfect shapes:** draw freehand, hold the end still and it becomes a line, a rectangle or an ellipse. With the eraser, it cuts a clean window onto the layers behind.
- **Two fixed palettes**, on purpose. Switch palette and the whole drawing is recoloured.
- Up to 10 layers. Background far, foreground close, and **Space** places each one at its own depth.
- **Smoothing** for the brush and a **clean ink** line, when you want the hand without the shake.
- **Copy and paste** with design apps: a layer, or the whole drawing, goes out as vectors and comes back.

![Draw mode](docs/media/draw-mode.jpg)

## Cinema

One click and what you drew far stays far.

- 12 cameras, from a flat head-on view to a storytelling dolly that composes itself. Optional handheld shake.
- Effects you can combine: living ink (the thick and thin of the line walk along it), depth of field (with an automatic focus sweep), pixel art, film grain, fog, glow, lens distortion, grunge, particles and more.
- **Video rendered frame by frame**, up to 4K on desktop. Or **Record take**: move the camera by hand and get your take back as a video.

![Cinema mode](docs/media/cinema-mode.webp)

## Super Riso

Riso, photocopy or stencil, applied in real time to whatever the camera sees.

![Super Riso: the same drawing as a hand-coloured photocopy](docs/media/super-riso.jpg)

For real print, send the drawing to **[Super Riso Lab](https://super-riso.dumaker.com)**: it is redrawn as vectors, with paper, sheets from A6 to A2 up to 600 dpi, and one plate per ink.

## And much more

- **Import** PNG, JPG, WebP or PSD. Each image or PSD layer becomes a Diorame layer (up to 10).
- **Import SVG as a drawing:** logos, outlined text and illustrations come in as editable shapes, group by group, sharp at any zoom.
- **Diorama mode:** tilt your phone and look into your drawing. Send it with a QR code or a link, straight from one device to the other, or **put it on your table** in augmented reality.
- **Animation:** frame by frame, with onion skin, at 4 to 12 fps.
- **Format:** a guide frame (A sizes, 16:9, 4:3, 4:5, 1:1) in Draw and Cinema; snapshots and video can follow it.
- **Export:** video, GIF, PNG, SVG, one PNG per layer, timelapse of your drawing and the `.dior` project file.

Installable as an app. English and Spanish. Drawing is for desktop and tablet, by design; phones can view dioramas.

## Under the hood

React 18 · TypeScript · Vite · Canvas 2D · WebGL2 · Tailwind CSS 4. No Diorame server: everything is drawn and rendered on your device.

```bash
npm i
npm run dev     # http://localhost:3000
npm run typecheck
npm run lint
npm test
npm run build
npm run e2e     # opens the build in a real browser and draws, saves, exports
```

## Author

Made by [Dumaker](https://diorame.com), illustrator and designer, with AI as a coding copilot that turns those design decisions into code.

AI helps write the program. It is not inside it: there is no generative AI in the app, not in the drawing, not in the effects, not in the printing.

If Diorame is useful to you, you can [buy me a coffee](https://ko-fi.com/dumaker).

## License

Public source under [CC BY-NC-SA 4.0](./LICENSE): free to use, share and adapt for non-commercial purposes, with attribution.
