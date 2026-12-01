/** @type {import('next').NextConfig} */
module.exports = {
    // Sitio estático servido por nginx: cada ruta se exporta como carpeta con index.html.
    output: 'export',
    trailingSlash: true,
    images: { unoptimized: true },
    reactStrictMode: true,
};
