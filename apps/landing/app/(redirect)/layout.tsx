import type { ReactNode } from 'react';

/** Layout mínimo de "/": solo redirige al idioma que corresponde. */
export default function RedirectLayout(props: { children: ReactNode }): React.JSX.Element {
    return (
        <html lang="es">
            <head>
                <title>Split</title>
                <meta name="robots" content="noindex" />
                {/* Sin JavaScript no se puede detectar el idioma: se usa el predeterminado. */}
                <noscript>
                    <meta httpEquiv="refresh" content="0; url=/es/" />
                </noscript>
            </head>
            <body>{props.children}</body>
        </html>
    );
}
