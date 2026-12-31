import { createRoot } from 'react-dom/client';
import { App, type Recuerdo } from './App';
import './index.css';

const arrancar = (d: unknown): void => {
  createRoot(document.getElementById('root')!).render(<App recuerdo={(d ?? null) as Recuerdo | null} />);
};
// Si se publica una versión nueva con el tablero abierto, vuelve lo que se estaba escribiendo.
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(arrancar);
else arrancar(hot?.data);
