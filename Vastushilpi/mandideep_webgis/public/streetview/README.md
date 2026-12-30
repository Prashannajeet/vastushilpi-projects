# Camera01 media bundled with Mandideep Web GIS

These assets are displayed by the **Street View captures** layer in the parent Mandideep Web GIS app. Run the parent app through its local launcher or an HTTP server; do not open this `index.html` with `file://`.

- 251 photo panorama previews, 43 video still-frame previews, 264 mapped capture points.
- 237 photos and 27 video start points have recorded GPS. The remaining captures stay in the timeline without map points.
- `media.json`, `media.csv`, and `data.js` contain filenames, capture times, and GPS where recorded. Local drive paths were removed from this bundled copy.
- The standalone route viewer is available at `public/streetview/index.html` relative to the parent app. Its map uses a local coordinate grid and makes no tile or API-key requests.

The previews are approximate dual-fisheye conversions and can show seams. Full video playback requires the original `.insv` files in Insta360 Studio. The source files were not modified.
