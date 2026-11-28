# Project Artwork

Each project can have its own pixel-art or ASCII-style animation. The website
displays an exported image, not arbitrary HTML, JavaScript, CSS, or React code
from a repository.

## README Convention

Commit the artwork to the public project repository and embed it in its README:

```markdown
![CHAoS preview](docs/project-preview.webp)
```

`CHAoS visual` is also recognized. Relative paths are resolved against the
README's directory. GIF, WebP, APNG, PNG, JPEG, AVIF, and supported SVG files can
be selected. Files must be 12 MB or smaller. A marker selects that visual for
review; other README images remain available as explicit choices. External
image hosts are not imported. Use the actual repository file, not a badge URL.

Use a small canvas, crisp edges, a limited palette, and a short, seamless loop.
The terminal keeps the artwork's proportions. Transparent or black backgrounds
usually fit the Shell presentation. The visual should represent the specific
project, not a generic hacker animation.

## Animated SVG

For AI-created vector or ASCII-style animation, export a self-contained SVG
using basic shapes, paths, text, gradients, and parent-targeted SMIL elements:
`animate`, `animateTransform`, or `animateMotion`. Use `viewBox` for scaling.

The importer rejects scripts, event handlers, CSS/style elements and attributes,
links, external resources, embedded images, `use`, `foreignObject`, filters,
DTDs, and event-triggered animation. Animate geometry, paint, or opacity;
do not animate links or attributes outside the supported shape properties.
Use numeric seconds/milliseconds for timing, such as `dur="3s"`, and
`repeatCount="indefinite"` for looping. Avoid editor-specific markup and comments.
SVG is limited to 256 KB, 2,048 elements, and 128 animation elements. It is shown
as an image, never injected into the page; hosted SVG responses also have a
restrictive sandbox policy.

If a generated SVG needs unsupported features, export its animation to WebP,
GIF, or APNG instead. CSS/Canvas/React animations must likewise be exported;
the website does not download and execute that source code.

GIF, animated WebP, and APNG are displayed directly and keep their animation;
they do not need an SVG conversion. If Windows omits an image's MIME type during
upload, the server checks its filename and image signature before accepting it.
Renaming a non-image file is not enough.

## Suggested AI Brief

> Create a small, looping pixel-art or ASCII-style animation that represents
> this project's actual purpose. Use crisp edges, a restrained palette, and a
> transparent or black background. Export it as animated WebP, GIF, APNG, or a
> self-contained script-free SVG with SMIL animation. Do not require JavaScript,
> stylesheets, external fonts, external images, or a runtime library. Add the
> exported file to the repository and reference it in README.md with the alt
> text "CHAoS preview". Keep the file small and the loop calm enough for mobile.

## Import And Refresh

In Control Desk, select the project, import its repository URL, review the
selected fields and animation, then apply them to the draft. You can keep the
existing artwork or choose a different supported README image. Nothing changes
on the public project until **Save All**. Refresh is manual, and hand-edited
fields start unchecked so they are not silently overwritten.

For local testing, run `npm run dev`, configure the server-only
`CHAOS_ADMIN_PASSPHRASE` in your private `.env.local`, and restart Vite. Open
Control Desk as usual and sign in using **Local passphrase**. A hosted sign-in
does not authenticate your local server, and `npm run preview` has no backend.
Local saves and uploads stay on your computer; they do not publish to D1/R2.
