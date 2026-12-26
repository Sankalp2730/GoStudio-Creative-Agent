/** Demo mode only: keeps uploads in memory and draws labelled sample frames. Not mounted in real use. */
import express, { Router } from "express";
import { demo } from "./demo-backend.js";

export const demoMedia = Router();

demoMedia.get("/frame", (req, res) => {
  const seed = Number(req.query.seed) || 1;
  const hue = (seed * 67) % 360;
  res.type("svg").send(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 60% 22%)"/><stop offset="1" stop-color="hsl(${(hue + 50) % 360} 75% 68%)"/></linearGradient></defs>
<rect width="1024" height="1024" fill="url(#s)"/><circle cx="${300 + ((seed * 91) % 420)}" cy="430" r="120" fill="hsl(${(hue + 60) % 360} 90% 86%)"/>
<path d="M0 700 L260 500 L430 640 L650 450 L1024 720 V1024 H0Z" fill="hsl(${hue} 45% 20%)"/><path d="M0 820 L340 690 L620 830 L860 720 L1024 800 V1024 H0Z" fill="hsl(${hue} 50% 11%)"/>
<text x="512" y="960" text-anchor="middle" font-family="sans-serif" font-size="30" fill="#fff" opacity=".85">Sample image, demo mode</text></svg>`);
});

demoMedia.put("/:id", express.raw({ type: () => true, limit: "90mb" }), (req, res) => {
  const slot = demo.uploads.get(req.params.id);
  if (!slot) return res.sendStatus(404);
  slot.bytes = req.body;
  res.sendStatus(200);
});

demoMedia.get("/:id", (req, res) => {
  const slot = demo.uploads.get(req.params.id);
  slot ? res.type(slot.mime).send(slot.bytes) : res.sendStatus(404);
});
