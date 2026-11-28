import './globals.css';

export const metadata = {
  title: 'Playfair, paso a paso',
  description: 'Simulador interactivo del cifrado de Playfair: arma la matriz con una clave, cifra y descifra mensajes viendo cada paso.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
