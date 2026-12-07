import { useHealthController } from '../../controllers/useHealthController';
import { ApiStatus } from '../ApiStatus';

export function HomePage() {
  const { state } = useHealthController();
  return (
    <main style={{ fontFamily: 'system-ui', padding: 24 }}>
      <h1>Em Dia</h1>
      <ApiStatus state={state} />
    </main>
  );
}
