LAWN & LANDSCAPE OFFER — add the 3D rendering image
====================================================

The Lawn & Landscape offer card is built to show TWO images side by side
with a "+" between them:

    [ 3D landscape rendering ]  +  [ power groomer ]

Right now only the groomer shows, because the rendering image is missing.
Drop the file in and the pair appears automatically on the next deploy:

    assets/offers/rendering.jpg

Requirements:
  • A real 3D landscape design rendering we produced for a customer
  • Roughly square or 4:3, at least 600px wide
  • JPG under ~250KB

No code change needed — main.js checks whether the file loads and only
shows the "+" and the second image once it does.
